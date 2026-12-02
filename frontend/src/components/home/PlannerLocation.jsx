import { useId, useState } from "react";
import HomeIcon from "./HomeIcons";

export default function PlannerLocation({ id, name, label, icon, value, placeholder, suggestions, open, onOpen, onChange }) {
  const listId = useId();
  const [highlight, setHighlight] = useState(-1);
  const matches = suggestions.filter(place => place.toLowerCase().includes(value.trim().toLowerCase())).slice(0, 6);
  const show = open && matches.length > 0;

  function pick(place) {
    onChange(place);
    onOpen(false);
    setHighlight(-1);
  }

  function handleKey(event) {
    if (event.key === "Escape") onOpen(false);
    if (event.key === "Enter" && show && matches[highlight]) {
      event.preventDefault();
      pick(matches[highlight]);
    }
    if (matches.length && ["ArrowDown", "ArrowUp"].includes(event.key)) {
      event.preventDefault();
      onOpen(true);
      setHighlight(index => {
        if (index < 0) return event.key === "ArrowDown" ? 0 : matches.length - 1;
        return (index + (event.key === "ArrowDown" ? 1 : matches.length - 1)) % matches.length;
      });
    }
  }

  return (
    <div className="quick-trip-segment" onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) onOpen(false);
    }}>
      <label htmlFor={id} className="quick-trip-label">{label}</label>
      <div className="quick-trip-value">
        <HomeIcon name={icon} />
        <input id={id} name={name} placeholder={placeholder} maxLength={120} required autoComplete="off"
          role="combobox" aria-autocomplete="list" aria-expanded={show} aria-controls={listId}
          aria-activedescendant={show && matches[highlight] ? `${listId}-${highlight}` : undefined}
          value={value} onClick={() => onOpen(true)} onFocus={() => { setHighlight(-1); onOpen(true); }}
          onKeyDown={handleKey} onChange={event => {
            setHighlight(-1);
            onChange(event.target.value);
            onOpen(true);
          }} />
      </div>
      <ul id={listId} role="listbox" aria-label={`${label} suggestions`} className="quick-trip-popover quick-trip-suggestions" hidden={!show}>
        {matches.map((place, index) => (
          <li key={place} id={`${listId}-${index}`} role="option" aria-selected={index === highlight}
            onPointerDown={event => event.preventDefault()} onClick={() => pick(place)}>
            <HomeIcon name="pin" />{place}
          </li>
        ))}
      </ul>
    </div>
  );
}
