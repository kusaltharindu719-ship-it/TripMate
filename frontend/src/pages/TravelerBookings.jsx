import { useCallback, useRef, useState } from "react";
import usePageLoad from "../components/usePageLoad";
import { Link, useNavigate } from "react-router-dom";
import TravelerShell, { Badge, EmptyState, Loader } from "../components/TravelerShell";
import { apiFetch } from "../services/api";

export default function TravelerBookings() {
  const navigate = useNavigate();
  const [bookings, setBookings] = useState([]);
  const [filter, setFilter] = useState("all");
  const [selectedBooking, setSelectedBooking] = useState(null);
  const detailRequest = useRef(0);
  const cancellingRequest = useRef(false);
  const cancellationDialog = useRef(null);
  const [history, setHistory] = useState(null);
  const [historyError, setHistoryError] = useState("");
  const [bookingItems, setBookingItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [msg, setMsg] = useState({ type: "", text: "" });

  const loadBookings = useCallback(async (signal) => {
    setLoading(true);
    try {
      const data = await apiFetch("/traveler/bookings", { signal });
      if (signal.aborted) return;
      setBookings(Array.isArray(data?.bookings) ? data.bookings : []);
    } catch (e) {
      if (signal.aborted) return;
      setMsg({ type: "error", text: e.message });
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, []);

  const reloadBookings = usePageLoad(loadBookings);

  async function viewDetails(booking) {
    const request = ++detailRequest.current;
    setSelectedBooking(booking);
    setLoadingDetails(true);
    setBookingItems([]);
    setHistory(null);
    setHistoryError("");
    const [detail, cancellations] = await Promise.allSettled([
      apiFetch(`/traveler/bookings/${booking.id}`),
      apiFetch(`/traveler/bookings/${booking.id}/cancellations`),
    ]);
    if (request !== detailRequest.current) return;
    if (detail.status === "fulfilled") {
      setSelectedBooking(detail.value.booking ?? booking);
      setBookingItems(detail.value.items ?? []);
    } else {
      setMsg({ type: "error", text: detail.reason.message });
    }
    if (cancellations.status === "fulfilled") setHistory(cancellations.value.cancellations ?? []);
    else setHistoryError(cancellations.reason.message);
    setLoadingDetails(false);
  }

  async function handleCancelSubmit(e) {
    e.preventDefault();
    if (!selectedBooking || cancellingRequest.current) return;
    cancellingRequest.current = true;
    setCancelling(true);
    try {
      await apiFetch(`/traveler/bookings/${selectedBooking.id}/cancellations`, {
        method: "POST",
        body: JSON.stringify({ reason: cancelReason || "Traveler requested cancellation" }),
      });
      setMsg({ type: "success", text: "Cancellation request submitted." });
      cancellationDialog.current?.close();
      setCancelReason("");
      await reloadBookings();
      await viewDetails(selectedBooking);
    } catch (e) {
      setMsg({ type: "error", text: e.message });
    } finally {
      cancellingRequest.current = false;
      setCancelling(false);
    }
  }

  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Colombo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const closed = new Set(["completed", "cancelled", "failed", "expired"]);
  const visible = bookings.filter(booking => {
    if (filter === "all") return true;
    const end = booking.trips?.end_date;
    if (filter === "previous") return closed.has(booking.status) || Boolean(end && end < today);
    return !closed.has(booking.status) && Boolean(end && end >= today);
  });

  return (
    <TravelerShell
      eyebrow="MY BOOKINGS"
      title="Trip bookings"
      subtitle="Track your confirmed reservations, view receipts and manage booking requests."
      actions={
        <button className="btn btn-primary" onClick={() => navigate("/traveler")}>
          ← Dashboard
        </button>
      }
    >
      {msg.text && <div className={`alert alert-${msg.type}`}>{msg.text}</div>}

      {loading ? (
        <Loader text="Loading your bookings..." />
      ) : bookings.length === 0 ? (
        <EmptyState
          icon="▣"
          title="No bookings yet"
          text="When you complete checkout for a trip, your confirmed bookings and vouchers appear here."
          action={
            <Link className="btn btn-primary" to="/traveler">
              View Active Trips
            </Link>
          }
        />
      ) : (
        <div className="two-panel-layout">
          <section className="content-card">
            <div className="card-heading">
              <div>
                <div className="eyebrow">RESERVATIONS</div>
                <h2>{bookings.length} {bookings.length === 1 ? "Booking" : "Bookings"}</h2>
              </div>
            </div>

            <label className="tw-controls">Show bookings
              <select value={filter} onChange={event => setFilter(event.target.value)}>
                <option value="all">All bookings</option>
                <option value="upcoming">Current and upcoming</option>
                <option value="previous">Previous and closed</option>
              </select>
            </label>
            <div className="trip-list">
              {visible.length === 0 && <p>No bookings in this view.</p>}
              {visible.map((b) => (
                <div
                  className={`trip-row ${selectedBooking?.id === b.id ? "active-row" : ""}`}
                  key={b.id}
                >
                  <div className="trip-date-box">
                    <small>REF</small>
                    <strong>#{b.id}</strong>
                  </div>
                  <div className="trip-main">
                    <div>
                      <h3><button className="text-button" type="button" onClick={() => viewDetails(b)}
                        aria-pressed={selectedBooking?.id === b.id}>
                        {b.booking_reference || `Booking #${b.id}`}
                      </button></h3>
                      <p>
                        Trip #{b.trip_id} {b.trips?.start_date ? ` / ${b.trips.start_date} to ${b.trips.end_date}` : ""}
                      </p>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <strong>
                        {b.currency || "LKR"} {Number(b.total_amount || 0).toLocaleString()}
                      </strong>
                      <div style={{ marginTop: "4px" }}>
                        <Badge tone={b.status === "confirmed" ? "green" : b.status === "cancelled" ? "red" : "blue"}>
                          {b.status || "confirmed"}
                        </Badge>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <aside className="form-card sticky-card">
            {selectedBooking ? (
              <>
                <div className="card-heading">
                  <div>
                    <div className="eyebrow">BOOKING DETAILS</div>
                    <h2>{selectedBooking.booking_reference || `Booking #${selectedBooking.id}`}</h2>
                  </div>
                  <Badge tone={selectedBooking.status === "confirmed" ? "green" : "red"}>
                    {selectedBooking.status}
                  </Badge>
                </div>

                <div style={{ display: "grid", gap: "10px", fontSize: "14px", marginBottom: "20px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", color: "var(--muted)" }}>
                    <span>Total Amount</span>
                    <strong style={{ color: "var(--deep)" }}>
                      {selectedBooking.currency || "LKR"} {Number(selectedBooking.total_amount || 0).toLocaleString()}
                    </strong>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", color: "var(--muted)" }}>
                    <span>Payment Status</span>
                    <strong style={{ textTransform: "capitalize" }}>{selectedBooking.payment_status || "Pending"}</strong>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", color: "var(--muted)" }}>
                    <span>Booked On</span>
                    <span>{new Date(selectedBooking.created_at).toLocaleString()}</span>
                  </div>
                </div>

                <div style={{ borderTop: "1px solid var(--line)", paddingTop: "14px", marginBottom: "16px" }}>
                  <strong style={{ fontSize: "13px", display: "block", marginBottom: "10px" }}>Booked Items</strong>
                  {loadingDetails ? (
                    <small>Loading items...</small>
                  ) : bookingItems.length === 0 ? (
                    <small style={{ color: "var(--muted)" }}>No item details available.</small>
                  ) : (
                    <div style={{ display: "grid", gap: "8px" }}>
                      {bookingItems.map((item) => (
                        <div
                          key={item.id}
                          style={{
                            background: "var(--bg)",
                            padding: "10px 12px",
                            borderRadius: "10px",
                            fontSize: "12px",
                            display: "flex",
                            justifyContent: "space-between",
                          }}
                        >
                          <div>
                            <strong>{item.item_name_snapshot || item.service_name_snapshot}</strong>
                            <div style={{ color: "var(--muted)", textTransform: "capitalize" }}>
                              {item.item_type} · Qty {item.quantity || 1}
                            </div>
                          </div>
                          <strong>
                            {item.currency || "LKR"} {Number(item.total_price || item.unit_price || 0).toLocaleString()}
                          </strong>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <section aria-label="Cancellation history">
                  <h3>Cancellation history</h3>
                  {historyError && <p role="alert">{historyError}</p>}
                  {history?.length === 0 && <p>No requests submitted.</p>}
                  {history?.map(request => <article key={request.id}>
                    <strong>{request.status}</strong><p>{request.reason}</p>
                    {request.review_notes && <p>{request.review_notes}</p>}
                    <small>{request.requested_at && new Date(request.requested_at).toLocaleDateString()}</small>
                  </article>)}
                </section>
                {selectedBooking.status === "confirmed" && (
                  <button
                    className="btn btn-light btn-full"
                    style={{ color: "var(--red)", borderColor: "#f3d1d1" }}
                    onClick={() => cancellationDialog.current?.showModal()}
                  >
                    Request Cancellation
                  </button>
                )}
              </>
            ) : (
              <div style={{ textAlign: "center", padding: "30px 10px", color: "var(--muted)" }}>
                <span style={{ fontSize: "28px", display: "block", marginBottom: "10px" }}>▣</span>
                <p>Select a booking from the list to view its complete details and receipts.</p>
              </div>
            )}
          </aside>
        </div>
      )}

      <dialog className="tw-dialog" ref={cancellationDialog} aria-labelledby="traveler-cancel-heading"
        onCancel={event => { if (cancelling) event.preventDefault(); }}>
          <div className="auth-card-pro" style={{ width: "min(100%, 450px)" }}>
            <div className="eyebrow">CANCELLATION REQUEST</div>
            <h2 id="traveler-cancel-heading">Cancel Booking #{selectedBooking?.id}</h2>
            <p>Please share the reason for cancellation. Cancellations are subject to provider policy.</p>

            <form className="form-stack" onSubmit={handleCancelSubmit}>
              <label>
                Reason for cancellation
                <textarea
                  rows="3"
                  required
                  placeholder="e.g. Schedule conflict, personal reasons..."
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                />
              </label>

              <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end" }}>
                <button
                  type="button"
                  className="btn btn-light"
                  onClick={() => cancellationDialog.current?.close()}
                  disabled={cancelling}
                >
                  Keep Booking
                </button>
                <button
                  type="submit"
                  className="btn btn-dark"
                  style={{ background: "var(--red)" }}
                  disabled={cancelling}
                >
                  {cancelling ? "Submitting..." : "Submit request"}
                </button>
              </div>
            </form>
          </div>
      </dialog>
    </TravelerShell>
  );
}
