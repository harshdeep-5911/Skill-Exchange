import mongoose from "mongoose";

const UserSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true },
    profilePicture: { type: String, default: "" },
    skills: { type: [String], default: [] },
    lookingFor: { type: [String], default: [] },
    experience: { type: String, default: "" },
    portfolio: { type: String, default: "" },
    // true once the user has completed their profile (shown on "Find people")
    verified: { type: Boolean, default: false },
    // false until the user enters the code emailed at signup.
    // Accounts created before email verification existed have no value and can still log in.
    emailVerified: { type: Boolean },
    // One-time code for email verification (stored hashed, never in plain text)
    otp: { type: String },
    otpExpires: { type: Date },
    otpAttempts: { type: Number, default: 0 },
    otpSentAt: { type: Date },
    otpPurpose: { type: String, enum: ["verify", "reset"], default: "verify" },
    // average of ratings received after trades
    ratingAvg: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
    credits: { type: Number, default: 0, min: 0 },
    // every member gets STARTER_CREDITS once, so they can pay for their first trade
    starterCreditsGiven: { type: Boolean, default: false },
  },
  { timestamps: true }
);

UserSchema.index({ skills: 1 });
UserSchema.index({ lookingFor: 1 });

export const STARTER_CREDITS = 100;

// Fields that must never be sent to the browser
export const PRIVATE_FIELDS = "-password -otp -otpExpires -otpAttempts -otpSentAt -otpPurpose";

export default mongoose.model("User", UserSchema);
