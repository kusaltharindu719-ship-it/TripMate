const PATHS = {
  compass: [
    "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z",
    "m15.8 8.2-2.2 5.4-5.4 2.2 2.2-5.4 5.4-2.2Z",
  ],
  sun: [
    "M12 2v2m0 16v2M2 12h2m16 0h2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41",
    "M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
  ],
  moon: ["M20.6 15.4A8.7 8.7 0 0 1 8.6 3.4a8.8 8.8 0 1 0 12 12Z"],
  arrow: ["M4 12h15m-5-5 5 5-5 5"],
  arrowUpRight: ["M7 17 17 7M8 7h9v9"],
  chevronLeft: ["m15 18-6-6 6-6"],
  chevronRight: ["m9 18 6-6-6-6"],
  pin: [
    "M19 10c0 5.5-7 11-7 11S5 15.5 5 10a7 7 0 1 1 14 0Z",
    "M14.5 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z",
  ],
  calendar: ["M4 7h16v13H4z", "M4 11h16M8 4v4m8-4v4"],
  people: [
    "M16 20H3v-2a4 4 0 0 1 4-4h5a4 4 0 0 1 4 4v2Z",
    "M18 14a4 4 0 0 1 3 4v2M13 7.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0Z",
    "M15.5 4.2a3 3 0 0 1 0 6.6",
  ],
  route: [
    "M7 6h9a3 3 0 0 1 0 6H8a3 3 0 0 0 0 6h9",
    "M7 6a2 2 0 1 0-4 0 2 2 0 0 0 4 0Zm14 12a2 2 0 1 0-4 0 2 2 0 0 0 4 0Z",
  ],
  bed: ["M3 7v13m18-5v5M3 17h18v-3a2 2 0 0 0-2-2H3m3 0V9h5v3"],
  car: [
    "M5 17v2m14-2v2M3 16v-4l2.8-5h12.4L21 12v4H3Z",
    "M3 12h18M7 14.2h1m8 0h1",
  ],
  dining: [
    "M4 3v7a3 3 0 0 0 3 3h1v8M7 3v5M10 3v7",
    "M17 3c1.8 1.8 2 4.8.5 7L17 21v-8.5c-1.5-.7-2-2.6-2-4.5 0-2.5 1-3.8 2-5Z",
  ],
  spark: ["M12 3l2.2 6.2L20.5 12l-6.3 2.2L12 20.5l-2.2-6.3L3.5 12l6.3-2.8L12 3Z"],
  search: ["M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16Z", "m20 20-3.8-3.8"],
  pause: ["M9 5v14M15 5v14"],
  play: ["m8 5 11 7-11 7V5Z"],
  menu: ["M4 7h16M4 12h16M4 17h16"],
  close: ["m6 6 12 12M18 6 6 18"],
  wildlife: [
    "M4 14c0-4 3-7 7.5-7 3.8 0 6.5 2.3 6.5 5.6V19M9 19v-4.5c0-1 .8-1.5 1.8-1.5h2.4c1 0 1.8.5 1.8 1.5V19",
    "M18 11c2 0 3 1.4 3 3.2 0 1.5-.8 2.8-1.8 2.8M6.5 10.5h.1",
  ],
  leaf: [
    "M19 5c-7 0-12 4.5-13 12 7.5-1 12-6 13-12Z",
    "M6 17c3.5-3.5 7-6 11-8.5",
  ],
  wave: [
    "M3 14c2.5-3.5 6.5-5 10.5-3.5 2.4.9 3.6 3.5 6.5 3.5",
    "M3 18.5c2.2-2.2 5-2.8 7.5-1.5 2.4 1.2 5.2 1.2 8-1",
    "M7 9a4 4 0 0 1 7.6-1.5",
  ],
  temple: [
    "M4 20h16M6 20v-6h12v6M8 14v-3.5a4 4 0 0 1 8 0V14",
    "M12 3v3.5M10 6.5h4",
  ],
  check: ["m5 12.5 4.2 4.2L19 7"],
  trophy: ["M8 4h8v6a4 4 0 0 1-8 0V4Zm0 2H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4m-4 2v5m-4 1h8"],
};

export default function HomeIcon({ name, className = "" }) {
  const list = PATHS[name] || PATHS.compass;
  return (
    <svg
      className={`tm-icon ${className}`.trim()}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {list.map((d, idx) => (
        <path key={idx} d={d} />
      ))}
    </svg>
  );
}
