import { useRef } from "react";
import { HERO_COPY } from "../../data/homeContent";
import HeroBackground from "./HeroBackground";
import HomeNavbar from "./HomeNavbar";
import HomeIcon from "./HomeIcons";
import CinematicLightTrails from "./CinematicLightTrails";
import {
  FloatingLeftCluster,
  FloatingRightLower,
  FloatingRightUpper,
} from "./FloatingGlassCards";
import HeroTripPlanner from "./HeroTripPlanner";

export default function CinematicHero({
  theme,
  onThemeChange,
  user,
  motion,
  reduced,
  paused,
  onTogglePause,
  destination,
  onDestinationChange,
  plannerHighlight,
  onSelectDestination,
}) {
  const heroRef = useRef(null);
  const rafRef = useRef(null);

  function handlePointerMove(event) {
    if (!motion || event.pointerType !== "mouse" || !heroRef.current) return;
    const target = event.currentTarget;
    const { clientX, clientY } = event;

    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      const rect = target.getBoundingClientRect();
      const nx = (clientX - rect.left) / rect.width - 0.5;
      const ny = (clientY - rect.top) / rect.height - 0.5;
      target.style.setProperty("--tm-px", nx.toFixed(4));
      target.style.setProperty("--tm-py", ny.toFixed(4));
    });
  }

  function resetParallax() {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (!heroRef.current) return;
    heroRef.current.style.setProperty("--tm-px", "0");
    heroRef.current.style.setProperty("--tm-py", "0");
  }

  return (
    <section
      id="home"
      ref={heroRef}
      className="tm-hero"
      aria-labelledby="tm-hero-title"
      onPointerMove={handlePointerMove}
      onPointerLeave={resetParallax}
    >
      <HeroBackground heroRef={heroRef} motion={motion} reduced={reduced} />

      <HomeNavbar
        theme={theme}
        onThemeChange={onThemeChange}
        user={user}
        onSelectDestination={onSelectDestination}
      />

      <div className="tm-hero-shell">
        <div className="tm-hero-upper">
          <div className="tm-hero-copy">
            <p className="tm-hero-eyebrow">
              <HomeIcon name="compass" />
              <span>{HERO_COPY.eyebrow}</span>
            </p>

            <h1 id="tm-hero-title" className="tm-hero-title">
              <span>{HERO_COPY.headlineLead}</span>
              <em>{HERO_COPY.headlineAccent}</em>
              <span>{HERO_COPY.headlineEnd}</span>
            </h1>

            <p className="tm-hero-description">{HERO_COPY.description}</p>

            <ul className="tm-hero-indicators">
              {HERO_COPY.benefits.map((benefit) => (
                <li key={benefit.id}>
                  <span className="tm-indicator-icon" aria-hidden="true">
                    <HomeIcon name={benefit.icon} />
                  </span>
                  <span>{benefit.label}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="tm-hero-visual">
            <CinematicLightTrails />
            <FloatingRightUpper onSelectDestination={onSelectDestination} />
          </div>
        </div>

        <div className="tm-hero-lower-deck">
          <FloatingLeftCluster onSelectDestination={onSelectDestination} />

          <HeroTripPlanner
            user={user}
            destination={destination}
            onDestinationChange={onDestinationChange}
            highlight={plannerHighlight}
          />

          <FloatingRightLower />
        </div>

        <div className="tm-hero-foot">
          <a href="#destinations" className="tm-scroll-cue">
            <span className="tm-scroll-arrow" aria-hidden="true">
              ↓
            </span>
            <span>Explore popular destinations</span>
          </a>

          {!reduced && (
            <button
              type="button"
              className="tm-motion-toggle"
              aria-pressed={paused}
              onClick={() => {
                resetParallax();
                onTogglePause();
              }}
            >
              <HomeIcon name={paused ? "play" : "pause"} />
              <span>{paused ? "Resume motion" : "Pause motion"}</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
