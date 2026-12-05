// lpDemo: the STAGING-ONLY demo guard for the Meta $49 drain pages (round 12, Santino 12-05).
// !!! DEMO, staging only, never ship. Live uses /api/lp-claims?window=week. !!!
// A demo (fake spots ticking down, the unconfirmed "11,000+ happy customers") may run ONLY
// on our staging preview host: "staging.<project>.pages.dev". Never on the production
// pages.dev host, never on the client's domain, whatever the config says.
export function isStagingHost(host: string): boolean {
  const h = String(host || "").toLowerCase();
  return /^staging\.[a-z0-9-]+\.pages\.dev$/.test(h);
}

/** The demo spots counter runs only on a staging host, and only when switched on
 *  (config flag, or ?demo_spots=1 on that same staging host). */
export function demoSpotsOn(host: string, configFlag: boolean, search: string): boolean {
  if (!isStagingHost(host)) return false;
  return Boolean(configFlag) || new URLSearchParams(search || "").get("demo_spots") === "1";
}

/** Where the demo starts: the weekly limit minus a small random amount (2 to 5). */
export function demoStart(limit: number, rand: number): number {
  return Math.max(1, limit - 2 - Math.floor(Math.max(0, Math.min(0.9999, rand)) * 4));
}
