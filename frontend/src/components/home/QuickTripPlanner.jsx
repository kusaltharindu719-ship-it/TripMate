import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { readPlanner, rememberPlanner } from "../../auth/planner";
import { useSession } from "../../auth/session";
import { apiFetch } from "../../services/api";
import { islandDestinations } from "../../data/islandDestinations";
import HomeIcon from "./HomeIcons";
import PlannerLocation from "./PlannerLocation";
import useDiscoveryReveal from "./useDiscoveryReveal";
import "../../styles/quick-trip-planner.css";

const createTripPath = "/traveler/create-trip";
const localNames = islandDestinations.map(({ name }) => name);

const originSuggestions = ["Colombo", "Negombo", "Kandy", "Galle", "Bandaranaike International Airport"];
const dateFormatter = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" });

export default function QuickTripPlanner({ destination, onDestinationChange, reducedMotion }) {
  const navigate = useNavigate();
  const { status, user } = useSession();
  const ref = useDiscoveryReveal(reducedMotion);
  const formRef = useRef(null);
  const [catalog, setCatalog] = useState([]);
  const [origin, setOrigin] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [travelers, setTravelers] = useState(2);
  const [open, setOpen] = useState(null);
  const [error, setError] = useState("");
  const isTraveler = user?.role === "traveler";
  const suggestions = [...new Set([...localNames, ...(isTraveler ? catalog : [])])].sort();
  const rangeLabel = start
    ? `${dateFormatter.format(new Date(start))} – ${end ? dateFormatter.format(new Date(end)) : "Return"}`
    : "Select a date range";

  useEffect(() => {
    if (!open) return;
    function closeOutside(event) {
      if (!formRef.current?.contains(event.target)) setOpen(null);
    }
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [open]);

  useEffect(() => {
    if (!isTraveler) return;
    const controller = new AbortController();
    apiFetch("/traveler/destinations", { signal: controller.signal })
      .then(rows => {
        if (Array.isArray(rows)) setCatalog(rows.map(row => row.name).filter(Boolean));
      })
      .catch(() => {});
    return () => controller.abort();
  }, [isTraveler]);

  function submit(event) {
    event.preventDefault();
    if (user && !isTraveler) {
      setError("Sign in with a traveler account to start planning.");
      return;
    }
    const draft = readPlanner({ origin, destination, start, end, travelers: String(travelers) });
    if (!["origin", "destination", "start", "end", "travelers"].every(key => draft.has(key))) {
      setError("Enter both locations, valid travel dates, and a traveler count from 1 to 999.");
      if (!draft.has("start") || !draft.has("end")) setOpen("dates");
      return;
    }
    const query = rememberPlanner(draft);
    if (isTraveler) navigate(`${createTripPath}?${query}`);
    else navigate(`/login?${query}`, { state: { from: createTripPath } });
  }

  return (
    <section className="quick-trip" id="trip-planner" aria-label="Quick trip planner" ref={ref}>
      <form className="quick-trip-form" ref={formRef} data-discovery-reveal onSubmit={submit}
        onChange={() => setError("")} onKeyDown={event => {
          if (event.key !== "Escape" || !open) return;
          event.preventDefault();
          if (open === "dates" || open === "travelers") formRef.current?.querySelector(`[aria-controls="quick-trip-${open}"]`)?.focus();
          setOpen(null);
        }}>
        <div className="quick-trip-fields">
          <PlannerLocation id="quick-trip-origin" name="origin" label="Starting location" icon="route"
            value={origin} placeholder="Where from?" suggestions={originSuggestions} onChange={setOrigin}
            open={open === "origin"} onOpen={next => setOpen(next ? "origin" : null)} />
          <PlannerLocation id="quick-trip-destination" name="destination" label="Destination" icon="pin"
            value={destination} placeholder="Where to?" suggestions={suggestions} onChange={onDestinationChange}
            open={open === "destination"} onOpen={next => setOpen(next ? "destination" : null)} />
          <div className="quick-trip-segment">
            <button type="button" className="quick-trip-toggle" aria-expanded={open === "dates"} aria-controls="quick-trip-dates"
              onClick={() => setOpen(open === "dates" ? null : "dates")}>
              <span className="quick-trip-label">Travel dates</span>
              <span className="quick-trip-value"><HomeIcon name="calendar" />{rangeLabel}</span>
            </button>
            <div className="quick-trip-popover quick-trip-dates" id="quick-trip-dates" hidden={open !== "dates"}>
              <label>Departure<input type="date" name="start" value={start} onChange={event => {
                const value = event.target.value;
                setStart(value);
                if (end && end < value) setEnd("");
              }} /></label>
              <label>Return<input type="date" name="end" min={start || undefined} value={end}
                onChange={event => setEnd(event.target.value)} /></label>
              <button type="button" className="quick-trip-done" onClick={() => {
                formRef.current?.querySelector('[aria-controls="quick-trip-dates"]')?.focus();
                setOpen(null);
              }}>Done</button>
            </div>
          </div>
          <div className="quick-trip-segment">
            <button type="button" className="quick-trip-toggle" aria-expanded={open === "travelers"}
              aria-controls="quick-trip-travelers" onClick={() => setOpen(open === "travelers" ? null : "travelers")}>
              <span className="quick-trip-label">Travelers</span>
              <span className="quick-trip-value"><HomeIcon name="people" />{travelers} {travelers === 1 ? "traveler" : "travelers"}</span>
            </button>
            <div className="quick-trip-popover quick-trip-counter" id="quick-trip-travelers" hidden={open !== "travelers"}>
              <button type="button" disabled={travelers <= 1} aria-label="Remove one traveler"
                onClick={() => setTravelers(count => Math.max(1, count - 1))}>−</button>
              <output aria-live="polite">{travelers}</output>
              <button type="button" disabled={travelers >= 999} aria-label="Add one traveler"
                onClick={() => setTravelers(count => Math.min(999, count + 1))}>+</button>
            </div>
          </div>
          <button type="submit" className="quick-trip-submit" disabled={status === "loading"}>
            Start Planning <HomeIcon name="arrow" />
          </button>
        </div>
        {error && <p className="quick-trip-error" role="alert">{error}</p>}
      </form>
    </section>
  );
}
