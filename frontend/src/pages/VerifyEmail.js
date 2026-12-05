import React, { useEffect, useRef, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { AlertCircle, MailCheck } from "lucide-react";
import AuthLayout from "../components/AuthLayout";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../components/Toast";
import { api, errorMessage } from "../lib/api";

const LENGTH = 6;
const RESEND_SECONDS = 60;

export default function VerifyEmail() {
  const location = useLocation();
  const email = location.state?.email || new URLSearchParams(location.search).get("email") || "";
  const [digits, setDigits] = useState(Array(LENGTH).fill(""));
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  // Right after signup a code was just sent, so start the resend timer.
  const [cooldown, setCooldown] = useState(location.state?.justSignedUp ? RESEND_SECONDS : 0);
  const inputs = useRef([]);
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  // Put the cursor in the first box on load and after a wrong code
  // (the boxes are disabled while checking, so focus has to wait until that ends).
  useEffect(() => {
    if (!submitting && digits.every((d) => !d)) inputs.current[0]?.focus();
  }, [submitting]);

  if (!email) return <Navigate to="/signup" replace />;

  const submit = async (code) => {
    setSubmitting(true);
    setError("");
    try {
      const { data } = await api.post("/auth/verify-email", { email, otp: code });
      login(data.token, data.user);
      toast.success("Email confirmed. Now set up your profile so people can find you.");
      navigate("/profile", { replace: true });
    } catch (err) {
      setError(errorMessage(err, "Couldn't verify the code."));
      setDigits(Array(LENGTH).fill(""));
    } finally {
      setSubmitting(false);
    }
  };

  const setAt = (index, value) => {
    const next = [...digits];
    next[index] = value;
    setDigits(next);
    setError("");
    if (next.every(Boolean)) submit(next.join(""));
  };

  const onChange = (index, e) => {
    const value = e.target.value.replace(/\D/g, "");
    if (!value) return setAt(index, "");
    if (value.length > 1) return fillFrom(index, value);
    setAt(index, value);
    if (index < LENGTH - 1) inputs.current[index + 1]?.focus();
  };

  // Handles pasting the whole code (or autofill) into any box.
  const fillFrom = (start, text) => {
    const next = [...digits];
    text
      .slice(0, LENGTH - start)
      .split("")
      .forEach((d, i) => (next[start + i] = d));
    setDigits(next);
    setError("");
    inputs.current[Math.min(start + text.length, LENGTH - 1)]?.focus();
    if (next.every(Boolean)) submit(next.join(""));
  };

  const onKeyDown = (index, e) => {
    if (e.key === "Backspace" && !digits[index] && index > 0) inputs.current[index - 1]?.focus();
    if (e.key === "ArrowLeft" && index > 0) inputs.current[index - 1]?.focus();
    if (e.key === "ArrowRight" && index < LENGTH - 1) inputs.current[index + 1]?.focus();
  };

  const onPaste = (index, e) => {
    const text = e.clipboardData.getData("text").replace(/\D/g, "");
    if (text) {
      e.preventDefault();
      fillFrom(index, text);
    }
  };

  const resend = async () => {
    try {
      const { data } = await api.post("/auth/resend-otp", { email });
      toast.success(data.emailSent ? `New code sent to ${email}.` : "New code created. It's printed in the backend terminal.");
      setCooldown(RESEND_SECONDS);
      setDigits(Array(LENGTH).fill(""));
      inputs.current[0]?.focus();
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't send a new code."));
    }
  };

  return (
    <AuthLayout
      title="Check your email"
      subtitle={
        <>
          {location.state?.fromLogin ? "Your email isn't confirmed yet. " : ""}
          Enter the 6-digit code we sent to <strong className="nowrap">{email}</strong>.
        </>
      }
    >
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          if (digits.every(Boolean)) submit(digits.join(""));
        }}
      >
        <div className="verify-icon" aria-hidden="true">
          <MailCheck />
        </div>
        <fieldset className="otp" disabled={submitting}>
          <legend className="sr-only">Verification code</legend>
          {digits.map((d, i) => (
            <input
              key={i}
              ref={(el) => (inputs.current[i] = el)}
              value={d}
              inputMode="numeric"
              autoComplete={i === 0 ? "one-time-code" : "off"}
              maxLength={LENGTH}
              aria-label={`Digit ${i + 1}`}
              onChange={(e) => onChange(i, e)}
              onKeyDown={(e) => onKeyDown(i, e)}
              onPaste={(e) => onPaste(i, e)}
            />
          ))}
        </fieldset>
        {error && (
          <div className="form-alert" role="alert">
            <AlertCircle aria-hidden="true" /> {error}
          </div>
        )}
        <button className="btn btn-primary btn-lg btn-block" type="submit" disabled={submitting || !digits.every(Boolean)}>
          {submitting ? <span className="spinner" aria-hidden="true" /> : null}
          {submitting ? "Checking..." : "Confirm email"}
        </button>
        <p className="auth-switch">
          Didn't get it? Check spam, or{" "}
          {cooldown > 0 ? (
            <span className="muted">send a new code in {cooldown}s</span>
          ) : (
            <button type="button" className="link-btn" onClick={resend}>
              send a new code
            </button>
          )}
          .
        </p>
        <p className="auth-switch">
          Wrong email? <Link to="/signup">Sign up again</Link>
        </p>
      </form>
    </AuthLayout>
  );
}
