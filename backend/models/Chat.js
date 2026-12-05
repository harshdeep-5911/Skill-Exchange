import mongoose from "mongoose";

const chatSchema = new mongoose.Schema(
  {
    participants: [{ type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }],
    messages: [
      {
        sender: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        content: String,
        timestamp: { type: Date, default: Date.now },
      },
    ],
    // userId -> when that person last opened this chat (for unread counts)
    lastRead: { type: Map, of: Date, default: {} },
  },
  { timestamps: true }
);

// Messages from the other person sent after I last opened the chat.
export function unreadFor(chat, userId) {
  const me = String(userId);
  const lastRead = chat.lastRead instanceof Map ? chat.lastRead.get(me) : chat.lastRead?.[me];
  const since = lastRead ? new Date(lastRead).getTime() : 0;
  return (chat.messages || []).filter(
    (m) => String(m.sender?._id || m.sender) !== me && new Date(m.timestamp).getTime() > since
  ).length;
}

const Chat = mongoose.model("Chat", chatSchema);
export default Chat;
