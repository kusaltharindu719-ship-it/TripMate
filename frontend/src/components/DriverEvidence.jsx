import { useCallback, useState } from "react";
import { apiFetch } from "../services/api";
import usePageLoad from "./usePageLoad";
import { StatusPill, WorkspaceNotice } from "./Workspace";

export default function DriverEvidence({ onChanged }) {
  const [evidence, setEvidence] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const load = useCallback(async signal => {
    try { setEvidence(await apiFetch("/driver/verification/evidence", { signal })); }
    catch (failure) { if (!signal.aborted) setError(failure.message); }
  }, []);
  const reload = usePageLoad(load);

  async function save(event, kind) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    setError("");
    setMessage("");
    setSaving(true);
    try {
      if (kind === "license") await apiFetch("/driver/verification/license", {
        method: "PUT", body: JSON.stringify(Object.fromEntries(values)),
      });
      else {
        const file = values.get("document");
        if (!file.size || file.size > 10 * 1024 * 1024) throw new Error("Choose a file no larger than 10 MB.");
        await apiFetch(`/driver/verification/identity/${values.get("type")}`, {
          method: "POST", body: file, headers: { "Content-Type": file.type || "application/octet-stream" },
        });
      }
      form.reset();
      setMessage(kind === "license" ? "Licence saved." : "Identity document submitted for review.");
      await Promise.all([reload(), onChanged()]);
    } catch (failure) { setError(failure.message); }
    finally { setSaving(false); }
  }

  return <section className="workspace-panel">
    <h2>Driver evidence</h2>
    <p>Approval requires an unexpired driving licence and an approved national identity card or passport. Uploads are private.</p>
    {error && <WorkspaceNotice tone="error">{error}</WorkspaceNotice>}
    {message && <WorkspaceNotice tone="success">{message}</WorkspaceNotice>}
    {!evidence && !error && <WorkspaceNotice>Loading evidence…</WorkspaceNotice>}
    {evidence?.license && <p>Licence expiry <strong>{evidence.license.expiry_date}</strong></p>}
    <div className="workspace-two">
      <form className="workspace-form" onSubmit={event => save(event, "license")}>
        <label>Licence number<input name="license_number" required maxLength={100} /></label>
        <label>Expiry date<input type="date" name="expiry_date" required /></label>
        <button disabled={saving} className="workspace-button">Save licence</button>
      </form>
      <form className="workspace-form" onSubmit={event => save(event, "identity")}>
        <label>Identity document<select name="type"><option value="nic">National identity card</option><option value="passport">Passport</option></select></label>
        <label>Private file<input type="file" name="document" accept="application/pdf,image/jpeg,image/png,image/webp" required /></label>
        <button disabled={saving} className="workspace-button">Upload document</button>
      </form>
    </div>
    <ul className="workspace-records">{evidence?.documents.map(document => (
      <li key={document.id}><strong>{document.document_type === "nic" ? "National identity card" : document.document_type}</strong>
        <StatusPill status={document.verification_status} />{document.review_notes && <p>{document.review_notes}</p>}</li>
    ))}</ul>
  </section>;
}
