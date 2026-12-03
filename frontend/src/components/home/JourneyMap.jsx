import { useState } from "react";
import HomeIcon from "./HomeIcons";
import { journeyStages } from "../../data/homeEditorial";

const coast = "M112 35l-12-9 11-12 17 2 9 9 17 4 7 11-5 13 8 16 12 14 2 13 13 13 8 20 17 22 9 24 14 20 5 23 16 26 7 30-8 21 1 17-15 35-18 20-26 16-35 10-24-9-21-19-19-29-13-36-10-24-3-29-13-14-9-27 4-22 7-31 11-32 7-11-11-10-3-14 16-4 10 7 1 13 9 4 8-13 8-13 7-14-8-5-12-2-7 7-9-7z";
const route = "M99 188C107 170 136 165 151 147S175 104 161 118C142 139 146 186 173 223S223 254 218 285C213 321 197 340 165 359";

export default function JourneyMap() {
  const [active, setActive] = useState(0);
  const stage = journeyStages[active];

  return (
    <section className="editorial-journey" id="how-it-works" aria-labelledby="editorial-journey-title" data-editorial-scene>
      <div className="editorial-shell editorial-journey-grid">
        <div className="editorial-journey-copy">
          <p className="editorial-eyebrow" data-editorial-copy>From dream to destination</p>
          <h2 className="editorial-heading" id="editorial-journey-title">
            <span className="editorial-mask"><span data-editorial-mask>Your journey,</span></span>
            <span className="editorial-mask"><em data-editorial-mask>simplified.</em></span>
          </h2>
          <p className="editorial-intro" data-editorial-copy>Everything you need to create your perfect Sri Lankan adventure.</p>
          <div className="editorial-journey-steps" role="group" aria-label="Journey stages">
            {journeyStages.map(({ name }, index) => (
              <button key={name} type="button" aria-pressed={index === active} aria-controls="editorial-journey-detail"
                onClick={() => setActive(index)}>{name}</button>
            ))}
          </div>
          <div className="editorial-journey-detail" id="editorial-journey-detail" aria-live="polite">
            <HomeIcon name={stage.icon} />
            <div>
              <h3><span>{String(active + 1).padStart(2, "0")}</span> {stage.name}</h3>
              <p>{stage.description}</p>
            </div>
          </div>
        </div>
        <div className="editorial-map" role="group" aria-label="Illustrated Sri Lanka journey map">
          <svg viewBox="0 0 340 430" aria-hidden="true">
            <defs>
              <clipPath id="editorial-island-coast"><path d={coast} /></clipPath>
              <mask id="editorial-route-reveal" maskUnits="userSpaceOnUse" x="0" y="0" width="340" height="430">
                <path d={route} pathLength="1" fill="none" stroke="#fff" strokeWidth="8"
                  strokeDasharray="1" strokeDashoffset="0" data-journey-mask />
              </mask>
            </defs>
            <g fill="none" stroke="#d9c9b4" opacity=".35">
              <ellipse cx="170" cy="215" rx="142" ry="186" />
              <ellipse cx="170" cy="215" rx="156" ry="201" />
            </g>
            <path d={coast} fill="#dce3d4" stroke="#839a88" strokeWidth="1.2" />
            <g clipPath="url(#editorial-island-coast)" fill="none" stroke="#a1b19b" strokeWidth="1" opacity=".65">
              <path d="M68 163c43 0 47-51 101-63s70 1 96 45M59 188c55 0 59-57 117-72 36-9 64 5 85 34M68 225c38-7 61-63 114-75 29-7 60 13 82 32M69 258c43-7 41-43 98-70 45-21 78 2 108 29M70 277c42-4 71-53 116-66 48-14 70 8 91 37M82 302c45-12 62-51 106-64 58-18 88 16 100 29M87 327c54-16 71-44 111-60 44-18 73 1 90 17M101 349c63-22 78-52 120-62 29-7 46 3 61 17M112 366c53-16 72-44 113-55 24-6 44 1 57 12M124 383c57-23 73-48 109-55 16-3 27 1 34 5" />
            </g>
            <path d={route} fill="none" stroke="#b9512b" strokeWidth="2.3" strokeDasharray="1 7"
              strokeLinecap="round" mask="url(#editorial-route-reveal)" />
          </svg>
          {journeyStages.map(({ name, x, y }, index) => (
            <button key={name} type="button" className="editorial-map-pin" style={{ left: `${x / 3.4}%`, top: `${y / 4.3}%` }}
              aria-label={name} aria-pressed={index === active} aria-controls="editorial-journey-detail" data-journey-pin
              onFocus={() => setActive(index)} onPointerEnter={event => { if (event.pointerType === "mouse") setActive(index); }}
              onClick={() => setActive(index)}>{index + 1}</button>
          ))}
        </div>
      </div>
    </section>
  );
}
