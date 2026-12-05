import React from "react";

// SkillLink mark: two arrows passing each other, i.e. a two-way trade.
export function LogoMark({ size = 30 }) {
  return (
    <svg className="brand-mark" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="#3347FF" />
      <path d="M9 12.5h12.5l-3.2-3.2M23 19.5H10.5l3.2 3.2" stroke="#fff" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="23.5" cy="12.5" r="2.2" fill="#F5A524" />
    </svg>
  );
}
