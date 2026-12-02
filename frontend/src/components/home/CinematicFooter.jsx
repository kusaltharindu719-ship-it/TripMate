import { Link } from "react-router-dom";
import { footerPhoto } from "../../data/homeEditorial";
import HomeIcon from "./HomeIcons";

const partners = [
  ["accommodation_owner", "Accommodation partners"],
  ["restaurant_owner", "Restaurant partners"],
  ["driver", "Drivers"],
];

export default function CinematicFooter() {
  return (
    <footer className="editorial-footer" aria-labelledby="editorial-footer-title" data-editorial-scene>
      <div className="editorial-footer-landscape" data-editorial-enter>
        <img src={footerPhoto} alt="" loading="lazy" decoding="async" data-editorial-parallax />
      </div>
      <div className="editorial-shell editorial-footer-content">
        <div className="editorial-footer-cta">
          <h2 className="editorial-heading" id="editorial-footer-title">
            <span className="editorial-mask"><span data-editorial-mask>Your next adventure</span></span>
            <span className="editorial-mask"><em data-editorial-mask>starts here.</em></span>
          </h2>
          <p data-editorial-copy>Explore more. Experience more. Make Sri Lanka your own.</p>
          <div className="editorial-footer-actions" data-editorial-copy>
            <a className="editorial-action editorial-action-sunset" href="#trip-planner">Plan Your Trip <HomeIcon name="arrowUpRight" /></a>
            <a className="editorial-action" href="#destinations">Explore Destinations</a>
          </div>
        </div>
        <div className="editorial-footer-links" data-editorial-copy>
          <div id="partner-registration">
            <h3>Become part of the journey.</h3>
            <ul>
              {partners.map(([role, label]) => (
                <li key={role}><Link to={`/register?role=${role}`}>{label} <HomeIcon name="arrowUpRight" /></Link></li>
              ))}
            </ul>
          </div>
          <nav aria-label="Footer navigation">
            <a href="#">Home</a>
            <a href="#destinations">Destinations</a>
            <a href="#experiences">Experiences</a>
            <a href="#trip-planner">Plan Your Trip</a>
            <a href="#partner-registration">Partner Registration</a>
          </nav>
        </div>
        <div className="editorial-footer-word editorial-mask" aria-hidden="true"><span data-editorial-mask>TRIPMATE</span></div>
        <small>© {new Date().getFullYear()} TripMate</small>
      </div>
    </footer>
  );
}
