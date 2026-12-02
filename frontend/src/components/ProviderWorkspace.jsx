import { useCallback, useState } from "react";
import { useSession } from "../auth/session";
import { apiFetch } from "../services/api";
import usePageLoad from "./usePageLoad";
import DriverEvidence from "./DriverEvidence";
import { StatusPill, Workspace, WorkspaceNotice, WorkspaceTable } from "./Workspace";
import { displayDate } from "./workspaceFormat";

const statusCopy = {
  pending: "Your application is waiting for administrator review.",
  approved: "Your account is approved for the available workspace operations.",
  rejected: "Your application was rejected. Review the administrator’s feedback. Self-service resubmission is unavailable.",
  suspended: "Your approval is suspended. Operational actions are unavailable while it is suspended.",
};

export default function ProviderWorkspace({ title, pages, propertyEndpoint, collectionKey, driver = false }) {
  const { user } = useSession();
  const [active, setActive] = useState("Overview");
  const [verification, setVerification] = useState(null);
  const [rows, setRows] = useState(null);
  const [driverInfo, setDriverInfo] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const application = verification?.application;
  const approved = application?.status === "approved";
  const collection = driver ? "Vehicles" : pages[0];

  const load = useCallback(async signal => {
    try { setVerification(await apiFetch("/provider/verification", { signal })); }
    catch (failure) { if (!signal.aborted) setError(failure.message); }
  }, []);
  const reload = usePageLoad(load);

  const loadRecords = useCallback(async signal => {
    try {
      if (active === collection && (approved || driver)) {
        const data = await apiFetch(propertyEndpoint, { signal });
        const listings = collectionKey ? data?.[collectionKey] : data;
        if (!Array.isArray(listings)) throw new Error("The service returned an invalid listing response.");
        setRows(listings);
      }
      if (driver && active === "Overview") {
        const [profile, availability] = await Promise.all([
          apiFetch("/driver/me", { signal }), apiFetch("/driver/availability", { signal }),
        ]);
        setDriverInfo({ profile, ...availability });
      }
    } catch (failure) { if (!signal.aborted) setError(failure.message); }
  }, [active, approved, collection, collectionKey, driver, propertyEndpoint]);
  const reloadRecords = usePageLoad(loadRecords);

  async function mutate(path, method, body, message) {
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const result = await apiFetch(path, { method, body: JSON.stringify(body) });
      setSuccess(message);
      return result;
    } catch (failure) { setError(failure.message); return null; }
    finally { setBusy(false); }
  }

  async function submit(event) {
    event.preventDefault();
    const result = await mutate("/provider/verification", "POST", {}, "Application submitted.");
    if (result) setVerification(result);
  }

  async function changeAvailability() {
    const result = await mutate("/driver/availability", "PATCH", {
      is_accepting_requests: !driverInfo.is_accepting_requests,
    }, "Availability updated.");
    if (result) setDriverInfo(value => ({ ...value, ...result }));
  }

  return <Workspace title={title} nav={["Overview", "Verification", ...pages, "Profile"]} active={active}
    onSelect={item => {
      if (item === active) return;
      setError(""); setSuccess(""); setRows(null); setActive(item);
      reload();
    }}>
    {error && <WorkspaceNotice tone="error">{error}</WorkspaceNotice>}
    {success && <WorkspaceNotice tone="success">{success}</WorkspaceNotice>}
    {(active === "Overview" || active === "Verification") && <section className="workspace-panel">
      <h2>Provider verification</h2>
      {!verification && !error && <WorkspaceNotice>Loading verification status…</WorkspaceNotice>}
      {error && <button type="button" className="workspace-plain" onClick={() => { setError(""); reload(); }}>Refresh verification</button>}
      {verification && <>
        <StatusPill status={application?.status || "not_submitted"} />
        <p>{application ? driver && application.status === "rejected"
          ? "Review the feedback, then correct your licence or identity evidence. The existing driver workflow returns eligible applications to pending."
          : statusCopy[application.status] : "Submit your account for administrator review to open operational features."}</p>
        {application && <p>Submitted {displayDate(application.submitted_at)} · Reviewed {displayDate(application.reviewed_at)}</p>}
        {application?.review_notes && <p className="workspace-review-note">{application.review_notes}</p>}
        {active === "Overview" && <button type="button" className="workspace-plain" onClick={() => setActive("Verification")}>Manage verification</button>}
        {active === "Verification" && !application && <form className="workspace-form" onSubmit={submit}>
          <label className="workspace-check"><input type="checkbox" required checked={confirmed}
            onChange={event => setConfirmed(event.target.checked)} /> Submit my signed-in provider profile for review.</label>
          <button type="submit" className="workspace-button" disabled={busy || !confirmed}>Submit application</button>
        </form>}
        {active === "Verification" && application && !error && <button type="button" className="workspace-plain" onClick={reload}>Refresh status</button>}
      </>}
    </section>}
    {driver && active === "Verification" && <DriverEvidence onChanged={reload} />}
    {driver && active === "Overview" && <section className="workspace-panel">
      <h2>Driving availability</h2>
      {driverInfo ? <>
        <p>{driverInfo.profile.public_name} · {driverInfo.is_accepting_requests ? "Accepting requests" : "Unavailable"}</p>
        {approved && <button type="button" className="workspace-button" onClick={changeAvailability} disabled={busy}>
          {driverInfo.is_accepting_requests ? "Pause requests" : "Accept requests"}
        </button>}
      </> : !error && <WorkspaceNotice>Loading driver profile…</WorkspaceNotice>}
    </section>}
    {active === collection && <section className="workspace-panel">
      <h2>{collection}</h2>
      {error && (approved || driver) && <button type="button" className="workspace-plain"
        onClick={() => { setError(""); reloadRecords(); }}>Retry loading records</button>}
      {!approved && !driver ? <WorkspaceNotice>Complete verification to access this section.</WorkspaceNotice>
        : rows ? <WorkspaceTable empty={`No ${collection.toLowerCase()} found.`} rows={rows} columns={driver ? [
          { label: "Vehicle", value: row => `${row.make} ${row.model}` },
          { label: "Registration", value: row => row.registration_number },
          { label: "Passengers", value: row => row.passenger_capacity },
        ] : [
          { label: "Name", value: row => row.name },
          { label: "Address", value: row => row.address || "—" },
          { label: "Listing", value: row => <StatusPill status={row.is_active ? "active" : "inactive"} /> },
        ]} /> : !error && <WorkspaceNotice>Loading records…</WorkspaceNotice>}
    </section>}
    {active === "Profile" && <section className="workspace-panel"><h2>Account details</h2>
      <dl className="workspace-details"><dt>Name</dt><dd>{user?.full_name || "—"}</dd><dt>Email</dt><dd>{user?.email || "—"}</dd>
        <dt>Phone</dt><dd>{user?.phone || "—"}</dd><dt>Role</dt><dd>{title}</dd></dl>
    </section>}
    {pages.includes(active) && active !== collection && <WorkspaceNotice>
      {approved ? "This workflow is planned for a later development phase." : "Complete provider verification before operational workflows can be enabled."}
    </WorkspaceNotice>}
  </Workspace>;
}
