const southAfrica = "Africa/Johannesburg";

export function formatViewingSlot(slot) {
  return new Intl.DateTimeFormat("en-ZA", {
    dateStyle: "long", timeStyle: "short", timeZone: southAfrica
  }).format(new Date(slot + ":00+02:00")) + " (SAST)";
}

export function todayForViewings() {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: southAfrica, year: "numeric", month: "2-digit", day: "2-digit"
  }).format(new Date());
}
