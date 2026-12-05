// Client-side checks so people get instant feedback. The server checks everything again.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;

export const isValidEmail = (email) => EMAIL_RE.test(String(email).trim());

const COMMON_DOMAINS = ["gmail.com", "yahoo.com", "outlook.com", "hotmail.com", "icloud.com", "yahoo.in", "rediffmail.com", "live.com", "protonmail.com"];

function distance(a, b) {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[a.length][b.length];
}

// "me@gmail.co" -> "me@gmail.com". Returns null when nothing looks off.
export function suggestEmail(email) {
  const [user, domain] = String(email).trim().toLowerCase().split("@");
  if (!user || !domain || COMMON_DOMAINS.includes(domain)) return null;
  let best = null;
  for (const d of COMMON_DOMAINS) {
    const dist = distance(domain, d);
    if (dist > 0 && dist <= 2 && (!best || dist < best.dist)) best = { d, dist };
  }
  return best ? `${user}@${best.d}` : null;
}

export const PASSWORD_RULES = [
  { id: "length", label: "8+ characters", test: (p) => p.length >= 8 },
  { id: "letter", label: "A letter", test: (p) => /[A-Za-z]/.test(p) },
  { id: "number", label: "A number", test: (p) => /\d/.test(p) },
];

export const passwordValid = (p) => PASSWORD_RULES.every((r) => r.test(p));

// 0-4, used for the strength bar.
export function passwordStrength(p) {
  if (!p) return 0;
  let score = PASSWORD_RULES.filter((r) => r.test(p)).length;
  if (p.length >= 12 && /[^A-Za-z0-9]/.test(p) && /[A-Z]/.test(p) && /[a-z]/.test(p)) score += 1;
  return Math.min(4, Math.max(1, score));
}
export const STRENGTH_LABEL = ["", "Weak", "Fair", "Good", "Strong"];
