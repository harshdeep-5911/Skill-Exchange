import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Check, Circle, AlertCircle, Mail, UserRound } from "lucide-react";
import AuthLayout from "../components/AuthLayout";
import PasswordInput from "../components/PasswordInput";
import { useToast } from "../components/Toast";
import { api, errorMessage } from "../lib/api";
import { isValidEmail, PASSWORD_RULES, passwordStrength, passwordValid, STRENGTH_LABEL, suggestEmail } from "../lib/validation";

function validate(form) {
  const errors = {};
  if (form.name.trim().length < 2) errors.name = "Enter your full name.";
  if (!isValidEmail(form.email)) errors.email = "Enter a valid email, like name@example.com.";
  if (!passwordValid(form.password)) errors.password = "Use at least 8 characters with a letter and a number.";
  if (!form.confirm) errors.confirm = "Re-enter your password.";
  else if (form.confirm !== form.password) errors.confirm = "Passwords don't match.";
  return errors;
}

const FieldError = ({ id, children }) =>
  children ? (
    <p className="field-error" id={id}>
      <AlertCircle aria-hidden="true" /> {children}
    </p>
  ) : null;

export default function Signup() {
  const [form, setForm] = useState({ name: "", email: "", password: "", confirm: "" });
  const [touched, setTouched] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState("");
  const navigate = useNavigate();
  const toast = useToast();

  const errors = validate(form);
  const show = (field) => touched[field] && errors[field];
  const suggestion = touched.email && !errors.email ? suggestEmail(form.email) : null;
  const strength = passwordStrength(form.password);

  const update = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setServerError("");
  };
  const blur = (e) => setTouched({ ...touched, [e.target.name]: true });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setTouched({ name: true, email: true, password: true, confirm: true });
    if (Object.keys(errors).length) return;

    setSubmitting(true);
    try {
      const email = form.email.trim().toLowerCase();
      const { data } = await api.post("/auth/signup", { name: form.name.trim(), email, password: form.password });
      if (!data.emailSent) toast.info("Email isn't set up on the server yet. The code is printed in the backend terminal.");
      navigate("/verify-email", { state: { email, justSignedUp: true } });
    } catch (err) {
      setServerError(errorMessage(err, "Couldn't create your account."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout title="Create your account" subtitle="It takes a minute. We'll email you a code to confirm it's really you.">
      <form className="stack" onSubmit={handleSubmit} noValidate>
        {serverError && (
          <div className="form-alert" role="alert">
            <AlertCircle aria-hidden="true" /> {serverError}
          </div>
        )}

        <div className="field">
          <label htmlFor="name">Full name</label>
          <div className="input-wrap">
            <UserRound className="input-icon" aria-hidden="true" />
            <input id="name" name="name" className="input has-icon" autoComplete="name" value={form.name}
              onChange={update} onBlur={blur} aria-invalid={show("name") ? "true" : undefined}
              aria-describedby="name-error" placeholder="Harshdeep Singh" maxLength={60} />
          </div>
          <FieldError id="name-error">{show("name")}</FieldError>
        </div>

        <div className="field">
          <label htmlFor="email">Email</label>
          <div className="input-wrap">
            <Mail className="input-icon" aria-hidden="true" />
            <input id="email" name="email" type="email" className="input has-icon" autoComplete="email" value={form.email}
              onChange={update} onBlur={blur} aria-invalid={show("email") ? "true" : undefined}
              aria-describedby="email-error email-suggest" placeholder="you@example.com" />
          </div>
          <FieldError id="email-error">{show("email")}</FieldError>
          {suggestion && (
            <p className="suggestion" id="email-suggest">
              Did you mean <strong>{suggestion}</strong>?{" "}
              <button type="button" className="link-btn" onClick={() => setForm({ ...form, email: suggestion })}>
                Use this
              </button>
            </p>
          )}
        </div>

        <div className="field">
          <label htmlFor="password">Password</label>
          <PasswordInput id="password" name="password" autoComplete="new-password" value={form.password}
            onChange={update} onBlur={blur} invalid={show("password")} aria-describedby="password-rules" />
          {form.password && (
            <div className="strength" data-level={strength}>
              <div className="strength-bar" aria-hidden="true"><span /><span /><span /><span /></div>
              <span className="field-hint">Strength: {STRENGTH_LABEL[strength]}</span>
            </div>
          )}
          <ul className="rules" id="password-rules">
            {PASSWORD_RULES.map((r) => {
              const ok = r.test(form.password);
              return (
                <li key={r.id} className={ok ? "ok" : ""}>
                  {ok ? <Check aria-hidden="true" /> : <Circle aria-hidden="true" />} {r.label}
                </li>
              );
            })}
          </ul>
        </div>

        <div className="field">
          <label htmlFor="confirm">Confirm password</label>
          <PasswordInput id="confirm" name="confirm" autoComplete="new-password" value={form.confirm}
            onChange={update} onBlur={blur} invalid={show("confirm")} aria-describedby="confirm-error" />
          {form.confirm && form.confirm === form.password && !errors.password ? (
            <p className="field-hint match-ok"><Check aria-hidden="true" /> Passwords match</p>
          ) : (
            <FieldError id="confirm-error">{show("confirm")}</FieldError>
          )}
        </div>

        <button className="btn btn-primary btn-lg btn-block" type="submit" disabled={submitting}>
          {submitting ? <span className="spinner" aria-hidden="true" /> : null}
          {submitting ? "Creating account..." : "Create account"}
        </button>
        <p className="auth-switch">
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </form>
    </AuthLayout>
  );
}
