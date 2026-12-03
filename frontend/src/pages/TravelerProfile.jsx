import { useCallback, useRef, useState } from "react";
import { Link } from "react-router-dom";
import TravelerShell, { ErrorState, Loader } from "../components/TravelerShell";
import usePageLoad from "../components/usePageLoad";
import { apiFetch, getCurrentUser } from "../services/api";

const preferenceFields = [
  ["in_app_enabled", "In-app notifications"],
  ["booking_updates", "Booking and cancellation updates"],
  ["driver_bid_updates", "Driver bid updates"],
  ["trip_reminders", "Trip reminders"],
  ["service_reminders", "Service reminders"],
];

export default function TravelerProfile() {
  const [user, setUser] = useState(null);
  const [prefs, setPrefs] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [prefsError, setPrefsError] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const load = useCallback(async signal => {
    setLoadError("");
    setPrefsError("");
    const [profile, settings] = await Promise.allSettled([
      getCurrentUser({ signal }),
      apiFetch("/traveler/notification-preferences", { signal }),
    ]);
    if (signal.aborted) return;
    if (profile.status === "fulfilled") setUser(profile.value.user);
    else setLoadError(profile.reason.message);
    if (settings.status === "fulfilled") setPrefs(settings.value.preferences ?? settings.value);
    else setPrefsError(settings.reason.message);
  }, []);
  const retry = usePageLoad(load);

  async function save(event, settings = false) {
    event.preventDefault();
    if (busy.current) return;
    const form = new FormData(event.currentTarget);
    const body = settings
      ? Object.fromEntries(preferenceFields.map(([key]) => [key, form.has(key)]))
      : { full_name: form.get("name").trim(), phone: form.get("phone").trim() || null };
    busy.current = true;
    setSaving(true);
    setMessage("");
    try {
      const result = await apiFetch(settings ? "/traveler/notification-preferences" : "/traveler/profile", {
        method: "PATCH", body: JSON.stringify(body),
      });
      if (settings) setPrefs(result.preferences ?? result);
      else setUser(result.user);
      setMessage(settings ? "Notification preferences saved." : "Profile saved.");
    } catch (error) {
      setMessage(error.message);
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  return <TravelerShell title="My profile" subtitle="Manage your contact details and trip updates.">
    {message && <p role="status" className="alert">{message}</p>}
    {loadError && <ErrorState message={loadError} onRetry={retry}/>}
    {!user && !loadError && <Loader/>}
    {user && <form className="form-card pro-form" key={JSON.stringify(user)} onSubmit={save}>
      <label>Full name<input name="name" defaultValue={user.full_name ?? ""} required maxLength={120}/></label>
      <label>Email<input value={user.email ?? ""} readOnly/></label>
      <label>Phone<input type="tel" name="phone" defaultValue={user.phone ?? ""} maxLength={26}/></label>
      <div><p>Account role: Traveler</p><Link to="/auth/forgot">Reset password</Link></div>
      <button className="btn btn-primary" disabled={saving}>Save profile</button>
    </form>}
    {prefsError && <ErrorState message={prefsError} onRetry={retry}/>}
    {prefs && <form className="form-card pro-form" key={JSON.stringify(prefs)} onSubmit={event => save(event, true)}>
      <h2 className="full">Notification preferences</h2>
      {preferenceFields.map(([key, label]) => <label key={key}><input type="checkbox" name={key} defaultChecked={prefs[key] === true}/> {label}</label>)}
      <button className="btn btn-primary" disabled={saving}>Save preferences</button>
    </form>}
  </TravelerShell>;
}
