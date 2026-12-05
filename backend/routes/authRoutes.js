import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User, { PRIVATE_FIELDS, STARTER_CREDITS } from "../models/User.js";
import {
  OTP_MAX_ATTEMPTS,
  OTP_RESEND_COOLDOWN_MS,
  domainAcceptsMail,
  isValidEmailFormat,
  issueOtp,
  normalizeEmail,
  otpMatches,
  passwordProblem,
  sendOtpEmail,
  EmailSendError,
} from "../utils/verification.js";
import { recordCredit } from "../utils/ledger.js";

const router = express.Router();

// The code was saved but couldn't be emailed: lift the resend cooldown so the user can
// retry right away, and tell them clearly instead of failing with a generic error.
// Sends the code; if it fails, the error carries the user so the catch block can reset the cooldown.
async function sendCode(user, otp, purpose) {
  try {
    return await sendOtpEmail(user.email, user.name, otp, purpose);
  } catch (err) {
    err.user = user;
    throw err;
  }
}

async function emailFailed(res, user, err) {
  user.otpSentAt = undefined;
  await user.save().catch(() => {});
  return res.status(503).json({ message: err.message });
}

// Case-insensitive lookup, so "Me@Gmail.com" and "me@gmail.com" are the same account.
const findByEmail = (email) => User.findOne({ email }).collation({ locale: "en", strength: 2 });

const createToken = (user) =>
  jwt.sign({ email: user.email, id: user._id }, process.env.JWT_SECRET, { expiresIn: "7d" });

const publicUser = async (id) => User.findById(id).select(PRIVATE_FIELDS);

// POST /api/auth/signup  -> creates an unverified account and emails a 6-digit code
router.post("/signup", async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();
    const email = normalizeEmail(req.body.email);
    const password = String(req.body.password || "");

    if (name.length < 2 || name.length > 60)
      return res.status(400).json({ message: "Enter your full name (2-60 characters)." });
    if (!isValidEmailFormat(email))
      return res.status(400).json({ message: "Enter a valid email address, like name@example.com." });
    const pwError = passwordProblem(password);
    if (pwError) return res.status(400).json({ message: pwError });
    if (!(await domainAcceptsMail(email)))
      return res.status(400).json({
        message: `"${email.split("@")[1]}" can't receive email. Check the address for typos.`,
      });

    let user = await findByEmail(email);
    if (user && user.emailVerified !== false)
      return res.status(409).json({ message: "An account with this email already exists. Log in instead." });

    const hashedPassword = await bcrypt.hash(password, 10);
    if (user) {
      // Signed up before but never verified: update details and send a new code.
      user.name = name;
      user.password = hashedPassword;
    } else {
      user = new User({ name, email, password: hashedPassword, emailVerified: false });
    }
    const otp = issueOtp(user);
    await user.save();
    const { sent } = await sendCode(user, otp);

    res.status(201).json({ message: "Check your email for a verification code.", email, emailSent: sent });
  } catch (error) {
    if (error instanceof EmailSendError) return emailFailed(res, error.user, error);
    console.error("Signup error:", error.message);
    res.status(500).json({ message: "Couldn't create your account. Try again." });
  }
});

// POST /api/auth/verify-email  { email, otp } -> marks the email verified and logs the user in
router.post("/verify-email", async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const otp = String(req.body.otp || "").trim();
    const user = await findByEmail(email);

    if (!user) return res.status(404).json({ message: "No signup found for this email." });
    if (user.emailVerified !== false) return res.status(400).json({ message: "This email is already verified. Log in." });
    if (user.otpAttempts >= OTP_MAX_ATTEMPTS)
      return res.status(429).json({ message: "Too many wrong codes. Send a new code." });

    if (user.otpPurpose === "reset" || !otpMatches(user, otp)) {
      user.otpAttempts += 1;
      await user.save();
      const expired = user.otpExpires && user.otpExpires.getTime() < Date.now();
      return res.status(400).json({
        message: expired ? "This code has expired. Send a new code." : "That code is incorrect. Check the email and try again.",
      });
    }

    user.emailVerified = true;
    const giveStarter = !user.starterCreditsGiven;
    if (giveStarter) {
      user.credits = (user.credits || 0) + STARTER_CREDITS;
      user.starterCreditsGiven = true;
    }
    user.otp = undefined;
    user.otpExpires = undefined;
    user.otpAttempts = 0;
    await user.save();
    if (giveStarter) await recordCredit(user._id, STARTER_CREDITS, "starter", { note: "Welcome credits" });

    res.json({ token: createToken(user), user: await publicUser(user._id) });
  } catch (error) {
    console.error("Verify email error:", error.message);
    res.status(500).json({ message: "Couldn't verify your email. Try again." });
  }
});

// POST /api/auth/resend-otp  { email }
router.post("/resend-otp", async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const user = await findByEmail(email);
    if (!user || user.emailVerified !== false)
      return res.status(400).json({ message: "There's no pending verification for this email." });

    const waitMs = user.otpSentAt ? OTP_RESEND_COOLDOWN_MS - (Date.now() - user.otpSentAt.getTime()) : 0;
    if (waitMs > 0)
      return res.status(429).json({ message: `Wait ${Math.ceil(waitMs / 1000)} seconds before requesting a new code.` });

    const otp = issueOtp(user);
    await user.save();
    const { sent } = await sendCode(user, otp);
    res.json({ message: "A new code is on its way.", emailSent: sent });
  } catch (error) {
    if (error instanceof EmailSendError) return emailFailed(res, error.user, error);
    console.error("Resend code error:", error.message);
    res.status(500).json({ message: "Couldn't send a new code. Try again." });
  }
});

// POST /api/auth/login  { email, password }
router.post("/login", async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const password = String(req.body.password || "");
    if (!email || !password) return res.status(400).json({ message: "Enter your email and password." });

    const user = await findByEmail(email);
    // Same message for unknown email and wrong password, so nobody can probe which emails exist.
    if (!user || !(await bcrypt.compare(password, user.password)))
      return res.status(400).json({ message: "Email or password is incorrect." });

    if (user.emailVerified === false)
      return res.status(403).json({ code: "EMAIL_NOT_VERIFIED", message: "Verify your email to log in.", email: user.email });

    res.json({ token: createToken(user), user: await publicUser(user._id) });
  } catch (error) {
    console.error("Login error:", error.message);
    res.status(500).json({ message: "Couldn't log you in. Try again." });
  }
});

// POST /api/auth/forgot-password { email } -> emails a reset code (if the account exists)
router.post("/forgot-password", async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    if (!isValidEmailFormat(email)) return res.status(400).json({ message: "Enter a valid email address." });

    // Same answer whether or not the account exists, so nobody can probe for emails.
    const reply = { message: "If an account exists for this email, we've sent a reset code.", emailSent: true };
    const user = await findByEmail(email);
    if (!user) return res.json(reply);

    const waitMs = user.otpSentAt ? OTP_RESEND_COOLDOWN_MS - (Date.now() - user.otpSentAt.getTime()) : 0;
    if (waitMs > 0)
      return res.status(429).json({ message: `Wait ${Math.ceil(waitMs / 1000)} seconds before requesting a new code.` });

    const otp = issueOtp(user, "reset");
    await user.save();
    const { sent } = await sendCode(user, otp, "reset");
    res.json({ ...reply, emailSent: sent });
  } catch (error) {
    if (error instanceof EmailSendError) return emailFailed(res, error.user, error);
    console.error("Forgot password error:", error.message);
    res.status(500).json({ message: "Couldn't send a reset code. Try again." });
  }
});

// POST /api/auth/reset-password { email, otp, password } -> sets a new password and logs in
router.post("/reset-password", async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const otp = String(req.body.otp || "").trim();
    const password = String(req.body.password || "");
    const pwError = passwordProblem(password);
    if (pwError) return res.status(400).json({ message: pwError });

    const user = await findByEmail(email);
    if (!user || user.otpPurpose !== "reset") return res.status(400).json({ message: "Request a new reset code." });
    if (user.otpAttempts >= OTP_MAX_ATTEMPTS)
      return res.status(429).json({ message: "Too many wrong codes. Request a new code." });
    if (!otpMatches(user, otp)) {
      user.otpAttempts += 1;
      await user.save();
      return res.status(400).json({ message: "That code is incorrect or has expired." });
    }

    user.password = await bcrypt.hash(password, 10);
    // The code proved they own the email, so an unverified signup counts as verified too.
    if (user.emailVerified === false) user.emailVerified = true;
    const giveStarter = !user.starterCreditsGiven;
    if (giveStarter) {
      user.credits = (user.credits || 0) + STARTER_CREDITS;
      user.starterCreditsGiven = true;
    }
    user.otp = undefined;
    user.otpExpires = undefined;
    user.otpAttempts = 0;
    user.otpPurpose = "verify";
    await user.save();
    if (giveStarter) await recordCredit(user._id, STARTER_CREDITS, "starter", { note: "Welcome credits" });

    res.json({ token: createToken(user), user: await publicUser(user._id) });
  } catch (error) {
    console.error("Reset password error:", error.message);
    res.status(500).json({ message: "Couldn't reset your password. Try again." });
  }
});

export default router;
