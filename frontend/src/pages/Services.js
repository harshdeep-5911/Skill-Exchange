import React, { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Inbox, Send, Check, X, Clock, MessageSquare } from "lucide-react";
import { api, errorMessage } from "../lib/api";
import { useToast } from "../components/Toast";
import Avatar from "../components/Avatar";
import { photoOf } from "../lib/user";

const STATUS = {
  pending: { label: "Waiting", icon: Clock },
  accepted: { label: "Accepted", icon: Check },
  declined: { label: "Declined", icon: X },
};

const timeAgo = (iso) => {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
};

export default function Services() {
  const [requests, setRequests] = useState(null);
  const [tab, setTab] = useState("incoming");
  const [busy, setBusy] = useState(null);
  const toast = useToast();
  const navigate = useNavigate();

  const load = useCallback(async () => {
    try {
      const { data } = await api.get("/service-requests/my-requests");
      setRequests(data);
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't load requests."));
      setRequests([]);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const respond = async (request, action) => {
    setBusy(request._id);
    try {
      const { data } = await api.post(`/service-requests/${action}`, { requestId: request._id });
      if (action === "accept") {
        toast.success(`You accepted ${request.otherUser?.name}'s request. Say hello in messages.`);
        navigate(`/chat?chatId=${data.chatId}`);
      } else {
        toast.info("Request declined.");
        setRequests((list) => list.map((r) => (r._id === request._id ? { ...r, status: "declined" } : r)));
      }
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't update the request."));
    } finally {
      setBusy(null);
    }
  };

  const list = (requests || []).filter((r) => r.direction === tab);
  const pendingIncoming = (requests || []).filter((r) => r.direction === "incoming" && r.status === "pending").length;

  return (
    <div className="page container narrow">
      <div className="page-head">
        <div>
          <h1 className="page-title">Requests</h1>
          <p>People who want to trade with you, and the requests you've sent.</p>
        </div>
      </div>

      <div className="tabs" role="tablist" aria-label="Request type">
        <button role="tab" aria-selected={tab === "incoming"} onClick={() => setTab("incoming")}>
          <Inbox size={16} aria-hidden="true" /> Received
          {pendingIncoming > 0 && <span className="tab-count">{pendingIncoming}</span>}
        </button>
        <button role="tab" aria-selected={tab === "outgoing"} onClick={() => setTab("outgoing")}>
          <Send size={16} aria-hidden="true" /> Sent
        </button>
      </div>

      <div className="requests" role="tabpanel">
        {requests === null ? (
          <>
            <div className="skeleton" style={{ height: 96 }} />
            <div className="skeleton" style={{ height: 96 }} />
          </>
        ) : list.length === 0 ? (
          <div className="empty">
            {tab === "incoming" ? <Inbox aria-hidden="true" /> : <Send aria-hidden="true" />}
            <h3>{tab === "incoming" ? "No requests yet" : "You haven't sent any requests"}</h3>
            <p>
              {tab === "incoming"
                ? "A complete profile with clear skills gets more requests."
                : "Find someone whose skills you need and send them a request."}
            </p>
            <Link to={tab === "incoming" ? "/profile" : "/exchange"} className="btn btn-primary">
              {tab === "incoming" ? "Improve your profile" : "Find people"}
            </Link>
          </div>
        ) : (
          list.map((r) => {
            const status = STATUS[r.status] || STATUS.pending;
            const StatusIcon = status.icon;
            const person = r.otherUser || {};
            return (
              <article key={r._id} className="request panel">
                <Avatar name={person.name} src={photoOf(person)} size={48} />
                <div className="request-body">
                  <div className="request-top">
                    <strong>{person.name || "Unknown user"}</strong>
                    <span className={`badge badge-${r.status}`}>
                      <StatusIcon aria-hidden="true" /> {status.label}
                    </span>
                    <span className="muted small">{timeAgo(r.createdAt)}</span>
                  </div>
                  <p className="request-msg">{r.serviceDetails}</p>
                  {person.skills?.length > 0 && (
                    <div className="chips">
                      {person.skills.slice(0, 4).map((s) => (
                        <span key={s} className="chip chip-offer">{s}</span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="request-actions">
                  {r.direction === "incoming" && r.status === "pending" && (
                    <>
                      <button className="btn btn-primary btn-sm" disabled={busy === r._id} onClick={() => respond(r, "accept")}>
                        <Check /> Accept
                      </button>
                      <button className="btn btn-danger btn-sm" disabled={busy === r._id} onClick={() => respond(r, "decline")}>
                        Decline
                      </button>
                    </>
                  )}
                  {r.status === "accepted" && (
                    <Link to="/chat" className="btn btn-secondary btn-sm">
                      <MessageSquare /> Message
                    </Link>
                  )}
                </div>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
