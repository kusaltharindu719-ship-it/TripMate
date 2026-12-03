import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import HomeIcon from "./HomeIcons";
import MediaFrame from "./MediaFrame";
import { POPULAR_DESTINATIONS } from "../../data/homeContent";
import { roleHomes } from "../../auth/session";

export default function PopularDestinations({ user, onSelectDestination }) {
  const trackRef = useRef(null);
  const [activeSlide, setActiveSlide] = useState(0);

  const exploreTo =
    user?.role === "traveler"
      ? "/traveler/create-trip"
      : user
        ? roleHomes[user.role] || "/register"
        : "/register";

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return undefined;

    const handleScroll = () => {
      const cards = Array.from(track.children);
      if (!cards.length) return;
      const trackCenter = track.scrollLeft + track.clientWidth / 2;
      let closestIdx = 0;
      let minDist = Infinity;
      cards.forEach((card, idx) => {
        const cardCenter = card.offsetLeft + card.offsetWidth / 2;
        const dist = Math.abs(trackCenter - cardCenter);
        if (dist < minDist) {
          minDist = dist;
          closestIdx = idx;
        }
      });
      setActiveSlide(closestIdx);
    };

    track.addEventListener("scroll", handleScroll, { passive: true });
    return () => track.removeEventListener("scroll", handleScroll);
  }, []);

  function scrollToSlide(index) {
    const track = trackRef.current;
    if (!track || !track.children[index]) return;
    const targetCard = track.children[index];
    track.scrollTo({
      left: targetCard.offsetLeft - 16,
      behavior: "smooth",
    });
    setActiveSlide(index);
  }

  function handleStep(delta) {
    const next = (activeSlide + delta + POPULAR_DESTINATIONS.length) % POPULAR_DESTINATIONS.length;
    scrollToSlide(next);
  }

  return (
    <section
      className="tm-section tm-destinations"
      id="destinations"
      aria-labelledby="tm-destinations-heading"
    >
      <div className="tm-container">
        <header className="tm-section-header">
          <div className="tm-section-title-wrap">
            <p className="tm-eyebrow">TOP PLACES TO EXPLORE</p>
            <h2 id="tm-destinations-heading" className="tm-section-heading">
              Popular Destinations
            </h2>
            <p className="tm-section-sub">
              Iconic landmarks, scenic escapes, and cultural treasures across Sri Lanka.
            </p>
          </div>

          <div className="tm-section-actions">
            <div className="tm-carousel-controls">
              <button
                type="button"
                className="tm-circle-nav"
                aria-label="Previous destination"
                onClick={() => handleStep(-1)}
              >
                <HomeIcon name="chevronLeft" />
              </button>
              <button
                type="button"
                className="tm-circle-nav"
                aria-label="Next destination"
                onClick={() => handleStep(1)}
              >
                <HomeIcon name="chevronRight" />
              </button>
            </div>

            <Link className="tm-outline-cta" to={exploreTo}>
              <span>Explore All Destinations</span>
              <HomeIcon name="arrow" />
            </Link>
          </div>
        </header>

        <div
          className="tm-dest-grid"
          ref={trackRef}
          role="region"
          aria-label="Sri Lankan destinations"
        >
          {POPULAR_DESTINATIONS.map((dest) => (
            <article className="tm-dest-card" key={dest.id}>
              <MediaFrame
                className="tm-dest-media"
                src={dest.photo}
                alt={`${dest.name} — ${dest.category}`}
                fallbackKind={dest.fallbackKind}
                expectedAsset={dest.expectedAsset}
                lazy
              />
              <div className="tm-dest-scrim" aria-hidden="true" />

              <button
                type="button"
                className="tm-dest-trigger"
                aria-label={`Plan a trip to ${dest.name}`}
                onClick={() => onSelectDestination(dest.name)}
              >
                <span className="tm-card-action-orb" aria-hidden="true">
                  <HomeIcon name="arrowUpRight" />
                </span>

                <div className="tm-dest-copy">
                  <span className="tm-dest-tag">
                    <HomeIcon name="pin" />
                    <span>{dest.category}</span>
                  </span>
                  <h3>{dest.name}</h3>
                  <p className="tm-dest-summary">{dest.summary}</p>
                </div>
              </button>
            </article>
          ))}
        </div>

        <div className="tm-dest-dots" role="tablist" aria-label="Destination carousel position">
          {POPULAR_DESTINATIONS.map((dest, idx) => (
            <button
              key={dest.id}
              type="button"
              role="tab"
              aria-selected={idx === activeSlide}
              aria-label={`Show ${dest.name}`}
              className={`tm-dot${idx === activeSlide ? " is-active" : ""}`}
              onClick={() => scrollToSlide(idx)}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
