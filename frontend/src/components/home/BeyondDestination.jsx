import HomeIcon from "./HomeIcons";
import { homepageExperiences } from "../../data/homeEditorial";

export default function BeyondDestination({ onSelectDestination }) {
  return (
    <section className="editorial-beyond" id="experiences" aria-labelledby="editorial-beyond-title" data-editorial-scene>
      <div className="editorial-shell">
        <header className="editorial-beyond-header">
          <p className="editorial-eyebrow" data-editorial-copy>The island is your playground</p>
          <h2 className="editorial-heading" id="editorial-beyond-title">
            <span className="editorial-mask"><span data-editorial-mask>Beyond the</span></span>
            <span className="editorial-mask"><em data-editorial-mask>Destination.</em></span>
          </h2>
          <p className="editorial-intro" data-editorial-copy>
            Every journey holds a new story. Discover the experiences that make Sri Lanka unforgettable.
          </p>
          <span className="editorial-index" aria-hidden="true">04 / 07</span>
        </header>
        <div className="editorial-experience-gallery">
          {homepageExperiences.map(({ id, name, destination, photo, detail }) => (
            <figure className={`editorial-experience editorial-experience-${id}`} key={id} data-editorial-enter>
              <button type="button" onClick={() => onSelectDestination(destination)}
                aria-label={`Plan ${name} in ${destination}`} aria-describedby={`editorial-experience-${id}-detail`}>
                <span className="editorial-experience-image">
                  <img src={photo} alt="" loading="lazy" decoding="async" data-editorial-parallax />
                </span>
                <span className="editorial-experience-caption">
                  <span><strong>{name}</strong><span className="editorial-experience-detail" id={`editorial-experience-${id}-detail`}>{detail}</span></span>
                  <HomeIcon name="arrowUpRight" />
                </span>
              </button>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
