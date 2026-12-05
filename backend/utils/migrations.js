import User, { STARTER_CREDITS } from "../models/User.js";
import Agreement from "../models/Agreement.js";
import Chat from "../models/Chat.js";
import CreditTransaction from "../models/CreditTransaction.js";

// Small one-time fixes for data created by older versions of the app.
// Safe to run on every start: each step only touches records that still need it.
export async function runMigrations() {
  // 1. Old profiles saved the uploaded photo in "portfolio". Move image links to profilePicture.
  const oldPhotos = await User.find({
    portfolio: { $regex: /^https?:\/\/res\.cloudinary\.com\/.+\/image\/upload\/(?!.*\.pdf$)/i },
    $or: [{ profilePicture: { $in: [null, "", "/default-avatar.png"] } }, { profilePicture: { $exists: false } }],
  });
  for (const u of oldPhotos) {
    u.profilePicture = u.portfolio;
    u.portfolio = "";
    await u.save();
  }

  // 2. Members who joined before starter credits existed get them once.
  const starter = await User.updateMany(
    { starterCreditsGiven: { $ne: true }, emailVerified: { $ne: false } },
    { $inc: { credits: STARTER_CREDITS }, $set: { starterCreditsGiven: true } }
  );

  // 3. Agreements from the old "Agree to work" button have no status: close them.
  const legacy = await Agreement.updateMany({ status: { $exists: false } }, { $set: { status: "cancelled" } });

  // 4. Chats from before unread counts existed: treat everything up to now as read.
  const chatsMarked = await Chat.find({ lastRead: { $exists: false } }).select("participants");
  for (const c of chatsMarked) {
    const lastRead = Object.fromEntries(c.participants.map((p) => [String(p), new Date()]));
    await Chat.updateOne({ _id: c._id }, { $set: { lastRead } }, { timestamps: false });
  }

  // 5. Credit history: add the welcome-credits line for members who got them before history existed.
  const haveStarter = new Set((await CreditTransaction.distinct("user", { type: "starter" })).map(String));
  const needStarter = await User.find({ starterCreditsGiven: true }).select("_id createdAt");
  let starterLines = 0;
  for (const u of needStarter) {
    if (haveStarter.has(String(u._id))) continue;
    await CreditTransaction.create({ user: u._id, amount: STARTER_CREDITS, type: "starter", note: "Welcome credits" });
    starterLines++;
  }

  const changes = [
    oldPhotos.length && `${oldPhotos.length} profile photo(s) moved`,
    starter.modifiedCount && `${starter.modifiedCount} member(s) given ${STARTER_CREDITS} starter credits`,
    legacy.modifiedCount && `${legacy.modifiedCount} old agreement(s) closed`,
    chatsMarked.length && `${chatsMarked.length} chat(s) marked as read`,
    starterLines && `${starterLines} credit history line(s) added`,
  ].filter(Boolean);
  if (changes.length) console.log(`[migrations] ${changes.join(", ")}`);
}
