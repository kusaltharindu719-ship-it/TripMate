const formatter = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

export function displayDate(value) {
  return value ? formatter.format(new Date(value)) : "—";
}
