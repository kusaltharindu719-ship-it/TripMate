import { Link, NavLink, useLocation } from "react-router-dom";
import { roleHomes, useLogout, useSession } from "../auth/session";

export default function Navbar() {
  const location = useLocation();
  const { user } = useSession();
  const logout = useLogout();
  const home = user && Object.hasOwn(roleHomes, user.role) ? roleHomes[user.role] : "/";
  const loggedIn = Boolean(user);
  const appPage = location.pathname.startsWith("/traveler");

  return (
    <header className={`topbar ${appPage ? "topbar-app" : ""}`}>
      {/* 1. Left: TripMate Logo & Brand */}
      <Link className="brand" to={home}>
        <span className="brand-mark" aria-label="TripMate emblem">
          <svg
            viewBox="0 0 24 24"
            width="22"
            height="22"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="9.5" strokeOpacity="0.4" strokeWidth="1.4" strokeDasharray="2.5 2.5" />
            <polygon
              points="12 3 14.8 9.5 21 12 14.8 14.5 12 21 9.2 14.5 3 12 9.2 9.5"
              fill="currentColor"
              fillOpacity="0.25"
              stroke="currentColor"
              strokeWidth="1.8"
            />
            <circle cx="12" cy="12" r="2" fill="currentColor" />
          </svg>
        </span>
        <span>
          <strong>TripMate</strong>
          <small>Travel Sri Lanka</small>
        </span>
      </Link>

      {/* 2. Center Navigation */}
      {!loggedIn ? (
        <nav className="topbar-center" aria-label="Main navigation">
          <NavLink to="/" end className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}>
            Home
          </NavLink>
          <a href="/#destinations" className="nav-link">
            Destinations
          </a>
          <a href="/#journey-builder" className="nav-link">
            About
          </a>
          <a href="/#discover" className="nav-link">
            Reviews
          </a>
          <a href="/#faq" className="nav-link">
            FAQ
          </a>
        </nav>
      ) : (
        <nav className="topbar-center" aria-label="Workspace navigation">
          <NavLink to={home} end className="nav-link">
            Dashboard
          </NavLink>
          {user.role === "traveler" && <>
            <NavLink to="/traveler/bookings" className="nav-link">
              Bookings
            </NavLink>
            <NavLink to="/traveler/notifications" className="nav-link">
              Updates
            </NavLink>
          </>}
        </nav>
      )}

      {/* 3. Right: Auth / Action Buttons */}
      <div className="topbar-actions">
        {!loggedIn ? (
          <>
            <NavLink to="/login" className="topbar-login-link">
              Login
            </NavLink>
            <NavLink to="/register" className="topbar-cta-btn">
              <span>Get Started</span>
              <span className="btn-circle-arrow" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="7" y1="17" x2="17" y2="7" />
                  <polyline points="7 7 17 7 17 17" />
                </svg>
              </span>
            </NavLink>
          </>
        ) : (
          <button className="btn btn-ghost btn-sm" onClick={logout}>
            Logout
          </button>
        )}
      </div>
    </header>
  );
}
