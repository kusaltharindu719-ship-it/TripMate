import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import TravelerShell, { EmptyState, Loader } from "../components/TravelerShell";
import { apiFetch } from "../services/api";

export default function TripRestaurants() {
  const { tripId } = useParams();
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(null);
  const [foods, setFoods] = useState([]);
  const [buffets, setBuffets] = useState([]);
  const [hours, setHours] = useState([]);
  const [trip, setTrip] = useState(null);
  const [menuLoading, setMenuLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const selection = useRef(0);
  const pending = useRef(false);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState({ type: "", text: "" });

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([apiFetch("/traveler/restaurants", { signal: controller.signal }),
      apiFetch(`/traveler/trips/${tripId}`, { signal: controller.signal })])
      .then(([d, currentTrip]) => { setItems(d); setTrip(currentTrip); })
      .catch((e) => { if (!controller.signal.aborted) setMsg({ type: "error", text: e.message }); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [tripId]);

  async function open(r) {
    const request = ++selection.current;
    setSelected(r);
    setMenuLoading(true);
    setMsg({ type: "", text: "" });
    setFoods([]);
    setBuffets([]);
    setHours([]);
    const endpoint = `/traveler/restaurants/${r.id}`;
    const [menu, packages, opening, details] = await Promise.allSettled([
      apiFetch(`${endpoint}/food-items`), apiFetch(`${endpoint}/buffets`),
      apiFetch(`${endpoint}/opening-hours`), apiFetch(endpoint),
    ]);
    if (request !== selection.current) return;
    if (menu.status === "fulfilled") setFoods(menu.value);
    if (packages.status === "fulfilled") setBuffets(packages.value);
    if (opening.status === "fulfilled") setHours(opening.value);
    if (details.status === "fulfilled") setSelected(details.value);
    if ([menu, packages, opening, details].some(result => result.status === "rejected")) {
      setMsg({ type: "error", text: "Some restaurant details could not be loaded. Open the restaurant again to retry." });
    }
    setMenuLoading(false);
  }

  async function add(event, kind, id) {
    event.preventDefault();
    if (pending.current || !trip) return;
    const form = new FormData(event.currentTarget);
    const quantity = Number(form.get("quantity"));
    const date = form.get("date");
    if (!Number.isInteger(quantity) || quantity < 1 || (kind !== "food" && (!date || date < trip.start_date || date > trip.end_date))) {
      setMsg({ type: "error", text: "Enter a positive quantity and choose a service date within your trip." });
      return;
    }
    let payload;
    if (kind === "food") payload = { food_item_id: id, quantity, special_instructions: form.get("notes") || null };
    if (kind === "buffets") payload = { buffet_id: id, persons_count: quantity, reservation_date: date };
    if (kind === "restaurant-reservations") payload = {
      restaurant_id: id, guests_count: quantity, reservation_date: date,
      reservation_time: form.get("time"), special_requests: form.get("notes") || null,
    };
    pending.current = true;
    setSaving(true);
    setMsg({ type: "", text: "" });
    try {
      await apiFetch(`/traveler/trips/${tripId}/cart/${kind}`, { method: "POST", body: JSON.stringify(payload) });
      setMsg({ type: "success", text: "Added to your trip cart." });
    } catch (error) {
      setMsg({ type: "error", text: error.message });
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  const filtered = items.filter((r) =>
    `${r.name || ""} ${r.address || ""} ${r.cuisine_type || ""}`
      .toLowerCase()
      .includes(query.toLowerCase())
  );

  return (
    <TravelerShell
      eyebrow="FOOD & DINING"
      title="Restaurants"
      subtitle="Explore active restaurants and add food items to this trip."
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
            placeholder="Search restaurants..."
          />
        </div>
        <span>{filtered.length} restaurants</span>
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
        <EmptyState title="No restaurants found" text="Try a different search." />
      ) : (
        <>
          <div className="service-grid">
            {filtered.map((r, i) => (
              <article className="service-card" key={r.id}>
                <div className={`service-image restaurant-image image-fallback-${(i % 3) + 1}`}>
                  <span className="rating-chip">TripMate Dining</span>
                </div>
                <div className="service-body">
                  <div className="eyebrow">{r.cuisine_type || "RESTAURANT"}</div>
                  <h3>{r.name}</h3>
                  <p>{r.address || r.location || "Sri Lanka"}</p>
                  <button className="btn btn-dark btn-full" onClick={() => open(r)}>
                    Explore menu →
                  </button>
                </div>
              </article>
            ))}
          </div>

          {selected && (
            <section className="content-card room-section" key={selected.id}>
              <div className="card-heading">
                <div>
                  <div className="eyebrow">MENU</div>
                  <h2>{selected.name}</h2>
                </div>
              </div>
              {selected.description && <p>{selected.description}</p>}
              {menuLoading && <Loader text="Loading restaurant details"/>}
              {hours.length > 0 && <details><summary>Opening hours</summary><ul>{hours.map((entry, index) =>
                <li key={entry.id ?? index}>{["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][entry.day_of_week] ?? entry.day}: {entry.is_closed ? "Closed" : [entry.opening_time, entry.closing_time].filter(Boolean).join(" - ")}</li>)}</ul></details>}
              <div className="menu-grid">
                {foods.map((item) => (
                  <article className="menu-card" key={item.id}>
                    <div>
                      <h3>{item.name || item.item_name}</h3>
                      <p>{item.description || "Freshly prepared restaurant item."}</p>
                    </div>
                    <div className="menu-action">
                      <strong>
                        {item.currency || "LKR"} {Number(item.price || item.unit_price || 0).toLocaleString()}
                      </strong>
                      <form className="tw-controls" onSubmit={event => add(event, "food", item.id)}>
                        <label>Quantity<input name="quantity" type="number" min="1" defaultValue="1" required/></label>
                        <label>Instructions<input name="notes" maxLength={500}/></label>
                        <button className="btn btn-light btn-sm" disabled={saving}>Add food</button>
                      </form>
                    </div>
                  </article>
                ))}
              </div>
              {!menuLoading && trip && <>
                {buffets.length > 0 && <h3>Buffet packages</h3>}
                {buffets.map(buffet => <form key={buffet.id} className="content-card tw-controls" onSubmit={event => add(event, "buffets", buffet.id)}>
                  <strong>{buffet.name}</strong>
                  <label>Date<input name="date" type="date" min={trip.start_date} max={trip.end_date} required/></label>
                  <label>Guests<input name="quantity" type="number" min="1" defaultValue="1" required/></label>
                  <button className="btn btn-light" disabled={saving}>Add buffet</button>
                </form>)}
                <form className="content-card tw-controls" onSubmit={event => add(event, "restaurant-reservations", selected.id)}>
                  <h3>Table reservation</h3>
                  <label>Date<input name="date" type="date" min={trip.start_date} max={trip.end_date} required/></label>
                  <label>Time<input name="time" type="time" required/></label>
                  <label>Guests<input name="quantity" type="number" min="1" defaultValue="1" required/></label>
                  <label>Requests<input name="notes" maxLength={500}/></label>
                  <button className="btn btn-primary" disabled={saving}>Add reservation</button>
                </form>
              </>}
            </section>
          )}
        </>
      )}
    </TravelerShell>
  );
}
