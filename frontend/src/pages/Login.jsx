import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AuthLayout, AuthNotice, PasswordField } from "../components/AuthFields";
import { loginUser } from "../services/api";
import { readPlanner, rememberPlanner } from "../auth/planner";
import { roleHomes } from "../auth/session";

export default function Login() {
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState(location.state?.email || "");
  const [error, setError] = useState("");
  const [unverified, setUnverified] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => { rememberPlanner(location.search); }, [location.search]);

  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError("");
    setUnverified(false);
    setBusy(true);
    try {
      const user = await loginUser(email, form.get("password"));
      const home = Object.hasOwn(roleHomes, user.role) ? roleHomes[user.role] : "/";
      const draft = readPlanner(location.search).toString() ||
        (location.state?.resumePlanner ? rememberPlanner("") : "");
      const from = location.state?.from;
      const requested = home !== "/" && typeof from === "string" &&
        (from === home || from.startsWith(`${home}/`) || from.startsWith(`${home}?`));
      const target = user.role === "traveler" && draft && (!requested || from === "/traveler/create-trip")
        ? `/traveler/create-trip?${draft}`
        : requested ? from : home;
      navigate(target, { replace: true });
    } catch (failure) {
      setError(failure.message);
      setUnverified(failure.code === "email_not_confirmed");
    } finally {
      setBusy(false);
    }
  }

  return <AuthLayout title="Sign in to TripMate" description="Pick up where you left off.">
    <AuthNotice message={location.state?.message}/>
    <AuthNotice error message={error}/>
    <form className="form-stack" onSubmit={submit}>
      <label>Email address
        <input name="email" type="email" autoComplete="username" value={email}
          onChange={event => setEmail(event.target.value)} required/>
      </label>
      <PasswordField/>
      <Link className="auth-inline-link" to="/auth/forgot" state={{ email }}>Forgot your password?</Link>
      <button className="btn btn-primary btn-full" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
    </form>
    <p className="auth-switch">New to TripMate? <Link to={`/register${location.search}`} state={{ from: location.state?.from }}>Create an account</Link></p>
    {unverified && <p className="auth-switch"><Link to="/auth/resend" state={{ email }}>Resend verification email</Link></p>}
  </AuthLayout>;
}
