import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AuthLayout, AuthNotice, PasswordField } from "../components/AuthFields";
import { authRequest } from "../services/api";

export function EmailAction({ recovery = false }) {
  const location = useLocation();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [nextAttempt, setNextAttempt] = useState(0);

  async function submit(event) {
    event.preventDefault();
    if (Date.now() < nextAttempt) {
      setError("Wait a minute before requesting another email.");
      return;
    }
    const email = new FormData(event.currentTarget).get("email");
    setBusy(true);
    setError("");
    try {
      const result = await authRequest(recovery ? "forgot-password" : "resend-verification", { email });
      setMessage(result.message);
      setNextAttempt(Date.now() + 60_000);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return <AuthLayout title={recovery ? "Reset your password" : "Resend verification email"}>
    <AuthNotice message={message}/>
    <AuthNotice error message={error}/>
    <form className="form-stack" onSubmit={submit}>
      <label>Email address<input name="email" type="email" autoComplete="email"
        defaultValue={location.state?.email || ""} required/></label>
      <button className="btn btn-primary btn-full" disabled={busy}>{busy ? "Sending…" : "Send email"}</button>
    </form>
    <p className="auth-switch"><Link to="/login">Back to sign in</Link></p>
  </AuthLayout>;
}

export function EmailCallback({ recovery = false }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [token] = useState(() =>
    new URLSearchParams(location.hash.slice(1)).get("token_hash") ||
    new URLSearchParams(location.search).get("token_hash")
  );
  const [callbackError] = useState(() =>
    new URLSearchParams(location.search).has("error") || new URLSearchParams(location.hash.slice(1)).has("error")
  );
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (location.search || location.hash) {
      navigate(location.pathname, { replace: true });
    }
  }, [location, navigate]);

  async function submit(event) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget));
    setError("");
    if (recovery && form.password !== form.confirm_password) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const result = await authRequest(recovery ? "reset-password" : "verify", { ...form, token_hash: token });
      navigate("/login", { replace: true, state: { message: result.message, resumePlanner: !recovery } });
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return <AuthLayout title={recovery ? "Choose a new password" : "Verify your email"}>
    <AuthNotice error message={error || (callbackError || (!token && recovery)
      ? "This link is invalid or has expired. Request a new email." : "")}/>
    {!token && !recovery && !callbackError && <p>Sign in after confirming your address through the email link.</p>}
    {token && !callbackError && <form className="form-stack" onSubmit={submit}>
      {recovery && <>
        <PasswordField label="New password" newPassword/>
        <PasswordField name="confirm_password" label="Confirm password" newPassword/>
      </>}
      <button className="btn btn-primary btn-full" disabled={busy}>
        {busy ? "Working…" : recovery ? "Save new password" : "Verify email"}
      </button>
    </form>}
    <p className="auth-switch"><Link to={recovery ? "/auth/forgot" : "/auth/resend"}>Request a new email</Link></p>
    <p className="auth-switch"><Link to="/login">Back to sign in</Link></p>
  </AuthLayout>;
}
