import { useCallback, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import TravelerShell, { ErrorState, Loader } from "../components/TravelerShell";
import usePageLoad from "../components/usePageLoad";
import { apiFetch } from "../services/api";

const fields = [
  ["interests", "Interests", []],
  ["food_preferences", "Food preferences", []],
  ["dietary_preferences", "Dietary preferences", []],
  ["accommodation_preferences", "Accommodation preferences", {}],
  ["transport_preferences", "Transport preferences", {}],
  ["notes", "Notes", ""],
];

function format(value) {
  return value != null && typeof value === "object" ? JSON.stringify(value, null, 2) : (value ?? "");
}

export default function TripPreferences() {
  const { tripId } = useParams();
  return <PreferencesForm key={tripId} tripId={tripId} />;
}

function PreferencesForm({ tripId }) {
  const navigate = useNavigate();
  const endpoint = `/traveler/trips/${tripId}/preferences`;
  const [stored, setStored] = useState(null);
  const [form, setForm] = useState({});
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const submitting = useRef(false);

  const load = useCallback(async signal => {
    setLoadError("");
    try {
      const data = await apiFetch(endpoint, { signal });
      if (signal.aborted) return;
      const values = Object.fromEntries(fields.map(([name, , fallback]) => [name, data?.[name] ?? fallback]));
      setStored(values);
      setForm(Object.fromEntries(fields.map(([name]) => [name, format(values[name])])));
    } catch (error) {
      if (!signal.aborted) setLoadError(error.message);
    }
  }, [endpoint]);
  const retry = usePageLoad(load);
  const changed = stored ? fields.filter(([name]) => form[name] !== format(stored[name])) : [];

  function toggleInterest(interest) {
    try {
      const values = JSON.parse(form.interests);
      if (!Array.isArray(values)) throw new Error("Expected a list");
      const next = values.includes(interest) ? values.filter(value => value !== interest) : [...values, interest];
      setForm(current => ({ ...current, interests: format(next) }));
      setMessage(null);
    } catch {
      setMessage({ type: "error", text: "Correct the interests JSON list before selecting another interest." });
    }
  }

  async function save(event) {
    event.preventDefault();
    if (!stored || !changed.length || submitting.current) return;
    setMessage(null);
    const payload = {};
    for (const [name, label] of changed) {
      const value = form[name].trim();
      const previous = stored[name];
      if (typeof previous !== "object") {
        payload[name] = name === "notes" && !value ? null : value;
        continue;
      }
      try {
        const parsed = JSON.parse(value);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) !== Array.isArray(previous)) {
          throw new Error("Unexpected preference type");
        }
        payload[name] = parsed;
      } catch {
        const shape = Array.isArray(previous) ? "array" : "object";
        setMessage({ type: "error", text: `${label} must be a valid JSON ${shape}.` });
        return;
      }
    }

    submitting.current = true;
    setSaving(true);
    try {
      const saved = await apiFetch(endpoint, { method: "PUT", body: JSON.stringify(payload) });
      const next = Object.fromEntries(fields.map(([name]) => [
        name, Object.hasOwn(saved ?? {}, name) ? saved[name] : (Object.hasOwn(payload, name) ? payload[name] : stored[name]),
      ]));
      setStored(next);
      setForm(Object.fromEntries(fields.map(([name]) => [name, format(next[name])])));
      setMessage({ type: "success", text: "Preferences saved successfully." });
    } catch (error) {
      setMessage({ type: "error", text: error.message });
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  }

  return (
    <TravelerShell
      eyebrow="PERSONALIZATION"
      title="Trip preferences"
      subtitle="Help TripMate understand the experience you want."
      actions={<button className="btn btn-light" onClick={() => navigate(`/traveler/trips/${tripId}`)}>← Back to trip</button>}
    >
      {loadError && <ErrorState message={loadError} onRetry={retry} />}
      {!stored && !loadError && <Loader />}
      {stored && (
        <section className="form-card">
          {message && <div role={message.type === "error" ? "alert" : "status"} className={`alert alert-${message.type}`}>{message.text}</div>}
          <form className="pro-form" onSubmit={save}>
            {Array.isArray(stored.interests) && <div className="field full">
              <span>Popular interests</span>
              <div className="tw-controls">
                {["Hiking", "Nature", "Wildlife", "Culture", "Beaches", "Photography"].map(interest =>
                  <button key={interest} type="button" className="btn btn-light" disabled={saving}
                    onClick={() => toggleInterest(interest.toLowerCase())}>{interest}</button>)}
              </div>
            </div>}
            {fields.map(([name, label]) => {
              const structured = stored[name] !== null && typeof stored[name] === "object";
              const props = {
                id: name,
                value: form[name],
                disabled: saving,
                onChange: event => setForm(current => ({ ...current, [name]: event.target.value })),
              };
              return <div className="field full" key={name}>
                <label htmlFor={name}>{label}</label>
                {structured || name === "notes" ? <textarea {...props} rows={name === "notes" ? 5 : 3} /> : <input {...props} />}
                {structured && <small>{Array.isArray(stored[name]) ? 'JSON list, for example ["hiking"].' : 'JSON object, for example {"style":"boutique"}.'}</small>}
              </div>;
            })}
            <div className="form-actions full">
              <button className="btn btn-primary" disabled={saving || !changed.length}>
                {saving ? "Saving..." : "Save preferences"}
              </button>
            </div>
          </form>
        </section>
      )}
    </TravelerShell>
  );
}
