import React, { useEffect, useState } from "react";
import { Handshake, CheckCircle2, Clock, XCircle, Plus, Lock, PackageCheck } from "lucide-react";
import { api, errorMessage } from "../lib/api";
import { useToast } from "./Toast";
import { StarInput, StarRow } from "./Stars";

export const CREDIT_OPTIONS = [
  { value: 25, label: "Quick task", hint: "A small fix or an hour of help" },
  { value: 50, label: "Standard job", hint: "A typical piece of work" },
  { value: 100, label: "Big project", hint: "Several days of work" },
];

// Must match backend/models/Agreement.js
const PREMIUM_PRICE = 100;
const PREMIUM_MIN_RATING = 4;
const PREMIUM_MIN_REVIEWS = 3;
const canEarnPremium = (u) => (u?.ratingCount || 0) >= PREMIUM_MIN_REVIEWS && (u?.ratingAvg || 0) >= PREMIUM_MIN_RATING;

const first = (name = "") => name.split(" ")[0] || "them";
const shortDate = (iso) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" }) : "");

// Who does what for whom, in plain words, from my point of view.
function summary(trade, me, other) {
  const iWork = String(trade.payeeId) === String(me._id);
  return iWork ? `You do "${trade.description}" for ${first(other.name)}` : `${first(other.name)} does "${trade.description}" for you`;
}

function ProposeForm({ chatId, me, other, onDone, onCancel }) {
  const [workBy, setWorkBy] = useState("me");
  const [description, setDescription] = useState("");
  const [credits, setCredits] = useState(50);
  const [saving, setSaving] = useState(false);
  const toast = useToast();
  const iPay = workBy === "them";
  const short = iPay && (me.credits ?? 0) < credits;
  const worker = workBy === "me" ? me : other;
  const premiumOk = canEarnPremium(worker);

  // Switching who does the work can make the top price unavailable.
  useEffect(() => {
    if (!premiumOk && credits >= PREMIUM_PRICE) setCredits(50);
  }, [premiumOk, credits]);

  const premiumHint = `${PREMIUM_PRICE} credits is for members with ${PREMIUM_MIN_RATING}+ stars from at least ${PREMIUM_MIN_REVIEWS} reviews.`;

  const submit = async (e) => {
    e.preventDefault();
    if (description.trim().length < 3) return toast.error("Describe the work in a few words.");
    setSaving(true);
    try {
      await api.post("/agreement/propose", { chatId, workBy, description: description.trim(), credits });
      toast.success(`Trade proposed. ${first(other.name)} needs to accept it.`);
      onDone();
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't propose the trade."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="trade-form" onSubmit={submit}>
      <fieldset className="field">
        <legend className="field-label">Who does the work?</legend>
        <div className="segmented">
          <label className={workBy === "me" ? "on" : ""}>
            <input type="radio" name="workBy" value="me" checked={workBy === "me"} onChange={() => setWorkBy("me")} />
            I do it for {first(other.name)}
          </label>
          <label className={workBy === "them" ? "on" : ""}>
            <input type="radio" name="workBy" value="them" checked={workBy === "them"} onChange={() => setWorkBy("them")} />
            {first(other.name)} does it for me
          </label>
        </div>
      </fieldset>
      <div className="field">
        <label htmlFor="trade-desc">What's the work?</label>
        <input id="trade-desc" className="input" maxLength={120} value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={workBy === "me" ? "e.g. A landing page with 3 sections" : "e.g. A logo and 2 colour variants"} />
      </div>
      <fieldset className="field">
        <legend className="field-label">Price</legend>
        <div className="credit-options">
          {CREDIT_OPTIONS.map((o) => {
            const locked = o.value >= PREMIUM_PRICE && !premiumOk;
            return (
              <label key={o.value} className={`credit-option ${credits === o.value ? "on" : ""} ${locked ? "locked" : ""}`}
                title={locked ? premiumHint : undefined}>
                <input type="radio" name="credits" value={o.value} checked={credits === o.value} disabled={locked}
                  onChange={() => setCredits(o.value)} />
                <span className="credit-token">{locked ? <Lock size={12} aria-label="Locked" /> : null}{o.value}</span>
                <strong>{o.label}</strong>
                <span className="muted small">{locked ? `Needs ${PREMIUM_MIN_RATING}+ stars from ${PREMIUM_MIN_REVIEWS} reviews` : o.hint}</span>
              </label>
            );
          })}
        </div>
        {!premiumOk && (
          <span className="field-hint">
            {workBy === "me" ? "You unlock" : `${first(other.name)} unlocks`} {PREMIUM_PRICE}-credit jobs at {PREMIUM_MIN_RATING}+ stars
            from {PREMIUM_MIN_REVIEWS} reviews ({worker?.ratingCount || 0} so far).
          </span>
        )}
        <span className={`field-hint ${short ? "warn" : ""}`}>
          {iPay
            ? `You pay ${credits} credits when the work is done. You have ${me.credits ?? 0}.`
            : `${first(other.name)} pays you ${credits} credits when you deliver.`}
        </span>
      </fieldset>
      <div className="row trade-form-actions">
        <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn btn-primary btn-sm" disabled={saving || short}>
          {saving ? "Sending..." : "Propose trade"}
        </button>
      </div>
    </form>
  );
}

// After a completed trade: rate the other person once.
function RateForm({ trade, other, onDone }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  const submit = async (e) => {
    e.preventDefault();
    if (!rating) return toast.error("Pick 1 to 5 stars.");
    setSaving(true);
    try {
      await api.post("/reviews", { agreementId: trade._id, rating, comment });
      toast.success(`Thanks. Your rating is now on ${first(other.name)}'s profile.`);
      onDone();
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't save your rating."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="rate-form" onSubmit={submit}>
      <span className="field-label">How was working with {first(other.name)}?</span>
      <StarInput value={rating} onChange={setRating} />
      {rating > 0 && (
        <div className="row rate-row">
          <input className="input input-sm" maxLength={300} value={comment} onChange={(e) => setComment(e.target.value)}
            placeholder="Add a short review (optional)" aria-label="Review" />
          <button className="btn btn-primary btn-sm" disabled={saving}>{saving ? "Saving..." : "Post rating"}</button>
        </div>
      )}
    </form>
  );
}

// The trade box at the top of a conversation.
export default function TradePanel({ chatId, me, other, trade, myReview, completedCount, onChange }) {
  const [composing, setComposing] = useState(false);
  const [confirm, setConfirm] = useState(null); // "complete" | "cancel" | "deliver" | "sendBack"
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  useEffect(() => {
    setComposing(false);
    setConfirm(null);
    setProblem("");
  }, [chatId, trade?._id, trade?.status, trade?.deliveredAt]);

  const act = async (action, success, body) => {
    setBusy(true);
    try {
      await api.post(`/agreement/${trade._id}/${action}`, body);
      toast.success(success);
      setConfirm(null);
      onChange();
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't update the trade."));
    } finally {
      setBusy(false);
    }
  };

  if (composing) {
    return (
      <div className="trade">
        <ProposeForm chatId={chatId} me={me} other={other} onCancel={() => setComposing(false)}
          onDone={() => { setComposing(false); onChange(); }} />
      </div>
    );
  }

  const together = completedCount > 0 ? ` You've completed ${completedCount} trade${completedCount > 1 ? "s" : ""} together.` : "";

  // No open trade: offer to start one.
  if (!trade || trade.status === "completed" || trade.status === "cancelled") {
    const done = trade?.status === "completed";
    const iWasPaid = done && String(trade.payeeId) === String(me._id);
    return (
      <div className={`trade ${done ? "trade-done" : ""}`}>
        {done ? <CheckCircle2 aria-hidden="true" /> : trade ? <XCircle aria-hidden="true" /> : <Handshake aria-hidden="true" />}
        <div className="trade-text">
          <strong>
            {done
              ? iWasPaid
                ? `Trade complete. You earned ${trade.credits} credits.`
                : `Trade complete. You paid ${trade.credits} credits.`
              : trade
              ? "The last trade was cancelled"
              : "Agree on a trade"}
          </strong>
          <span className="muted small">
            {done
              ? `"${trade.description}", finished ${shortDate(trade.completedAt)}.${
                  trade.autoReleased ? " Paid automatically after no reply." : ""
                }${together} Want to work together again?`
              : "Decide who does what and the price. Nothing is charged until you both agree."}
          </span>
        </div>
        <button className="btn btn-primary btn-sm" onClick={() => setComposing(true)}>
          <Plus /> {done ? "New trade" : "Propose a trade"}
        </button>
        {done && !myReview && <RateForm trade={trade} other={other} onDone={onChange} />}
        {done && myReview && (
          <p className="rated small">
            You rated {first(other.name)} <StarRow value={myReview.rating} size={14} />
          </p>
        )}
      </div>
    );
  }

  const iProposed = String(trade.proposedBy) === String(me._id);
  const iPay = String(trade.payerId) === String(me._id);
  const lowBalance = iPay && trade.status === "proposed" && (me.credits ?? 0) < trade.credits;

  if (trade.status === "proposed") {
    return (
      <div className="trade">
        <Clock aria-hidden="true" />
        <div className="trade-text">
          <strong>{iProposed ? `Waiting for ${first(other.name)} to accept` : `${first(other.name)} proposed a trade`}</strong>
          <span className="muted small">
            {summary(trade, me, other)} for <span className="credit-token">{trade.credits} credits</span>.
            {lowBalance && ` You have ${me.credits ?? 0} credits, so you can't accept this yet.`}
          </span>
        </div>
        <div className="row">
          {iProposed ? (
            <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => act("cancel", "Proposal withdrawn.")}>Withdraw</button>
          ) : (
            <>
              <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => act("cancel", "Proposal declined.")}>Decline</button>
              <button className="btn btn-primary btn-sm" disabled={busy || lowBalance}
                onClick={() => act("accept", iPay ? `Trade started. ${trade.credits} credits are held until the work is done.` : "Trade started.")}>
                Accept trade
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  // Active trade
  const delivered = Boolean(trade.deliveredAt);
  const releaseDate = shortDate(trade.autoReleaseAt);
  const name = first(other.name);

  let status;
  if (delivered) {
    status = iPay
      ? `${name} marked it delivered. Pay now, or send it back if something's missing. If you do nothing, ${name} is paid automatically on ${releaseDate}.`
      : `You marked it delivered. You'll be paid when ${name} confirms, or automatically on ${releaseDate}.`;
  } else if (trade.problemNote) {
    status = iPay
      ? `You sent it back: "${trade.problemNote}". Waiting for ${name} to deliver again.`
      : `${name} sent it back: "${trade.problemNote}". Fix it, then mark it delivered again.`;
  } else {
    status = iPay
      ? `Your credits are held until the work is done. ${name} marks it delivered when finished.`
      : "Mark it delivered when you're finished. You're paid when they confirm, or automatically after 7 days.";
  }

  let actions;
  if (confirm === "complete") {
    actions = (
      <div className="row">
        <span className="small">Pay {trade.credits} credits to {name}?</span>
        <button className="btn btn-ghost btn-sm" onClick={() => setConfirm(null)}>Not yet</button>
        <button className="btn btn-credit btn-sm" disabled={busy} onClick={() => act("complete", `Done. ${trade.credits} credits paid to ${name}.`)}>
          Yes, pay
        </button>
      </div>
    );
  } else if (confirm === "cancel") {
    actions = (
      <div className="row">
        <span className="small">Cancel this trade?{iPay ? " Your held credits come back." : ` ${name} gets the held credits back.`}</span>
        <button className="btn btn-ghost btn-sm" onClick={() => setConfirm(null)}>Keep it</button>
        <button className="btn btn-danger btn-sm" disabled={busy} onClick={() => act("cancel", "Trade cancelled.")}>Cancel trade</button>
      </div>
    );
  } else if (confirm === "deliver") {
    actions = (
      <div className="row">
        <span className="small">Is the work finished? {name} has 7 days to pay or send it back.</span>
        <button className="btn btn-ghost btn-sm" onClick={() => setConfirm(null)}>Not yet</button>
        <button className="btn btn-primary btn-sm" disabled={busy}
          onClick={() => act("deliver", `Marked delivered. ${name} has been asked to confirm.`)}>
          Yes, it's delivered
        </button>
      </div>
    );
  } else if (confirm === "sendBack") {
    actions = (
      <form className="row" onSubmit={(e) => {
        e.preventDefault();
        if (problem.trim().length < 3) return toast.error("Say what still needs doing.");
        act("send-back", `Sent back to ${name}. The automatic payment is paused.`, { note: problem.trim() });
      }}>
        <input className="input input-sm" maxLength={300} value={problem} autoFocus aria-label="What still needs doing"
          onChange={(e) => setProblem(e.target.value)} placeholder="What still needs doing?" />
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirm(null)}>Back</button>
        <button className="btn btn-danger btn-sm" disabled={busy}>Send back</button>
      </form>
    );
  } else {
    actions = (
      <div className="row">
        {/* After delivery the payer can't cancel for a refund: they pay or send it back. */}
        {!(iPay && delivered) && <button className="btn btn-ghost btn-sm" onClick={() => setConfirm("cancel")}>Cancel</button>}
        {iPay && delivered && <button className="btn btn-ghost btn-sm" onClick={() => setConfirm("sendBack")}>Send back</button>}
        {!iPay && !delivered && (
          <button className="btn btn-primary btn-sm" onClick={() => setConfirm("deliver")}>
            <PackageCheck /> Mark as delivered
          </button>
        )}
        {iPay && <button className="btn btn-credit btn-sm" onClick={() => setConfirm("complete")}>Mark done &amp; pay</button>}
      </div>
    );
  }

  return (
    <div className="trade trade-active">
      {delivered ? <PackageCheck aria-hidden="true" /> : <Handshake aria-hidden="true" />}
      <div className="trade-text">
        <strong>{delivered ? "Work delivered" : "Trade in progress"}</strong>
        <span className="muted small">
          {summary(trade, me, other)} for <span className="credit-token">{trade.credits} credits</span>. {status}
        </span>
      </div>
      {actions}
    </div>
  );
}
