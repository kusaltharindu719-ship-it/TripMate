import { useCallback, useEffect, useState } from "react";
import usePageLoad from "../components/usePageLoad";
import { Link, useLocation, useNavigate } from "react-router-dom";
import TravelerShell from "../components/TravelerShell";
import { Badge, EmptyState, ErrorState, Loader } from "../components/Ui";
import { apiFetch, getCurrentUser } from "../services/api";

const featuredStatuses = new Set(["planning", "driver_selected", "booked", "confirmed", "in_progress"]);

function featuredTrip(trips) {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Colombo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  return trips
    .filter(trip => featuredStatuses.has(trip.status) && trip.start_date && trip.end_date >= today)
    .sort((a, b) => Number(a.start_date > today) - Number(b.start_date > today)
      || a.start_date.localeCompare(b.start_date)
      || String(a.id).localeCompare(String(b.id)))[0];
}

export default function TravelerDashboard() {
  const navigate = useNavigate();
  const { hash } = useLocation();
  const [user, setUser] = useState(null);
  const [trips, setTrips] = useState([]);
  const [places, setPlaces] = useState([]);
  const [bookingCount, setBookingCount] = useState(null);
  const [unreadCount, setUnreadCount] = useState(null);
  const [statErrors, setStatErrors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadData = useCallback(async (signal) => {
    setLoading(true);
    setError("");

    try {
      const [me, tripData, placeData, bookingData, updateData] =
        await Promise.all([
          getCurrentUser({ signal }),
          apiFetch("/traveler/trips", { signal }),
          apiFetch("/traveler/destinations", { signal }),
          apiFetch("/traveler/bookings", { signal }).catch(error => ({ error: error.message })),
          apiFetch("/traveler/notifications", { signal }).catch(error => ({ error: error.message })),
        ]);

      if (signal.aborted) return;
      if (me?.user?.role !== "traveler") {
        throw new Error("Traveler access required.");
      }

      setUser(me.user);
      setTrips(Array.isArray(tripData) ? tripData : []);
      setPlaces(Array.isArray(placeData) ? placeData : []);
      const bookings = Array.isArray(bookingData?.bookings) ? bookingData.bookings.length : null;
      const unread = Number.isInteger(updateData?.unread_count) ? updateData.unread_count : null;
      setBookingCount(bookings);
      setUnreadCount(unread);
      setStatErrors([
        bookings === null && `Bookings: ${bookingData?.error || "Count unavailable."}`,
        unread === null && `Updates: ${updateData?.error || "Unread count unavailable."}`,
      ].filter(Boolean));
    } catch (err) {
      if (signal.aborted) return;
      setError(err.message);
      if (err.message.includes("session expired")) navigate("/login");
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, [navigate]);

  const reloadDashboard = usePageLoad(loadData);

  const currentTrip = featuredTrip(trips);
  useEffect(() => {
    if (!loading && !error && ["#my-trips", "#explore"].includes(hash)) {
      document.getElementById(hash.slice(1))?.scrollIntoView();
    }
  }, [hash, loading, error]);

  return (
    <TravelerShell
      eyebrow="MY DASHBOARD"
      title={`Hi${user?.full_name ? `, ${user.full_name.split(" ")[0]}` : ""} 👋`}
      subtitle="Continue your trips or start planning something new."
      actions={
        <button className="btn btn-primary" onClick={() => navigate("/traveler/create-trip")}>
          Plan a New Journey
        </button>
      }
    >
      {loading && <Loader />}
      {!loading && error && <ErrorState message={error} onRetry={reloadDashboard} />}

      {!loading && !error && (
        <>
          {!!statErrors.length && <ErrorState message={statErrors.join(" ")} onRetry={reloadDashboard} />}
          <section className="stats-grid">
            <article className="stat-card stat-primary">
              <span className="stat-icon">✈</span>
              <div><small>Trips</small><strong>{trips.length}</strong><p>Saved plans</p></div>
            </article>
            <article className="stat-card">
              <span className="stat-icon">▣</span>
              <div><small>Bookings</small><strong>{bookingCount ?? "Unavailable"}</strong><p>Trip bookings</p></div>
            </article>
            <article className="stat-card">
              <span className="stat-icon">◉</span>
              <div><small>Updates</small><strong>{unreadCount ?? "Unavailable"}</strong><p>Unread messages</p></div>
            </article>
            <article className="stat-card">
              <span className="stat-icon">⌖</span>
              <div><small>Places</small><strong>{places.length}</strong><p>Available places</p></div>
            </article>
          </section>

          {!currentTrip && (
            <section className="trip-banner">
              <div className="trip-banner-photo"><img src="/images/dest-sigiriya.webp" alt=""/></div>
              <div className="trip-banner-info">
                <h2>Make Sri Lanka your next journey.</h2>
                <p>Choose a starting point, then build your route one stop at a time.</p>
                <div className="spotlight-actions">
                  <Link className="btn btn-white" to="/traveler/create-trip">Create a trip</Link>
                  <Link className="btn btn-transparent" to="/traveler#explore">Explore destinations</Link>
                </div>
              </div>
            </section>
          )}

          {currentTrip && (
            <section className="trip-banner">
              <div className="trip-banner-photo">
                <img src="/images/dest-ella.webp" alt="" />
              </div>
              <div className="trip-banner-info">
                <div className="eyebrow light">CONTINUE YOUR TRIP</div>
                <Badge>{currentTrip.status || "planning"}</Badge>
                <h2>{currentTrip.trip_name}</h2>
                <p>{currentTrip.start_location} · {currentTrip.start_date} → {currentTrip.end_date}</p>
                <div className="spotlight-actions">
                  <button className="btn btn-white" onClick={() => navigate(`/traveler/trips/${currentTrip.id}`)}>
                    Open Trip →
                  </button>
                  <button className="btn btn-transparent" onClick={() => navigate(`/traveler/trips/${currentTrip.id}/cart`)}>
                    Trip Cart
                  </button>
                </div>
              </div>
            </section>
          )}

          <section className="content-card" id="my-trips">
            <div className="card-heading">
              <div><div className="eyebrow">MY TRIPS</div><h2>Recent trips</h2></div>
              <button className="text-button" onClick={() => navigate("/traveler/create-trip")}>Create New +</button>
            </div>

            {trips.length === 0 ? (
              <EmptyState
                icon="✈"
                title="No trips yet"
                text="Create your first trip and start adding places."
                action={<button className="btn btn-primary" onClick={() => navigate("/traveler/create-trip")}>Create Trip</button>}
              />
            ) : (
              <div className="trip-list">
                {trips.map((trip) => (
                  <button className="trip-row" key={trip.id} onClick={() => navigate(`/traveler/trips/${trip.id}`)}>
                    <div className="trip-date-box">
                      <small>{(trip.start_date || "").slice(5, 7)}</small>
                      <strong>{(trip.start_date || "").slice(8, 10)}</strong>
                    </div>
                    <div className="trip-main">
                      <div><h3>{trip.trip_name}</h3><p>{trip.start_location} · {trip.start_date} → {trip.end_date}</p></div>
                      <Badge tone={trip.status === "driver_selected" ? "blue" : "green"}>{trip.status || "planning"}</Badge>
                    </div>
                    <span className="trip-arrow">→</span>
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="content-card" id="explore">
            <h2>Explore Sri Lanka</h2>
            {places.length === 0 ? <p>No destinations are currently listed.</p> :
              <div className="service-grid">
                {places.map(place => <article className="service-card" key={place.id}>
                  {place.image_url && <div className="service-image"><img className="tw-gallery-image" src={place.image_url} alt="" loading="lazy"/></div>}
                  <div className="service-body"><h3>{place.name}</h3><p>{[place.district, place.province].filter(Boolean).join(", ")}</p>
                    <Link className="btn btn-light" to={currentTrip ? `/traveler/trips/${currentTrip.id}/destinations` : `/traveler/create-trip?${new URLSearchParams({ destination: place.name })}`}>
                      {currentTrip ? "Open route planner" : "Plan a trip"}
                    </Link>
                  </div>
                </article>)}
              </div>}
          </section>
        </>
      )}
    </TravelerShell>
  );
}
