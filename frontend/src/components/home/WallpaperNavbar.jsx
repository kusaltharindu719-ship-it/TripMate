import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { roleHomes, useLogout, useSession } from "../../auth/session";
import HomeIcon from "./HomeIcons";
import "../../styles/wallpaper-navbar.css";

const tripPath = "/traveler/create-trip";

function moveTabIndicator(tabs, target = tabs.querySelector("[aria-current='page']")) {
  if (!target) return;
  tabs.style.setProperty("--wall-tab-x", `${target.offsetLeft}px`);
  tabs.style.setProperty("--wall-tab-y", `${target.offsetTop}px`);
  tabs.style.setProperty("--wall-tab-width", `${target.offsetWidth}px`);
  tabs.style.setProperty("--wall-tab-height", `${target.offsetHeight}px`);
}

export default function WallpaperNavbar({ theme, onToggleTheme, belowHero }) {
  const { user } = useSession();
  const logout = useLogout();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButton = useRef(null);
  const menu = useRef(null);
  const tabsRef = useRef(null);
  const previewedTab = useRef(null);
  const menuId = useId();
  const workspace = user && Object.hasOwn(roleHomes, user.role) ? roleHomes[user.role] : null;
  const canPlan = !user || user.role === "traveler";
  const planTarget = user ? tripPath : "/login";
  const planState = user ? undefined : { from: tripPath };

  useEffect(() => {
    if (!menuOpen) return;
    const frame = requestAnimationFrame(() => menu.current?.querySelector("a")?.focus());
    return () => cancelAnimationFrame(frame);
  }, [menuOpen]);

  useLayoutEffect(() => {
    const tabs = tabsRef.current;
    const update = () => moveTabIndicator(tabs, previewedTab.current || undefined);
    const observer = new ResizeObserver(update);
    observer.observe(tabs);
    tabs.querySelectorAll("[data-wall-tab]").forEach(tab => observer.observe(tab));
    update();
    return () => observer.disconnect();
  }, [canPlan]);

  function previewTab(tabs, target) {
    previewedTab.current = target;
    moveTabIndicator(tabs, target || undefined);
  }

  function closeMenu() {
    setMenuOpen(false);
  }

  function searchDestinations() {
    const destination = document.getElementById("quick-trip-destination");
    destination?.closest("section")?.scrollIntoView({ block: "center" });
    destination?.focus({ preventScroll: true });
  }

  return (
    <header className="wall-nav" data-theme={theme} data-surface={belowHero ? "light" : undefined} onKeyDown={event => {
      if (event.key === "Escape" && menuOpen) {
        closeMenu();
        menuButton.current?.focus();
      }
    }}>
      <div className="wall-nav-inner">
        <Link to={workspace || "/"} aria-label={workspace ? "TripMate dashboard" : "TripMate home"}
          className="wall-brand" onClick={closeMenu}>
          <img src="/images/tripmate-logo.svg" alt="" width="40" height="40"/>
          <span>TripMate</span>
        </Link>
        <nav ref={menu} aria-label="Home navigation" id={menuId} className={`wall-links${menuOpen ? " is-open" : ""}`}>
          <div className="wall-tabs" ref={tabsRef}
            onPointerOver={event => {
              if (event.pointerType === "touch") return;
              const tab = event.target.closest("[data-wall-tab]");
              if (tab) previewTab(event.currentTarget, tab);
            }}
            onPointerLeave={event => previewTab(event.currentTarget, null)}
            onFocus={event => {
              if (event.target.matches("[data-wall-tab]")) previewTab(event.currentTarget, event.target);
            }}
            onBlur={event => {
              if (!event.currentTarget.contains(event.relatedTarget)) previewTab(event.currentTarget, null);
            }}>
            <span className="wall-tab-indicator" aria-hidden="true"/>
            <Link data-wall-tab to="/" aria-current="page" onClick={closeMenu}>Home</Link>
            <a data-wall-tab href="#destinations" onClick={closeMenu}>Destinations</a>
            <a data-wall-tab href="#experiences" onClick={closeMenu}>Experiences</a>
            {canPlan
              ? <Link data-wall-tab to={planTarget} state={planState} onClick={closeMenu}>Plan Trip</Link>
              : <span data-wall-tab role="link" aria-disabled="true">Plan Trip</span>}
            <span data-wall-tab role="link" aria-disabled="true" title="This section is not available yet">Deals</span>
          </div>
          <div className="wall-mobile-actions">
            {workspace ? <>
              <Link to={workspace} onClick={closeMenu}>Dashboard</Link>
              <button type="button" onClick={logout}>Sign Out</button>
            </> : <Link to="/login" onClick={closeMenu}>Log In</Link>}
            {canPlan && <Link className="wall-cta wall-plan-cta" to={planTarget} state={planState} onClick={closeMenu}>
              Plan Your Trip <HomeIcon name="arrow"/>
            </Link>}
          </div>
        </nav>
        <div className="wall-actions">
          <button className="wall-icon wall-search" type="button" onClick={searchDestinations}
            aria-label="Search destinations">
            <HomeIcon name="search"/>
          </button>
          <button className="wall-icon" type="button" onClick={onToggleTheme}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}>
            <HomeIcon name={theme === "dark" ? "sun" : "moon"}/>
          </button>
          {workspace
            ? <button className="wall-login" type="button" onClick={logout}>Sign Out</button>
            : <Link className="wall-login" to="/login">Log In</Link>}
          {canPlan
            ? <Link className="wall-cta wall-main-cta wall-plan-cta" to={planTarget} state={planState}>Plan Your Trip <HomeIcon name="arrow"/></Link>
            : workspace && <Link className="wall-cta wall-main-cta" to={workspace}>Dashboard <HomeIcon name="arrow"/></Link>}
          <button ref={menuButton} className="wall-icon wall-menu" type="button" aria-controls={menuId}
            aria-expanded={menuOpen} aria-label={menuOpen ? "Close navigation" : "Open navigation"}
            onClick={() => setMenuOpen(open => !open)}>
            <HomeIcon name={menuOpen ? "close" : "menu"}/>
          </button>
        </div>
      </div>
    </header>
  );
}
