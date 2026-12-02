import { Link } from "react-router-dom";
import HomeIcon from "./HomeIcons";
import MediaFrame from "./MediaFrame";
import { CTA_BANNER } from "../../data/homeContent";
import { roleHomes } from "../../auth/session";

export default function FinalCTA({ user }) {
  const ctaTarget =
    user?.role === "traveler"
      ? "/traveler/create-trip"
      : user
        ? roleHomes[user.role] || "/register"
        : "/register";

  return (
    <section className="tm-section tm-cta-section" aria-labelledby="tm-cta-heading">
      <div className="tm-container">
        <div className="tm-cta-banner">
          <MediaFrame
            className="tm-cta-media"
            src={CTA_BANNER.photo}
            alt="Sri Lankan coastal horizon at sunset"
            fallbackKind={CTA_BANNER.fallbackKind}
            expectedAsset={CTA_BANNER.expectedAsset}
            lazy
          />
          <div className="tm-cta-scrim" aria-hidden="true" />

          <div className="tm-cta-content">
            <p className="tm-eyebrow">{CTA_BANNER.eyebrow}</p>
            <h2 id="tm-cta-heading">
              {CTA_BANNER.headlineLead} <em>{CTA_BANNER.headlineAccent}</em>
            </h2>
            <p>{CTA_BANNER.description}</p>
          </div>

          <div className="tm-cta-action">
            <Link className="tm-cta tm-cta-large" to={ctaTarget}>
              <span>{CTA_BANNER.buttonLabel}</span>
              <HomeIcon name="arrow" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
