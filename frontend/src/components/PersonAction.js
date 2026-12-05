import React from "react";
import { Link } from "react-router-dom";
import { Send, Check, MessageSquare, Inbox } from "lucide-react";

// The main button on a person's card depends on where you stand with them.
export default function PersonAction({ rel, sending, disabled, onSend }) {
  if (rel.status === "in_trade" || rel.status === "connected")
    return (
      <Link to={`/chat?chatId=${rel.chatId}`} className="btn btn-secondary btn-sm">
        <MessageSquare /> Open chat
      </Link>
    );
  if (rel.status === "request_sent")
    return (
      <button className="btn btn-secondary btn-sm" disabled>
        <Check /> Request sent
      </button>
    );
  if (rel.status === "request_received")
    return (
      <Link to="/services" className="btn btn-primary btn-sm">
        <Inbox /> Respond to request
      </Link>
    );
  return (
    <>
      {rel.chatId && (
        <Link to={`/chat?chatId=${rel.chatId}`} className="btn btn-ghost btn-sm">
          <MessageSquare /> Message
        </Link>
      )}
      <button className="btn btn-primary btn-sm" disabled={sending || disabled} onClick={onSend}
        title={disabled ? "Set up your profile first" : undefined}>
        <Send /> {rel.status === "past" ? "Trade again" : "Send request"}
      </button>
    </>
  );
}

