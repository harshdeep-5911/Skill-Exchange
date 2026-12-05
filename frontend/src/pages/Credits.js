import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Gift, ArrowDownLeft, ArrowUpRight, Lock, RotateCcw, Coins } from "lucide-react";
import { api, errorMessage } from "../lib/api";
import Avatar from "../components/Avatar";
import { photoOf } from "../lib/user";

const fullDate = (iso) =>
  new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

// How each kind of entry is described. A "hold" becomes "Paid" once the trade completes.
function describe(item) {
  const who = item.otherUser?.name || "a member";
  switch (item.type) {
    case "starter":
      return { icon: Gift, title: "Welcome credits", sub: "Given when you joined" };
    case "earned":
      return { icon: ArrowDownLeft, title: `Earned from ${who}`, sub: item.note };
    case "refund":
      return { icon: RotateCcw, title: `Refund: trade with ${who} cancelled`, sub: item.note };
    case "hold":
      return item.agreementId?.status === "completed"
        ? { icon: ArrowUpRight, title: `Paid to ${who}`, sub: item.note }
        : item.agreementId?.status === "active"
        ? { icon: Lock, title: `Held for a trade with ${who}`, sub: `${item.note} · paid when you mark it done` }
        : { icon: Lock, title: `Held for a trade with ${who}`, sub: item.note };
    default:
      return { icon: Coins, title: "Credit change", sub: item.note };
  }
}

export default function Credits() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    api.get("/credits/history").then(({ data }) => setData(data)).catch((err) => setError(errorMessage(err)));
  }, []);

  const items = (data?.items || []).filter((i) =>
    filter === "all" ? true : filter === "in" ? i.amount > 0 : i.amount < 0
  );
  const held = (data?.items || [])
    .filter((i) => i.type === "hold" && i.agreementId?.status === "active")
    .reduce((s, i) => s - i.amount, 0);

  return (
    <div className="page container narrow">
      <div className="page-head">
        <div>
          <h1 className="page-title">Credits</h1>
          <p>Every credit you've received, held and paid. Credits only move through trades.</p>
        </div>
        <Link to="/exchange" className="btn btn-secondary">Find a trade</Link>
      </div>

      {error && <div className="form-alert">{error}</div>}

      <section className="stats panel credit-stats" aria-label="Credit summary">
        <div className="stat">
          <span className="stat-label">Available</span>
          <span className="stat-value credit-token-lg">{data ? data.balance : "–"}</span>
        </div>
        <div className="stat">
          <span className="stat-label">Held in active trades</span>
          <span className="stat-value">{data ? held : "–"}</span>
        </div>
        <div className="stat">
          <span className="stat-label">Earned</span>
          <span className="stat-value">{data ? data.earned : "–"}</span>
        </div>
        <div className="stat">
          <span className="stat-label">Spent</span>
          <span className="stat-value">{data ? data.spent : "–"}</span>
        </div>
      </section>

      <div className="row history-head">
        <h2 className="panel-title">History</h2>
        <div className="tabs" role="tablist" aria-label="Filter history">
          {[["all", "All"], ["in", "Money in"], ["out", "Money out"]].map(([key, label]) => (
            <button key={key} role="tab" aria-selected={filter === key} onClick={() => setFilter(key)}>{label}</button>
          ))}
        </div>
      </div>

      {data === null && !error ? (
        <div className="skeleton" style={{ height: 200 }} />
      ) : items.length === 0 ? (
        <div className="empty">
          <Coins aria-hidden="true" />
          <h3>Nothing here yet</h3>
          <p>Complete a trade and it will show up here.</p>
        </div>
      ) : (
        <ul className="panel ledger">
          {items.map((item) => {
            const d = describe(item);
            const Icon = d.icon;
            return (
              <li key={item._id}>
                {item.otherUser ? (
                  <Avatar name={item.otherUser.name} src={photoOf(item.otherUser)} size={40} />
                ) : (
                  <span className="ledger-icon"><Icon aria-hidden="true" /></span>
                )}
                <div className="ledger-main">
                  <strong>{d.title}</strong>
                  <span className="muted small clamp-1">{d.sub}</span>
                </div>
                <div className="ledger-right">
                  <span className={`ledger-amount ${item.amount > 0 ? "plus" : "minus"}`}>
                    {item.amount > 0 ? "+" : "−"}{Math.abs(item.amount)}
                  </span>
                  <span className="muted small">{fullDate(item.createdAt)}</span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
