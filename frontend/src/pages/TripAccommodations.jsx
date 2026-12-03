import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import TravelerShell, { EmptyState, Loader } from "../components/TravelerShell";
import { apiFetch } from "../services/api";

export default function TripAccommodations() {
  const { tripId } = useParams();
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [trip, setTrip] = useState(null);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [selected, setSelected] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [roomsLoading, setRoomsLoading] = useState(false);
  const [adding, setAdding] = useState(false);
  const selection = useRef(0);
  const pending = useRef(false);

  useEffect(() => {
    Promise.all([
      apiFetch("/traveler/accommodations"),
      apiFetch(`/traveler/trips/${tripId}`),
    ])
      .then(([a, t]) => {
        setItems(Array.isArray(a) ? a : []);
        setTrip(t);
      })
      .catch((e) => setMsg({ type: "error", text: e.message }))
      .finally(() => setLoading(false));
  }, [tripId]);

  async function open(a) {
    const request = ++selection.current;
    setSelected(a);
    setRooms([]);
    setRoomsLoading(true);
    setMsg({ type: "", text: "" });
    try {
      const [details, roomList] = await Promise.all([
        apiFetch(`/traveler/accommodations/${a.id}`), apiFetch(`/traveler/accommodations/${a.id}/rooms`),
      ]);
      if (request !== selection.current) return;
      setSelected(details);
      setRooms(roomList);
    } catch (error) {
      if (request === selection.current) setMsg({ type: "error", text: error.message });
    } finally {
      if (request === selection.current) setRoomsLoading(false);
    }
  }

  async function addRoom(event, room) {
    event.preventDefault();
    if (!trip || pending.current) return;
    const form = new FormData(event.currentTarget);
    const checkIn = form.get("checkIn");
    const checkOut = form.get("checkOut");
    const quantity = Number(form.get("quantity"));
    if (!checkIn || !checkOut || checkIn < trip.start_date || checkOut > trip.end_date || checkIn >= checkOut ||
      !Number.isInteger(quantity) || quantity < 1) {
      setMsg({ type: "error", text: "Choose at least one night within your trip and a valid room quantity." });
      return;
    }
    pending.current = true;
    setAdding(true);
    try {
      const av = await apiFetch(
        `/traveler/rooms/${room.id}/availability?check_in=${checkIn}&check_out=${checkOut}&rooms_requested=${quantity}`
      );
      if (!av.available) {
        throw new Error("This room is not available for the selected dates.");
      }
      await apiFetch(`/traveler/trips/${tripId}/cart/rooms`, {
        method: "POST",
        body: JSON.stringify({
          room_type_id: room.id,
          check_in_date: checkIn,
          check_out_date: checkOut,
          rooms_requested: quantity,
          adult_count: trip.adult_count || 1,
          child_count: trip.child_count || 0,
          accommodation_meal_plan_id: Number(form.get("mealPlan")) || null,
          notes: null,
        }),
      });
      setMsg({
        type: "success",
        text: `${room.name} added to the trip cart.`,
      });
    } catch (e) {
      setMsg({ type: "error", text: e.message });
    } finally {
      pending.current = false;
      setAdding(false);
    }
  }

  const filtered = items.filter((a) =>
    `${a.name} ${a.address || ""}`.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <TravelerShell
      eyebrow="STAYS"
      title="Find accommodation"
      subtitle="Browse active properties and available room types."
      actions={
        <div style={{ display: "flex", gap: "8px" }}>
          <button className="btn btn-light" onClick={() => navigate(`/traveler/trips/${tripId}`)}>
            ← Trip
          </button>
          <button className="btn btn-primary" onClick={() => navigate(`/traveler/trips/${tripId}/cart`)}>
            View Cart ▣
          </button>
        </div>
      }
    >
      <div className="toolbar">
        <div className="search-box">
          ⌕
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search property or area..."
          />
        </div>
        <span>{filtered.length} properties</span>
      </div>

      {msg.text && (
        <div className={`alert alert-${msg.type}`} style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span>{msg.text}</span>
          {msg.type === "success" && (
            <button className="btn btn-dark btn-sm" onClick={() => navigate(`/traveler/trips/${tripId}/cart`)}>
              Open Cart →
            </button>
          )}
        </div>
      )}

      {loading ? (
        <Loader />
      ) : filtered.length === 0 ? (
        <EmptyState title="No stays found" text="Try a different search." />
      ) : (
        <>
          <div className="service-grid">
            {filtered.map((a, i) => (
              <article className="service-card" key={a.id}>
                <div
                  className={`service-image image-fallback-${(i % 3) + 1}`}
                  style={
                    a.images?.[0]?.image_url
                      ? { backgroundImage: `url("${a.images[0].image_url}")` }
                      : {}
                  }
                >
                  <span className="rating-chip">★ {a.star_rating || "New"}</span>
                </div>
                <div className="service-body">
                  <div className="eyebrow">ACCOMMODATION</div>
                  <h3>{a.name}</h3>
                  <p>{a.address || "Sri Lanka"}</p>
                  <Link className="btn btn-light" to={`/traveler/trips/${tripId}/accommodations/${a.id}`}>Property details</Link>
                  <button className="btn btn-dark btn-full" onClick={() => open(a)}>
                    View rooms →
                  </button>
                </div>
              </article>
            ))}
          </div>

          {selected && (
            <section className="content-card room-section" key={selected.id}>
              <div className="card-heading">
                <div>
                  <div className="eyebrow">ROOMS AT</div>
                  <h2>{selected.name}</h2>
                </div>
              </div>
              {selected.description && <p>{selected.description}</p>}
              {roomsLoading && <Loader text="Loading rooms"/>}
              {!roomsLoading && rooms.length === 0 && <p>No room types are listed.</p>}
              <div className="room-list">
                {rooms.map((room) => (
                  <article className="room-card" key={room.id}>
                    <div>
                      {room.images?.[0]?.image_url && <img className="tw-room-image" src={room.images[0].image_url} alt="" loading="lazy"/>}
                      <h3>{room.name}</h3>
                      <p>{room.description || "Comfortable stay option."}</p>
                      <small>Up to {room.max_guests} guests</small>
                    </div>
                    <div className="room-price">
                      <small>per night</small>
                      <strong>
                        {room.currency || "LKR"} {Number(room.base_price_per_night || 0).toLocaleString()}
                      </strong>
                      {trip && <form className="tw-controls" onSubmit={event => addRoom(event, room)}>
                        <label>Check-in<input name="checkIn" type="date" min={trip.start_date} max={trip.end_date} defaultValue={trip.start_date} required/></label>
                        <label>Check-out<input name="checkOut" type="date" min={trip.start_date} max={trip.end_date} defaultValue={trip.end_date} required/></label>
                        <label>Rooms<input name="quantity" type="number" min="1" defaultValue="1" required/></label>
                        {!!selected.meal_plans?.length && <label>Meal plan<select name="mealPlan">
                          <option value="">Room only</option>
                          {selected.meal_plans.map(plan => <option key={plan.id} value={plan.id}>
                            {plan.meal_plans?.name || "Meal plan"} ? {plan.currency} {plan.price_per_adult} / adult
                          </option>)}
                        </select></label>}
                        <button className="btn btn-primary" disabled={adding}>Check &amp; add</button>
                      </form>}
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </TravelerShell>
  );
}
