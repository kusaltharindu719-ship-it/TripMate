import { useCallback, useMemo, useState } from "react";
import usePageLoad from "../components/usePageLoad";
import { useNavigate, useParams } from "react-router-dom";
import TravelerShell, { EmptyState, Loader } from "../components/TravelerShell";
import { apiFetch } from "../services/api";

export default function TripDestinations() {
  const { tripId } = useParams();
  const navigate = useNavigate();
  const [trip, setTrip] = useState(null);
  const [available, setAvailable] = useState([]);
  const [planned, setPlanned] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [form, setForm] = useState({
    destination_id: "",
    visit_order: 1,
    planned_arrival_date: "",
    planned_departure_date: "",
    notes: "",
  });

  const load = useCallback(async (signal) => {
    setLoading(true);
    try {
      const [t, a, p] = await Promise.all([
        apiFetch(`/traveler/trips/${tripId}`, { signal }),
        apiFetch("/traveler/destinations", { signal }),
        apiFetch(`/traveler/trips/${tripId}/destinations`, { signal }),
      ]);
      if (signal.aborted) return;
      setTrip(t);
      setAvailable(Array.isArray(a) ? a : []);
      setPlanned(Array.isArray(p) ? p : []);
      setForm((x) => ({ ...x, visit_order: (Array.isArray(p) ? p.length : 0) + 1 }));
    } catch (e) {
      if (signal.aborted) return;
      setMsg({ type: "error", text: e.message });
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, [tripId]);

  const reloadDestinations = usePageLoad(load);

  const ids = useMemo(() => new Set(planned.map((p) => p.destination_id)), [planned]);
  const choices = available.filter((d) => !ids.has(d.id));

  async function add(e) {
    e.preventDefault();
    if (
      form.planned_arrival_date &&
      trip &&
      (form.planned_arrival_date < trip.start_date || form.planned_arrival_date > trip.end_date)
    ) {
      return setMsg({
        type: "error",
        text: `Arrival date must be between ${trip.start_date} and ${trip.end_date}.`,
      });
    }
    if (
      form.planned_departure_date &&
      trip &&
      (form.planned_departure_date < trip.start_date || form.planned_departure_date > trip.end_date)
    ) {
      return setMsg({
        type: "error",
        text: `Departure date must be between ${trip.start_date} and ${trip.end_date}.`,
      });
    }
    if (
      form.planned_arrival_date &&
      form.planned_departure_date &&
      form.planned_departure_date < form.planned_arrival_date
    ) {
      return setMsg({ type: "error", text: "Departure date cannot be before arrival date." });
    }

    setSaving(true);
    setMsg({ type: "", text: "" });
    try {
      await apiFetch(`/traveler/trips/${tripId}/destinations`, {
        method: "POST",
        body: JSON.stringify({
          destination_id: Number(form.destination_id),
          visit_order: Number(form.visit_order),
          planned_arrival_date: form.planned_arrival_date || null,
          planned_departure_date: form.planned_departure_date || null,
          notes: form.notes.trim() || null,
        }),
      });
      setMsg({ type: "success", text: "Destination added to your trip." });
      setForm({
        destination_id: "",
        visit_order: planned.length + 2,
        planned_arrival_date: "",
        planned_departure_date: "",
        notes: "",
      });
      await reloadDestinations();
    } catch (e) {
      setMsg({ type: "error", text: e.message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <TravelerShell
      eyebrow="ROUTE BUILDER"
      title="Trip destinations"
      subtitle={trip ? `Plan stops inside ${trip.start_date} → ${trip.end_date}.` : "Build your route."}
      actions={
        <button className="btn btn-light" onClick={() => navigate(`/traveler/trips/${tripId}`)}>
          ← Back to trip
        </button>
      }
    >
      {loading ? (
        <Loader />
      ) : (
        <div className="two-panel-layout">
          <section className="form-card sticky-card">
            <div className="card-heading">
              <div>
                <div className="eyebrow">ADD A STOP</div>
                <h2>Destination details</h2>
              </div>
            </div>
            {msg.text && <div className={`alert alert-${msg.type}`}>{msg.text}</div>}
            <form className="pro-form" onSubmit={add}>
              <div className="field full">
                <label>Destination</label>
                <select
                  required
                  value={form.destination_id}
                  onChange={(e) => setForm({ ...form, destination_id: e.target.value })}
                >
                  <option value="">Choose a place</option>
                  {choices.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                      {d.district ? ` — ${d.district}` : ""}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field full">
                <label>Visit order</label>
                <input
                  type="number"
                  min="1"
                  value={form.visit_order}
                  onChange={(e) => setForm({ ...form, visit_order: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Arrival</label>
                <input
                  type="date"
                  min={trip?.start_date}
                  max={trip?.end_date}
                  value={form.planned_arrival_date}
                  onChange={(e) => setForm({ ...form, planned_arrival_date: e.target.value })}
                />
              </div>
              <div className="field">
                <label>Departure</label>
                <input
                  type="date"
                  min={trip?.start_date}
                  max={trip?.end_date}
                  value={form.planned_departure_date}
                  onChange={(e) => setForm({ ...form, planned_departure_date: e.target.value })}
                />
              </div>
              <div className="field full">
                <label>Notes</label>
                <textarea
                  rows="3"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                />
              </div>
              <div className="form-actions full">
                <button className="btn btn-primary btn-full" disabled={saving}>
                  {saving ? "Adding..." : "Add destination +"}
                </button>
              </div>
            </form>
          </section>

          <section className="content-card">
            <div className="card-heading">
              <div>
                <div className="eyebrow">YOUR ROUTE</div>
                <h2>{planned.length} planned stops</h2>
              </div>
            </div>
            {planned.length === 0 ? (
              <EmptyState
                title="Your route is empty"
                text="Choose a destination to start building the journey."
              />
            ) : (
              <div className="route-timeline route-large">
                {planned.map((item, i) => (
                  <div className="timeline-item" key={item.id}>
                    <span>{i + 1}</span>
                    <div>
                      <h3>{item.destinations?.name || "Destination"}</h3>
                      <p>
                        {[item.destinations?.district, item.destinations?.province]
                          .filter(Boolean)
                          .join(", ")}
                      </p>
                      {item.notes && <em>{item.notes}</em>}
                    </div>
                    <small>
                      {item.planned_arrival_date || "Flexible"}
                      {item.planned_departure_date ? ` → ${item.planned_departure_date}` : ""}
                    </small>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </TravelerShell>
  );
}
