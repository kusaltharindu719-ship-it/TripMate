import { useEffect, useRef, useState } from "react";
import { useSession } from "../auth/session";
import CinematicHero from "../components/home/CinematicHero";
import PopularDestinations from "../components/home/PopularDestinations";
import ImmersiveExperiences from "../components/home/ImmersiveExperiences";
import TravelBenefits from "../components/home/TravelBenefits";
import FinalCTA from "../components/home/FinalCTA";
import HomeFooter from "../components/home/HomeFooter";
import useHomeMotion from "../components/home/useHomeMotion";
import "../styles/home.css";

const THEME_STORAGE_KEY = "tripmate.home.theme";
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

export default function Home() {
  const rootRef = useRef(null);
  const { user } = useSession();

  const [theme, setTheme] = useState(() =>
    localStorage.getItem(THEME_STORAGE_KEY) === "light" ? "light" : "dark"
  );
  const [reduced, setReduced] = useState(
    () => window.matchMedia(REDUCED_MOTION_QUERY).matches
  );
  const [paused, setPaused] = useState(false);
  const [destination, setDestination] = useState("");
  const [plannerHighlight, setPlannerHighlight] = useState(false);

  const motionActive = !reduced && !paused;

  useHomeMotion(rootRef, motionActive);

  useEffect(() => {
    const media = window.matchMedia(REDUCED_MOTION_QUERY);
    const onChange = (event) => setReduced(event.matches);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (!plannerHighlight) return undefined;
    const timer = setTimeout(() => setPlannerHighlight(false), 1400);
    return () => clearTimeout(timer);
  }, [plannerHighlight]);

  function handleThemeChange() {
    const next = theme === "dark" ? "light" : "dark";
    localStorage.setItem(THEME_STORAGE_KEY, next);
    setTheme(next);
  }

  function handleSelectDestination(name) {
    setDestination(name);
    setPlannerHighlight(true);
    const plannerEl = document.getElementById("trip-planner");
    if (plannerEl) {
      plannerEl.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" });
      const destInput = plannerEl.querySelector('input[name="destination"]');
      destInput?.focus({ preventScroll: true });
    }
  }

  return (
    <div
      ref={rootRef}
      className="tm-home"
      data-theme={theme}
      data-motion={motionActive ? "on" : "off"}
    >
      <main className="tm-main">
        <CinematicHero
          theme={theme}
          onThemeChange={handleThemeChange}
          user={user}
          motion={motionActive}
          reduced={reduced}
          paused={paused}
          onTogglePause={() => setPaused((prev) => !prev)}
          destination={destination}
          onDestinationChange={setDestination}
          plannerHighlight={plannerHighlight}
          onSelectDestination={handleSelectDestination}
        />

        <PopularDestinations
          user={user}
          onSelectDestination={handleSelectDestination}
        />

        <ImmersiveExperiences onSelectDestination={handleSelectDestination} />

        <TravelBenefits />

        <FinalCTA user={user} />
      </main>

      <HomeFooter user={user} />
    </div>
  );
}
