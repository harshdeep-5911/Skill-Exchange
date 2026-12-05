import express from "express";
import Agreement from "../models/Agreement.js";
import { protect } from "../middleware/authMiddleware.js";
import CreditTransaction from "../models/CreditTransaction.js";

const router = express.Router();

// GET /api/credits/my -> spendable balance and credits held in active trades
router.get("/my", protect, async (req, res) => {
  try {
    const held = await Agreement.aggregate([
      { $match: { payerId: req.user._id, status: "active", escrowed: true } },
      { $group: { _id: null, total: { $sum: "$credits" } } },
    ]);
    res.json({ totalCredits: req.user.credits || 0, heldCredits: held[0]?.total || 0 });
  } catch (err) {
    res.status(500).json({ message: "Couldn't load credits." });
  }
});

// GET /api/credits/history -> my credit changes, newest first, with totals
router.get("/history", protect, async (req, res) => {
  try {
    const items = await CreditTransaction.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .limit(200)
      .populate("otherUser", "name profilePicture portfolio")
      .populate("agreementId", "status description credits")
      .lean();
    const sum = (type) => items.filter((i) => i.type === type).reduce((s, i) => s + i.amount, 0);
    res.json({
      balance: req.user.credits || 0,
      earned: sum("earned"),
      // held credits that were later refunded don't count as spent
      spent: -items.filter((i) => i.type === "hold" && i.agreementId?.status === "completed").reduce((s, i) => s + i.amount, 0),
      items,
    });
  } catch (err) {
    res.status(500).json({ message: "Couldn't load your credit history." });
  }
});

// Credits now only move through trades (see routes/agreement.js), so nobody can
// hand out credits freely.
router.post("/give", protect, (req, res) =>
  res.status(410).json({ message: "Credits are paid by completing a trade in chat." })
);

export default router;
