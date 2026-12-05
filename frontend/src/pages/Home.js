import React from "react";
import { Link } from "react-router-dom";
import { ArrowLeftRight } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { LogoMark } from "../components/Logo";
import Avatar from "../components/Avatar";

const STEPS = [
  { title: "List what you offer", text: "Add the skills you can do well and the ones you'd like help with." },
  { title: "Find a fair swap", text: "We highlight people who need your skills and have the ones you want." },
  { title: "Agree in chat", text: "Talk through the details. Both sides confirm before any work starts." },
  { title: "Earn credits", text: "Agree on a price of 25, 50 or 100 credits. When the work is done, they go to the person who did it." },
];

const SAMPLE_SKILLS = ["Logo design", "React", "Video editing", "Copywriting", "Data analysis", "UI/UX", "SEO", "Photography", "Python", "Translation", "Voice over", "Excel"];

// The hero illustration: one real-looking trade between two people.
function TradeTicket() {
  return (
    <div className="ticket" aria-label="Example trade: Aisha designs a logo for Rohan for 50 credits">
      <div className="ticket-head">
        <span className="badge badge-success">Both agreed</span>
        <span className="muted small">Trade #2481</span>
      </div>
      <div className="ticket-side">
        <Avatar name="Aisha Khan" size={44} />
        <div>
          <strong>Aisha Khan</strong>
          <span className="muted small">Brand designer</span>
        </div>
        <span className="chip chip-offer">Logo design</span>
      </div>
      <div className="ticket-swap" aria-hidden="true">
        <span />
        <ArrowLeftRight />
        <span />
      </div>
      <div className="ticket-side">
        <Avatar name="Rohan Mehta" size={44} />
        <div>
          <strong>Rohan Mehta</strong>
          <span className="muted small">Frontend developer</span>
        </div>
        <span className="chip chip-want">Needs a logo</span>
      </div>
      <div className="ticket-foot">
        <span className="muted small">Rohan pays when the logo is delivered</span>
        <span className="credit-token">50 credits</span>
      </div>
    </div>
  );
}

export default function Home() {
  const { isLoggedIn } = useAuth();
  return (
    <div className="home">
      <section className="hero container">
        <div className="hero-copy">
          <h1>Trade skills, not invoices.</h1>
          <p className="hero-lede">
            SkillLink connects freelancers who can help each other. Design a logo for a developer, get your website
            built in return, and keep score with skill credits instead of cash.
          </p>
          <div className="row">
            {isLoggedIn ? (
              <Link to="/exchange" className="btn btn-primary btn-lg">Find people to trade with</Link>
            ) : (
              <>
                <Link to="/signup" className="btn btn-primary btn-lg">Create a free account</Link>
                <Link to="/login" className="btn btn-secondary btn-lg">Log in</Link>
              </>
            )}
          </div>
        </div>
        <TradeTicket />
      </section>

      <section className="container home-section" aria-labelledby="how-title">
        <h2 id="how-title">How a trade works</h2>
        <ol className="steps">
          {STEPS.map((s, i) => (
            <li key={s.title}>
              <span className="step-num" aria-hidden="true">{i + 1}</span>
              <h3>{s.title}</h3>
              <p className="muted">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="container home-section skills-band" aria-labelledby="skills-title">
        <div>
          <h2 id="skills-title">What people trade here</h2>
          <p className="muted">If you can do it well, someone needs it. Add any skill to your profile.</p>
        </div>
        <div className="chips">
          {SAMPLE_SKILLS.map((s) => (
            <span key={s} className="chip">{s}</span>
          ))}
        </div>
      </section>

      <footer className="footer">
        <div className="container footer-inner">
          <span className="brand">
            <LogoMark size={24} /> SkillLink
          </span>
          <nav className="footer-links" aria-label="Footer">
            {isLoggedIn ? (
              <>
                <Link to="/dashboard">Dashboard</Link>
                <Link to="/exchange">Find people</Link>
                <Link to="/profile">Profile</Link>
              </>
            ) : (
              <>
                <Link to="/signup">Sign up</Link>
                <Link to="/login">Log in</Link>
              </>
            )}
          </nav>
          <span className="muted small">© {new Date().getFullYear()} SkillLink</span>
        </div>
      </footer>
    </div>
  );
}
