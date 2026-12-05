import crypto from "crypto";
import dns from "dns/promises";
import nodemailer from "nodemailer";

export const OTP_TTL_MS = 10 * 60 * 1000; // code is valid for 10 minutes
export const OTP_MAX_ATTEMPTS = 5; // wrong guesses before a new code is needed
export const OTP_RESEND_COOLDOWN_MS = 60 * 1000; // wait 1 minute between emails

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;

export const normalizeEmail = (email = "") => String(email).trim().toLowerCase();

export const isValidEmailFormat = (email) => EMAIL_RE.test(email) && email.length <= 254;

// At least 8 characters with at least one letter and one number.
export function passwordProblem(password = "") {
  if (password.length < 8) return "Password must be at least 8 characters.";
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password))
    return "Password must include at least one letter and one number.";
  if (password.length > 128) return "Password is too long.";
  return null;
}

// Checks that the email's domain can actually receive mail (has MX records).
// Catches typos like "gmail.cm". If DNS itself isn't working (e.g. offline), we don't block signup.
const withTimeout = (promise, ms = 4000) =>
  Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), ms))]);

async function hasMx(domain) {
  try {
    const records = await withTimeout(dns.resolveMx(domain));
    return records.length > 0 ? true : false;
  } catch (err) {
    if (["ENOTFOUND", "ENODATA", "ESERVFAIL"].includes(err.code)) return false;
    return null; // couldn't tell
  }
}

export async function domainAcceptsMail(email) {
  const result = await hasMx(email.split("@")[1]);
  if (result !== false) return true;
  // Only trust a "no" if DNS works for a domain we know is real.
  const dnsWorks = await hasMx("gmail.com");
  return dnsWorks === true ? false : true;
}

export const generateOtp = () => crypto.randomInt(100000, 1000000).toString();
export const hashOtp = (otp) => crypto.createHash("sha256").update(String(otp)).digest("hex");

export function otpMatches(user, otp) {
  if (!user.otp || !user.otpExpires || user.otpExpires.getTime() < Date.now()) return false;
  const a = Buffer.from(user.otp);
  const b = Buffer.from(hashOtp(otp));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// Puts a fresh code on the user document (caller saves it) and returns the plain code.
export function issueOtp(user, purpose = "verify") {
  const otp = generateOtp();
  user.otpPurpose = purpose;
  user.otp = hashOtp(otp);
  user.otpExpires = new Date(Date.now() + OTP_TTL_MS);
  user.otpAttempts = 0;
  user.otpSentAt = new Date();
  return otp;
}

let transporter;
function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      service: process.env.EMAIL_SERVICE || "gmail",
      auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
    });
  }
  return transporter;
}

// Emails the code. Returns { sent: true } or, in development only, prints the code
// to the backend terminal when email can't be sent, so you can still test signup.
export async function sendOtpEmail(email, name, otp, purpose = "verify") {
  const reset = purpose === "reset";
  const what = reset ? "password reset code" : "verification code";
  const ignore = reset ? "If you didn't ask to reset your password, you can ignore this email." : "If you didn't sign up, you can ignore this email.";
  try {
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) throw new Error("EMAIL_USER / EMAIL_PASS not set");
    await getTransporter().sendMail({
      from: `"SkillLink" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: `${otp} is your SkillLink ${what}`,
      text: `Hi ${name || "there"},\n\nYour SkillLink ${what} is ${otp}. It expires in 10 minutes.\n\n${ignore}`,
      html: `<div style="font-family:Arial,sans-serif;font-size:15px;color:#161A33">
        <p>Hi ${escapeHtml(name || "there")},</p>
        <p>Your SkillLink ${what} is:</p>
        <p style="font-size:28px;font-weight:700;letter-spacing:6px;margin:16px 0">${otp}</p>
        <p>It expires in 10 minutes. ${ignore}</p></div>`,
    });
    return { sent: true };
  } catch (err) {
    if (process.env.NODE_ENV === "production") throw err;
    console.warn(`\n[email] Could not send email (${err.message}).`);
    console.warn(`[email] DEV ONLY: ${what} for ${email} is ${otp}\n`);
    return { sent: false };
  }
}

const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
