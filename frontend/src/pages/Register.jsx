import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { AuthLayout, AuthNotice, PasswordField } from "../components/AuthFields";
import { rememberPlanner } from "../auth/planner";
import { authRequest } from "../services/api";

const accountRoles = [
  ["traveler", "Traveler"],
  ["accommodation_owner", "Accommodation owner"],
  ["restaurant_owner", "Restaurant owner"],
  ["driver", "Driver"],
];

export default function Register() {
  const location = useLocation();
  const requestedRole = new URLSearchParams(location.search).get("role") ?? location.state?.role;
  const initialRole = accountRoles.some(([role]) => role === requestedRole) ? requestedRole : "traveler";
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { rememberPlanner(location.search); }, [location.search]);

  async function submit(event) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget));
    setError("");
    if (form.password !== form.confirm_password) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const result = await authRequest("register", { ...form, phone: form.phone.trim() || null });
      setEmail(form.email);
      setMessage(result.message);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return <AuthLayout title={message ? "Check your email" : "Create your account"}>
    <AuthNotice error message={error}/>
    <AuthNotice message={message}/>
    {message ? <p className="auth-switch">
      <Link to="/auth/resend" state={{ email }}>Resend verification email</Link>
    </p> : <form className="form-stack" onSubmit={submit}>
      <label>Full name<input name="full_name" autoComplete="name" maxLength={120} required/></label>
      <label>Email address<input name="email" type="email" autoComplete="email" maxLength={254} required/></label>
      <label>Phone number <span className="auth-optional">(optional)</span>
        <input name="phone" type="tel" autoComplete="tel" maxLength={26}/>
      </label>
      <label>Account role
        <select key={initialRole} name="role" defaultValue={initialRole}>
          {accountRoles.map(([role, label]) => <option key={role} value={role}>{label}</option>)}
        </select>
      </label>
      <PasswordField newPassword/>
      <PasswordField name="confirm_password" label="Confirm password" newPassword/>
      <small>Use at least 8 characters.</small>
      <button className="btn btn-primary btn-full" disabled={busy}>{busy ? "Creating account…" : "Create account"}</button>
    </form>}
    <p className="auth-switch">Already registered? <Link to={`/login${location.search}`} state={{ email, from: location.state?.from }}>Sign in</Link></p>
  </AuthLayout>;
}
