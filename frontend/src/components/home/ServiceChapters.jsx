import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { roleHomes, useSession } from "../../auth/session";
import { homepageServices } from "../../data/homeEditorial";
import { apiFetch } from "../../services/api";
import HomeIcon from "./HomeIcons";

export default function ServiceChapters() {
  const { status, user } = useSession();
  const navigate = useNavigate();
  const dialog = useRef(null);
  const [chapter, setChapter] = useState(null);
  const [result, setResult] = useState(null);
  const traveler = user?.role === "traveler";

  useEffect(() => {
    if (!chapter || !traveler) return;
    const controller = new AbortController();
    apiFetch("/traveler/trips", { signal: controller.signal })
      .then(rows => setResult({ trips: Array.isArray(rows) ? rows : [] }))
      .catch(() => { if (!controller.signal.aborted) setResult({ error: true }); });
    return () => controller.abort();
  }, [chapter, traveler]);

  function openChapter(service) {
    if (!user) {
      navigate("/login", { state: { from: "/traveler" } });
      return;
    }
    if (chapter !== service) setResult(null);
    setChapter(service);
    dialog.current.showModal();
  }

  function openTrip(event) {
    event.preventDefault();
    const id = new FormData(event.currentTarget).get("trip");
    if (!result?.trips?.some(trip => String(trip.id) === id)) return;
    dialog.current.close();
    navigate(`/traveler/trips/${id}/${chapter.route}`);
  }

  return (
    <section className="editorial-services" aria-labelledby="editorial-services-title" id="travel-services">
      <header className="editorial-shell editorial-service-header" data-editorial-scene>
        <h2 className="editorial-heading" id="editorial-services-title">
          <span className="editorial-mask"><span data-editorial-mask>Everything you need.</span></span>
          <span className="editorial-mask"><em data-editorial-mask>One extraordinary journey.</em></span>
        </h2>
      </header>
      <div className="editorial-shell">
        {homepageServices.map((service, index) => (
          <article className={`editorial-chapter editorial-chapter-${service.id}`} key={service.id} data-editorial-scene>
            <span className="editorial-chapter-word editorial-mask" aria-hidden="true">
              <span data-editorial-mask>{service.word}</span>
            </span>
            <div className="editorial-chapter-media" data-editorial-enter>
              {service.photo ? <img src={service.photo} alt="" loading="lazy" decoding="async" data-editorial-parallax />
                : <div className="editorial-taste-art" aria-hidden="true">
                  <span /><span /><span />
                </div>}
            </div>
            <div className="editorial-chapter-copy" data-editorial-copy>
              <p className="editorial-eyebrow">{String(index + 1).padStart(2, "0")} / {service.word}</p>
              <h3>{service.headline}</h3>
              <p>{service.description}</p>
              <button className="editorial-action" type="button" disabled={status === "loading"} onClick={() => openChapter(service)}>
                {service.action} <HomeIcon name="arrowUpRight" />
              </button>
            </div>
          </article>
        ))}
      </div>
      <dialog className="editorial-trip-dialog" ref={dialog} aria-labelledby="editorial-trip-dialog-title">
        <form method="dialog"><button type="submit" className="editorial-dialog-close" aria-label="Close trip selector"><HomeIcon name="close" /></button></form>
        <h3 id="editorial-trip-dialog-title">{chapter?.action ?? "Choose a trip"}</h3>
        {!traveler ? <>
          <p>Trip services are available from a traveler account.</p>
          <Link className="editorial-action" to={roleHomes[user?.role] ?? "/login"}>Open your workspace</Link>
        </> : !result ? <p role="status">Loading your trips…</p>
          : result.error ? <>
            <p role="alert">Your trips could not be loaded here.</p>
            <Link className="editorial-action" to="/traveler">Open your trips</Link>
          </> : result.trips.length === 0 ? <>
            <p>Create a trip to browse its available services.</p>
            <Link className="editorial-action" to="/traveler/create-trip">Create a trip <HomeIcon name="arrow" /></Link>
          </> : <form className="editorial-trip-select" onSubmit={openTrip}>
            <label>Choose a saved trip
              <select name="trip" required defaultValue="">
                <option value="" disabled>Select a trip</option>
                {result.trips.map(trip => <option key={trip.id} value={trip.id}>{trip.trip_name}</option>)}
              </select>
            </label>
            <button className="editorial-action" type="submit">Continue <HomeIcon name="arrow" /></button>
          </form>}
      </dialog>
    </section>
  );
}
