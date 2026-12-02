import HomeIcon from "./HomeIcons";
import MediaFrame from "./MediaFrame";
import { IMMERSIVE_EXPERIENCES } from "../../data/homeContent";

export default function ImmersiveExperiences({ onSelectDestination }) {
  return (
    <section
      className="tm-section tm-experiences"
      id="experiences"
      aria-labelledby="tm-experiences-heading"
    >
      <div className="tm-container">
        <header className="tm-section-header">
          <div className="tm-section-title-wrap">
            <p className="tm-eyebrow">MORE THAN A TRIP</p>
            <h2 id="tm-experiences-heading" className="tm-section-heading">
              Immersive Experiences
            </h2>
            <p className="tm-section-sub">
              Discover Sri Lanka through its landscapes, wildlife, culture and coastlines.
            </p>
          </div>
        </header>

        <div className="tm-exp-grid">
          {IMMERSIVE_EXPERIENCES.map((exp) => (
            <article className="tm-exp-card" key={exp.id}>
              <MediaFrame
                className="tm-exp-media"
                src={exp.photo}
                alt={exp.title}
                fallbackKind={exp.fallbackKind}
                expectedAsset={exp.expectedAsset}
                lazy
              />
              <div className="tm-exp-scrim" aria-hidden="true" />

              <button
                type="button"
                className="tm-exp-trigger"
                aria-label={`Plan a trip inspired by ${exp.title}`}
                onClick={() => onSelectDestination(exp.suggestedDestination)}
              >
                <div className="tm-exp-top">
                  <span className="tm-exp-icon" aria-hidden="true">
                    <HomeIcon name={exp.icon} />
                  </span>
                  <span className="tm-card-action-orb" aria-hidden="true">
                    <HomeIcon name="arrowUpRight" />
                  </span>
                </div>

                <div className="tm-exp-copy">
                  <h3>{exp.title}</h3>
                  <p>{exp.description}</p>
                </div>
              </button>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
