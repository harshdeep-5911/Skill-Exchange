import React, { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ExternalLink, PenLine, CalendarDays, Handshake, MessageSquareQuote } from "lucide-react";
import { api, errorMessage } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../components/Toast";
import Avatar from "../components/Avatar";
import PersonAction from "../components/PersonAction";
import { Rating, StarRow } from "../components/Stars";
import { photoOf, portfolioLink } from "../lib/user";

const monthYear = (iso) => new Date(iso).toLocaleDateString(undefined, { month: "long", year: "numeric" });

export default function PublicProfile() {
  const { id } = useParams();
  const { user: me } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [rel, setRel] = useState({});
  const [sending, setSending] = useState(false);
  const isMe = me?._id === id;

  const load = useCallback(async () => {
    try {
      const [{ data: profile }, { data: relations }] = await Promise.all([
        api.get(`/users/${id}/public`),
        api.get("/users/relationships"),
      ]);
      setData(profile);
      setRel(relations[id] || {});
    } catch (err) {
      setError(errorMessage(err, "Couldn't load this profile."));
    }
  }, [id]);

  useEffect(() => {
    setData(null);
    setError("");
    load();
  }, [load]);

  const sendRequest = async () => {
    const p = data.user;
    setSending(true);
    const mine = me?.skills?.length ? me.skills.slice(0, 3).join(", ") : "my skills";
    try {
      await api.post("/service-requests/send", {
        toUserId: p._id,
        serviceDetails: `I'd like to trade ${mine} for your ${p.skills.slice(0, 3).join(", ")}.`,
      });
      setRel((r) => ({ ...r, status: "request_sent" }));
      toast.success(`Request sent to ${p.name}.`);
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't send the request."));
    } finally {
      setSending(false);
    }
  };

  if (error)
    return (
      <div className="page container narrow">
        <div className="empty">
          <h3>{error}</h3>
          <Link to="/exchange" className="btn btn-secondary">Back to Find people</Link>
        </div>
      </div>
    );
  if (!data) return <div className="loading-block"><span className="spinner" /></div>;

  const { user: p, completedTrades, reviews } = data;
  const link = portfolioLink(p);
  const sharedWants = (p.lookingFor || []).filter((s) => me?.skills?.some((m) => m.toLowerCase() === s.toLowerCase()));

  return (
    <div className="page container narrow">
      <button className="btn btn-ghost btn-sm back-link" onClick={() => navigate(-1)}>
        <ArrowLeft /> Back
      </button>

      <section className="panel pp-head">
        <Avatar name={p.name} src={photoOf(p)} size={96} />
        <div className="pp-main">
          <h1 className="page-title">{p.name}</h1>
          <Rating avg={p.ratingAvg} count={p.ratingCount} />
          <ul className="pp-facts">
            <li><Handshake aria-hidden="true" /> {completedTrades} completed trade{completedTrades === 1 ? "" : "s"}</li>
            {p.experience && <li><PenLine aria-hidden="true" /> {p.experience} {p.experience === "1" ? "year" : "years"} of experience</li>}
            <li><CalendarDays aria-hidden="true" /> Member since {monthYear(p.createdAt)}</li>
          </ul>
        </div>
        <div className="pp-actions">
          {isMe ? (
            <Link to="/profile" className="btn btn-secondary btn-sm"><PenLine /> Edit profile</Link>
          ) : (
            <PersonAction rel={rel} sending={sending} disabled={!me?.verified} onSend={sendRequest} />
          )}
          {link && (
            <a className="btn btn-ghost btn-sm" href={link} target="_blank" rel="noreferrer">
              <ExternalLink /> Portfolio
            </a>
          )}
        </div>
      </section>

      <div className="pp-grid">
        <section className="panel">
          <h2 className="panel-title">Offers</h2>
          <div className="chips mt-sm">
            {p.skills.map((s) => <span key={s} className="chip chip-offer">{s}</span>)}
          </div>
          {p.lookingFor?.length > 0 && (
            <>
              <h2 className="panel-title mt">Looking for</h2>
              <div className="chips mt-sm">
                {p.lookingFor.map((s) => (
                  <span key={s} className={`chip ${sharedWants.includes(s) ? "chip-match" : "chip-want"}`}>{s}</span>
                ))}
              </div>
              {!isMe && sharedWants.length > 0 && (
                <p className="small match-note">You offer {sharedWants.join(", ")}, which {p.name.split(" ")[0]} is looking for.</p>
              )}
            </>
          )}
        </section>

        <section className="panel">
          <h2 className="panel-title">Reviews</h2>
          {reviews.length === 0 ? (
            <div className="mini-empty">
              <MessageSquareQuote aria-hidden="true" />
              <p>No reviews yet. Reviews appear after completed trades.</p>
            </div>
          ) : (
            <ul className="reviews">
              {reviews.map((r) => (
                <li key={r._id}>
                  <div className="review-top">
                    <Avatar name={r.reviewer?.name} src={photoOf(r.reviewer)} size={32} />
                    <strong>{r.reviewer?.name || "Member"}</strong>
                    <StarRow value={r.rating} size={14} />
                    <span className="muted small">{monthYear(r.createdAt)}</span>
                  </div>
                  {r.comment && <p className="review-text">{r.comment}</p>}
                  {r.agreementId?.description && <span className="muted small">Trade: {r.agreementId.description}</span>}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
