import mongoose from "mongoose";

// Every change to a member's credit balance, for the credit history page.
//   starter  +100 welcome credits
//   hold     -N   credits taken when a trade I pay for starts
//   refund   +N   held credits returned when that trade is cancelled
//   earned   +N   credits I received for completing work
const creditTransactionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    amount: { type: Number, required: true },
    type: { type: String, enum: ["starter", "hold", "refund", "earned"], required: true },
    agreementId: { type: mongoose.Schema.Types.ObjectId, ref: "Agreement" },
    otherUser: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    note: { type: String, default: "" },
    balanceAfter: Number,
  },
  { timestamps: true }
);

export default mongoose.model("CreditTransaction", creditTransactionSchema);
