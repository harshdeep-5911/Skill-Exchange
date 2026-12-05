import React, { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { LayoutDashboard, Search, Inbox, MessageSquare, Menu, X, ChevronDown, UserRound, LogOut, Coins, IdCard } from "lucide-react";
import { useNotifications } from "../lib/notifications";
import { useAuth } from "../context/AuthContext";
import Avatar from "./Avatar";
import { photoOf } from "../lib/user";
import { LogoMark } from "./Logo";

const LINKS = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/exchange", label: "Find people", icon: Search },
  { to: "/services", label: "Requests", icon: Inbox, count: (n) => n.pendingRequests },
  { to: "/chat", label: "Messages", icon: MessageSquare, count: (n) => n.unreadMessages + n.tradesToAnswer },
];

export default function Navbar() {
  const { isLoggedIn, user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const counts = useNotifications(isLoggedIn);

  // Close menus when the page changes.
  useEffect(() => {
    setMobileOpen(false);
    setMenuOpen(false);
  }, [location.pathname]);

  // Close the account menu when clicking outside it or pressing Escape.
  useEffect(() => {
    if (!menuOpen) return;
    const onClick = (e) => menuRef.current && !menuRef.current.contains(e.target) && setMenuOpen(false);
    const onKey = (e) => e.key === "Escape" && setMenuOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <header className="nav">
      <div className="container nav-inner">
        <Link to="/" className="brand" aria-label="SkillLink home">
          <LogoMark /> SkillLink
        </Link>

        {isLoggedIn && (
          <ul className={`nav-links ${mobileOpen ? "open" : ""}`} id="main-nav">
            {LINKS.map(({ to, label, icon: Icon, count }) => {
              const n = count ? count(counts) : 0;
              return (
                <li key={to}>
                  <NavLink to={to}>
                    <Icon aria-hidden="true" /> {label}
                    {n > 0 && (
                      <span className="nav-badge" aria-label={`${n} new`}>
                        {n > 99 ? "99+" : n}
                      </span>
                    )}
                  </NavLink>
                </li>
              );
            })}
          </ul>
        )}

        <div className="nav-right">
          {isLoggedIn ? (
            <>
              <div className="menu" ref={menuRef}>
                <button
                  className="menu-trigger"
                  onClick={() => setMenuOpen((o) => !o)}
                  aria-expanded={menuOpen}
                  aria-haspopup="menu"
                >
                  <Avatar name={user?.name || "?"} src={photoOf(user)} size={32} />
                  <span className="menu-name">{user?.name?.split(" ")[0] || "Account"}</span>
                  <ChevronDown aria-hidden="true" />
                </button>
                {menuOpen && (
                  <div className="menu-list" role="menu">
                    <div className="menu-meta">
                      <strong>{user?.name}</strong>
                      <span>{user?.email}</span>
                    </div>
                    <Link to="/profile" role="menuitem">
                      <UserRound /> Edit profile
                    </Link>
                    {user?._id && (
                      <Link to={`/people/${user._id}`} role="menuitem">
                        <IdCard /> View my public profile
                      </Link>
                    )}
                    <Link to="/credits" role="menuitem">
                      <Coins /> Credit history
                      <span className="menu-credits credit-token">{user?.credits ?? 0}</span>
                    </Link>
                    <button onClick={handleLogout} role="menuitem">
                      <LogOut /> Log out
                    </button>
                  </div>
                )}
              </div>
              <button
                className="icon-btn nav-burger"
                onClick={() => setMobileOpen((o) => !o)}
                aria-expanded={mobileOpen}
                aria-controls="main-nav"
                aria-label="Menu"
              >
                {mobileOpen ? <X /> : <Menu />}
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-ghost">
                Log in
              </Link>
              <Link to="/signup" className="btn btn-primary">
                Sign up
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
