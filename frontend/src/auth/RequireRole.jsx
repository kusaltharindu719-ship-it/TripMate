import { Navigate, Outlet, useLocation } from "react-router-dom";
import { roleHomes, useSession } from "./session";
import { restoreSession } from "../services/api";

export default function RequireRole({ role }) {
  const session = useSession();
  const location = useLocation();

  if (session.status === "loading") return <main className="auth-route-status" role="status">Checking your session…</main>;
  if (session.status === "unavailable") {
    return <main className="auth-route-status">
      <p role="alert">The sign-in service is temporarily unavailable.</p>
      <button className="btn btn-primary" onClick={() => restoreSession().catch(() => {})}>Try again</button>
    </main>;
  }
  if (!session.user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }}/>;
  const home = Object.hasOwn(roleHomes, session.user.role) ? roleHomes[session.user.role] : "/";
  if (session.user.role !== role) return <Navigate to={home} replace/>;
  return <Outlet/>;
}
