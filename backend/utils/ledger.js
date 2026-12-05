import CreditTransaction from "../models/CreditTransaction.js";
import User from "../models/User.js";

// Writes one line in a member's credit history. Never throws: history is a record,
// it must not block the trade itself.
export async function recordCredit(userId, amount, type, { agreement, otherUser, note } = {}) {
  try {
    const user = await User.findById(userId).select("credits");
    await CreditTransaction.create({
      user: userId,
      amount,
      type,
      agreementId: agreement?._id,
      otherUser,
      note: note ?? agreement?.description ?? "",
      balanceAfter: user?.credits,
    });
  } catch (err) {
    console.error("[ledger] couldn't record credit change:", err.message);
  }
}
