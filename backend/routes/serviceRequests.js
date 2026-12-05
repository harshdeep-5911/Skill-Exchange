import express from "express";
import ServiceRequest from "../models/ServiceRequest.js";
import Chat from "../models/Chat.js";
import User from "../models/User.js";
import Agreement, { OPEN_STATUSES } from "../models/Agreement.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();
const USER_FIELDS = "name email skills lookingFor profilePicture portfolio";

// POST /api/service-requests/send  { toEmail, serviceDetails }
router.post("/send", protect, async (req, res) => {
  try {
    const { toEmail, toUserId, serviceDetails } = req.body;
    if ((!toEmail && !toUserId) || !serviceDetails?.trim()) {
      return res.status(400).json({ message: "Missing required fields" });
    }

    const toUser = toUserId
      ? await User.findById(toUserId).catch(() => null)
      : await User.findOne({ email: String(toEmail).toLowerCase() });
    if (!toUser) return res.status(404).json({ message: "User not found" });
    if (toUser._id.equals(req.user._id)) return res.status(400).json({ message: "You can't send a request to yourself." });

    const me = req.user._id;
    const pendingOut = await ServiceRequest.exists({ fromUser: me, toUser: toUser._id, status: "pending" });
    if (pendingOut) return res.status(409).json({ message: `You already sent ${toUser.name} a request.` });
    const pendingIn = await ServiceRequest.exists({ fromUser: toUser._id, toUser: me, status: "pending" });
    if (pendingIn) return res.status(409).json({ message: `${toUser.name} already sent you a request. Respond to it in Requests.` });
    const openTrade = await Agreement.exists({
      status: { $in: OPEN_STATUSES },
      $or: [{ user1Id: me, user2Id: toUser._id }, { user1Id: toUser._id, user2Id: me }],
    });
    if (openTrade) return res.status(409).json({ message: `You already have an open trade with ${toUser.name}. Continue it in Messages.` });

    const newRequest = await ServiceRequest.create({
      fromUser: req.user._id,
      toUser: toUser._id,
      serviceDetails: serviceDetails.trim().slice(0, 500),
    });

    req.io.emit("newServiceRequest", { toEmail: toUser.email, fromName: req.user.name });
    res.status(201).json(newRequest);
  } catch (err) {
    console.error("Send request error:", err.message);
    res.status(500).json({ message: "Couldn't send the request. Try again." });
  }
});

// GET /api/service-requests/my-requests -> requests I sent and received
router.get("/my-requests", protect, async (req, res) => {
  try {
    const me = req.user._id;
    const requests = await ServiceRequest.find({ $or: [{ fromUser: me }, { toUser: me }] })
      .populate("fromUser", USER_FIELDS)
      .populate("toUser", USER_FIELDS)
      .sort({ createdAt: -1 });

    const response = requests
      .filter((r) => r.fromUser && r.toUser) // skip requests whose user was deleted
      .map((r) => {
        const incoming = r.toUser._id.equals(me);
        return {
          ...r.toObject(),
          direction: incoming ? "incoming" : "outgoing",
          otherUser: incoming ? r.fromUser : r.toUser,
        };
      });

    res.json(response);
  } catch (err) {
    console.error("My requests error:", err.message);
    res.status(500).json({ message: "Couldn't load requests." });
  }
});

// Only the person who received a pending request can accept or decline it.
async function findMyIncoming(req, res) {
  const { requestId } = req.body;
  if (!requestId) {
    res.status(400).json({ message: "Request ID is required" });
    return null;
  }
  const request = await ServiceRequest.findById(requestId);
  if (!request) {
    res.status(404).json({ message: "Request not found" });
    return null;
  }
  if (!request.toUser.equals(req.user._id)) {
    res.status(403).json({ message: "Only the person who received this request can respond." });
    return null;
  }
  return request;
}

// POST /api/service-requests/accept { requestId } -> opens (or reuses) a chat
router.post("/accept", protect, async (req, res) => {
  try {
    const request = await findMyIncoming(req, res);
    if (!request) return;

    request.status = "accepted";
    await request.save();

    let chat = await Chat.findOne({ participants: { $all: [request.fromUser, request.toUser] } });
    if (!chat) chat = await Chat.create({ participants: [request.fromUser, request.toUser] });

    res.json({ chatId: chat._id });
  } catch (error) {
    console.error("Accept request error:", error.message);
    res.status(500).json({ message: "Couldn't accept the request." });
  }
});

// POST /api/service-requests/decline { requestId }
router.post("/decline", protect, async (req, res) => {
  try {
    const request = await findMyIncoming(req, res);
    if (!request) return;

    request.status = "declined";
    await request.save();
    res.json({ message: "Request declined" });
  } catch (err) {
    console.error("Decline request error:", err.message);
    res.status(500).json({ message: "Couldn't decline the request." });
  }
});

export default router;
