import express from "express";
import Chat, { unreadFor } from "../models/Chat.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();
const PERSON = "name email profilePicture portfolio skills ratingAvg ratingCount";

// POST /api/chat/get-or-create { otherUserId }
router.post("/get-or-create", protect, async (req, res) => {
  try {
    const { otherUserId } = req.body;
    if (!otherUserId) return res.status(400).json({ message: "otherUserId is required" });

    let chat = await Chat.findOne({ participants: { $all: [req.user._id, otherUserId] } });
    if (!chat) chat = await Chat.create({ participants: [req.user._id, otherUserId], messages: [] });

    res.json(await chat.populate("participants", PERSON));
  } catch (err) {
    res.status(500).json({ message: "Couldn't open the chat." });
  }
});

// POST /api/chat/send { otherUserId, message }
router.post("/send", protect, async (req, res) => {
  try {
    const { otherUserId } = req.body;
    const message = String(req.body.message || "").trim();
    if (!otherUserId || !message) {
      return res.status(400).json({ message: "otherUserId and message are required" });
    }

    const chat = await Chat.findOne({ participants: { $all: [req.user._id, otherUserId] } });
    if (!chat) return res.status(404).json({ message: "Chat not found between users" });

    chat.messages.push({ sender: req.user._id, content: message.slice(0, 2000) });
    chat.lastRead.set(String(req.user._id), new Date());
    await chat.save();
    req.io?.emit("newMessage", { chatId: String(chat._id), toUserId: String(otherUserId) });
    await chat.populate("messages.sender", PERSON);

    res.json({ success: true, newMessage: chat.messages[chat.messages.length - 1] });
  } catch (err) {
    console.error("Chat send error:", err.message);
    res.status(500).json({ message: "Couldn't send the message." });
  }
});

// GET /api/chat/my-chats -> my conversations, newest first, with the last message
router.get("/my-chats", protect, async (req, res) => {
  try {
    const chats = await Chat.find({ participants: req.user._id })
      .populate("participants", PERSON)
      .sort({ updatedAt: -1 })
      .lean();

    res.json(
      chats.map(({ messages = [], lastRead, ...chat }) => ({
        ...chat,
        unread: unreadFor({ messages, lastRead }, req.user._id),
        lastMessage: messages.length ? messages[messages.length - 1] : null,
      }))
    );
  } catch (err) {
    res.status(500).json({ message: "Couldn't load chats." });
  }
});

// GET /api/chat/chat/:chatId -> messages (only for people in the chat)
router.get("/chat/:chatId", protect, async (req, res) => {
  try {
    const chat = await Chat.findById(req.params.chatId).populate("messages.sender", PERSON);
    if (!chat) return res.status(404).json({ message: "Chat not found" });
    if (!chat.participants.some((p) => p.equals(req.user._id)))
      return res.status(403).json({ message: "You're not part of this chat." });

    // Opening a chat marks it as read. updateOne keeps the chat's "updatedAt" (sort order) unchanged.
    await Chat.updateOne(
      { _id: chat._id },
      { $set: { [`lastRead.${req.user._id}`]: new Date() } },
      { timestamps: false }
    );
    res.json(chat.messages);
  } catch (err) {
    res.status(500).json({ message: "Couldn't load messages." });
  }
});

export default router;
