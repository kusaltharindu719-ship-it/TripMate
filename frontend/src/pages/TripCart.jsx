import { useCallback, useRef, useState } from "react";
import usePageLoad from "../components/usePageLoad";
import { Link, useNavigate, useParams } from "react-router-dom";
import TravelerShell, { EmptyState, Loader } from "../components/TravelerShell";
import { apiFetch } from "../services/api";

export default function TripCart() {
  const { tripId } = useParams();
  const navigate = useNavigate();
  const [cart, setCart] = useState(null);
  const [loading, setLoading] = useState(true);
  const [removingId, setRemovingId] = useState(null);
  const roomPending = useRef(false);
  const [editingRoom, setEditingRoom] = useState(null);
  const [savingRoom, setSavingRoom] = useState(false);
  const checkoutPending = useRef(false);
  const [checkingOut, setCheckingOut] = useState(false);
  const [msg, setMsg] = useState({ type: "", text: "" });

  const loadCart = useCallback(async (signal) => {
    setLoading(true);
    try {
      const data = await apiFetch(`/traveler/trips/${tripId}/cart`, { signal });
      if (signal.aborted) return;
      setCart(data);
    } catch (e) {
      if (signal.aborted) return;
      setMsg({ type: "error", text: e.message });
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, [tripId]);

  const reloadCart = usePageLoad(loadCart);

  async function removeItem(itemId) {
    setRemovingId(itemId);
    setMsg({ type: "", text: "" });
    try {
      await apiFetch(`/traveler/trips/${tripId}/cart/${itemId}`, {
        method: "DELETE",
      });
      setMsg({ type: "success", text: "Item removed from cart." });
      await reloadCart();
    } catch (e) {
      setMsg({ type: "error", text: e.message });
    } finally {
      setRemovingId(null);
    }
  }

  async function updateRoom(event, item) {
    event.preventDefault();
    if (roomPending.current) return;
    const values = new FormData(event.currentTarget);
    const checkIn = values.get("checkIn");
    const checkOut = values.get("checkOut");
    const quantity = Number(values.get("quantity"));
    if (!checkIn || !checkOut || checkIn < trip.start_date || checkOut > trip.end_date || checkIn >= checkOut || !Number.isInteger(quantity) || quantity < 1) {
      setMsg({ type: "error", text: "Enter valid room dates within the trip and a positive quantity." });
      return;
    }
    roomPending.current = true;
    setSavingRoom(true);
    try {
      await apiFetch(`/traveler/trips/${tripId}/cart/${item.id}`, {
        method: "PATCH",
        body: JSON.stringify({ check_in_date: checkIn, check_out_date: checkOut, rooms_requested: quantity }),
      });
      setEditingRoom(null);
      setMsg({ type: "success", text: "Room selection updated." });
      await reloadCart();
    } catch (error) {
      setMsg({ type: "error", text: error.message });
    } finally {
      roomPending.current = false;
      setSavingRoom(false);
    }
  }

  async function handleCheckout() {
    if (!canCheckout || checkoutPending.current || !window.confirm("Confirm this booking? Payment status will appear in Bookings.")) return;
    checkoutPending.current = true;
    setCheckingOut(true);
    setMsg({ type: "", text: "" });
    try {
      const result = await apiFetch(`/traveler/trips/${tripId}/checkout`, {
        method: "POST",
      });
      setMsg({
        type: "success",
        text: result?.message || "Checkout successful! Your booking is confirmed.",
      });
      setTimeout(() => {
        navigate("/traveler/bookings");
      }, 1500);
    } catch (e) {
      setMsg({ type: "error", text: e.message });
      checkoutPending.current = false;
      setCheckingOut(false);
    }
  }

  const items = cart?.items || [];
  const trip = cart?.trip;

  const transport = cart?.transport || [];
  const currency = trip?.currency || "LKR";
  const prices = [
    ...items.map(item => [item.total_price, item.currency]),
    ...transport.map(bid => [bid.bid_amount, bid.currency]),
  ];
  const currencyMismatch = prices.some(([, code]) => code && code !== currency);
  const hasEstimate = !currencyMismatch && prices.every(([price]) => price != null && Number.isFinite(Number(price)));
  const totalAmount = prices.reduce((sum, [price]) => sum + Number(price ?? 0), 0);
  const canCheckout = prices.length > 0 && !currencyMismatch;

  return (
    <TravelerShell
      eyebrow="TRIP CART"
      title={trip?.trip_name ? `${trip.trip_name} Cart` : "Trip Cart"}
      subtitle="Review your selected rooms, meals and trip services before checkout."
      actions={
        <div style={{ display: "flex", gap: "8px" }}>
          <button className="btn btn-light" onClick={() => navigate(`/traveler/trips/${tripId}`)}>
            ← Back to trip
          </button>
        </div>
      }
    >
      {msg.text && <div className={`alert alert-${msg.type}`}>{msg.text}</div>}

      {loading ? (
        <Loader text="Loading your trip cart..." />
      ) : !cart ? null : prices.length === 0 ? (
        <EmptyState
          icon="▣"
          title="Your trip cart is empty"
          text="Add accommodation rooms or dining options to this trip to assemble your cart."
          action={
            <div style={{ display: "flex", gap: "10px", marginTop: "14px" }}>
              <Link className="btn btn-primary" to={`/traveler/trips/${tripId}/accommodations`}>
                Find Stays
              </Link>
              <Link className="btn btn-light" to={`/traveler/trips/${tripId}/restaurants`}>
                Browse Food
              </Link>
            </div>
          }
        />
      ) : (
        <div className="two-panel-layout">
          <section className="content-card">
            <div className="card-heading">
              <div>
                <div className="eyebrow">SELECTED SERVICES</div>
                <h2>{prices.length} {prices.length === 1 ? "service" : "services"} in cart</h2>
              </div>
            </div>

            <div className="trip-list">
              {transport.map(bid => <article className="trip-row static" key={bid.request_id}>
                <strong>Accepted transport - Request #{bid.request_id}</strong>
                <span>{bid.currency} {Number(bid.bid_amount).toLocaleString()}</span>
              </article>)}
              {items.map((item) => (
                <div className="trip-row static" key={item.id}>
                  <div className="trip-date-box">
                    <small>{item.item_type?.toUpperCase() || "ITEM"}</small>
                    <strong>
                      {item.item_type === "room" ? "⌂" : item.item_type === "food" ? "☕" : "✦"}
                    </strong>
                  </div>
                  <div className="trip-main">
                    <div>
                      <h3>{item.item_name_snapshot || item.service_name_snapshot || `Item #${item.id}`}</h3>
                      <p>
                        {item.service_name_snapshot && item.service_name_snapshot !== item.item_name_snapshot
                          ? `${item.service_name_snapshot} · `
                          : ""}
                        {item.item_type === "room" && item.check_in_date && item.check_out_date
                          ? `${item.check_in_date} → ${item.check_out_date} (${item.quantity || 1} room)`
                          : item.quantity
                          ? `Qty: ${item.quantity}`
                          : ""}
                      </p>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <strong style={{ display: "block", fontSize: "14px" }}>
                        {item.currency || currency} {Number(item.total_price || item.unit_price || 0).toLocaleString()}
                      </strong>
                      {item.item_type === "room" && <button type="button" className="text-button" disabled={savingRoom || checkingOut}
                        onClick={() => setEditingRoom(editingRoom === item.id ? null : item.id)}>Edit room</button>}
                      <button
                        className="text-button"
                        style={{ color: "var(--red)", fontSize: "12px", marginTop: "4px" }}
                        disabled={removingId === item.id || savingRoom || checkingOut}
                        onClick={() => removeItem(item.id)}
                      >
                        {removingId === item.id ? "Removing..." : "Remove"}
                      </button>
                    </div>
                  </div>
                  {editingRoom === item.id && <form className="tw-controls" onSubmit={event => updateRoom(event, item)}>
                    <label>Check-in<input type="date" name="checkIn" defaultValue={item.check_in_date} min={trip.start_date} max={trip.end_date} required/></label>
                    <label>Check-out<input type="date" name="checkOut" defaultValue={item.check_out_date} min={trip.start_date} max={trip.end_date} required/></label>
                    <label>Rooms<input type="number" name="quantity" min="1" defaultValue={item.quantity} required/></label>
                    <button className="btn btn-light" disabled={savingRoom}>Save room</button>
                  </form>}
                </div>
              ))}
            </div>
          </section>

          <aside className="form-card sticky-card">
            <div className="card-heading">
              <div>
                <div className="eyebrow">ORDER SUMMARY</div>
                <h2>Total</h2>
              </div>
            </div>

            <div style={{ display: "grid", gap: "12px", marginBottom: "20px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", color: "var(--muted)", fontSize: "14px" }}>
                <span>Selected Items</span>
                <strong>{items.length}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", color: "var(--muted)", fontSize: "14px" }}>
                <span>Trip</span>
                <strong>{trip?.trip_name || `Trip #${tripId}`}</strong>
              </div>
              <div style={{ height: "1px", background: "var(--line)", margin: "6px 0" }} />
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                <span style={{ fontWeight: 700 }}>Estimated Total</span>
                <strong style={{ fontSize: "22px", color: "var(--deep)" }}>
                  {hasEstimate ? `${currency} ${totalAmount.toLocaleString()}` : "Unavailable"}
                </strong>
              </div>
            </div>

            {trip?.budget != null && <p>Trip budget: {currency} {Number(trip.budget).toLocaleString()}</p>}
            {currencyMismatch && <p role="alert">One or more services use a different currency from the trip.</p>}
            <button
              className="btn btn-primary btn-full btn-lg"
              onClick={handleCheckout}
              disabled={checkingOut || savingRoom || removingId !== null || !canCheckout}
            >
              {checkingOut ? "Processing..." : "Confirm & Checkout →"}
            </button>
            <p style={{ fontSize: "11px", color: "var(--muted)", textAlign: "center", marginTop: "10px" }}>
              Checkout locks services and creates confirmed booking records.
            </p>
          </aside>
        </div>
      )}
    </TravelerShell>
  );
}
