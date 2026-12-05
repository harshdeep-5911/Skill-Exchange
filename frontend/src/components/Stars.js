import React, { useState } from "react";
import { Star } from "lucide-react";

// Read-only stars, e.g. ★★★★☆ 4.2 (12)
export function Rating({ avg, count, compact = false }) {
  if (!count) return <span className="rating muted small">No ratings yet</span>;
  return (
    <span className="rating" aria-label={`Rated ${avg} out of 5 from ${count} review${count > 1 ? "s" : ""}`}>
      <Star className="star on" aria-hidden="true" />
      <strong>{Number(avg).toFixed(1)}</strong>
      <span className="muted">({count}{compact ? "" : count > 1 ? " reviews" : " review"})</span>
    </span>
  );
}

export function StarRow({ value, size = 16 }) {
  return (
    <span className="star-row" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} className={`star ${n <= value ? "on" : ""}`} style={{ width: size, height: size }} aria-hidden="true" />
      ))}
    </span>
  );
}

const LABELS = ["", "Poor", "Below expectations", "Good", "Very good", "Excellent"];

// Clickable 1-5 star picker.
export function StarInput({ value, onChange }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <div className="star-input" role="radiogroup" aria-label="Rating" onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} star${n > 1 ? "s" : ""}`}
          onMouseEnter={() => setHover(n)} onClick={() => onChange(n)}>
          <Star className={`star ${n <= shown ? "on" : ""}`} />
        </button>
      ))}
      <span className="small muted">{LABELS[shown]}</span>
    </div>
  );
}
