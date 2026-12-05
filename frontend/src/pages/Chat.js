import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, Send, MessageSquare, Search } from "lucide-react";
import TradePanel from "../components/TradePanel";
import { socket } from "../lib/socket";
import { refreshNotifications } from "../lib/notifications";
import { api, errorMessage } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../components/Toast";
import Avatar from "../components/Avatar";
import { photoOf } from "../lib/user";

const POLL_MS = 4000;

const timeLabel = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  const today = new Date().toDateString() === d.toDateString();
  return today
    ? d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })
    : d.toLocaleDateString(undefined, { day: "numeric", month: "short" });
};

export default function Chat() {
  const { user, refreshUser } = useAuth();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const selectedId = params.get("chatId");

  const [chats, setChats] = useState(null);
  const [messages, setMessages] = useState([]);
  const [trade, setTrade] = useState({ current: null, myReview: null, history: [] });
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [filter, setFilter] = useState("");
  const threadRef = useRef(null);

  const me = user?._id;
  const selected = chats?.find((c) => c._id === selectedId) || null;
  const otherOf = useCallback((chat) => chat?.participants?.find((p) => p._id !== me) || {}, [me]);
  const other = otherOf(selected);

  const loadChats = useCallback(() => {
    api.get("/chat/my-chats").then(({ data }) => setChats(data)).catch((err) => {
      toast.error(errorMessage(err, "Couldn't load conversations."));
      setChats((c) => c || []);
    });
  }, [toast]);

  useEffect(() => {
    loadChats();
  }, [loadChats]);

  const loadThread = useCallback(async () => {
    if (!selectedId) return;
    try {
      const { data } = await api.get(`/chat/chat/${selectedId}`);
      setMessages((prev) => {
        if (prev.length !== data.length) refreshNotifications(); // opening the chat marked new messages read
        return prev.length === data.length ? prev : data;
      });
      setChats((list) => list?.map((c) => (c._id === selectedId ? { ...c, unread: 0 } : c)));
    } catch {
      /* keep showing what we have */
    }
    try {
      const { data } = await api.get(`/agreement/chat/${selectedId}`);
      setTrade((prev) => {
        // When the trade changes (accepted, paid...), refresh my credit balance too.
        if (prev.current?.status !== data.current?.status) refreshUser();
        return data;
      });
    } catch {
      /* keep showing what we have */
    }
  }, [selectedId, refreshUser]);

  // Load the open conversation, then check for new messages every few seconds.
  useEffect(() => {
    setMessages([]);
    setTrade({ current: null, myReview: null, history: [] });
    loadThread();
    const t = setInterval(loadThread, POLL_MS);
    return () => clearInterval(t);
  }, [loadThread]);

  // New messages arrive instantly: reload the open chat, or bump the unread count in the list.
  useEffect(() => {
    const onMessage = ({ chatId, toUserId }) => {
      if (toUserId !== me) return;
      if (chatId === selectedId) loadThread();
      else loadChats();
    };
    socket.on("newMessage", onMessage);
    socket.on("tradeUpdated", loadThread);
    return () => {
      socket.off("newMessage", onMessage);
      socket.off("tradeUpdated", loadThread);
    };
  }, [me, selectedId, loadThread, loadChats]);

  useEffect(() => {
    threadRef.current?.scrollTo({ top: threadRef.current.scrollHeight });
  }, [messages]);

  const send = async (e) => {
    e.preventDefault();
    const content = text.trim();
    if (!content || !other._id) return;
    setSending(true);
    try {
      const { data } = await api.post("/chat/send", { otherUserId: other._id, message: content });
      setMessages((m) => [...m, data.newMessage]);
      setText("");
      setChats((list) => list.map((c) => (c._id === selectedId ? { ...c, lastMessage: data.newMessage } : c)));
    } catch (err) {
      toast.error(errorMessage(err, "Message not sent."));
    } finally {
      setSending(false);
    }
  };

  const visibleChats = (chats || []).filter((c) => !filter || otherOf(c).name?.toLowerCase().includes(filter.toLowerCase()));

  return (
    <div className="page container chat-page">
      <div className={`chat ${selectedId ? "has-selection" : ""}`}>
        <aside className="chat-list" aria-label="Conversations">
          <div className="chat-list-head">
            <h1 className="panel-title">Messages</h1>
            <div className="input-wrap">
              <Search className="input-icon" aria-hidden="true" />
              <input className="input has-icon input-sm" placeholder="Search" value={filter}
                onChange={(e) => setFilter(e.target.value)} aria-label="Search conversations" />
            </div>
          </div>
          {chats === null ? (
            <div className="loading-block"><span className="spinner" /></div>
          ) : chats.length === 0 ? (
            <div className="chat-list-empty">
              <p className="muted small">No conversations yet. They start when someone accepts a request.</p>
              <Link to="/exchange" className="btn btn-secondary btn-sm">Find people</Link>
            </div>
          ) : (
            <ul>
              {visibleChats.map((c) => {
                const o = otherOf(c);
                return (
                  <li key={c._id}>
                    <button className={`chat-item ${c._id === selectedId ? "active" : ""}`} onClick={() => setParams({ chatId: c._id })}>
                      <Avatar name={o.name} src={photoOf(o)} size={42} />
                      {c.unread > 0 && c._id !== selectedId && <span className="unread-dot" aria-label={`${c.unread} unread`}>{c.unread}</span>}
                      <span className="chat-item-main">
                        <span className="chat-item-top">
                          <strong>{o.name || "User"}</strong>
                          <span className="muted small">{timeLabel(c.lastMessage?.timestamp || c.updatedAt)}</span>
                        </span>
                        <span className={`small clamp-1 ${c.unread > 0 && c._id !== selectedId ? "unread" : "muted"}`}>
                          {c.lastMessage ? `${c.lastMessage.sender === me ? "You: " : ""}${c.lastMessage.content}` : "Say hello"}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>

        <section className="chat-thread" aria-label="Conversation">
          {!selected ? (
            <div className="chat-placeholder">
              <MessageSquare aria-hidden="true" />
              <p>Choose a conversation to read and reply.</p>
            </div>
          ) : (
            <>
              <header className="thread-head">
                <button className="icon-btn thread-back" onClick={() => setParams({})} aria-label="Back to conversations">
                  <ArrowLeft />
                </button>
                <Avatar name={other.name} src={photoOf(other)} size={40} />
                <div className="thread-who">
                  <Link to={`/people/${other._id}`} className="thread-name">{other.name}</Link>
                  <span className="muted small clamp-1">{other.skills?.join(", ") || other.email}</span>
                </div>
              </header>

              {user && (
                <TradePanel chatId={selectedId} me={user} other={other} trade={trade.current} myReview={trade.myReview}
                  completedCount={trade.history.length} onChange={loadThread} />
              )}

              <div className="thread" ref={threadRef}>
                {messages.length === 0 ? (
                  <p className="thread-empty muted small">No messages yet. Introduce yourself and suggest what you'd trade.</p>
                ) : (
                  messages.map((m, i) => {
                    const mine = (m.sender?._id || m.sender) === me;
                    return (
                      <div key={m._id || i} className={`bubble-row ${mine ? "mine" : ""}`}>
                        <div className="bubble">
                          <p>{m.content}</p>
                          <span className="bubble-time">{timeLabel(m.timestamp)}</span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <form className="composer" onSubmit={send}>
                <input className="input" value={text} onChange={(e) => setText(e.target.value)}
                  placeholder={`Message ${other.name?.split(" ")[0] || ""}`} aria-label="Message" maxLength={2000} />
                <button className="btn btn-primary" type="submit" disabled={sending || !text.trim()} aria-label="Send">
                  <Send />
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
