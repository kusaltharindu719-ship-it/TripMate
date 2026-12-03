import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useLogout, useSession } from "../auth/session";
import "../styles/workspace.css";

export function Workspace({ title, nav, active, onSelect, children, className = "", icons = {} }) {
  const { user } = useSession();
  const logout = useLogout();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const isAdminWorkspace = className.split(/\s+/).includes("admin-workspace");
  const profileLabel = user?.full_name || user?.email || "Administrator";
  const profileInitials = profileLabel.split(/[\s@._-]+/).filter(Boolean).slice(0, 2).map(part => part[0]).join("").toUpperCase();

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const closeOnEscape = event => { if (event.key === "Escape") setMobileOpen(false); };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [mobileOpen]);

  return (
    <div className={`workspace-frame ${className}`} data-collapsed={collapsed} data-mobile-menu-open={isAdminWorkspace && mobileOpen}>
      {isAdminWorkspace && <button type="button" className="admin-drawer-backdrop" aria-label="Close navigation menu" tabIndex={mobileOpen ? 0 : -1} onClick={() => setMobileOpen(false)}/>}
      <aside className="workspace-sidebar" data-mobile-open={mobileOpen} aria-label={isAdminWorkspace ? "Admin menu" : undefined}>
        <Link className="workspace-brand" to="/"><img src="/images/tripmate-logo.svg" alt="" /> TripMate</Link>
        <nav aria-label="Workspace navigation" id="workspace-navigation">
          {nav.map(item => (
            <button key={item} type="button" aria-current={active === item ? "page" : undefined} onClick={() => { onSelect(item); setMobileOpen(false); }}>
              {icons[item] && <span className="workspace-nav-icon" aria-hidden="true">{icons[item]}</span>}{item}
            </button>
          ))}
        </nav>
      </aside>
      <div className="workspace-content">
        <header className="workspace-toolbar">
          {isAdminWorkspace && <button type="button" className="admin-mobile-menu" aria-label="Open navigation menu" aria-controls="workspace-navigation"
            aria-expanded={mobileOpen} onClick={() => setMobileOpen(value => !value)}><span/><span/><span/></button>}
          <button type="button" className={`workspace-plain ${isAdminWorkspace ? "admin-desktop-toggle" : ""}`} aria-controls="workspace-navigation"
            aria-expanded={!collapsed} onClick={() => setCollapsed(value => !value)}>
            {collapsed ? "Show navigation" : "Hide navigation"}
          </button>
          {isAdminWorkspace
            ? <span className="admin-profile" title={profileLabel} aria-label={`Signed in as ${profileLabel}`}><span className="admin-profile-icon" aria-hidden="true">{profileInitials || "A"}</span><span className="admin-profile-label">{profileLabel}</span></span>
            : <span>{profileLabel}</span>}
          <button type="button" className={`workspace-plain ${isAdminWorkspace ? "admin-signout" : ""}`} onClick={logout}>{isAdminWorkspace ? <><span className="admin-signout-full">Sign out</span><span className="admin-signout-short">Exit</span></> : "Sign out"}</button>
        </header>
        <main className="workspace-main">
          <p className="workspace-kicker">{title}</p>
          <h1>{active}</h1>
          {children}
        </main>
      </div>
    </div>
  );
}

export function WorkspaceNotice({ tone = "info", children }) {
  return <p className="workspace-notice" data-tone={tone} role={tone === "error" ? "alert" : "status"}>{children}</p>;
}

export function StatusPill({ status }) {
  return <span className="workspace-status" data-status={status}>{(status || "unknown").replaceAll("_", " ")}</span>;
}

export function WorkspaceTable({ columns, rows, empty = "No records found." }) {
  if (!rows.length) return <WorkspaceNotice>{empty}</WorkspaceNotice>;
  return <div className="workspace-table-scroll"><table className="workspace-table">
    <thead><tr>{columns.map(column => <th key={column.label} scope="col">{column.label}</th>)}</tr></thead>
    <tbody>{rows.map(row => <tr key={row.id ?? row.vehicle_id ?? row.entity_id ?? row.user_id}>{columns.map(column => <td key={column.label} data-label={column.label}>{column.value(row)}</td>)}</tr>)}</tbody>
  </table></div>;
}
