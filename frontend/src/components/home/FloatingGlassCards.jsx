import { FLOATING_SHOWCASE, ITINERARY_PREVIEW } from "../../data/homeContent";
import HomeIcon from "./HomeIcons";
import MediaFrame from "./MediaFrame";

/**
 * Floating 3D glass card wrapper providing shared translucent styling,
 * traveling edge reflections, tilt depth, and accessible interactive support.
 */
function GlassCard({
  kind,
  icon,
  label,
  title,
  photo,
  expectedAsset,
  fallbackKind,
  onClick,
  actionIcon,
  children,
}) {
  const interactiveProps = onClick
    ? {
        role: "button",
        tabIndex: 0,
        onClick,
        onKeyDown: (event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onClick();
          }
        },
      }
    : {};

  return (
    <article
      className={`tm-glass tm-glass-${kind}${onClick ? " is-interactive" : ""}`}
      {...interactiveProps}
    >
      {(photo || fallbackKind) && (
        <MediaFrame
          className="tm-glass-media"
          src={photo}
          alt={title}
          fallbackKind={fallbackKind}
          expectedAsset={expectedAsset}
          lazy={false}
        />
      )}

      <div className="tm-glass-body">
        <span className="tm-glass-icon" aria-hidden="true">
          <HomeIcon name={icon} />
        </span>
        <div className="tm-glass-meta">
          <div className="tm-glass-top">
            <p className="tm-glass-label">{label}</p>
            {actionIcon && (
              <span className="tm-glass-arrow" aria-hidden="true">
                <HomeIcon name={actionIcon} />
              </span>
            )}
          </div>
          <p className="tm-glass-title">{title}</p>
          {children}
        </div>
      </div>
    </article>
  );
}

export function FloatingLeftCluster({ onSelectDestination }) {
  return (
    <div className="tm-float-cluster tm-cluster-left">
      <GlassCard
        kind="itinerary"
        icon="route"
        label="MY ITINERARY"
        title="Island Circuit"
      >
        <ol className="tm-itinerary-list">
          {ITINERARY_PREVIEW.map((item) => (
            <li key={item.day}>
              <span className="tm-timeline-node" aria-hidden="true" />
              <button
                type="button"
                className="tm-itinerary-step"
                onClick={() => onSelectDestination(item.place)}
              >
                <strong>
                  {item.day} — {item.place}
                </strong>
                <small>{item.note}</small>
              </button>
            </li>
          ))}
        </ol>
      </GlassCard>

      <GlassCard
        kind="stay"
        icon="bed"
        label={FLOATING_SHOWCASE.stay.label}
        title={FLOATING_SHOWCASE.stay.title}
        photo={FLOATING_SHOWCASE.stay.photo}
        expectedAsset={FLOATING_SHOWCASE.stay.expectedAsset}
      >
        <p className="tm-glass-detail">{FLOATING_SHOWCASE.stay.detail}</p>
      </GlassCard>
    </div>
  );
}

export function FloatingRightUpper({ onSelectDestination }) {
  return (
    <div className="tm-right-upper-cards">
      <GlassCard
        kind="landmark"
        icon="pin"
        label={FLOATING_SHOWCASE.landmark.label}
        title={FLOATING_SHOWCASE.landmark.title}
        actionIcon="arrowUpRight"
        onClick={() => onSelectDestination(FLOATING_SHOWCASE.landmark.destination)}
      />

      <GlassCard
        kind="insight"
        icon="compass"
        label={FLOATING_SHOWCASE.insight.label}
        title={FLOATING_SHOWCASE.insight.title}
      >
        <p className="tm-glass-detail">{FLOATING_SHOWCASE.insight.detail}</p>
      </GlassCard>
    </div>
  );
}

export function FloatingRightLower() {
  return (
    <div className="tm-float-cluster tm-cluster-right">
      <GlassCard
        kind="ride"
        icon="car"
        label={FLOATING_SHOWCASE.transport.label}
        title={FLOATING_SHOWCASE.transport.title}
        photo={FLOATING_SHOWCASE.transport.photo}
        expectedAsset={FLOATING_SHOWCASE.transport.expectedAsset}
        fallbackKind={FLOATING_SHOWCASE.transport.fallbackKind}
      >
        <p className="tm-glass-detail">{FLOATING_SHOWCASE.transport.detail}</p>
      </GlassCard>

      <GlassCard
        kind="tools"
        icon="spark"
        label={FLOATING_SHOWCASE.tools.label}
        title={FLOATING_SHOWCASE.tools.title}
      >
        <p className="tm-glass-detail">{FLOATING_SHOWCASE.tools.detail}</p>
      </GlassCard>
    </div>
  );
}
