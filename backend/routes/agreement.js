import express from "express";
import Chat from "../models/Chat.js";
import User from "../models/User.js";
import Agreement, {
  CREDIT_OPTIONS,
  OPEN_STATUSES,
  AUTO_RELEASE_DAYS,
  PREMIUM_PRICE,
  PREMIUM_MIN_RATING,
  PREMIUM_MIN_REVIEWS,
  canEarnPremium,
} from "../models/Agreement.js";
import { protect } from "../middleware/authMiddleware.js";
import Review from "../models/Review.js";
import { recordCredit } from "../utils/ledger.js";
import { payOut } from "../utils/trades.js";

const router = express.Router();
router.use(protect);

const isMe = (id, req) => id && String(id) === String(req.user._id);
const notify = (req, agreement) => req.io?.emit("tradeUpdated", { chatId: String(agreement.chatId) });

// The top price needs a good track record from the person doing the work.
async function premiumBlocked(credits, payeeId, req) {
  if (credits < PREMIUM_PRICE) return null;
  const payee = await User.findById(payeeId).select("ratingAvg ratingCount");
  if (canEarnPremium(payee)) return null;
  const who = isMe(payeeId, req) ? "you have" : "the person doing the work has";
  return `${PREMIUM_PRICE} credits needs ${PREMIUM_MIN_RATING}+ stars from at least ${PREMIUM_MIN_REVIEWS} reviews, and ${who} ${
    payee?.ratingCount || 0
  } review(s) averaging ${payee?.ratingAvg || 0}. Pick a smaller amount.`;
}

// Load a chat and make sure the logged-in user is in it.
async function myChat(req, res, chatId) {
  const chat = await Chat.findById(chatId);
  if (!chat) {
    res.status(404).json({ message: "Chat not found" });
    return null;
  }
  if (!chat.participants.some((p) => isMe(p, req))) {
    res.status(403).json({ message: "You're not part of this chat." });
    return null;
  }
  return chat;
}

// Load an agreement the logged-in user is part of.
async function myAgreement(req, res) {
  const agreement = await Agreement.findById(req.params.id);
  if (!agreement || !(isMe(agreement.user1Id, req) || isMe(agreement.user2Id, req))) {
    res.status(404).json({ message: "Trade not found" });
    return null;
  }
  return agreement;
}

// GET /api/agreement/chat/:chatId -> { current, history }
router.get("/chat/:chatId", async (req, res) => {
  try {
    if (!(await myChat(req, res, req.params.chatId))) return;
    const all = await Agreement.find({ chatId: req.params.chatId }).sort({ createdAt: -1 });
    const current = all[0] || null;
    // Has the logged-in user already rated the other person for this trade?
    const myReview =
      current?.status === "completed" ? await Review.findOne({ agreementId: current._id, reviewer: req.user._id }) : null;
    res.json({ current, myReview, history: all.filter((a) => a.status === "completed") });
  } catch (err) {
    res.status(500).json({ message: "Couldn't load the trade." });
  }
});

// POST /api/agreement/propose { chatId, workBy: "me" | "them", description, credits }
router.post("/propose", async (req, res) => {
  try {
    const { chatId, workBy } = req.body;
    const credits = Number(req.body.credits);
    const description = String(req.body.description || "").trim();

    const chat = await myChat(req, res, chatId);
    if (!chat) return;
    if (!CREDIT_OPTIONS.includes(credits)) return res.status(400).json({ message: `Choose ${CREDIT_OPTIONS.join(", ")} credits.` });
    if (description.length < 3) return res.status(400).json({ message: "Describe the work in a few words." });
    if (!["me", "them"].includes(workBy)) return res.status(400).json({ message: "Say who will do the work." });

    if (await Agreement.exists({ chatId, status: { $in: OPEN_STATUSES } }))
      return res.status(409).json({ message: "Finish or cancel the current trade before starting another." });

    const me = req.user._id;
    const other = chat.participants.find((p) => !isMe(p, req));
    const payerId = workBy === "me" ? other : me;
    const payeeId = workBy === "me" ? me : other;

    if (isMe(payerId, req) && req.user.credits < credits)
      return res.status(400).json({ message: `You have ${req.user.credits} credits. Pick a smaller amount.` });
    const blocked = await premiumBlocked(credits, payeeId, req);
    if (blocked) return res.status(400).json({ message: blocked });

    const agreement = await Agreement.create({
      chatId,
      user1Id: chat.participants[0],
      user2Id: chat.participants[1],
      proposedBy: me,
      payerId,
      payeeId,
      description: description.slice(0, 200),
      credits,
    });
    notify(req, agreement);
    res.status(201).json(agreement);
  } catch (err) {
    console.error("Propose trade error:", err.message);
    res.status(500).json({ message: "Couldn't propose the trade." });
  }
});

// POST /api/agreement/:id/accept -> the other person agrees; payer's credits are held
router.post("/:id/accept", async (req, res) => {
  try {
    const agreement = await myAgreement(req, res);
    if (!agreement) return;
    if (agreement.status !== "proposed") return res.status(400).json({ message: "This trade is no longer waiting for a reply." });
    if (isMe(agreement.proposedBy, req)) return res.status(400).json({ message: "Wait for the other person to accept." });
    const blocked = await premiumBlocked(agreement.credits, agreement.payeeId, req);
    if (blocked) return res.status(400).json({ message: blocked });

    // Hold the credits now, so the payer can't spend them elsewhere.
    const payer = await User.findOneAndUpdate(
      { _id: agreement.payerId, credits: { $gte: agreement.credits } },
      { $inc: { credits: -agreement.credits } },
      { new: true }
    );
    if (!payer) {
      const who = isMe(agreement.payerId, req) ? "You don't" : "The other person doesn't";
      return res.status(400).json({ message: `${who} have ${agreement.credits} credits for this trade.` });
    }

    agreement.status = "active";
    agreement.escrowed = true;
    agreement.acceptedAt = new Date();
    agreement.user1Agreed = agreement.user2Agreed = true;
    await agreement.save();
    await recordCredit(agreement.payerId, -agreement.credits, "hold", { agreement, otherUser: agreement.payeeId });
    notify(req, agreement);
    res.json(agreement);
  } catch (err) {
    console.error("Accept trade error:", err.message);
    res.status(500).json({ message: "Couldn't accept the trade." });
  }
});

// POST /api/agreement/:id/cancel -> decline/withdraw a proposal, or cancel an active trade (refunds)
router.post("/:id/cancel", async (req, res) => {
  try {
    const agreement = await myAgreement(req, res);
    if (!agreement) return;
    if (!OPEN_STATUSES.includes(agreement.status)) return res.status(400).json({ message: "This trade is already closed." });
    // Once the work is delivered, the payer can't cancel to get a refund: they pay or send it back.
    if (agreement.deliveredAt && isMe(agreement.payerId, req))
      return res.status(400).json({ message: "The work was delivered. Pay for it, or send it back and say what's wrong." });

    // Close it in one atomic step, so it can't also be paid (by the payer or the auto-release) at the same moment.
    const closed = await Agreement.findOneAndUpdate(
      {
        _id: agreement._id,
        status: { $in: OPEN_STATUSES },
        ...(isMe(agreement.payerId, req) ? { deliveredAt: null } : {}),
      },
      { status: "cancelled", cancelledAt: new Date(), cancelledBy: req.user._id, escrowed: false, autoReleaseAt: null }
    );
    if (!closed) return res.status(400).json({ message: "This trade just changed. Refresh and try again." });
    const refund = closed.escrowed; // value before the update
    if (refund) {
      await User.updateOne({ _id: closed.payerId }, { $inc: { credits: closed.credits } });
      await recordCredit(closed.payerId, closed.credits, "refund", { agreement: closed, otherUser: closed.payeeId });
    }
    notify(req, closed);
    res.json({ ...closed.toObject(), status: "cancelled" });
  } catch (err) {
    console.error("Cancel trade error:", err.message);
    res.status(500).json({ message: "Couldn't cancel the trade." });
  }
});

// POST /api/agreement/:id/complete -> payer confirms the work is done; credits go to the payee
router.post("/:id/complete", async (req, res) => {
  try {
    const agreement = await myAgreement(req, res);
    if (!agreement) return;
    if (agreement.status !== "active") return res.status(400).json({ message: "Only an active trade can be completed." });
    if (!isMe(agreement.payerId, req))
      return res.status(403).json({ message: "The person receiving the work marks it complete." });

    const done = await payOut(agreement._id);
    if (!done) return res.status(400).json({ message: "This trade was already completed." });
    notify(req, done);
    res.json(done);
  } catch (err) {
    console.error("Complete trade error:", err.message);
    res.status(500).json({ message: "Couldn't complete the trade." });
  }
});

// POST /api/agreement/:id/deliver -> payee says the work is done; payment auto-releases after AUTO_RELEASE_DAYS
router.post("/:id/deliver", async (req, res) => {
  try {
    const agreement = await myAgreement(req, res);
    if (!agreement) return;
    if (agreement.status !== "active") return res.status(400).json({ message: "Only an active trade can be delivered." });
    if (!isMe(agreement.payeeId, req)) return res.status(403).json({ message: "The person doing the work marks it delivered." });
    if (agreement.deliveredAt) return res.status(400).json({ message: "You've already marked this delivered." });

    const now = new Date();
    agreement.deliveredAt = now;
    agreement.autoReleaseAt = new Date(now.getTime() + AUTO_RELEASE_DAYS * 24 * 60 * 60 * 1000);
    agreement.problemNote = "";
    await agreement.save();
    notify(req, agreement);
    res.json(agreement);
  } catch (err) {
    console.error("Deliver trade error:", err.message);
    res.status(500).json({ message: "Couldn't mark the work delivered." });
  }
});

// POST /api/agreement/:id/send-back { note } -> payer says the delivery isn't right yet; stops the auto-payment
router.post("/:id/send-back", async (req, res) => {
  try {
    const note = String(req.body.note || "").trim();
    const agreement = await myAgreement(req, res);
    if (!agreement) return;
    if (agreement.status !== "active" || !agreement.deliveredAt)
      return res.status(400).json({ message: "There's no delivery to send back." });
    if (!isMe(agreement.payerId, req)) return res.status(403).json({ message: "Only the person receiving the work can send it back." });
    if (note.length < 3) return res.status(400).json({ message: "Say what still needs doing." });

    agreement.deliveredAt = undefined;
    agreement.autoReleaseAt = undefined;
    agreement.problemNote = note.slice(0, 300);
    await agreement.save();
    notify(req, agreement);
    res.json(agreement);
  } catch (err) {
    console.error("Send back trade error:", err.message);
    res.status(500).json({ message: "Couldn't send the work back." });
  }
});

export default router;
