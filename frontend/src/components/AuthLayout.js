import React from "react";
import { BadgeCheck, MessagesSquare, Coins } from "lucide-react";

const POINTS = [
  { icon: BadgeCheck, title: "Real people", text: "Every account confirms its email before it can log in." },
  { icon: MessagesSquare, title: "Agree before you start", text: "Chat, then both sides agree to the trade in writing." },
  { icon: Coins, title: "Paid in credits", text: "Finish work, earn skill credits, spend them on someone else's skills." },
];

// Two-column frame for login, signup and email verification.
export default function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="auth">
      <section className="auth-form-col">
        <div className="auth-card">
          <h1 className="auth-title">{title}</h1>
          {subtitle && <p className="auth-sub">{subtitle}</p>}
          {children}
        </div>
      </section>
      <aside className="auth-aside" aria-label="About SkillLink">
        <div className="auth-aside-inner">
          <p className="auth-aside-quote">Trade what you're good at for what you need.</p>
          <ul>
            {POINTS.map(({ icon: Icon, title, text }) => (
              <li key={title}>
                <Icon aria-hidden="true" />
                <div>
                  <strong>{title}</strong>
                  <span>{text}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  );
}
