import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Inbox, MessageSquare, Search, PenLine, Sparkles } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { api } from "../lib/api";
import Avatar from "../components/Avatar";
import { photoOf } from "../lib/user";

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};

export default function Dashboard() {
  const { user, refreshUser } = useAuth();
  const [requests, setRequests] = useState(null);
  const [chats, setChats] = useState(null);
  const [held, setHeld] = useState(0);

  useEffect(() => {
    refreshUser(); // fresh credit balance
    api.get("/service-requests/my-requests").then(({ data }) => setRequests(data)).catch(() => setRequests([]));
    api.get("/credits/my").then(({ data }) => setHeld(data.heldCredits || 0)).catch(() => {});
    api.get("/chat/my-chats").then(({ data }) => setChats(data)).catch(() => setChats([]));
  }, [refreshUser]);

  const incoming = (requests || []).filter((r) => r.direction === "incoming" && r.status === "pending");
  const sentPending = (requests || []).filter((r) => r.direction === "outgoing" && r.status === "pending");
  const firstName = user?.name?.split(" ")[0] || "";
  const profileDone = user?.verified;

  return (
    <div className="page container">
      <div className="page-head">
        <div>
          <h1 className="page-title">{greeting()}{firstName ? `, ${firstName}` : ""}</h1>
          <p>Here's what's happening with your trades.</p>
        </div>
        <Link to="/exchange" className="btn btn-primary">
          <Search /> Find people
        </Link>
      </div>

      {user && !profileDone && (
        <div className="callout">
          <Sparkles aria-hidden="true" />
          <div>
            <strong>Finish your profile so people can find you</strong>
            <p>Add the skills you offer and the ones you want. Until then you won't appear in search.</p>
          </div>
          <Link to="/profile" className="btn btn-primary btn-sm">Set up profile</Link>
        </div>
      )}

      <section className="stats panel" aria-label="Summary">
        <div className="stat">
          <span className="stat-label">Skill credits</span>
          <span className="stat-value credit-token-lg">{user ? user.credits ?? 0 : "–"}</span>
          <span className="stat-note">
            {held > 0 ? `+${held} held in trades · ` : ""}
            <Link to="/credits">View history</Link>
          </span>
        </div>
        <div className="stat">
          <span className="stat-label">Requests waiting for you</span>
          <span className="stat-value">{requests ? incoming.length : "–"}</span>
        </div>
        <div className="stat">
          <span className="stat-label">Requests you sent</span>
          <span className="stat-value">{requests ? sentPending.length : "–"}</span>
        </div>
        <div className="stat">
          <span className="stat-label">Conversations</span>
          <span className="stat-value">{chats ? chats.length : "–"}</span>
        </div>
      </section>

      <div className="dash-grid">
        <section className="panel">
          <div className="panel-head">
            <h2 className="panel-title">Waiting for your reply</h2>
            <Link to="/services" className="small">View all requests</Link>
          </div>
          {requests === null ? (
            <div className="skeleton" style={{ height: 120 }} />
          ) : incoming.length === 0 ? (
            <div className="mini-empty">
              <Inbox aria-hidden="true" />
              <p>No requests right now. When someone wants to trade with you, it shows up here.</p>
            </div>
          ) : (
            <ul className="list">
              {incoming.slice(0, 4).map((r) => (
                <li key={r._id} className="list-row">
                  <Avatar name={r.otherUser?.name} src={photoOf(r.otherUser)} size={40} />
                  <div className="list-main">
                    <strong>{r.otherUser?.name}</strong>
                    <span className="muted small clamp-1">{r.serviceDetails}</span>
                  </div>
                  <Link to="/services" className="btn btn-secondary btn-sm">Respond</Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel profile-summary">
          <div className="panel-head">
            <h2 className="panel-title">Your profile</h2>
            <Link to="/profile" className="btn btn-ghost btn-sm">
              <PenLine /> Edit
            </Link>
          </div>
          {user ? (
            <>
              <div className="row">
                <Avatar name={user.name} src={photoOf(user)} size={56} />
                <div>
                  <strong className="profile-name">{user.name}</strong>
                  <span className="muted small block">
                    {user.experience ? `${user.experience} ${user.experience === "1" ? "year" : "years"} of experience` : "Experience not added"}
                  </span>
                </div>
              </div>
              <div className="field-label mt">Offers</div>
              <div className="chips">
                {user.skills?.length ? user.skills.map((s) => <span key={s} className="chip chip-offer">{s}</span>) : <span className="muted small">No skills yet</span>}
              </div>
              <div className="field-label mt">Looking for</div>
              <div className="chips">
                {user.lookingFor?.length ? user.lookingFor.map((s) => <span key={s} className="chip chip-want">{s}</span>) : <span className="muted small">Nothing yet</span>}
              </div>
            </>
          ) : (
            <div className="skeleton" style={{ height: 160 }} />
          )}
        </section>

        <section className="panel span-2">
          <div className="panel-head">
            <h2 className="panel-title">Recent conversations</h2>
            <Link to="/chat" className="small">Open messages</Link>
          </div>
          {chats === null ? (
            <div className="skeleton" style={{ height: 100 }} />
          ) : chats.length === 0 ? (
            <div className="mini-empty">
              <MessageSquare aria-hidden="true" />
              <p>Conversations start when a request is accepted.</p>
            </div>
          ) : (
            <ul className="list">
              {chats.slice(0, 4).map((c) => {
                const other = c.participants?.find((p) => p._id !== user?._id) || {};
                return (
                  <li key={c._id}>
                    <Link to={`/chat?chatId=${c._id}`} className="list-row list-link">
                      <Avatar name={other.name} src={photoOf(other)} size={40} />
                      <div className="list-main">
                        <strong>{other.name || "User"}</strong>
                        <span className="muted small clamp-1">{c.lastMessage?.content || "No messages yet"}</span>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
