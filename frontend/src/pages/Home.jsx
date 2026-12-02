import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import WallpaperNavbar from "../components/home/WallpaperNavbar";
import CinematicWordmark from "../components/home/CinematicWordmark";
import HeroIntro from "../components/home/HeroIntro";
import HeroMist from "../components/home/HeroMist";
import QuickTripPlanner from "../components/home/QuickTripPlanner";
import ExploreSriLanka from "../components/home/ExploreSriLanka";
import HomeClosingSections from "../components/home/HomeClosingSections";

const poster = "/images/sigiriya-cinematic.png";
const video = "/videos/sigiriya-cinematic.mp4";
const reducedMotionQuery = "(prefers-reduced-motion: reduce)";
const themeKey = "tripmate.home.theme";

const wallpaperStyle = {
  position: "fixed",
  inset: 0,
  display: "block",
  width: "100%",
  height: "100%",
  objectFit: "cover",
};

function subscribeToMotionPreference(onChange) {
  const preference = window.matchMedia(reducedMotionQuery);
  preference.addEventListener("change", onChange);
  return () => preference.removeEventListener("change", onChange);
}

function prefersReducedMotion() {
  return window.matchMedia(reducedMotionQuery).matches;
}

export default function Home() {
  const reducedMotion = useSyncExternalStore(subscribeToMotionPreference, prefersReducedMotion);
  const [videoFailed, setVideoFailed] = useState(false);
  const [destination, setDestination] = useState("");
  const [belowHero, setBelowHero] = useState(false);
  const heroRef = useRef(null);
  const [theme, setTheme] = useState(() => localStorage.getItem(themeKey) === "light" ? "light" : "dark");

  useEffect(() => {
    if (!("IntersectionObserver" in window)) return;
    const hero = heroRef.current;
    const observer = new IntersectionObserver(([entry]) => {
      setBelowHero(!entry.isIntersecting && entry.boundingClientRect.bottom <= 72);
    }, { rootMargin: "-72px 0px 0px" });
    observer.observe(hero);
    return () => observer.disconnect();
  }, []);

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    localStorage.setItem(themeKey, next);
    setTheme(next);
  }

  function selectDestination(name) {
    setDestination(name);
    document.getElementById("trip-planner")?.scrollIntoView({
      behavior: reducedMotion ? "instant" : "smooth",
      block: "center",
    });
    document.getElementById("quick-trip-destination")?.focus({ preventScroll: true });
  }

  return (
    <div className="wall-home-scene" data-theme={theme}>
      {reducedMotion || videoFailed
        ? <img src={poster} alt="Sigiriya at sunset" style={wallpaperStyle} />
        : <video
          aria-label="Sigiriya at sunset"
          src={video}
          poster={poster}
          style={wallpaperStyle}
          autoPlay
          loop
          muted
          playsInline
          onError={() => setVideoFailed(true)}
        />}
      <div className="wall-hero-stage" ref={heroRef}>
        <CinematicWordmark />
        <HeroMist />
        <HeroIntro />
      </div>
      <WallpaperNavbar theme={theme} onToggleTheme={toggleTheme} belowHero={belowHero} />
      <div className="home-discovery">
        <QuickTripPlanner destination={destination} onDestinationChange={setDestination} reducedMotion={reducedMotion} />
        <ExploreSriLanka onSelectDestination={selectDestination} reducedMotion={reducedMotion} />
        <HomeClosingSections onSelectDestination={selectDestination} reducedMotion={reducedMotion} />
      </div>
    </div>
  );
}
