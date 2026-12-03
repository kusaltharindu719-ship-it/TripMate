import { useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import TravelerShell from "../components/TravelerShell";
import { apiFetch } from "../services/api";
import { clearPlanner, readPlanner } from "../auth/planner";

export default function CreateTrip() {
  const navigate = useNavigate();
  const [query] = useSearchParams();
  const [draft] = useState(() => readPlanner(query));
  const pending = useRef(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    trip_name: draft.get("destination") ? `Trip to ${draft.get("destination")}` : "",
    start_location: draft.get("origin") || "",
    start_date: draft.get("start") || "",
    end_date: draft.get("end") || "",
    adult_count: Number(draft.get("travelers") || 1),
    child_count: 0,
    budget: "",
    currency: "LKR",
    special_requirements: "",
  });

  const set = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  async function submit(e) {
    e.preventDefault();
    if (pending.current) return;
    setError("");
    if (form.end_date < form.start_date) {
      return setError("End date cannot be before start date.");
    }
    if (!form.trip_name.trim() || !form.start_location.trim()) {
      return setError("Enter a trip name and starting location.");
    }
    const adults = Number(form.adult_count);
    const children = Number(form.child_count);
    const budget = form.budget === "" ? null : Number(form.budget);
    if (!Number.isInteger(adults) || adults < 1 || !Number.isInteger(children) || children < 0 ||
      (budget !== null && (!Number.isFinite(budget) || budget < 0))) {
      return setError("Enter a valid party size and a non-negative budget.");
    }
    pending.current = true;
    setSaving(true);
    try {
      const data = await apiFetch("/traveler/trips", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          start_lat: null,
          start_lng: null,
          adult_count: adults,
          child_count: children,
          budget,
          special_requirements: form.special_requirements || null,
        }),
      });
      if (draft.size) clearPlanner();
      navigate(`/traveler/trips/${data.id}`);
    } catch (e) {
      setError(e.message);
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  return (
    <TravelerShell
      eyebrow="NEW JOURNEY"
      title="Create a trip"
      subtitle="Start with the basics. Add your route and services next."
    >
      <section className="form-card">
        <div className="stepper">
          <span className="active">1</span>
          <i />
          <span>2</span>
          <i />
          <span>3</span>
          <p>Trip basics → Plan route → Add services</p>
        </div>

        {error && <div className="alert alert-error">{error}</div>}
        {draft.size > 0 && <p className="alert alert-info">
          Review the details from your Home planner. Confirm your starting location and choose
          your destination and {draft.get("rooms") ? `${draft.get("rooms")} requested room(s)` : "rooms"} after creating the trip.
        </p>}

        <form className="pro-form" onSubmit={submit}>
          <div className="field full">
            <label>Trip name</label>
            <input
              required
              value={form.trip_name}
              onChange={(e) => set("trip_name", e.target.value)}
              placeholder="Kandy & Ella escape"
            />
          </div>

          <div className="field full">
            <label>Starting location</label>
            <input
              required
              value={form.start_location}
              onChange={(e) => set("start_location", e.target.value)}
              placeholder="Colombo"
            />
          </div>

          <div className="field">
            <label>Start date</label>
            <input
              required
              type="date"
              value={form.start_date}
              onChange={(e) => set("start_date", e.target.value)}
            />
          </div>

          <div className="field">
            <label>End date</label>
            <input
              required
              type="date"
              min={form.start_date || undefined}
              value={form.end_date}
              onChange={(e) => set("end_date", e.target.value)}
            />
          </div>

          <div className="field">
            <label>Adults</label>
            <input
              type="number"
              min="1"
              value={form.adult_count}
              onChange={(e) => set("adult_count", e.target.value)}
            />
          </div>

          <div className="field">
            <label>Children</label>
            <input
              type="number"
              min="0"
              value={form.child_count}
              onChange={(e) => set("child_count", e.target.value)}
            />
          </div>

          <div className="field">
            <label>Budget</label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={form.budget}
              onChange={(e) => set("budget", e.target.value)}
              placeholder="30000"
            />
          </div>

          <div className="field">
            <label>Currency</label>
            <select value={form.currency} onChange={(e) => set("currency", e.target.value)}>
              <option>LKR</option>
              <option>USD</option>
            </select>
          </div>

          <div className="field full">
            <label>
              Special requirements <span>optional</span>
            </label>
            <textarea
              rows="4"
              value={form.special_requirements}
              onChange={(e) => set("special_requirements", e.target.value)}
              placeholder="Accessibility, dietary or travel notes..."
            />
          </div>

          <div className="form-actions full">
            <button type="button" className="btn btn-light" onClick={() => navigate("/traveler")}>
              Cancel
            </button>
            <button className="btn btn-primary" disabled={saving}>
              {saving ? "Creating..." : "Create trip →"}
            </button>
          </div>
        </form>
      </section>
    </TravelerShell>
  );
}
