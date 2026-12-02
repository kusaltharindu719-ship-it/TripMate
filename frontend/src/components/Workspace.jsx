import { useState } from "react";
import { Link } from "react-router-dom";
import { useLogout, useSession } from "../auth/session";
import "../styles/workspace.css";

export function Workspace({ title, nav, active, onSelect, children }) {
  const { user } = useSession();
  const logout = useLogout();
  const [collapsed, setCollapsed] = useState(false);
  return (
    <div className="workspace-frame" data-collapsed={collapsed}>
      <aside className="workspace-sidebar">
        <Link className="workspace-brand" to="/"><img src="/images/tripmate-logo.svg" alt="" /> TripMate</Link>
        <nav aria-label="Workspace navigation" id="workspace-navigation">
          {nav.map(item => (
            <button key={item} type="button" aria-current={active === item ? "page" : undefined} onClick={() => onSelect(item)}>
              {item}
            </button>
          ))}
        </nav>
      </aside>
      <div className="workspace-content">
        <header className="workspace-toolbar">
          <button type="button" className="workspace-plain" aria-controls="workspace-navigation"
            aria-expanded={!collapsed} onClick={() => setCollapsed(value => !value)}>
            {collapsed ? "Show navigation" : "Hide navigation"}
          </button>
          <span>{user?.full_name || user?.email}</span>
          <button type="button" className="workspace-plain" onClick={logout}>Sign out</button>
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
    <tbody>{rows.map(row => <tr key={row.id}>{columns.map(column => <td key={column.label}>{column.value(row)}</td>)}</tr>)}</tbody>
  </table></div>;
}
