import express from "express";
import mongoose from "mongoose";
import Review from "../models/Review.js";
import Agreement from "../models/Agreement.js";
import User from "../models/User.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

// Recalculate someone's average rating from all their reviews.
async function refreshRating(userId) {
  const [stats] = await Review.aggregate([
    { $match: { reviewee: new mongoose.Types.ObjectId(String(userId)) } },
    { $group: { _id: null, avg: { $avg: "$rating" }, count: { $sum: 1 } } },
  ]);
  await User.updateOne(
    { _id: userId },
    { ratingAvg: stats ? Math.round(stats.avg * 10) / 10 : 0, ratingCount: stats?.count || 0 }
  );
}

// POST /api/reviews { agreementId, rating, comment } -> rate the other person after a completed trade
router.post("/", protect, async (req, res) => {
  try {
    const rating = Number(req.body.rating);
    const comment = String(req.body.comment || "").trim().slice(0, 300);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return res.status(400).json({ message: "Choose 1 to 5 stars." });

    const agreement = await Agreement.findById(req.body.agreementId);
    const me = String(req.user._id);
    if (!agreement || ![String(agreement.user1Id), String(agreement.user2Id)].includes(me))
      return res.status(404).json({ message: "Trade not found" });
    if (agreement.status !== "completed") return res.status(400).json({ message: "You can rate once the trade is complete." });

    const reviewee = String(agreement.user1Id) === me ? agreement.user2Id : agreement.user1Id;
    if (await Review.exists({ agreementId: agreement._id, reviewer: req.user._id }))
      return res.status(409).json({ message: "You've already rated this trade." });

    const review = await Review.create({ agreementId: agreement._id, reviewer: req.user._id, reviewee, rating, comment });
    await refreshRating(reviewee);
    res.status(201).json(review);
  } catch (err) {
    console.error("Review error:", err.message);
    res.status(500).json({ message: "Couldn't save your rating." });
  }
});

export default router;
