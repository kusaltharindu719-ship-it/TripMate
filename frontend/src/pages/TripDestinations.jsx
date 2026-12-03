import { useCallback, useRef, useState } from "react";
import usePageLoad from "../components/usePageLoad";
import { useNavigate, useParams } from "react-router-dom";
import TravelerShell, { EmptyState, ErrorState, Loader } from "../components/TravelerShell";
import { apiFetch } from "../services/api";

export default function TripDestinations() {
  const { tripId } = useParams();
  return <DestinationForm key={tripId} tripId={tripId} />;
}

function emptyStop(order) {
  return { destination_id: "", visit_order: order, planned_arrival_date: "", planned_departure_date: "", notes: "" };
}

function nextOrder(stops) {
  return Math.max(0, ...stops.map(stop => Number(stop.visit_order) || 0)) + 1;
}

function DestinationForm({ tripId }) {
  const navigate = useNavigate();
  const [trip, setTrip] = useState(null);
  const [available, setAvailable] = useState([]);
  const [planned, setPlanned] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [form, setForm] = useState(() => emptyStop(1));
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState(null);
  const [loadError, setLoadError] = useState("");
  const submitting = useRef(false);
  const load = useCallback(async (signal) => {
    setLoading(true);
    setLoadError("");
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
      setForm(emptyStop(nextOrder(p)));
    } catch (e) {
      if (signal.aborted) return;
      setLoadError(e.message);
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, [tripId]);

  const reloadDestinations = usePageLoad(load);

  const ids = new Set(planned.map(stop => String(stop.destination_id)));
  const choices = available.filter(destination => !ids.has(String(destination.id)) &&
    (String(destination.id) === String(form.destination_id) ||
      [destination.name, destination.district, destination.province].filter(Boolean).join(" ").toLowerCase().includes(query.trim().toLowerCase())));
  const selectedDestination = available.find(destination => String(destination.id) === String(form.destination_id));

  function edit(stop) {
    setMsg({ type: "", text: "" });
    setEditing(stop);
    setForm({
      destination_id: stop.destination_id,
      visit_order: stop.visit_order,
      planned_arrival_date: stop.planned_arrival_date || "",
      planned_departure_date: stop.planned_departure_date || "",
      notes: stop.notes || "",
    });
  }

  function cancelEdit() {
    setEditing(null);
    setForm(emptyStop(nextOrder(planned)));
    setMsg({ type: "", text: "" });
  }

  async function save(e) {
    e.preventDefault();
    if (loading || loadError || !trip || submitting.current) return;
    const order = Number(form.visit_order);
    if (!Number.isInteger(order) || order < 1 || order > 2147483647) {
      return setMsg({ type: "error", text: "Visit order must be a positive whole number within range." });
    }
    if (planned.some(stop => stop.id !== editing?.id && Number(stop.visit_order) === order)) {
      return setMsg({ type: "error", text: "That visit order is in use. Choose a free position." });
    }
    if (!editing && (!form.destination_id || ids.has(String(form.destination_id)))) {
      return setMsg({ type: "error", text: "Choose a destination that is not already in this route." });
    }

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

    submitting.current = true;
    setSaving(true);
    setMsg({ type: "", text: "" });
    try {
      const endpoint = `/traveler/trips/${tripId}/destinations`;
      const payload = {
        visit_order: order,
        planned_arrival_date: form.planned_arrival_date || null,
        planned_departure_date: form.planned_departure_date || null,
        notes: form.notes.trim() || null,
      };
      if (!editing) payload.destination_id = Number(form.destination_id);
      await apiFetch(editing ? `${endpoint}/${editing.id}` : endpoint, {
        method: editing ? "PATCH" : "POST",
        body: JSON.stringify(payload),
      });
      setEditing(null);
      setMsg({ type: "success", text: editing ? "Destination updated." : "Destination added to your trip." });
      await reloadDestinations();
    } catch (error) {
      setMsg({ type: "error", text: error.message });
    } finally {
      submitting.current = false;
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
      {msg.text && <div role={msg.type === "error" ? "alert" : "status"} className={`alert alert-${msg.type}`}>{msg.text}</div>}
      {loadError ? <ErrorState message={loadError} onRetry={reloadDestinations} /> : loading ? (
        <Loader />
      ) : (
        <div className="two-panel-layout">
          <section className="form-card sticky-card">
            <div className="card-heading">
              <div>
                <div className="eyebrow">{editing ? "EDIT STOP" : "ADD A STOP"}</div>
                <h2>{editing?.destinations?.name || "Destination details"}</h2>
              </div>
            </div>
            <form className="pro-form" onSubmit={save}>
              {!editing && <div className="field full">
                <label htmlFor="route-search">Find a destination</label>
                <input id="route-search" type="search" value={query} onChange={event => setQuery(event.target.value)}/>
                <label htmlFor="route-destination">Destination</label>
                <select id="route-destination" disabled={saving}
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
                {selectedDestination?.image_url && <img className="tw-room-image" src={selectedDestination.image_url} alt="" loading="lazy"/>}
              </div>}
              <div className="field full">
                <label htmlFor="route-order">Visit order</label>
                <input id="route-order" disabled={saving}
                  type="number"
                  min="1"
                  value={form.visit_order}
                  onChange={(e) => setForm({ ...form, visit_order: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="route-arrival">Arrival</label>
                <input id="route-arrival" disabled={saving}
                  type="date"
                  min={trip?.start_date}
                  max={trip?.end_date}
                  value={form.planned_arrival_date}
                  onChange={(e) => setForm({ ...form, planned_arrival_date: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="route-departure">Departure</label>
                <input id="route-departure" disabled={saving}
                  type="date"
                  min={trip?.start_date}
                  max={trip?.end_date}
                  value={form.planned_departure_date}
                  onChange={(e) => setForm({ ...form, planned_departure_date: e.target.value })}
                />
              </div>
              <div className="field full">
                <label htmlFor="route-notes">Notes</label>
                <textarea id="route-notes" disabled={saving}
                  rows="3"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                />
              </div>
              <div className="form-actions full">
                <button className="btn btn-primary btn-full" disabled={saving}>
                  {saving ? "Saving..." : editing ? "Save stop" : "Add destination +"}
                </button>
                {editing && <button type="button" className="btn btn-light" disabled={saving} onClick={cancelEdit}>Cancel edit</button>}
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
                {planned.map(item => (
                  <div className="timeline-item" key={item.id}>
                    <span>{item.visit_order}</span>
                    <div>
                      <h3>{item.destinations?.name || "Destination"}</h3>
                      <p>
                        {[item.destinations?.district, item.destinations?.province]
                          .filter(Boolean)
                          .join(", ")}
                      </p>
                      {item.notes && <em>{item.notes}</em>}
                      <button type="button" className="text-button" disabled={saving} onClick={() => edit(item)}>Edit stop</button>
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
