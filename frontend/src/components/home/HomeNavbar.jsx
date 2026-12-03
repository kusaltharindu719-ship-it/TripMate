import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import HomeIcon from "./HomeIcons";
import { POPULAR_DESTINATIONS } from "../../data/homeContent";
import { roleHomes, useLogout } from "../../auth/session";

const NAV_ITEMS = [
  { href: "#home", label: "Home" },
  { href: "#destinations", label: "Destinations" },
  { href: "#experiences", label: "Experiences" },
  { href: "#trip-planner", label: "Plan Trip" },
  { href: "#how-it-works", label: "How It Works" },
];

export default function HomeNavbar({ theme, onThemeChange, user, onSelectDestination }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [scrolled, setScrolled] = useState(false);
  const [active, setActive] = useState("#home");
  const searchInputRef = useRef(null);
  const searchPanelRef = useRef(null);
  const logout = useLogout();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const ids = ["home", "destinations", "experiences", "trip-planner", "how-it-works"];
    const elements = ids.map((id) => document.getElementById(id)).filter(Boolean);
    if (!elements.length) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target?.id) {
          setActive(`#${visible[0].target.id}`);
        }
      },
      { rootMargin: "-25% 0px -55% 0px", threshold: [0.15, 0.35, 0.6] }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (searchOpen) {
      searchInputRef.current?.focus();
    }
  }, [searchOpen]);

  useEffect(() => {
    if (!searchOpen) return undefined;
    function handleOutside(event) {
      if (searchPanelRef.current && !searchPanelRef.current.contains(event.target)) {
        setSearchOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [searchOpen]);

  const filteredDestinations = POPULAR_DESTINATIONS.filter((item) => {
    const term = query.trim().toLowerCase();
    if (!term) return true;
    return (
      item.name.toLowerCase().includes(term) ||
      item.category.toLowerCase().includes(term) ||
      item.province.toLowerCase().includes(term)
    );
  });

  function pickDestination(name) {
    setSearchOpen(false);
    setMenuOpen(false);
    setQuery("");
    onSelectDestination(name);
  }

  function handleNavKeyDown(event) {
    if (event.key === "Escape") {
      setSearchOpen(false);
      if (menuOpen) {
        setMenuOpen(false);
        event.currentTarget.querySelector(".tm-menu-toggle")?.focus();
      }
    }
  }

  const workspaceHome = user && Object.hasOwn(roleHomes, user.role) ? roleHomes[user.role] : "/";
  const planHref =
    user?.role === "traveler"
      ? "/traveler/create-trip"
      : user
        ? workspaceHome
        : "#trip-planner";

  return (
    <header
      className={`tm-nav${scrolled ? " is-scrolled" : ""}`}
      onKeyDown={handleNavKeyDown}
    >
      <div className="tm-nav-inner">
        <a className="tm-brand" href="#home" aria-label="TripMate home">
          <span className="tm-brand-mark" aria-hidden="true">
            <HomeIcon name="compass" />
          </span>
          <span className="tm-brand-text">TripMate</span>
        </a>

        <nav
          id="tm-main-navigation"
          className={`tm-nav-links${menuOpen ? " is-open" : ""}`}
          aria-label="Home navigation"
        >
          {NAV_ITEMS.map(({ href, label }) => (
            <a
              key={href}
              href={href}
              aria-current={active === href ? "location" : undefined}
              onClick={() => {
                setActive(href);
                setMenuOpen(false);
              }}
            >
              {label}
            </a>
          ))}

          <div className="tm-mobile-drawer-actions">
            {user ? (
              <>
                <Link to={workspaceHome} onClick={() => setMenuOpen(false)}>
                  Dashboard
                </Link>
                <button type="button" onClick={logout}>
                  Sign Out
                </button>
              </>
            ) : (
              <Link to="/login" onClick={() => setMenuOpen(false)}>
                Log In
              </Link>
            )}
            <a
              className="tm-cta tm-cta-full"
              href={planHref}
              onClick={() => setMenuOpen(false)}
            >
              Plan Your Trip <HomeIcon name="arrow" />
            </a>
          </div>
        </nav>

        <div className="tm-nav-actions">
          <div className="tm-search-anchor" ref={searchPanelRef}>
            <button
              type="button"
              className="tm-icon-btn"
              aria-label="Search destinations"
              aria-expanded={searchOpen}
              aria-controls="tm-dest-search-popover"
              onClick={() => setSearchOpen((prev) => !prev)}
            >
              <HomeIcon name={searchOpen ? "close" : "search"} />
            </button>

            {searchOpen && (
              <div
                id="tm-dest-search-popover"
                className="tm-search-popover"
                role="dialog"
                aria-label="Destination quick search"
              >
                <div className="tm-search-input-wrap">
                  <HomeIcon name="search" />
                  <input
                    ref={searchInputRef}
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search Sigiriya, Ella, Kandy..."
                    aria-label="Filter Sri Lankan destinations"
                  />
                </div>
                <ul className="tm-search-results">
                  {filteredDestinations.length > 0 ? (
                    filteredDestinations.map((dest) => (
                      <li key={dest.id}>
                        <button type="button" onClick={() => pickDestination(dest.name)}>
                          <span>
                            <strong>{dest.name}</strong>
                            <small>{dest.category}</small>
                          </span>
                          <HomeIcon name="arrowUpRight" />
                        </button>
                      </li>
                    ))
                  ) : (
                    <li className="tm-search-empty">No matching destinations. Try Sigiriya or Ella.</li>
                  )}
                </ul>
              </div>
            )}
          </div>

          <button
            type="button"
            className="tm-icon-btn"
            onClick={onThemeChange}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            title={theme === "dark" ? "Light mode" : "Dark mode"}
          >
            <HomeIcon name={theme === "dark" ? "sun" : "moon"} />
          </button>

          {user ? (
            <>
              <Link className="tm-nav-text-link" to={workspaceHome}>
                Dashboard
              </Link>
              <button
                type="button"
                className="tm-nav-text-link tm-signout-btn"
                onClick={logout}
              >
                Sign Out
              </button>
            </>
          ) : (
            <Link className="tm-nav-text-link" to="/login">
              Log In
            </Link>
          )}

          {user?.role === "traveler" ? (
            <Link className="tm-cta tm-nav-cta" to="/traveler/create-trip">
              Plan Your Trip <HomeIcon name="arrow" />
            </Link>
          ) : (
            <a className="tm-cta tm-nav-cta" href={planHref}>
              Plan Your Trip <HomeIcon name="arrow" />
            </a>
          )}

          <button
            type="button"
            className="tm-icon-btn tm-menu-toggle"
            aria-expanded={menuOpen}
            aria-controls="tm-main-navigation"
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            <HomeIcon name={menuOpen ? "close" : "menu"} />
          </button>
        </div>
      </div>
    </header>
  );
}
