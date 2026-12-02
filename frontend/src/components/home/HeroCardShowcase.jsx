import { Link } from "react-router-dom";
import { useSession } from "../../auth/session";
import { FLOATING_SHOWCASE, ITINERARY_PREVIEW } from "../../data/homeContent";
import HomeIcon from "./HomeIcons";
import "../../styles/hero-card-showcase.css";

const tripPath = "/traveler/create-trip";
const bookingHighlights = ["Best price guarantee", "Instant confirmation", "Flexible cancellation"];

function CardHeading({ icon, title }) {
  return <h2 className="wall-card-heading"><span className="wall-card-icon"><HomeIcon name={icon} /></span>{title}</h2>;
}

function GlassCard({ kind, children }) {
  return <article className={`wall-card wall-card-${kind}`}>{children}</article>;
}

function TripArrow({ user, label, destination }) {
  if (user && user.role !== "traveler") return null;
  const target = destination ? `${tripPath}?${new URLSearchParams({ destination })}` : tripPath;
  return <Link
    className="wall-card-arrow"
    aria-label={label}
    to={user ? target : "/login"}
    state={user ? undefined : { from: target }}
  ><HomeIcon name="arrow" /></Link>;
}

function CardLightTrails() {
  return <svg className="wall-card-trails" viewBox="0 0 1440 900" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <linearGradient id="wall-card-trail-amber">
        <stop stopColor="#ff7941" stopOpacity="0" />
        <stop offset=".38" stopColor="#ff8c53" stopOpacity=".5" />
        <stop offset=".64" stopColor="#ffd994" />
        <stop offset="1" stopColor="#ff7447" stopOpacity="0" />
      </linearGradient>
      <linearGradient id="wall-card-trail-blue">
        <stop stopColor="#517bfc" stopOpacity="0" />
        <stop offset=".51" stopColor="#7bbfff" stopOpacity=".8" />
        <stop offset="1" stopColor="#56a9fd" stopOpacity="0" />
      </linearGradient>
      <filter id="wall-card-trail-bloom" x="-20%" y="-100%" width="140%" height="300%">
        <feGaussianBlur stdDeviation="4" />
      </filter>
      <path id="wall-left-card-trail" pathLength="100" d="M-120 755C22 729 129 813 255 830S470 817 555 839" />
      <path id="wall-right-card-trail" pathLength="100" d="M1040 839C1180 852 1300 807 1397 721S1499 610 1550 639" />
      <path id="wall-right-card-reflection" d="M1195 291C1321 344 1425 231 1510 199M1119 834C1280 846 1360 769 1480 742" />
    </defs>
    <use href="#wall-left-card-trail" className="wall-card-trail-bloom" />
    <use href="#wall-right-card-trail" className="wall-card-trail-bloom" />
    <use href="#wall-left-card-trail" className="wall-card-trail-core" />
    <use href="#wall-right-card-trail" className="wall-card-trail-core" />
    <use href="#wall-right-card-reflection" className="wall-card-trail-cool" />
    <use href="#wall-left-card-trail" className="wall-card-trail-spark" />
    <use href="#wall-right-card-trail" className="wall-card-trail-spark wall-card-trail-spark-right" />
  </svg>;
}

export default function HeroCardShowcase() {
  const { user } = useSession();
  return (
    <aside className="wall-card-showcase" aria-label="Sri Lanka trip previews">
      <CardLightTrails />
      <GlassCard kind="itinerary">
        <CardHeading icon="route" title="My Itinerary" />
        <p className="wall-card-caption">Sample route</p>
        <ol className="wall-card-timeline">
          {ITINERARY_PREVIEW.map(({ day, place }) => (
            <li key={day}><span>{day}</span><strong>{place}</strong></li>
          ))}
        </ol>
      </GlassCard>

      <GlassCard kind="stay">
        <img src={FLOATING_SHOWCASE.stay.photo} alt="Illustrative lodge terrace overlooking Sri Lankan tea hills" decoding="async" />
        <div className="wall-card-body">
          <CardHeading icon="bed" title="Stays" />
          <p className="wall-card-copy">130+ handpicked stays across SL.</p>
          <p className="wall-card-caption">Illustrative catalog</p>
        </div>
        <TripArrow user={user} label="Start planning a trip with stays" />
      </GlassCard>

      <div className="wall-card-right">
        <GlassCard kind="landmark">
          <CardHeading icon="pin" title={FLOATING_SHOWCASE.landmark.title} />
          <p className="wall-card-copy">{FLOATING_SHOWCASE.landmark.label}</p>
          <p className="wall-card-rating">
            <span aria-hidden="true">★</span> 4.8 <small>(18.6K reviews)</small>
          </p>
          <p className="wall-card-caption">Illustrative rating</p>
          <TripArrow user={user} label="Start planning a trip to Sigiriya" destination={FLOATING_SHOWCASE.landmark.destination} />
        </GlassCard>

        <GlassCard kind="travelers">
          <CardHeading icon="trophy" title="TripMate Travelers" />
          <p className="wall-card-stat">4.9 <span>/ 5</span></p>
          <p className="wall-card-copy">From 52,300+ trips</p>
          <p className="wall-card-caption">Illustrative rating</p>
        </GlassCard>

        <GlassCard kind="transport">
          <img src={FLOATING_SHOWCASE.transport.expectedAsset} alt="Illustrative blue train crossing a stone bridge in the Sri Lankan highlands" decoding="async" />
          <div className="wall-card-body">
            <CardHeading icon="car" title="Transport" />
            <p className="wall-card-copy">Trains, buses, and private rides</p>
            <TripArrow user={user} label="Start planning transport for a trip" />
          </div>
        </GlassCard>

        <GlassCard kind="booking">
          <CardHeading icon="spark" title="Booking Highlights" />
          <p className="wall-card-caption">Illustrative booking options</p>
          <ul className="wall-card-checklist">
            {bookingHighlights.map(item => (
              <li key={item}><HomeIcon name="check" />{item}</li>
            ))}
          </ul>
        </GlassCard>
      </div>
    </aside>
  );
}
