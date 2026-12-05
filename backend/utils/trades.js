import Agreement from "../models/Agreement.js";
import User from "../models/User.js";
import { recordCredit } from "./ledger.js";

// Complete an active trade and pay the held credits to the payee.
// `extraFilter` lets the caller add conditions (e.g. "release date has passed").
// Returns the completed agreement, or null if it was no longer payable (already paid, cancelled...).
export async function payOut(agreementId, { auto = false, extraFilter = {} } = {}) {
  // Mark complete first, in one atomic step, so two requests can't pay twice.
  const done = await Agreement.findOneAndUpdate(
    { _id: agreementId, status: "active", ...extraFilter },
    { status: "completed", completedAt: new Date(), escrowed: false, autoReleased: auto, autoReleaseAt: null },
    { new: true }
  );
  if (!done) return null;
  await User.updateOne({ _id: done.payeeId }, { $inc: { credits: done.credits } });
  await recordCredit(done.payeeId, done.credits, "earned", {
    agreement: done,
    otherUser: done.payerId,
    note: auto ? `Paid automatically: ${done.description}` : undefined,
  });
  return done;
}

// Pay every delivered trade whose payer didn't respond in time.
export async function releaseOverdueTrades(io) {
  const now = new Date();
  const due = await Agreement.find({ status: "active", autoReleaseAt: { $lte: now } }).select("_id");
  let paid = 0;
  for (const { _id } of due) {
    const done = await payOut(_id, { auto: true, extraFilter: { autoReleaseAt: { $lte: now } } });
    if (done) {
      paid++;
      io?.emit("tradeUpdated", { chatId: String(done.chatId) });
    }
  }
  if (paid) console.log(`[trades] ${paid} delivered trade(s) paid automatically`);
}

// Check for overdue trades now and then every 10 minutes.
export function startAutoRelease(io, everyMs = 10 * 60 * 1000) {
  const run = () => releaseOverdueTrades(io).catch((err) => console.error("[trades] auto-release failed:", err.message));
  run();
  return setInterval(run, everyMs);
}
