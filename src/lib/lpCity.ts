// lpCity: the {City} on the Meta $49 drain pages (Santino 11-29).
// Order: ?city= from the ad URL, else Cloudflare's visitor city, else "Corona".
// Only a town from his 45-town service area (plan-input) is ever shown, so a
// ?city= value can never inject text and a visitor outside the area sees Corona.
import areas from "../data/meta-lp-areas.json" with { type: "json" };

export const DEFAULT_CITY = "Corona";
const norm = (s: unknown) =>
  String(s ?? "").toLowerCase().replace(/-ca$/, "").replace(/[^a-z]/g, "");
const BY_KEY: Record<string, string> = Object.fromEntries(
  (areas.towns as string[]).map((t) => [norm(t), t]),
);

/** The canonical service-area town for a raw value, or "" when it is not one. */
export function serviceTown(raw: unknown): string {
  const k = norm(raw);
  return (k && BY_KEY[k]) || "";
}

/** Pure. The city to show for this request. */
export function pickCity(param: string | null, cf?: { city?: string; regionCode?: string; country?: string }): string {
  const fromParam = serviceTown(param);
  if (fromParam) return fromParam;
  if (cf && cf.country === "US" && cf.regionCode === "CA") {
    const fromGeo = serviceTown(cf.city);
    if (fromGeo) return fromGeo;
  }
  return DEFAULT_CITY;
}
