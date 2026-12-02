import { Link } from "react-router-dom";
import { useSession } from "../../auth/session";
import HomeIcon from "./HomeIcons";
import "../../styles/hero-intro.css";

const tripPath = "/traveler/create-trip";

export default function HeroIntro() {
  const { user } = useSession();

  return (
    <main className="wall-hero-intro" aria-labelledby="wall-hero-title">
      <div className="wall-hero-copy">
        <p className="wall-hero-eyebrow">
          <span aria-hidden="true" />
          Your Journey Begins Here
        </p>
        <h1 id="wall-hero-title">
          <span className="wall-hero-headline-clip">
            <span className="wall-hero-headline-line">Discover Sri Lanka.</span>
          </span>{" "}
          <span className="wall-hero-headline-clip">
            <span className="wall-hero-headline-line wall-hero-headline-accent">Your Way.</span>
          </span>
        </h1>
        <div className="wall-hero-description">
          <p>One island. Endless possibilities.</p>
          <p>Uncover hidden gems, create your own adventures and experience Sri Lanka like never before.</p>
        </div>
        <div className="wall-hero-actions">
          <a className="wall-hero-explore" href="#destinations">
            Start Exploring <HomeIcon name="arrowUpRight" />
          </a>
          {(!user || user.role === "traveler") && (
            <Link className="wall-hero-plan" to={tripPath}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"
                strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Zm6-3v15m6-12v15" />
              </svg>
              Plan Your Trip
            </Link>
          )}
        </div>
      </div>
    </main>
  );
}
