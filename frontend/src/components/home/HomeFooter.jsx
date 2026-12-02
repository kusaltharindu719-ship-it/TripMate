import { Link } from "react-router-dom";
import HomeIcon from "./HomeIcons";
import { roleHomes } from "../../auth/session";

export default function HomeFooter({ user }) {
  const workspaceTo = user && Object.hasOwn(roleHomes, user.role) ? roleHomes[user.role] : "/register";

  return (
    <footer className="tm-footer">
      <div className="tm-container">
        <div className="tm-footer-top">
          <div className="tm-footer-brand">
            <a className="tm-brand" href="#home" aria-label="TripMate top">
              <span className="tm-brand-mark" aria-hidden="true">
                <HomeIcon name="compass" />
              </span>
              <span className="tm-brand-text">TripMate</span>
            </a>
            <p>
              Intelligent route planning, boutique stays, local dining, and transport coordination for travel across Sri Lanka.
            </p>
          </div>

          <div className="tm-footer-cols">
            <div className="tm-footer-col">
              <h3>Explore</h3>
              <ul>
                <li><a href="#destinations">Popular Destinations</a></li>
                <li><a href="#experiences">Immersive Experiences</a></li>
                <li><a href="#how-it-works">How It Works</a></li>
              </ul>
            </div>

            <div className="tm-footer-col">
              <h3>Travel Planning</h3>
              <ul>
                <li><a href="#trip-planner">Plan Your Trip</a></li>
                <li>
                  <Link to={user?.role === "traveler" ? "/traveler/create-trip" : "/register"}>
                    Create Itinerary
                  </Link>
                </li>
                <li><Link to="/login">Log In</Link></li>
              </ul>
            </div>

            <div className="tm-footer-col">
              <h3>Accounts &amp; Partners</h3>
              <ul>
                <li><Link to={workspaceTo}>{user ? "My Workspace" : "Traveler Onboarding"}</Link></li>
                <li><Link to="/register">Accommodation &amp; Dining</Link></li>
                <li><Link to="/register">Driver Onboarding</Link></li>
              </ul>
            </div>
          </div>
        </div>

        <div className="tm-footer-bottom">
          <small>© {new Date().getFullYear()} TripMate · Travel Planning for Sri Lanka.</small>
        </div>
      </div>
    </footer>
  );
}
