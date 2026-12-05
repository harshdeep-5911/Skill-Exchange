import mongoose from "mongoose";

// One trade between two people in a chat.
// proposed -> (other person accepts) -> active -> (payer marks done) -> completed
// proposed/active -> cancelled (credits held for an active trade are refunded)
// While active, the payee can mark the work delivered. The payer then has AUTO_RELEASE_DAYS
// to pay or send it back with a problem; if they do neither, the credits are paid automatically.
export const CREDIT_OPTIONS = [25, 50, 100];
export const OPEN_STATUSES = ["proposed", "active"];
export const AUTO_RELEASE_DAYS = 7;

// The top price is earned: only well-rated members can be paid it.
export const PREMIUM_PRICE = 100;
export const PREMIUM_MIN_RATING = 4;
export const PREMIUM_MIN_REVIEWS = 3;
export const canEarnPremium = (user) =>
  (user?.ratingCount || 0) >= PREMIUM_MIN_REVIEWS && (user?.ratingAvg || 0) >= PREMIUM_MIN_RATING;

const agreementSchema = new mongoose.Schema(
  {
    chatId: { type: mongoose.Schema.Types.ObjectId, ref: "Chat", required: true, index: true },
    user1Id: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    user2Id: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    proposedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    payerId: { type: mongoose.Schema.Types.ObjectId, ref: "User" }, // receives the work, pays credits
    payeeId: { type: mongoose.Schema.Types.ObjectId, ref: "User" }, // does the work, earns credits
    description: { type: String, default: "", maxlength: 200 },
    credits: { type: Number, enum: CREDIT_OPTIONS, default: 50 },
    status: { type: String, enum: ["proposed", "active", "completed", "cancelled"], default: "proposed", index: true },
    // credits taken from the payer when the trade started, paid out on completion
    escrowed: { type: Boolean, default: false },
    acceptedAt: Date,
    // payee says the work is done; payment is released automatically at autoReleaseAt
    deliveredAt: Date,
    autoReleaseAt: { type: Date, index: true },
    // payer sent the delivery back; cleared when the payee delivers again
    problemNote: { type: String, default: "", maxlength: 300 },
    autoReleased: { type: Boolean, default: false },
    completedAt: Date,
    cancelledAt: Date,
    cancelledBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    // kept so older data still loads
    user1Agreed: { type: Boolean, default: false },
    user2Agreed: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const Agreement = mongoose.model("Agreement", agreementSchema);
export default Agreement;
