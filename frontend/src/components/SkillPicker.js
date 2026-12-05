import React, { useState } from "react";
import { Plus, X } from "lucide-react";
import { SKILL_SUGGESTIONS } from "../lib/skills";

// Pick skills from suggestions or type your own. `value` is an array of strings.
export default function SkillPicker({ id, value, onChange, max = 10, variant = "offer", placeholder }) {
  const [text, setText] = useState("");
  const [showAll, setShowAll] = useState(false);

  const add = (skill) => {
    const s = skill.trim().replace(/\s+/g, " ");
    if (!s || value.length >= max) return;
    if (value.some((v) => v.toLowerCase() === s.toLowerCase())) return;
    onChange([...value, s]);
    setText("");
  };
  const remove = (skill) => onChange(value.filter((v) => v !== skill));

  const onKeyDown = (e) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      add(text);
    } else if (e.key === "Backspace" && !text && value.length) {
      remove(value[value.length - 1]);
    }
  };

  // Suggestions narrow down as you type; otherwise show a short list with a "show all" option.
  const q = text.trim().toLowerCase();
  const available = SKILL_SUGGESTIONS.filter(
    (s) => !value.some((v) => v.toLowerCase() === s.toLowerCase()) && (!q || s.toLowerCase().includes(q))
  );
  const suggestions = showAll || q ? available : available.slice(0, 12);

  return (
    <div className="skill-picker">
      {value.length > 0 && (
        <div className="chips">
          {value.map((s) => (
            <span key={s} className={`chip chip-${variant}`}>
              {s}
              <button type="button" className="chip-x" onClick={() => remove(s)} aria-label={`Remove ${s}`}>
                <X />
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="row skill-input-row">
        <input
          id={id}
          className="input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={value.length >= max ? `Up to ${max} skills` : placeholder || "Type a skill and press Enter"}
          disabled={value.length >= max}
          maxLength={40}
        />
        <button type="button" className="btn btn-secondary" onClick={() => add(text)} disabled={!text.trim()}>
          <Plus /> Add
        </button>
      </div>
      {suggestions.length > 0 && value.length < max && (
        <div className="chips suggestions">
          {suggestions.map((s) => (
            <button type="button" key={s} className="chip" onClick={() => add(s)}>
              <Plus /> {s}
            </button>
          ))}
          {!q && available.length > 12 && (
            <button type="button" className="link-btn small" onClick={() => setShowAll((v) => !v)}>
              {showAll ? "Show fewer" : `Show all ${available.length}`}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
