import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { apiFetch } from "../services/api";
import usePageLoad from "../components/usePageLoad";
import { StatusPill, Workspace, WorkspaceNotice, WorkspaceTable } from "../components/Workspace";
import { displayDate } from "../components/workspaceFormat";
import "../styles/admin-dashboard.css";

const api = "/admin/verifications";
const scopes = { Accommodations: "accommodation", Restaurants: "restaurant", Drivers: "driver" };
const nav = ["Overview", "Review queue", ...Object.keys(scopes), "Vehicles", "Audit history"];
const icons = { Overview: "◫", "Review queue": "◷", Accommodations: "⌂", Restaurants: "♨", Drivers: "↗", Vehicles: "▱", "Audit history": "↺" };

function StatCard({ label, value, note, icon, tone }) {
  return <article className="admin-stat" data-tone={tone}><span className="admin-stat-icon">{icon}</span><div><p>{label}</p><strong>{value ?? "—"}</strong><small>{note}</small></div></article>;
}

function LoadingRows() {
  return <div className="admin-skeletons" aria-label="Loading applications">{[1, 2, 3].map(item => <div className="admin-skeleton" key={item}><i/><span/><span/></div>)}</div>;
}

export default function AdminDashboard() {
  const [active, setActive] = useState(nav[0]);
  const [status, setStatus] = useState("pending");
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState(null);
  const [overview, setOverview] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [selected, setSelected] = useState(null);
  const [documents, setDocuments] = useState(null);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [decision, setDecision] = useState("approved");
  const [confirmed, setConfirmed] = useState(false);
  const [notes, setNotes] = useState("");
  const [dialogError, setDialogError] = useState("");
  const dialog = useRef(null);
  const vehicle = active === "Vehicles";
  const audit = active === "Audit history";
  const isOverview = active === "Overview";
  const documentKind = vehicle ? "vehicle-documents" : "driver-documents";

  const load = useCallback(async signal => {
    if (isOverview) {
      try {
        const [providers, vehicles, history] = await Promise.all([
          apiFetch(`${api}/providers`, { signal }), apiFetch(`${api}/vehicles`, { signal }), apiFetch(`${api}/audit`, { signal }),
        ]);
        if (!signal.aborted) { setOverview({ providers, vehicles, history }); setError(""); }
      } catch (failure) { if (!signal.aborted) setError(failure.message); }
      return;
    }
    const query = status ? `?status=${encodeURIComponent(status)}` : "";
    try {
      const data = await apiFetch(`${api}/${audit ? "audit" : (vehicle ? "vehicles" : "providers") + query}`, { signal });
      setRows(scopes[active] ? data.filter(row => row.provider_type === scopes[active]) : data);
      setError("");
    } catch (failure) { if (!signal.aborted) setError(failure.message); }
  }, [active, audit, isOverview, status, vehicle]);
  const reload = usePageLoad(load);

  function changeView(page, filter = status) {
    if (page === active && filter === status) return;
    setError(""); setSuccess(""); setRows(null); setActive(page); setStatus(filter); setSearch("");
  }

  async function loadDocuments(row) {
    if (!vehicle && row.provider_type !== "driver") return;
    const query = vehicle ? `vehicle_id=${row.vehicle_id}` : `driver_id=${row.user_id}`;
    setDialogError("");
    try { setDocuments(await apiFetch(`${api}/${documentKind}?${query}`)); }
    catch (failure) { setDialogError(failure.message); }
  }

  function open(row) {
    setSelected(row); setDocuments(null); setDialogError(""); setConfirmed(false); setNotes(""); setDecision("approved"); setPreview(null);
    dialog.current.showModal();
    loadDocuments(row);
  }

  async function viewDocument(id) {
    setDialogError(""); setPreview(null);
    try { const data = await apiFetch(`${api}/${documentKind}/${id}/preview`); setPreview({ id, url: data.url }); }
    catch (failure) { setDialogError(failure.message); }
  }

  async function review(event, document) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    if (fields.get("confirmed") !== "on") return;
    setBusy(true); setDialogError(""); setSuccess("");
    const path = document ? `${documentKind}/${document.id}/review` : vehicle
      ? `vehicles/${selected.vehicle_id}/review`
      : `providers/${selected.user_id}/${selected.provider_type}/review`;
    try {
      await apiFetch(`${api}/${path}`, { method: "POST", body: JSON.stringify({ decision: fields.get("decision"), notes: String(fields.get("notes") || "").trim() || null }) });
      setSuccess("Review saved and recorded in audit history.");
      if (document) { event.target.reset(); await loadDocuments(selected); }
      else dialog.current.close();
      await reload();
    } catch (failure) { setDialogError(failure.message); }
    finally { setBusy(false); }
  }

  const visibleRows = useMemo(() => (rows || []).filter(row => {
    const needle = search.trim().toLowerCase();
    if (!needle) return true;
    return [row.id, row.user_id, row.vehicle_id, row.provider_type, row.entity_type, row.entity_id, row.status, row.new_status, row.notes]
      .some(value => String(value || "").toLowerCase().includes(needle));
  }), [rows, search]);
  const pendingProviders = overview?.providers.filter(item => item.status === "pending") || [];
  const pendingVehicles = overview?.vehicles.filter(item => item.status === "pending") || [];
  const recent = overview?.history.slice(0, 5) || [];

  useEffect(() => {
    const onClose = () => { setPreview(null); setSelected(null); };
    const current = dialog.current;
    current?.addEventListener("close", onClose);
    return () => current?.removeEventListener("close", onClose);
  }, []);

  return <Workspace title="TripMate operations" nav={nav} active={active} onSelect={changeView} className="admin-workspace" icons={icons}>
    <div className="admin-content">
      {error && <WorkspaceNotice tone="error">{error}</WorkspaceNotice>}
      {error && <button type="button" className="workspace-plain" onClick={() => { setError(""); reload(); }}>Retry</button>}
      {success && <WorkspaceNotice tone="success">{success}</WorkspaceNotice>}
      {isOverview ? <>
        <section className="admin-hero">
          <div><span className="admin-eyebrow">THE ISLAND IS YOURS TO DISCOVER</span><h2>Good day, admin.</h2><p>Here’s what’s happening across the TripMate community today.</p>
            <button type="button" className="admin-hero-cta" onClick={() => changeView("Review queue", "pending")}>Review applications <span>↗</span></button></div>
          <div className="admin-hero-mark">SRI LANKA <span>06° 55′ N · 79° 51′ E</span></div>
        </section>
        <section className="admin-stats" aria-label="Platform statistics">
          <StatCard label="Pending providers" value={overview ? pendingProviders.length : "—"} note="In provider records returned" icon="◷" tone="orange" />
          <StatCard label="Pending vehicles" value={overview ? pendingVehicles.length : "—"} note="In vehicle records returned" icon="▱" tone="coral" />
          <StatCard label="Approved providers" value={overview ? overview.providers.filter(item => item.status === "approved").length : "—"} note="Among returned provider records" icon="✓" tone="green" />
          <StatCard label="Audit records" value={overview?.history.length ?? "—"} note="Records returned by the audit API" icon="↺" tone="navy" />
        </section>
        <div className="admin-overview-grid">
          <section className="admin-card admin-queue"><div className="admin-section-heading"><div><span className="admin-eyebrow">NEEDS YOUR ATTENTION</span><h2>Verification queue</h2></div><button type="button" className="admin-link" onClick={() => changeView("Review queue", "pending")}>View all <span>→</span></button></div>
            {!overview && !error ? <LoadingRows/> : !overview ? <p className="admin-empty">Queue data is unavailable. Use Retry above.</p> : <div className="admin-queue-list">{[...pendingProviders.slice(0, 4), ...pendingVehicles.slice(0, 2).map(row => ({ ...row, provider_type: "vehicle", id: row.vehicle_id }))].slice(0, 5).map((row, index) => <div className="admin-queue-row" key={`${row.provider_type}-${row.user_id || row.vehicle_id}-${index}`}><span className="admin-avatar">{row.provider_type === "vehicle" ? "▱" : row.provider_type?.[0]?.toUpperCase()}</span><div><strong>{row.provider_type === "vehicle" ? `Vehicle #${row.vehicle_id}` : `${row.provider_type} application`}</strong><small>Submitted {displayDate(row.submitted_at || row.created_at)}</small></div><StatusPill status="pending"/><button type="button" className="admin-row-action" aria-label={`View ${row.provider_type} queue`} onClick={() => { changeView(row.provider_type === "vehicle" ? "Vehicles" : row.provider_type === "driver" ? "Drivers" : row.provider_type === "restaurant" ? "Restaurants" : "Accommodations", "pending"); }}>→</button></div>)}
              {overview && pendingProviders.length + pendingVehicles.length === 0 && <p className="admin-empty">You’re all caught up. No applications need review.</p>}</div>}
          </section>
          <section className="admin-card admin-activity"><div className="admin-section-heading"><div><span className="admin-eyebrow">A CLEAR RECORD</span><h2>Recent activity</h2></div><button type="button" className="admin-link" onClick={() => changeView("Audit history")}>Audit log <span>→</span></button></div>
            {!overview && !error ? <LoadingRows/> : !overview ? <p className="admin-empty">Activity data is unavailable. Use Retry above.</p> : recent.length ? recent.map(entry => <div className="admin-activity-row" key={entry.id}><span className="admin-activity-dot"/><div><strong>{entry.entity_type?.replaceAll("_", " ")}</strong><small>{entry.notes || `Record ${entry.entity_id}`}</small></div><div className="admin-activity-meta"><StatusPill status={entry.new_status}/><small>{displayDate(entry.created_at)}</small></div></div>) : <p className="admin-empty">No review activity yet.</p>}
          </section>
        </div>
      </> : <>
        <div className="admin-page-heading"><div><span className="admin-eyebrow">ADMINISTRATION / {active.toUpperCase()}</span><h2>{active}</h2><p>{audit ? "A complete record of verification decisions." : "Review and manage verification requests across TripMate."}</p></div>
          <div className="admin-heading-count">{rows ? `${visibleRows.length} ${visibleRows.length === 1 ? "record" : "records"}` : "Loading records"}</div>
        </div>
        {!audit && <div className="admin-toolbar-controls"><label className="admin-search"><span aria-hidden="true">⌕</span><input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search by provider, ID or status" aria-label="Search records"/></label>
          <label className="admin-status-filter"><span>Status</span><select value={status} onChange={event => changeView(active, event.target.value)}><option value="">All statuses</option>{["pending", "approved", "rejected", "suspended"].map(value => <option key={value} value={value}>{value[0].toUpperCase() + value.slice(1)}</option>)}</select></label></div>}
        {audit && <div className="admin-toolbar-controls"><label className="admin-search"><span aria-hidden="true">⌕</span><input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search audit history" aria-label="Search audit history"/></label></div>}
        <section className="admin-card admin-table-card">
            {!rows && !error ? <LoadingRows/> : error ? null : <WorkspaceTable rows={visibleRows} empty={audit ? "No review history matches your search." : "No matching applications. Try changing the status filter."} columns={audit ? [
            { label: "Entity", value: row => <span className="admin-entity">{row.entity_type?.replaceAll("_", " ")}</span> },
            { label: "Record", value: row => <span className="admin-mono">{row.entity_id}</span> },
            { label: "Decision", value: row => <StatusPill status={row.new_status}/> },
            { label: "Notes", value: row => row.notes || "—" },
            { label: "Date", value: row => displayDate(row.created_at) },
          ] : [
            { label: "Application", value: row => <span className="admin-mono">#{row.id || row.vehicle_id}</span> },
            { label: vehicle ? "Vehicle" : "Provider type", value: row => vehicle ? `Vehicle #${row.vehicle_id}` : <span className="admin-entity">{row.provider_type}</span> },
            { label: "Status", value: row => <StatusPill status={row.status}/> },
            { label: "Submitted", value: row => displayDate(row.submitted_at || row.created_at) },
            { label: "Review", value: row => <button type="button" className="admin-review-button" onClick={() => open(row)}>Open review <span>↗</span></button> },
          ]}/>}
        </section>
      </>}
    </div>
    <dialog className="workspace-dialog admin-dialog" ref={dialog} aria-labelledby="application-title">
      <div className="workspace-dialog-head"><div><span className="admin-eyebrow">SECURE VERIFICATION</span><h2 id="application-title">Review {vehicle ? `vehicle #${selected?.vehicle_id}` : `${selected?.provider_type || "provider"} application`}</h2></div><form method="dialog"><button disabled={busy} className="workspace-plain" aria-label="Close review">×</button></form></div>
      {dialogError && <WorkspaceNotice tone="error">{dialogError}</WorkspaceNotice>}
      {selected && <>
        <dl className="workspace-details admin-details"><dt>Account or vehicle</dt><dd className="admin-mono">{selected.user_id || selected.vehicle_id}</dd><dt>Current status</dt><dd><StatusPill status={selected.status}/></dd><dt>Submitted</dt><dd>{displayDate(selected.submitted_at || selected.created_at)}</dd><dt>Previously reviewed</dt><dd>{displayDate(selected.reviewed_at)}</dd><dt>Review notes</dt><dd>{selected.review_notes || "—"}</dd></dl>
        {(vehicle || selected.provider_type === "driver") && <section className="admin-evidence"><h3>Private evidence</h3><p>Document previews use short lived, admin-authenticated links.</p>
          {!documents && !dialogError && <WorkspaceNotice>Loading documents…</WorkspaceNotice>}{!documents && dialogError && <button type="button" className="workspace-plain" onClick={() => loadDocuments(selected)}>Retry loading documents</button>}{documents?.length === 0 && <WorkspaceNotice>No documents have been submitted.</WorkspaceNotice>}
          {documents?.map(document => <form className="workspace-form workspace-document" key={document.id} onSubmit={event => review(event, document)}><strong>{document.document_type} <StatusPill status={document.verification_status}/></strong>
            <button type="button" className="workspace-plain" onClick={() => viewDocument(document.id)}>Prepare private link</button>{preview?.id === document.id && <a href={preview.url} target="_blank" rel="noreferrer">Open private document (expires in 60 seconds)</a>}
            <label>Document decision<select name="decision"><option value="approved">Approve</option><option value="rejected">Reject</option></select></label><label>Document notes<textarea name="notes" maxLength={2000}/></label><label className="workspace-check"><input name="confirmed" type="checkbox" required/> Confirm document decision</label><button disabled={busy} className="workspace-button">Save document review</button></form>)}
        </section>}
        <form className="workspace-form admin-review-form" onSubmit={review}><label>Application decision<select name="decision" value={decision} onChange={event => { setDecision(event.target.value); setConfirmed(false); }}><option value="approved">Approve</option><option value="rejected">Reject</option><option value="suspended">Suspend</option></select></label>
          <label>Review notes<textarea name="notes" value={notes} onChange={event => setNotes(event.target.value)} maxLength={2000} placeholder="Add context for the provider and audit record"/></label><label className="workspace-check"><input type="checkbox" name="confirmed" required checked={confirmed} onChange={event => setConfirmed(event.target.checked)}/> Confirm this application decision</label><button disabled={busy || !confirmed} className="workspace-button">{busy ? "Saving review…" : "Save application review"}</button></form>
      </>}
    </dialog>
  </Workspace>;
}
