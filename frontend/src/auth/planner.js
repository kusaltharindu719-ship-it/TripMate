const draftKey = "tripmate.planner";
const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

function dateValue(value) {
  if (!value) return "";
  const text = value.trim();
  const readable = /^(\d{1,2})\s+([a-z]{3})\s+(\d{4})$/i.exec(text);
  const month = readable && months.indexOf(readable[2].toLowerCase()) + 1;
  const iso = readable && month
    ? `${readable[3]}-${String(month).padStart(2, "0")}-${readable[1].padStart(2, "0")}`
    : text;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "";
  const date = new Date(iso);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === iso ? iso : "";
}

export function readPlanner(search) {
  const params = new URLSearchParams(search);
  const origin = (params.get("origin") || "").trim().slice(0, 120);
  const destination = (params.get("destination") || "").trim().slice(0, 120);
  const start = dateValue(params.get("start"));
  const candidateEnd = dateValue(params.get("end"));
  const end = start && candidateEnd < start ? "" : candidateEnd;
  const match = /^(\d{1,3})(?:\s+travel(?:er|ler)s?)?(?:,\s*(\d{1,3})\s+rooms?)?$/i.exec((params.get("travelers") || "").trim());
  const travelers = match && Number(match[1]) > 0 ? match[1] : "";
  const roomCount = match?.[2] || params.get("rooms");
  const rooms = roomCount && /^[1-9]\d{0,2}$/.test(roomCount) ? roomCount : "";
  return new URLSearchParams(Object.fromEntries(
    Object.entries({ origin, destination, start, end, travelers, rooms }).filter(([, value]) => value)
  ));
}

export function rememberPlanner(search) {
  const draft = readPlanner(search).toString();
  if (draft) localStorage.setItem(draftKey, draft);
  return draft || readPlanner(localStorage.getItem(draftKey) || "").toString();
}

export function clearPlanner() {
  localStorage.removeItem(draftKey);
}
