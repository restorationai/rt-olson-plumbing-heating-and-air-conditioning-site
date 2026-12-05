// dealHost: routing for deal.rtolsonplumbing.com, the Meta ads host of the $49 drain pages
// (Santino 12-05). Pure, so it is tested (tests/test_rt_olson_meta_lp.py). Any OTHER host
// gets null: functions/_middleware.ts then passes the request straight through, so the main
// site on rtolsonplumbing.com / www is untouched.
//   /            -> page A (/lp/49-drain-cleaning/)
//   /e           -> page E (/lp/49-drain-cleaning-e/)
//   /api/*, /_astro/*, /images/*, /fonts/*, /favicon*  -> as-is (lead endpoint + the pages' own files)
//   /privacy/, /terms/ -> the main site's (the consent line links to the privacy policy)
//   anything else -> /  (query kept)
export const DEAL_HOST = "deal.rtolsonplumbing.com";
export const MAIN_ORIGIN = "https://rtolsonplumbing.com";

export type DealRoute =
  | { kind: "pass" }
  | { kind: "page"; asset: string }
  | { kind: "redirect"; to: string; status: number };

export function dealRoute(host: string, pathname: string, search = ""): DealRoute | null {
  if (String(host || "").toLowerCase() !== DEAL_HOST) return null;
  const p = pathname || "/";
  if (p === "/") return { kind: "page", asset: "/lp/49-drain-cleaning/" };
  if (p === "/e" || p === "/e/") return { kind: "page", asset: "/lp/49-drain-cleaning-e/" };
  if (p.startsWith("/api/") || p.startsWith("/_astro/") || p.startsWith("/images/") || p.startsWith("/fonts/") || /^\/favicon[^/]*$/.test(p)) {
    return { kind: "pass" };
  }
  if (p === "/privacy" || p === "/privacy/") return { kind: "redirect", to: `${MAIN_ORIGIN}/privacy/`, status: 302 };
  if (p === "/terms" || p === "/terms/") return { kind: "redirect", to: `${MAIN_ORIGIN}/terms/`, status: 302 };
  return { kind: "redirect", to: `/${search || ""}`, status: 302 };
}
