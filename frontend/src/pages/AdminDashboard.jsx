import { useCallback, useRef, useState } from "react";
import { apiFetch } from "../services/api";
import usePageLoad from "../components/usePageLoad";
import { StatusPill, Workspace, WorkspaceNotice, WorkspaceTable } from "../components/Workspace";
import { displayDate } from "../components/workspaceFormat";

const api = "/admin/verifications";
const scopes = {
  "Accommodations": "accommodation",
  "Restaurants": "restaurant",
  "Drivers": "driver",
};
const nav = ["Review queue", ...Object.keys(scopes), "Vehicles", "Audit history"];

export default function AdminDashboard() {
  const [active, setActive] = useState(nav[0]);
  const [status, setStatus] = useState("pending");
  const [rows, setRows] = useState(null);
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
  const documentKind = vehicle ? "vehicle-documents" : "driver-documents";

  const load = useCallback(async signal => {
    const query = status ? `?status=${status}` : "";
    try {
      const data = await apiFetch(`${api}/${audit ? "audit" : (vehicle ? "vehicles" : "providers") + query}`, { signal });
      setRows(scopes[active] ? data.filter(row => row.provider_type === scopes[active]) : data);
    } catch (failure) { if (!signal.aborted) setError(failure.message); }
  }, [active, audit, status, vehicle]);
  const reload = usePageLoad(load);

  function changeView(page, filter = status) {
    if (page === active && filter === status) return;
    setError(""); setSuccess(""); setRows(null); setActive(page); setStatus(filter);
  }

  async function loadDocuments(row) {
    if (!vehicle && row.provider_type !== "driver") return;
    const query = vehicle ? `vehicle_id=${row.vehicle_id}` : `driver_id=${row.user_id}`;
    try { setDocuments(await apiFetch(`${api}/${documentKind}?${query}`)); }
    catch (failure) { setDialogError(failure.message); }
  }

  function open(row) {
    setSelected(row); setDocuments(null); setDialogError(""); setConfirmed(false); setNotes(""); setDecision("approved");
    setPreview(null);
    dialog.current.showModal();
    loadDocuments(row);
  }

  async function viewDocument(id) {
    setDialogError("");
    setPreview(null);
    try {
      const data = await apiFetch(`${api}/${documentKind}/${id}/preview`);
      setPreview({ id, url: data.url });
    } catch (failure) { setDialogError(failure.message); }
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
      await apiFetch(`${api}/${path}`, { method: "POST", body: JSON.stringify({
        decision: fields.get("decision"), notes: String(fields.get("notes") || "").trim() || null,
      }) });
      setSuccess("Review saved.");
      if (document) { event.target.reset(); await loadDocuments(selected); }
      else dialog.current.close();
      await reload();
    } catch (failure) { setDialogError(failure.message); }
    finally { setBusy(false); }
  }

  return <Workspace title="Administrator" nav={nav} active={active} onSelect={changeView}>
    {error && <WorkspaceNotice tone="error">{error}</WorkspaceNotice>}
    {error && <button type="button" className="workspace-plain" onClick={() => { setError(""); reload(); }}>Retry</button>}
    {success && <WorkspaceNotice tone="success">{success}</WorkspaceNotice>}
    <section className="workspace-panel">
      {!audit && <label className="workspace-filter">Status
        <select value={status} onChange={event => changeView(active, event.target.value)}>
          <option value="">All statuses</option>
          {["pending", "approved", "rejected", "suspended"].map(value => <option key={value}>{value}</option>)}
        </select>
      </label>}
      {!rows && !error && <WorkspaceNotice>Loading {audit ? "audit history" : "applications"}…</WorkspaceNotice>}
      {rows && <WorkspaceTable rows={rows} empty={audit ? "No review history found." : "No matching applications."}
        columns={audit ? [
          { label: "Entity", value: row => row.entity_type },
          { label: "Record", value: row => row.entity_id },
          { label: "Decision", value: row => <StatusPill status={row.new_status} /> },
          { label: "Notes", value: row => row.notes || "—" },
          { label: "Date", value: row => displayDate(row.created_at) },
        ] : [
          { label: "Application", value: row => `#${row.id}` },
          { label: vehicle ? "Vehicle" : "Provider", value: row => vehicle ? row.vehicle_id : row.provider_type },
          { label: "Status", value: row => <StatusPill status={row.status} /> },
          { label: "Submitted", value: row => displayDate(row.submitted_at || row.created_at) },
          { label: "Action", value: row => <button type="button" className="workspace-plain" onClick={() => open(row)}>Review #{row.id}</button> },
        ]} />}
    </section>
    <dialog className="workspace-dialog" ref={dialog} aria-labelledby="application-title">
      <div className="workspace-dialog-head"><h2 id="application-title">Application #{selected?.id}</h2>
        <form method="dialog"><button disabled={busy} className="workspace-plain">Close</button></form></div>
      {dialogError && <WorkspaceNotice tone="error">{dialogError}</WorkspaceNotice>}
      {selected && <>
        <dl className="workspace-details"><dt>Account or vehicle</dt><dd>{selected.user_id || selected.vehicle_id}</dd>
          <dt>Current status</dt><dd><StatusPill status={selected.status} /></dd>
          <dt>Reviewed</dt><dd>{displayDate(selected.reviewed_at)}</dd>
          <dt>Review notes</dt><dd>{selected.review_notes || "—"}</dd></dl>
        {(vehicle || selected.provider_type === "driver") && <section className="workspace-panel">
          <h3>Private evidence</h3>
          {!documents && !dialogError && <WorkspaceNotice>Loading documents…</WorkspaceNotice>}
          {documents?.length === 0 && <WorkspaceNotice>No documents have been submitted.</WorkspaceNotice>}
          {documents?.map(document => <form className="workspace-form workspace-document" key={document.id} onSubmit={event => review(event, document)}>
            <strong>{document.document_type} <StatusPill status={document.verification_status} /></strong>
            <button type="button" className="workspace-plain" onClick={() => viewDocument(document.id)}>Prepare private link</button>
            {preview?.id === document.id && <a href={preview.url} target="_blank" rel="noreferrer">Open private document (expires in 60 seconds)</a>}
            <label>Document decision<select name="decision"><option value="approved">Approve</option><option value="rejected">Reject</option></select></label>
            <label>Document notes<textarea name="notes" maxLength={2000} /></label>
            <label className="workspace-check"><input name="confirmed" type="checkbox" required /> Confirm document decision</label>
            <button disabled={busy} className="workspace-button">Save document review</button>
          </form>)}
        </section>}
        <form className="workspace-form" onSubmit={review}>
          <label>Application decision<select name="decision" value={decision} onChange={event => { setDecision(event.target.value); setConfirmed(false); }}>
            <option value="approved">Approve</option><option value="rejected">Reject</option><option value="suspended">Suspend</option>
          </select></label>
          <label>Review notes<textarea name="notes" value={notes} onChange={event => setNotes(event.target.value)} maxLength={2000} /></label>
          <label className="workspace-check"><input type="checkbox" name="confirmed" required checked={confirmed}
            onChange={event => setConfirmed(event.target.checked)} /> Confirm this application decision</label>
          <button disabled={busy || !confirmed} className="workspace-button">Save application review</button>
        </form>
      </>}
    </dialog>
  </Workspace>;
}
