import express from "express";
import multer from "multer";
import cloudinary from "cloudinary";
import User, { PRIVATE_FIELDS } from "../models/User.js";
import { protect } from "../middleware/authMiddleware.js";
import ServiceRequest from "../models/ServiceRequest.js";
import Chat from "../models/Chat.js";
import Agreement, { OPEN_STATUSES } from "../models/Agreement.js";
import Review from "../models/Review.js";
import { unreadFor } from "../models/Chat.js";
import mongoose from "mongoose";

const router = express.Router();

// Profile photos: images only, max 5 MB, kept in memory and streamed to Cloudinary.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) =>
    file.mimetype.startsWith("image/") ? cb(null, true) : cb(new Error("Profile photo must be an image.")),
});

cloudinary.v2.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const toList = (value) => {
  if (Array.isArray(value)) return value;
  if (typeof value !== "string" || !value.trim()) return [];
  if (value.trim().startsWith("[")) {
    try {
      return JSON.parse(value);
    } catch {
      return [];
    }
  }
  return value.split(",");
};
const cleanList = (value) => [...new Set(toList(value).map((s) => String(s).trim()).filter(Boolean))].slice(0, 15);

const uploadToCloudinary = (buffer) =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.v2.uploader.upload_stream(
      { resource_type: "image", folder: "skilllink/avatars", transformation: [{ width: 400, height: 400, crop: "fill" }] },
      (error, result) => (error ? reject(error) : resolve(result.secure_url))
    );
    stream.end(buffer);
  });

// GET /api/users/all -> everyone who has completed a profile
router.get("/all", protect, async (req, res) => {
  try {
    const users = await User.find({ verified: true }).select(PRIVATE_FIELDS).sort({ updatedAt: -1 });
    res.json(users);
  } catch (error) {
    res.status(500).json({ message: "Couldn't load people. Try again." });
  }
});

// POST /api/users/create-profile (multipart form) -> saves the logged-in user's profile
router.post(
  "/create-profile",
  protect,
  (req, res, next) =>
    upload.single("photo")(req, res, (err) => (err ? res.status(400).json({ message: err.message }) : next())),
  async (req, res) => {
    try {
      const name = String(req.body.name || "").trim();
      const skills = cleanList(req.body.skills);
      const lookingFor = cleanList(req.body.lookingFor);
      const experience = String(req.body.experience ?? "").trim();
      const portfolio = String(req.body.portfolio || "").trim();

      if (name.length < 2) return res.status(400).json({ message: "Enter your full name." });
      if (!skills.length) return res.status(400).json({ message: "Add at least one skill you can offer." });
      if (experience && !/^\d{1,2}$/.test(experience))
        return res.status(400).json({ message: "Experience must be a number of years (0-99)." });
      if (portfolio && !/^https?:\/\/\S+\.\S+/.test(portfolio))
        return res.status(400).json({ message: "Portfolio link must start with http:// or https://" });

      const user = await User.findById(req.user._id);
      user.name = name;
      user.skills = skills;
      user.lookingFor = lookingFor;
      user.experience = experience;
      user.portfolio = portfolio;
      if (req.file) user.profilePicture = await uploadToCloudinary(req.file.buffer);
      user.verified = true; // profile complete -> visible on "Find people"
      await user.save();

      const saved = await User.findById(user._id).select(PRIVATE_FIELDS);
      req.io?.emit("refreshMatches");
      res.json({ message: "Profile saved", user: saved });
    } catch (error) {
      console.error("Profile save error:", error.message);
      res.status(500).json({ message: "Couldn't save your profile. Try again." });
    }
  }
);

// GET /api/users/profile/:email -> public profile
router.get("/profile/:email", protect, async (req, res) => {
  try {
    const user = await User.findOne({ email: req.params.email.toLowerCase() }).select(PRIVATE_FIELDS);
    if (!user) return res.status(404).json({ message: "User not found" });
    res.json(user);
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
});

// GET /api/users/relationships -> where I stand with each person I've interacted with:
// { [userId]: { status: "request_sent" | "request_received" | "in_trade" | "connected" | "past", chatId } }
router.get("/relationships", protect, async (req, res) => {
  try {
    const me = req.user._id;
    const [requests, chats, agreements] = await Promise.all([
      ServiceRequest.find({ $or: [{ fromUser: me }, { toUser: me }] }).sort({ updatedAt: -1 }).lean(),
      Chat.find({ participants: me }).select("participants").lean(),
      Agreement.find({ $or: [{ user1Id: me }, { user2Id: me }] }).sort({ updatedAt: -1 }).lean(),
    ]);
    const other = (a, b) => String(String(a) === String(me) ? b : a);
    const result = {};
    const get = (id) => (result[id] ||= {});

    for (const c of chats) {
      const o = c.participants.find((p) => String(p) !== String(me));
      if (o) get(String(o)).chatId = String(c._id);
    }
    // latest agreement per person
    const lastTrade = {};
    for (const a of agreements) {
      const o = other(a.user1Id, a.user2Id);
      if (!lastTrade[o]) lastTrade[o] = a;
    }
    // latest request per person
    const lastRequest = {};
    for (const r of requests) {
      const o = other(r.fromUser, r.toUser);
      if (!lastRequest[o]) lastRequest[o] = r;
    }

    const ids = new Set([...Object.keys(result), ...Object.keys(lastTrade), ...Object.keys(lastRequest)]);
    for (const id of ids) {
      const entry = get(id);
      const t = lastTrade[id];
      const r = lastRequest[id];
      if (t && OPEN_STATUSES.includes(t.status)) entry.status = "in_trade";
      else if (r && r.status === "pending") entry.status = String(r.fromUser) === String(me) ? "request_sent" : "request_received";
      // accepted after the last trade ended (or no trade yet): they're working out a trade in chat
      else if (r && r.status === "accepted" && (!t || new Date(r.updatedAt) > new Date(t.updatedAt))) entry.status = "connected";
      else entry.status = entry.chatId ? "past" : "none";
    }
    res.json(result);
  } catch (error) {
    console.error("Relationships error:", error.message);
    res.status(500).json({ message: "Couldn't load your connections." });
  }
});

// GET /api/users/notifications -> numbers for the badges in the navbar
router.get("/notifications", protect, async (req, res) => {
  try {
    const me = req.user._id;
    const [chats, pendingRequests, tradesToAnswer] = await Promise.all([
      Chat.find({ participants: me }).select("messages.sender messages.timestamp lastRead").lean(),
      ServiceRequest.countDocuments({ toUser: me, status: "pending" }),
      Agreement.countDocuments({ status: "proposed", $or: [{ user1Id: me }, { user2Id: me }], proposedBy: { $ne: me } }),
    ]);
    const unreadMessages = chats.reduce((n, c) => n + unreadFor(c, me), 0);
    res.json({ unreadMessages, pendingRequests, tradesToAnswer });
  } catch (error) {
    res.status(500).json({ message: "Couldn't load notifications." });
  }
});

// GET /api/users/:id/public -> a member's public profile with ratings and reviews
router.get("/:id/public", protect, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: "Member not found" });
    const user = await User.findById(req.params.id).select(
      "name profilePicture portfolio skills lookingFor experience ratingAvg ratingCount createdAt verified"
    );
    if (!user) return res.status(404).json({ message: "Member not found" });

    const [completedTrades, reviews] = await Promise.all([
      Agreement.countDocuments({ status: "completed", $or: [{ user1Id: user._id }, { user2Id: user._id }] }),
      Review.find({ reviewee: user._id })
        .sort({ createdAt: -1 })
        .limit(20)
        .populate("reviewer", "name profilePicture portfolio")
        .populate("agreementId", "description credits"),
    ]);
    res.json({ user, completedTrades, reviews });
  } catch (error) {
    console.error("Public profile error:", error.message);
    res.status(500).json({ message: "Couldn't load this profile." });
  }
});

// GET /api/users/me -> the logged-in user
router.get("/me", protect, async (req, res) => {
  res.json(req.user);
});

export default router;
