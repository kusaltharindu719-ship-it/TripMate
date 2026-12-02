import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import HomeIcon from "./HomeIcons";
import { POPULAR_DESTINATIONS } from "../../data/homeContent";
import { readPlanner, rememberPlanner } from "../../auth/planner";
import { roleHomes } from "../../auth/session";

const TABS = [
  {
    id: "trip",
    label: "Plan a Trip",
    icon: "route",
    cta: "Create My Trip",
    hint: "Build a multi-stop route with dates and travelers.",
  },
  {
    id: "stays",
    label: "Stays",
    icon: "bed",
    cta: "Plan Trip for Stays",
    hint: "Accommodations and rooms attach directly inside your trip plan.",
  },
  {
    id: "transport",
    label: "Transport",
    icon: "car",
    cta: "Plan Trip for Transport",
    hint: "Request transport between stops and compare driver bids once your trip starts.",
  },
  {
    id: "experiences",
    label: "Experiences",
    icon: "compass",
    cta: "Plan Trip & Experiences",
    hint: "Choose an island focus below or begin with your top destination.",
  },
];

export default function HeroTripPlanner({
  user,
  destination,
  onDestinationChange,
  highlight,
}) {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("trip");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [travelers, setTravelers] = useState("2");
  const [error, setError] = useState("");

  const currentTab = TABS.find((t) => t.id === activeTab) || TABS[0];

  function handleSubmit(event) {
    event.preventDefault();
    const params = new URLSearchParams({
      destination: destination.trim(),
      start,
      end,
      travelers,
    });
    const draft = readPlanner(params);

    if (!["destination", "start", "end", "travelers"].every((key) => draft.has(key))) {
      setError("Enter a destination, a valid start and end date, and the number of travelers.");
      return;
    }

    setError("");
    const query = rememberPlanner(draft);
    const target =
      user?.role === "traveler"
        ? `/traveler/create-trip?${query}`
        : user
          ? roleHomes[user.role] || "/login"
          : `/register?${query}`;
    navigate(target);
  }

  return (
    <div
      id="trip-planner"
      className={`tm-planner-shell${highlight ? " is-highlighted" : ""}`}
    >
      {/* Top Layer: Mode Navigation */}
      <div className="tm-planner-top-layer">
        <div className="tm-planner-tabs" role="tablist" aria-label="Trip planning focus">
          {TABS.map((tab) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                className={`tm-planner-tab${isSelected ? " is-active" : ""}`}
                onClick={() => setActiveTab(tab.id)}
              >
                <HomeIcon name={tab.icon} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="tm-planner-context">
          <span>{currentTab.hint}</span>
          {user?.role === "traveler" && activeTab !== "trip" && (
            <Link to="/traveler" className="tm-planner-context-link">
              Open existing trips <HomeIcon name="arrowUpRight" />
            </Link>
          )}
          {activeTab === "experiences" && (
            <a href="#experiences" className="tm-planner-context-link">
              Browse below <HomeIcon name="arrowUpRight" />
            </a>
          )}
        </div>
      </div>

      {/* Bottom Layer: Functional Form */}
      <form className="tm-planner-form" aria-label="Trip planner" onSubmit={handleSubmit}>
        <div className="tm-planner-fields">
          <label className="tm-planner-field">
            <span className="tm-field-icon" aria-hidden="true">
              <HomeIcon name="pin" />
            </span>
            <span className="tm-field-meta">
              <span className="tm-field-label">Destination</span>
              <input
                name="destination"
                list="tm-destination-suggestions"
                autoComplete="off"
                placeholder="Where to?"
                maxLength={120}
                value={destination}
                onChange={(e) => {
                  onDestinationChange(e.target.value);
                  if (error) setError("");
                }}
                required
              />
            </span>
          </label>

          <label className="tm-planner-field">
            <span className="tm-field-icon" aria-hidden="true">
              <HomeIcon name="calendar" />
            </span>
            <span className="tm-field-meta">
              <span className="tm-field-label">Start date</span>
              <input
                type="date"
                name="start"
                value={start}
                onChange={(e) => {
                  const val = e.target.value;
                  setStart(val);
                  if (end && val && end < val) setEnd("");
                  if (error) setError("");
                }}
                required
              />
            </span>
          </label>

          <label className="tm-planner-field">
            <span className="tm-field-icon" aria-hidden="true">
              <HomeIcon name="calendar" />
            </span>
            <span className="tm-field-meta">
              <span className="tm-field-label">End date</span>
              <input
                type="date"
                name="end"
                min={start || undefined}
                value={end}
                onChange={(e) => {
                  setEnd(e.target.value);
                  if (error) setError("");
                }}
                required
              />
            </span>
          </label>

          <label className="tm-planner-field tm-planner-field-guests">
            <span className="tm-field-icon" aria-hidden="true">
              <HomeIcon name="people" />
            </span>
            <span className="tm-field-meta">
              <span className="tm-field-label">Travelers</span>
              <input
                type="number"
                name="travelers"
                min="1"
                max="999"
                value={travelers}
                onChange={(e) => {
                  setTravelers(e.target.value);
                  if (error) setError("");
                }}
                required
              />
            </span>
          </label>
        </div>

        <button className="tm-cta tm-planner-submit" type="submit">
          <span>{currentTab.cta}</span>
          <HomeIcon name="arrow" />
        </button>
      </form>

      <datalist id="tm-destination-suggestions">
        {POPULAR_DESTINATIONS.map((dest) => (
          <option key={dest.id} value={dest.name} />
        ))}
      </datalist>

      {user && user.role !== "traveler" && (
        <p className="tm-planner-role-note">
          Signed in as {user.role.replace("_", " ")}. Submitting opens your workspace dashboard.
        </p>
      )}

      {error && (
        <p className="tm-planner-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
