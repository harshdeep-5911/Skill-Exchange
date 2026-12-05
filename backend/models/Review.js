import mongoose from "mongoose";

// A rating one person leaves for the other after a completed trade.
const reviewSchema = new mongoose.Schema(
  {
    agreementId: { type: mongoose.Schema.Types.ObjectId, ref: "Agreement", required: true },
    reviewer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    reviewee: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    rating: { type: Number, min: 1, max: 5, required: true },
    comment: { type: String, default: "", maxlength: 300 },
  },
  { timestamps: true }
);
reviewSchema.index({ agreementId: 1, reviewer: 1 }, { unique: true }); // one review per person per trade

export default mongoose.model("Review", reviewSchema);
