import { useCallback, useRef, useState } from "react";
import usePageLoad from "../components/usePageLoad";
import { useNavigate, useParams } from "react-router-dom";
import TravelerShell, { Badge, EmptyState, ErrorState, Loader } from "../components/TravelerShell";
import { apiFetch } from "../services/api";

export default function TripTransport() {
  const { tripId } = useParams();
  const navigate = useNavigate();
  const [requests, setRequests] = useState([]);
  const [destinations, setDestinations] = useState([]);
  const [luggage, setLuggage] = useState(0);
  const busy = useRef(false);
  const [active, setActive] = useState(null);
  const [bids, setBids] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [trip, setTrip] = useState(null);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [msg, setMsg] = useState({ type: "", text: "" });

  const load = useCallback(async (signal) => {
    setLoading(true);
    setLoadError("");
    try {
      const [reqData, destData, tripData] = await Promise.all([
        apiFetch("/traveler/transport-requests", { signal }),
        apiFetch(`/traveler/trips/${tripId}/destinations`, { signal }),
        apiFetch(`/traveler/trips/${tripId}`, { signal }),
      ]);
      if (signal.aborted) return;
      setTrip(tripData);
      setRequests(Array.isArray(reqData) ? reqData : []);
      setDestinations(Array.isArray(destData) ? destData : []);
    } catch (e) {
      if (signal.aborted) return;
      setLoadError(e.message);
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, [tripId]);

  const reload = usePageLoad(load);
  const base = "/traveler/transport-requests";

  async function create() {
    if (busy.current || loading || loadError) return;
    if (!Number.isInteger(Number(luggage)) || Number(luggage) < 0) {
      setMsg({ type: "error", text: "Enter a non-negative whole number for luggage." });
      return;
    }
    if (destinations.length === 0) {
      setMsg({
        type: "error",
        text: "Your trip must have at least one destination before creating a transport request.",
      });
      return;
    }

    busy.current = true;
    setCreating(true);
    setMsg({ type: "", text: "" });
    try {
      await apiFetch(`/traveler/trips/${tripId}/transport-requests`, {
        method: "POST",
        body: JSON.stringify({ luggage_count: Number(luggage) }),
      });
      setMsg({ type: "success", text: "Draft transport request created successfully." });
      const reqData = await apiFetch("/traveler/transport-requests");
      setRequests(Array.isArray(reqData) ? reqData : []);
    } catch (e) {
      setMsg({ type: "error", text: e.message });
    } finally {
      busy.current = false;
      setCreating(false);
    }
  }

  async function manage(action, request, event, bid) {
    event?.preventDefault();
    if (busy.current) return;
    const opening = action === "open";
    let payload;
    if (opening) {
      const form = new FormData(event.currentTarget);
      const deadline = new Date(form.get("deadline"));
      if (!Number.isFinite(deadline.getTime()) || deadline <= new Date()) {
        setMsg({ type: "error", text: "Choose a future bidding deadline." });
        return;
      }
      payload = JSON.stringify({
        route_distance_km: Number(form.get("distance")),
        estimated_duration_minutes: Number(form.get("duration")),
        bidding_deadline: deadline.toISOString(),
        luggage_count: request.luggage_count,
      });
    }
    if (bid && !window.confirm(`Accept this bid for ${bid.currency} ${bid.bid_amount}?`)) return;
    busy.current = true;
    setCreating(true);
    setMsg({ type: "", text: "" });
    setActive(request.id);
    if (!bid) setBids(null);
    try {
      if (opening || bid) {
        await apiFetch(`${base}/${request.id}/${opening ? "open" : `accept-bid/${bid.id}`}`, {
          method: "POST", body: payload,
        });
        await reload();
      }
      setBids(await apiFetch(`${base}/${request.id}/bids`));
      if (opening || bid) setMsg({ type: "success", text: opening ? "Request opened for bidding." : "Bid accepted. Review your Trip Cart." });
    } catch (error) {
      setMsg({ type: "error", text: error.message });
    } finally {
      busy.current = false;
      setCreating(false);
    }
  }

  const mine = requests.filter((r) => String(r.trip_id) === String(tripId));

  return (
    <TravelerShell
      eyebrow="TRANSPORT"
      title="Driver requests"
      subtitle="Open your route to approved drivers and compare their bids."
      actions={
        <button className="btn btn-light" onClick={() => navigate(`/traveler/trips/${tripId}`)}>
          ← Back to trip
        </button>
      }
    >
      {msg.text && <div className={`alert alert-${msg.type}`}>{msg.text}</div>}

      {loadError && <ErrorState message={loadError} onRetry={reload} />}
      {!loading && !loadError && destinations.length === 0 && (
        <div className="alert alert-info" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span>Tip: Add destinations to your route before requesting transport.</span>
          <button className="btn btn-dark btn-sm" onClick={() => navigate(`/traveler/trips/${tripId}/destinations`)}>
            Add destinations →
          </button>
        </div>
      )}

      <section className="transport-create">
        <div>
          <div className="eyebrow">NEW REQUEST</div>
          <h2>Need a driver?</h2>
          <p>Create the draft now. Route distance and bidding details can be opened once your journey is finalized.</p>
        </div>
        <p>{trip ? `${(trip.adult_count || 0) + (trip.child_count || 0)} passengers` : ""}{destinations.length ? ` ? ${destinations.map(stop => stop.destinations?.name).filter(Boolean).join(" / ")}` : ""}</p>
        <label>
          Luggage
          <input
            type="number"
            min="0"
            value={luggage}
            onChange={(e) => setLuggage(e.target.value)}
          />
        </label>
        <button className="btn btn-primary" onClick={create} disabled={creating || loading || Boolean(loadError)}>
          {creating ? "Creating..." : "Create request"}
        </button>
      </section>

      <section className="content-card">
        <div className="card-heading">
          <div>
            <div className="eyebrow">THIS TRIP</div>
            <h2>Transport requests</h2>
          </div>
        </div>
        {loading ? (
          <Loader />
        ) : mine.length === 0 ? (
          <EmptyState
            title="No transport request yet"
            text="Create one when this trip needs a driver."
          />
        ) : (
          <div className="trip-list">
            {mine.map((r) => (
              <article className="content-card" key={r.id}>
              <div className="trip-row static">
                <div className="trip-date-box">
                  <small>ID</small>
                  <strong>{r.id}</strong>
                </div>
                <div className="trip-main">
                  <div>
                    <h3>Transport request #{r.id}</h3>
                    <p>
                      {r.luggage_count || 0} luggage · {r.route_distance_km ? `${r.route_distance_km} km` : "Distance pending"}
                    </p>
                  </div>
                  <Badge tone={r.status === "open" ? "blue" : "green"}>
                    {r.status === "open" && new Date(r.bidding_deadline) <= new Date() ? "Bidding closed" : r.status || "draft"}
                  </Badge>
                </div>
              </div>
                {r.bidding_deadline && <p>Bid deadline: {new Date(r.bidding_deadline).toLocaleString()}</p>}
                {r.status === "draft" && <form className="pro-form" onSubmit={event => manage("open", r, event)}>
                  <label>Estimated route distance (km)<input name="distance" type="number" min="0.1" step="0.1" required /></label>
                  <label>Estimated duration (minutes)<input name="duration" type="number" min="1" required /></label>
                  <label>Bidding deadline (local time)<input name="deadline" type="datetime-local" required /></label>
                  <button className="btn btn-primary" disabled={creating}>Open for bids</button>
                </form>}
                {r.status !== "draft" && <button className="btn btn-light" disabled={creating} onClick={() => manage("list", r)}>View bids</button>}
                {r.status === "driver_selected" && <button className="btn btn-primary" onClick={() => navigate(`/traveler/trips/${tripId}/cart`)}>Review cart</button>}
                {active === r.id && bids && <div className="trip-list">
                  {bids.length === 0 && <p>No bids received.</p>}
                  {[...bids].sort((a, b) => a.currency === b.currency ? a.bid_amount - b.bid_amount : a.currency.localeCompare(b.currency)).map(bid =>
                    <div className="trip-row static" key={bid.id}>
                      <div><strong>{bid.currency} {Number(bid.bid_amount).toLocaleString()}</strong>
                        <p>Vehicle #{bid.vehicle_id} - {bid.status}</p>{bid.message && <p>{bid.message}</p>}</div>
                      {r.status === "open" && bid.status === "pending" && new Date(r.bidding_deadline) > new Date() &&
                        <button className="btn btn-primary" disabled={creating} onClick={() => manage("accept", r, null, bid)}>Accept bid</button>}
                    </div>)}
                </div>}
              </article>
            ))}
          </div>
        )}
      </section>
    </TravelerShell>
  );
}
