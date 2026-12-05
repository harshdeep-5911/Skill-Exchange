import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertCircle, Check, Circle, Mail } from "lucide-react";
import AuthLayout from "../components/AuthLayout";
import PasswordInput from "../components/PasswordInput";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../components/Toast";
import { api, errorMessage } from "../lib/api";
import { isValidEmail, PASSWORD_RULES, passwordValid } from "../lib/validation";

// Two steps: 1) enter email -> we email a code, 2) code + new password.
export default function ForgotPassword() {
  const [step, setStep] = useState("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const requestCode = async (e) => {
    e?.preventDefault();
    if (!isValidEmail(email)) return setError("Enter a valid email address.");
    setBusy(true);
    setError("");
    try {
      const { data } = await api.post("/auth/forgot-password", { email: email.trim().toLowerCase() });
      if (!data.emailSent) toast.info("Email isn't set up on the server yet. The code is printed in the backend terminal.");
      setStep("reset");
    } catch (err) {
      setError(errorMessage(err, "Couldn't send a code."));
    } finally {
      setBusy(false);
    }
  };

  const reset = async (e) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(code.trim())) return setError("Enter the 6-digit code from the email.");
    if (!passwordValid(password)) return setError("Use at least 8 characters with a letter and a number.");
    if (password !== confirm) return setError("Passwords don't match.");
    setBusy(true);
    setError("");
    try {
      const { data } = await api.post("/auth/reset-password", { email: email.trim().toLowerCase(), otp: code.trim(), password });
      login(data.token, data.user);
      toast.success("Password changed. You're logged in.");
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(errorMessage(err, "Couldn't reset your password."));
    } finally {
      setBusy(false);
    }
  };

  const alert = error && (
    <div className="form-alert" role="alert">
      <AlertCircle aria-hidden="true" /> {error}
    </div>
  );

  if (step === "email") {
    return (
      <AuthLayout title="Reset your password" subtitle="Enter your account email and we'll send you a 6-digit code.">
        <form className="stack" onSubmit={requestCode} noValidate>
          {alert}
          <div className="field">
            <label htmlFor="email">Email</label>
            <div className="input-wrap">
              <Mail className="input-icon" aria-hidden="true" />
              <input id="email" type="email" className="input has-icon" autoComplete="email" value={email}
                onChange={(e) => { setEmail(e.target.value); setError(""); }} placeholder="you@example.com" autoFocus />
            </div>
          </div>
          <button className="btn btn-primary btn-lg btn-block" disabled={busy}>
            {busy ? "Sending..." : "Send reset code"}
          </button>
          <p className="auth-switch">Remembered it? <Link to="/login">Log in</Link></p>
        </form>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Choose a new password" subtitle={<>If an account exists for <strong>{email}</strong>, we've emailed it a code.</>}>
      <form className="stack" onSubmit={reset} noValidate>
        {alert}
        <div className="field">
          <label htmlFor="code">6-digit code</label>
          <input id="code" className="input code-input" inputMode="numeric" autoComplete="one-time-code" maxLength={6}
            value={code} onChange={(e) => { setCode(e.target.value.replace(/\D/g, "")); setError(""); }} autoFocus />
        </div>
        <div className="field">
          <label htmlFor="password">New password</label>
          <PasswordInput id="password" autoComplete="new-password" value={password}
            onChange={(e) => { setPassword(e.target.value); setError(""); }} />
          <ul className="rules">
            {PASSWORD_RULES.map((r) => {
              const ok = r.test(password);
              return (
                <li key={r.id} className={ok ? "ok" : ""}>
                  {ok ? <Check aria-hidden="true" /> : <Circle aria-hidden="true" />} {r.label}
                </li>
              );
            })}
          </ul>
        </div>
        <div className="field">
          <label htmlFor="confirm">Confirm new password</label>
          <PasswordInput id="confirm" autoComplete="new-password" value={confirm}
            onChange={(e) => { setConfirm(e.target.value); setError(""); }} invalid={confirm && confirm !== password} />
        </div>
        <button className="btn btn-primary btn-lg btn-block" disabled={busy}>
          {busy ? "Saving..." : "Set new password"}
        </button>
        <p className="auth-switch">
          No code?{" "}
          <button type="button" className="link-btn" onClick={requestCode} disabled={busy}>Send it again</button>
          {" · "}
          <button type="button" className="link-btn" onClick={() => { setStep("email"); setCode(""); }}>Use a different email</button>
        </p>
      </form>
    </AuthLayout>
  );
}
