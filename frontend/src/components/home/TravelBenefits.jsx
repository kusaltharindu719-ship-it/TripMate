import HomeIcon from "./HomeIcons";
import { PLATFORM_BENEFITS } from "../../data/homeContent";

export default function TravelBenefits() {
  return (
    <section
      className="tm-section tm-benefits"
      id="how-it-works"
      aria-labelledby="tm-benefits-heading"
    >
      <span id="journey-builder" className="tm-anchor-alias" aria-hidden="true" />
      <div className="tm-container">
        <header className="tm-section-header">
          <div className="tm-section-title-wrap">
            <p className="tm-eyebrow">ONE SEAMLESS PLATFORM</p>
            <h2 id="tm-benefits-heading" className="tm-section-heading">
              How TripMate Brings It Together
            </h2>
            <p className="tm-section-sub">
              Organize destinations, stays, local dining, and private transfers inside one transparent travel workspace.
            </p>
          </div>
        </header>

        <div className="tm-benefits-grid">
          {PLATFORM_BENEFITS.map((benefit) => (
            <article className="tm-benefit-card" key={benefit.step}>
              <div className="tm-benefit-head">
                <span className="tm-benefit-icon" aria-hidden="true">
                  <HomeIcon name={benefit.icon} />
                </span>
                <span className="tm-benefit-step">STEP {benefit.step}</span>
              </div>

              <p className="tm-benefit-eyebrow">{benefit.eyebrow}</p>
              <h3>{benefit.title}</h3>
              <p className="tm-benefit-desc">{benefit.description}</p>

              <ul className="tm-benefit-list">
                {benefit.highlights.map((item) => (
                  <li key={item}>
                    <HomeIcon name="check" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
