import React, { useState } from "react";

const COLORS = ["#3347FF", "#12A37A", "#C2410C", "#7C3AED", "#0E7490", "#BE185D", "#4D7C0F", "#B45309"];

const initials = (name = "") =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("") || "?";

const colorFor = (seed = "") => COLORS[[...seed].reduce((sum, c) => sum + c.charCodeAt(0), 0) % COLORS.length];

// Profile photo, or coloured initials when there is no photo (or it fails to load).
export default function Avatar({ name, src, size = 40 }) {
  const [broken, setBroken] = useState(false);
  const showImg = src && !broken && !src.includes("default-avatar");
  return (
    <span
      className="avatar"
      style={{ width: size, height: size, fontSize: size * 0.4, background: showImg ? "#e9ebf3" : colorFor(name) }}
      aria-hidden="true"
    >
      {showImg ? <img src={src} alt="" onError={() => setBroken(true)} /> : initials(name)}
    </span>
  );
}
