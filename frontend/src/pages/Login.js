import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AlertCircle, Mail } from "lucide-react";
import AuthLayout from "../components/AuthLayout";
import PasswordInput from "../components/PasswordInput";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../components/Toast";
import { api, errorMessage } from "../lib/api";
import { isValidEmail } from "../lib/validation";

export default function Login() {
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const update = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isValidEmail(form.email)) return setError("Enter a valid email address.");
    if (!form.password) return setError("Enter your password.");

    setSubmitting(true);
    try {
      const { data } = await api.post("/auth/login", { email: form.email.trim().toLowerCase(), password: form.password });
      login(data.token, data.user);
      toast.success(`Welcome back, ${data.user.name?.split(" ")[0] || "there"}.`);
      navigate(location.state?.from || "/dashboard", { replace: true });
    } catch (err) {
      if (err.response?.data?.code === "EMAIL_NOT_VERIFIED") {
        navigate("/verify-email", { state: { email: err.response.data.email, fromLogin: true } });
        return;
      }
      setError(errorMessage(err, "Couldn't log you in."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout title="Log in" subtitle="Welcome back. Pick up where you left off.">
      <form className="stack" onSubmit={handleSubmit} noValidate>
        {error && (
          <div className="form-alert" role="alert">
            <AlertCircle aria-hidden="true" /> {error}
          </div>
        )}
        <div className="field">
          <label htmlFor="email">Email</label>
          <div className="input-wrap">
            <Mail className="input-icon" aria-hidden="true" />
            <input id="email" name="email" type="email" className="input has-icon" autoComplete="email"
              value={form.email} onChange={update} placeholder="you@example.com" />
          </div>
        </div>
        <div className="field">
          <div className="label-row">
            <label htmlFor="password">Password</label>
            <Link to="/forgot-password" className="small">Forgot password?</Link>
          </div>
          <PasswordInput id="password" name="password" autoComplete="current-password" value={form.password} onChange={update} />
        </div>
        <button className="btn btn-primary btn-lg btn-block" type="submit" disabled={submitting}>
          {submitting ? <span className="spinner" aria-hidden="true" /> : null}
          {submitting ? "Logging in..." : "Log in"}
        </button>
        <p className="auth-switch">
          New to SkillLink? <Link to="/signup">Create an account</Link>
        </p>
      </form>
    </AuthLayout>
  );
}
