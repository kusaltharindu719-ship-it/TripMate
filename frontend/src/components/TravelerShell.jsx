import { Link, NavLink, useParams } from "react-router-dom";
import { useState } from "react";
import { useLogout, useSession } from "../auth/session";
import "../styles/traveler-workspace.css";

export { Badge, EmptyState, ErrorState, Loader } from "./Ui";

const routes = [
  ["/traveler", "Overview", "⌂"],
  ["/traveler#my-trips", "My trips", "▤"],
  ["/traveler/create-trip", "Create trip", "+"],
  ["/traveler/bookings", "Bookings", "▣"],
  ["/traveler/notifications", "Notifications", "◉"],
  ["/traveler/profile", "My profile", "◎"],
];
const tripRoutes = [
  ["destinations", "Destinations"], ["accommodations", "Accommodation"],
  ["restaurants", "Restaurants"], ["transport", "Transport"], ["cart", "Trip cart"],
];

export default function TravelerShell({ children, eyebrow, title, subtitle, actions }) {
  const logout = useLogout();
  const { user } = useSession();
  const { tripId } = useParams();
  const [collapsed, setCollapsed] = useState(false);
  const tripPath = `/traveler/trips/${tripId}`;
  return (
    <div className="app-shell traveler-workspace" data-collapsed={collapsed}>
      <header className="tw-header">
        <Link to="/" className="tw-brand"><img src="/images/tripmate-logo.svg" alt="" />TripMate</Link>
        <button type="button" className="btn btn-light tw-menu" aria-expanded={!collapsed} aria-controls="traveler-menu" onClick={() => setCollapsed(value => !value)}>Menu</button>
        <Link to="/traveler/profile" className="tw-account">{user?.full_name || "My profile"}</Link>
      </header>
      <div className="app-grid">
        <aside className="sidebar" id="traveler-menu">
          <nav aria-label="Traveler workspace" className="sidebar-nav">
            {routes.map(([path, label, icon]) => path.includes("#")
              ? <Link key={path} to={path} className="sidebar-link"><span aria-hidden="true">{icon}</span>{label}</Link>
              : <NavLink key={path} end to={path} className={({ isActive }) => `sidebar-link ${isActive ? "active" : ""}`}><span aria-hidden="true">{icon}</span>{label}</NavLink>)}
            <Link to="/traveler#explore" className="sidebar-link"><span aria-hidden="true">◇</span>Explore destinations</Link>
          </nav>
          {tripId && <nav aria-label="Current trip" className="sidebar-nav tw-trip-nav">
            <NavLink end to={tripPath} className={({ isActive }) => `sidebar-link ${isActive ? "active" : ""}`}>Trip overview</NavLink>
            {tripRoutes.map(([slug, label]) => <NavLink key={slug} to={`${tripPath}/${slug}`} className={({ isActive }) => `sidebar-link ${isActive ? "active" : ""}`}>{label}</NavLink>)}
          </nav>}
          <button className="sidebar-logout" onClick={logout}>Sign out</button>
        </aside>
        <main className="workspace">
          <section className="page-heading">
            <div>
              {tripId && <Link className="tw-breadcrumb" to={tripPath}>My trip</Link>}
              {eyebrow && <div className="eyebrow">{eyebrow}</div>}
              <h1>{title}</h1>{subtitle && <p>{subtitle}</p>}
            </div>
            {actions && <div className="page-actions">{actions}</div>}
          </section>
          {children}
        </main>
      </div>
    </div>
  );
}
