import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Search, ArrowLeftRight, ExternalLink, Users, Handshake } from "lucide-react";
import { api, errorMessage } from "../lib/api";
import { socket } from "../lib/socket";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../components/Toast";
import Avatar from "../components/Avatar";
import PersonAction from "../components/PersonAction";
import { Rating } from "../components/Stars";
import { photoOf, portfolioLink } from "../lib/user";

const PER_PAGE = 9;
// Statuses where you can't send a new request yet.
const BUSY = ["in_trade", "connected", "request_sent", "request_received"];
const lower = (list = []) => list.map((s) => s.toLowerCase());

// How well a person fits me: they have what I want, they want what I have, or both.
function matchInfo(me, person) {
  const theyOffer = person.skills.filter((s) => lower(me?.lookingFor).includes(s.toLowerCase()));
  const theyWant = (person.lookingFor || []).filter((s) => lower(me?.skills).includes(s.toLowerCase()));
  const score = (theyOffer.length ? 2 : 0) + (theyWant.length ? 1 : 0);
  return { theyOffer, theyWant, score };
}

export default function SkillExchange() {
  const { user } = useAuth();
  const toast = useToast();
  const [people, setPeople] = useState(null);
  const [relations, setRelations] = useState({});
  const [query, setQuery] = useState("");
  const [skill, setSkill] = useState("");
  const [onlyMatches, setOnlyMatches] = useState(false);
  const [hideBusy, setHideBusy] = useState(false);
  const [page, setPage] = useState(1);
  const [sending, setSending] = useState(null);

  const load = useCallback(async () => {
    try {
      const [{ data: all }, { data: rel }] = await Promise.all([api.get("/users/all"), api.get("/users/relationships")]);
      setPeople(all.filter((p) => p.email !== user?.email));
      setRelations(rel);
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't load people."));
      setPeople([]);
    }
  }, [user?.email, toast]);

  useEffect(() => {
    if (user) load();
    socket.on("refreshMatches", load);
    socket.on("tradeUpdated", load);
    return () => {
      socket.off("refreshMatches", load);
      socket.off("tradeUpdated", load);
    };
  }, [user, load]);

  // Every skill anyone offers, most common first, for the filter chips.
  const topSkills = useMemo(() => {
    const counts = {};
    (people || []).forEach((p) => p.skills.forEach((s) => (counts[s] = (counts[s] || 0) + 1)));
    return Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([s]) => s);
  }, [people]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (people || [])
      .map((p) => ({ ...p, match: matchInfo(user, p) }))
      .filter((p) => !skill || p.skills.includes(skill))
      .filter((p) => !q || p.name.toLowerCase().includes(q) || p.skills.some((s) => s.toLowerCase().includes(q)))
      .filter((p) => !onlyMatches || p.match.score > 0)
      .filter((p) => !hideBusy || !BUSY.includes(relations[p._id]?.status))
      .sort((a, b) => b.match.score - a.match.score);
  }, [people, query, skill, onlyMatches, hideBusy, relations, user]);

  useEffect(() => setPage(1), [query, skill, onlyMatches, hideBusy]);

  const totalPages = Math.max(1, Math.ceil(results.length / PER_PAGE));
  const visible = results.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  const sendRequest = async (person) => {
    setSending(person._id);
    const mine = user?.skills?.length ? user.skills.slice(0, 3).join(", ") : "my skills";
    const theirs = (person.match.theyOffer.length ? person.match.theyOffer : person.skills).slice(0, 3).join(", ");
    try {
      await api.post("/service-requests/send", {
        toEmail: person.email,
        serviceDetails: `I'd like to trade ${mine} for your ${theirs}.`,
      });
      setRelations((r) => ({ ...r, [person._id]: { ...r[person._id], status: "request_sent" } }));
      toast.success(`Request sent to ${person.name}.`);
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't send the request."));
    } finally {
      setSending(null);
    }
  };

  const profileIncomplete = user && !user.verified;

  return (
    <div className="page container">
      <div className="page-head">
        <div>
          <h1 className="page-title">Find people</h1>
          <p>Members who match your wishlist appear first.</p>
        </div>
      </div>

      {profileIncomplete && (
        <div className="callout">
          <ArrowLeftRight aria-hidden="true" />
          <div>
            <strong>Add your skills to get matched</strong>
            <p>We can only suggest good swaps once we know what you offer and what you want.</p>
          </div>
          <Link to="/profile" className="btn btn-primary btn-sm">Set up profile</Link>
        </div>
      )}

      <div className="filters">
        <div className="input-wrap search-box">
          <Search className="input-icon" aria-hidden="true" />
          <input className="input has-icon" type="search" placeholder="Search by name or skill" value={query}
            onChange={(e) => setQuery(e.target.value)} aria-label="Search people" />
        </div>
        <label className="toggle">
          <input type="checkbox" checked={onlyMatches} onChange={(e) => setOnlyMatches(e.target.checked)} />
          <span>Only good swaps</span>
        </label>
        <label className="toggle">
          <input type="checkbox" checked={hideBusy} onChange={(e) => setHideBusy(e.target.checked)} />
          <span>Hide people I'm already trading with</span>
        </label>
      </div>
      {topSkills.length > 0 && (
        <div className="chips filter-chips" aria-label="Filter by skill">
          <button className="chip" aria-pressed={!skill} onClick={() => setSkill("")}>All skills</button>
          {topSkills.map((s) => (
            <button key={s} className="chip" aria-pressed={skill === s} onClick={() => setSkill(skill === s ? "" : s)}>
              {s}
            </button>
          ))}
        </div>
      )}

      {people === null ? (
        <div className="people-grid">
          {[1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ height: 260 }} />)}
        </div>
      ) : visible.length === 0 ? (
        <div className="empty">
          <Users aria-hidden="true" />
          <h3>{people.length ? "No one matches these filters" : "No other members yet"}</h3>
          <p>{people.length ? "Try a different skill or clear the search." : "Invite a friend to sign up so you have someone to trade with."}</p>
          {people.length > 0 && (
            <button className="btn btn-secondary" onClick={() => { setQuery(""); setSkill(""); setOnlyMatches(false); }}>
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <div className="people-grid">
          {visible.map((p) => {
            const rel = relations[p._id] || {};
            const { theyOffer, theyWant } = p.match;
            const both = theyOffer.length && theyWant.length;
            return (
              <article key={p._id} className={`person ${both ? "person-swap" : ""}`}>
                {(theyOffer.length > 0 || theyWant.length > 0) && (
                  <span className="person-match">
                    <ArrowLeftRight aria-hidden="true" />
                    {both ? "Two-way swap" : theyOffer.length ? "Has what you want" : "Wants your skills"}
                  </span>
                )}
                <Link to={`/people/${p._id}`} className="person-head" aria-label={`View ${p.name}'s profile`}>
                  <Avatar name={p.name} src={photoOf(p)} size={52} />
                  <div>
                    <h3>{p.name}</h3>
                    <span className="muted small">
                      {p.experience ? `${p.experience} ${p.experience === "1" ? "year" : "years"} of experience` : "New member"}
                    </span>
                    <Rating avg={p.ratingAvg} count={p.ratingCount} compact />
                  </div>
                </Link>
                <div>
                  <div className="field-label">Offers</div>
                  <div className="chips">
                    {p.skills.slice(0, 5).map((s) => (
                      <span key={s} className={`chip ${theyOffer.includes(s) ? "chip-match" : "chip-offer"}`}>{s}</span>
                    ))}
                  </div>
                </div>
                {p.lookingFor?.length > 0 && (
                  <div>
                    <div className="field-label">Wants</div>
                    <div className="chips">
                      {p.lookingFor.slice(0, 4).map((s) => (
                        <span key={s} className={`chip ${theyWant.includes(s) ? "chip-match" : "chip-want"}`}>{s}</span>
                      ))}
                    </div>
                  </div>
                )}
                {rel.status === "in_trade" || rel.status === "connected" ? (
                  <p className="person-status">
                    <Handshake aria-hidden="true" />
                    {rel.status === "in_trade" ? "You have a trade in progress" : "Request accepted. Agree on a trade in chat"}
                  </p>
                ) : null}
                <div className="person-actions">
                  {portfolioLink(p) && (
                    <a className="btn btn-ghost btn-sm" href={portfolioLink(p)} target="_blank" rel="noreferrer">
                      <ExternalLink /> Portfolio
                    </a>
                  )}
                  <PersonAction person={p} rel={rel} sending={sending === p._id} disabled={profileIncomplete} onSend={() => sendRequest(p)} />
                </div>
              </article>
            );
          })}
        </div>
      )}

      {totalPages > 1 && (
        <nav className="pager" aria-label="Pages">
          <button className="btn btn-secondary btn-sm" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
          <span className="muted small">Page {page} of {totalPages}</span>
          <button className="btn btn-secondary btn-sm" disabled={page === totalPages} onClick={() => setPage((p) => p + 1)}>Next</button>
        </nav>
      )}
    </div>
  );
}
