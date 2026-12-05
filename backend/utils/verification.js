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

export const EMAIL_TIMEOUT_MS = 10 * 1000; // never let a signup wait longer than this for email

// Thrown when the code couldn't be emailed. `message` is safe to show to the user.
export class EmailSendError extends Error {
  constructor(reason) {
    super("We couldn't send the email right now. Please try again in a minute.");
    this.name = "EmailSendError";
    this.reason = reason; // technical detail, for the server log only
  }
}

// "SkillLink <hi@example.com>" or "hi@example.com" -> { name, email }
function parseSender(value = "") {
  const m = String(value).match(/^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/);
  return m ? { name: m[1].trim() || "SkillLink", email: m[2].trim() } : { name: "SkillLink", email: String(value).trim() };
}

// Production (e.g. Render, where outgoing SMTP is blocked): Brevo's HTTPS API.
async function sendViaBrevo({ to, toName, subject, text, html }) {
  const sender = parseSender(process.env.EMAIL_FROM || process.env.EMAIL_USER);
  if (!sender.email) throw new Error("EMAIL_FROM is not set");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), EMAIL_TIMEOUT_MS);
  try {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": process.env.BREVO_API_KEY, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ sender, to: [{ email: to, name: toName }], subject, textContent: text, htmlContent: html }),
      signal: controller.signal,
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(`Brevo ${res.status}: ${body.message || body.code || res.statusText}`);
    }
  } catch (err) {
    throw err.name === "AbortError" ? new Error(`Brevo didn't respond within ${EMAIL_TIMEOUT_MS / 1000}s`) : err;
  } finally {
    clearTimeout(timer);
  }
}

// Local development fallback: SMTP (e.g. Gmail with an App Password).
let transporter;
function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      service: process.env.EMAIL_SERVICE || "gmail",
      auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
      connectionTimeout: EMAIL_TIMEOUT_MS,
      greetingTimeout: EMAIL_TIMEOUT_MS,
      socketTimeout: EMAIL_TIMEOUT_MS,
    });
  }
  return transporter;
}

async function sendViaSmtp({ to, subject, text, html }) {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) throw new Error("EMAIL_USER / EMAIL_PASS not set");
  // nodemailer's own timeouts don't cover every stage, so cap the whole send as well.
  await withTimeout(
    getTransporter().sendMail({ from: `"SkillLink" <${process.env.EMAIL_USER}>`, to, subject, text, html }),
    EMAIL_TIMEOUT_MS
  ).catch((err) => {
    throw err.message === "timeout" ? new Error(`SMTP didn't respond within ${EMAIL_TIMEOUT_MS / 1000}s`) : err;
  });
}

// Emails the code. Uses Brevo when BREVO_API_KEY is set, otherwise SMTP.
// Returns { sent: true }. On failure it throws EmailSendError, except in development,
// where it prints the code to the backend terminal so you can still test signup.
export async function sendOtpEmail(email, name, otp, purpose = "verify") {
  const reset = purpose === "reset";
  const what = reset ? "password reset code" : "verification code";
  const ignore = reset ? "If you didn't ask to reset your password, you can ignore this email." : "If you didn't sign up, you can ignore this email.";
  const message = {
    to: email,
    toName: name || email,
    subject: `${otp} is your SkillLink ${what}`,
    text: `Hi ${name || "there"},\n\nYour SkillLink ${what} is ${otp}. It expires in 10 minutes.\n\n${ignore}`,
    html: `<div style="font-family:Arial,sans-serif;font-size:15px;color:#161A33">
        <p>Hi ${escapeHtml(name || "there")},</p>
        <p>Your SkillLink ${what} is:</p>
        <p style="font-size:28px;font-weight:700;letter-spacing:6px;margin:16px 0">${otp}</p>
        <p>It expires in 10 minutes. ${ignore}</p></div>`,
  };
  const via = process.env.BREVO_API_KEY ? "brevo" : "smtp";
  try {
    await (via === "brevo" ? sendViaBrevo(message) : sendViaSmtp(message));
    return { sent: true };
  } catch (err) {
    console.error(`[email] ${via} send to ${email} failed: ${err.message}`);
    // Only plain local development (no Brevo, not production) may fall back to printing the code.
    if (via === "brevo" || process.env.NODE_ENV === "production") throw new EmailSendError(err.message);
    console.warn(`[email] DEV ONLY: ${what} for ${email} is ${otp}\n`);
    return { sent: false };
  }
}

const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
