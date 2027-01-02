// lpSplit: OUR 50/50 landing page split on a Meta offer's deal host (Santino 12-16: "we should not
// have Meta deciding that; just go to one dedicated URL and then we do the 50/50 test ourselves").
// Every ad points at ONE URL (split.splitAt, usually "/"). The site's functions/_middleware.ts asks
// chooseVariant() which version a visitor gets, serves THAT version's HTML at the same URL (no
// redirect, env.ASSETS), pins a new visitor with a 30-day cookie and counts the view (countHit).
//
//  - ?v=A / ?v=E (any case, a key of split.variants): QA. Serves that version, never sets the
//    cookie, counted as qa_views only (never in assignments or views).
//  - bots / crawlers / link previews: the first version, no cookie, not counted.
//  - a returning visitor: the cookie's version (if it is still a version), counted as a view.
//  - a new visitor: a weighted random pick, cookie set, counted as an assignment AND a view.
//  - our own checks (header x-rankai-test: 1): the real pick + cookie, counted as qa_views only.
//  - a WINNER set (offer.page_split.winner, the app's "Make winner", read through /api/offer-config,
//    edge-cached 60 s, fail-open to the split): every visitor gets the winner; one pinned to the other
//    version is re-pinned. ?v= QA and test mode still work. Clearing the winner = the split again.
//  - a tester's device (TEST MODE, cookie rankai_tester=1 from ?test=1): ?v= or random, no cookie, NOT counted.
//
// The counter lands in Supabase public.lp_split_daily (one row per day UTC + host + offer +
// variant: assignments, views, qa_views) through the app's PUBLIC edge function lp-split-hit
// (verify_jwt off, rate-limited; allow list = public.lp_split_hosts, so a NEW offer's host needs a row
// there, ask Platform). The page path holds NO database key: it POSTs {host, variant, kind:
// assign|view|qa}, ALWAYS in waitUntil and fail-open,
// so a counter failure never touches the page. split.count = false serves the split uncounted.
// scripts/meta_tests.py reads it as each version's visits (GA4 is not connected on deal hosts).
//
// Pure except countHit (one fetch), so tests run it under plain node
// (tests/test_meta_lp_split.py). Part of templates/meta-lp-kit: change the kit, never a site's copy.

export type SplitConfig = {
  /** off = no split: the host serves splitAt's own page as before */
  on: boolean;
  /** the one URL every ad points at */
  splitAt: string;
  /** version -> its own path on the deal host, e.g. { A: "/", E: "/e" } */
  variants: Record<string, string>;
  /** version -> weight (any positive numbers; equal when missing) */
  weights?: Record<string, number>;
  /** cookie name (default "lp_v") and life in days (default 30) */
  cookie?: string;
  days?: number;
  /** count views (POST to the counter, waitUntil, fail-open); off = serve the split, count nothing */
  count?: boolean;
  /** the counter endpoint; default = {SUPABASE_URL}/functions/v1/lp-split-hit */
  countUrl?: string;
};

export type SplitPick = {
  variant: string;
  /** "new" = assigned now (set the cookie), "cookie" = pinned earlier, "qa" = ?v= override, "bot",
   *  "test" = a tester's device (TEST MODE): ?v= or a random version, never pinned, never counted,
   *  "repin" = a WINNER is set and the visitor was pinned to another version: served the winner, re-pinned */
  how: "new" | "cookie" | "qa" | "bot" | "test" | "repin";
};

// TEST MODE (Santino 12-16, via Meta Ads): a DEVICE flag. Opening any Meta LP once with ?test=1 sets
// rankai_tester=1 for a year on the deal host (set by the middleware, so it works before JS); every later
// visit from that browser is test mode: the "TEST MODE: nothing is sent" banner, the form posts with
// x-rankai-test: 1 (stored as a test, every channel skipped:test), and the pixel, CAPI, Clarity and the
// split counter stay silent. ?test=0 clears it. A tester gets ?v='s version, else a random one per visit,
// and the split cookie is never set or read for them.
export const TESTER_COOKIE = "rankai_tester";

/** Pure. Is this request a tester's, and does the response set ("on") or clear ("off") the flag? */
export function testerState(cookieHeader: string | null | undefined, testParam: string | null | undefined):
  { tester: boolean; set: "on" | "off" | null } {
  const t = String(testParam ?? "").trim();
  if (t === "1") return { tester: true, set: "on" };
  if (t === "0") return { tester: false, set: readCookie(cookieHeader, TESTER_COOKIE) ? "off" : null };
  return { tester: readCookie(cookieHeader, TESTER_COOKIE) === "1", set: null };
}

/** Set-Cookie for the tester flag: on = 1 year, off = cleared. Readable by the page (no HttpOnly). */
export function testerCookie(set: "on" | "off"): string {
  return set === "on"
    ? `${TESTER_COOKIE}=1; Max-Age=31536000; Path=/; Secure; SameSite=Lax`
    : `${TESTER_COOKIE}=; Max-Age=0; Path=/; Secure; SameSite=Lax`;
}

/** The banner the middleware puts at the top of a tester's page (no JS needed). */
export const TEST_BANNER =
  '<div data-rankai-test-banner style="position:fixed;top:0;left:0;right:0;z-index:2147483647;background:#b00020;' +
  'color:#fff;font:700 13px/1.3 system-ui,-apple-system,Arial,sans-serif;text-align:center;padding:5px 8px;' +
  'pointer-events:none">TEST MODE: nothing is sent</div>';

export const DEFAULT_COOKIE = "lp_v";
export const DEFAULT_DAYS = 30;

const BOT_RE =
  /bot\b|bot\/|crawl|spider|slurp|facebookexternalhit|facebookcatalog|meta-externalagent|meta-externalfetcher|embedly|preview|headless|lighthouse|pingdom|uptime|monitor|python-requests|python-urllib|curl\/|wget|go-http|okhttp|axios|node-fetch|httpclient|scrapy|semrush|ahrefs/i;

/** Crawlers, link previews, uptime checks and scripts (no UA counts as a bot). */
export function isBot(ua: string | null | undefined): boolean {
  const s = String(ua || "").trim();
  return !s || BOT_RE.test(s);
}

export function readCookie(header: string | null | undefined, name: string): string {
  for (const part of String(header || "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) {
      try { return decodeURIComponent(part.slice(i + 1).trim()); } catch { return part.slice(i + 1).trim(); }
    }
  }
  return "";
}

/** The version key matching s (any case), or "". */
export function versionKey(cfg: SplitConfig, s: string | null | undefined): string {
  const x = String(s ?? "").trim().toUpperCase();
  return x && Object.prototype.hasOwnProperty.call(cfg.variants, x) ? x : "";
}

/** Normalised path compare ("/e" == "/e/"). */
export function samePath(a: string, b: string): boolean {
  const n = (p: string) => (p.length > 1 ? p.replace(/\/+$/, "") : p) || "/";
  return n(a || "/") === n(b || "/");
}

/** Is this request the split URL of an ON split? */
export function isSplitPath(cfg: SplitConfig | null | undefined, pathname: string): boolean {
  return Boolean(cfg && cfg.on && Object.keys(cfg.variants || {}).length >= 2 && samePath(pathname, cfg.splitAt));
}

/** Weighted pick; r in [0, 1). Keys in config order. */
export function weightedPick(cfg: SplitConfig, r: number): string {
  const keys = Object.keys(cfg.variants);
  const w = keys.map((k) => {
    const x = Number(cfg.weights?.[k]);
    return cfg.weights && k in cfg.weights ? (Number.isFinite(x) && x > 0 ? x : 0) : 1;
  });
  const total = w.reduce((a, b) => a + b, 0);
  if (!(total > 0)) return keys[0];
  let at = Math.min(Math.max(r, 0), 0.999999999) * total;
  for (let i = 0; i < keys.length; i++) {
    if (at < w[i]) return keys[i];
    at -= w[i];
  }
  return keys[keys.length - 1];
}

/** A uniform number in [0, 1) from the platform's crypto RNG (Workers: crypto.getRandomValues); Math.random only
 *  where there is no crypto. The first live sample with Math.random on the edge ran 66/100 for A (12-16). */
export function rand01(): number {
  try {
    const c = (globalThis as any).crypto;
    if (c && typeof c.getRandomValues === "function") {
      const a = new Uint32Array(1);
      c.getRandomValues(a);
      return a[0] / 4294967296;
    }
  } catch {}
  return Math.random();
}

export function chooseVariant(
  cfg: SplitConfig,
  req: { cookieHeader?: string | null; qa?: string | null; ua?: string | null; tester?: boolean; winner?: string | null;
         live?: Record<string, number> | null },
  r: number = rand01(),
): SplitPick {
  // LIVE WEIGHTS (the app's "New split test", Santino 01-02: offer.page_split.weights via /api/offer-config): they
  // replace the baked weights, so a version built ahead of its test (baked weight 0) starts and stops from the app.
  // A visitor pinned to a version whose live weight is 0 is re-pinned to a live one.
  if (req.live && !versionKey(cfg, req.winner)) {
    cfg = { ...cfg, weights: req.live };
    const p = versionKey(cfg, readCookie(req.cookieHeader, cfg.cookie || DEFAULT_COOKIE));
    if (p && !(Number(req.live[p]) > 0) && !req.tester && !versionKey(cfg, req.qa) && !isBot(req.ua)) {
      return { variant: weightedPick(cfg, r), how: "repin" };
    }
  }
  const qa = versionKey(cfg, req.qa);
  // WINNER (the app's "Make winner" -> offer.page_split.winner): every visitor gets it; ?v= QA still wins
  const win = versionKey(cfg, req.winner);
  if (req.tester) return { variant: qa || win || weightedPick(cfg, r), how: "test" };
  if (qa) return { variant: qa, how: "qa" };
  if (isBot(req.ua)) return { variant: win || Object.keys(cfg.variants)[0], how: "bot" };
  const pinned = versionKey(cfg, readCookie(req.cookieHeader, cfg.cookie || DEFAULT_COOKIE));
  if (win) return pinned === win ? { variant: win, how: "cookie" } : { variant: win, how: pinned ? "repin" : "new" };
  if (pinned) return { variant: pinned, how: "cookie" };
  return { variant: weightedPick(cfg, r), how: "new" };
}

/** Does this pick set the lp_v cookie? A new visitor, or one re-pinned to the winner. */
export function setsPin(pick: SplitPick): boolean {
  return pick.how === "new" || pick.how === "repin";
}

/** Pure. The winner from /api/offer-config's answer ({ok, split_winner}), only when it is a version; else "". */
export function winnerFrom(cfg: SplitConfig, body: unknown): string {
  const b = body as { ok?: boolean; split_winner?: unknown } | null;
  return b && b.ok ? versionKey(cfg, typeof b.split_winner === "string" ? b.split_winner : "") : "";
}

/** Pure. The live weights from /api/offer-config's answer ({ok, split_weights}): only versions this host has, only
 *  numbers >= 0, and at least one above 0; else null (the baked weights stay). */
export function liveWeightsFrom(cfg: SplitConfig, body: unknown): Record<string, number> | null {
  const b = body as { ok?: boolean; split_weights?: unknown } | null;
  const w = b && b.ok && b.split_weights && typeof b.split_weights === "object" ? (b.split_weights as Record<string, unknown>) : null;
  if (!w) return null;
  const out: Record<string, number> = {};
  for (const k of Object.keys(cfg.variants)) {
    const x = Number(w[k]);
    out[k] = Number.isFinite(x) && x > 0 ? x : 0;
  }
  return Object.values(out).some((x) => x > 0) ? out : null;
}

/** Set-Cookie for a NEW visitor only (first-party, this host, 30 days). */
export function pinCookie(cfg: SplitConfig, variant: string): string {
  const days = cfg.days && cfg.days > 0 ? cfg.days : DEFAULT_DAYS;
  return `${cfg.cookie || DEFAULT_COOKIE}=${variant}; Max-Age=${days * 86400}; Path=/; Secure; HttpOnly; SameSite=Lax`;
}

/** Did this visit come from an ad? Meta adds fbclid to every ad click and our ads carry utm_source=facebook
 *  (Santino 12-17: the counter had ~145 "visitors" against the ad's 8 clicks; the rest were us, Marketing and
 *  previews opening the page directly). */
export function fromAd(search: URLSearchParams | string | null | undefined): boolean {
  const q = typeof search === "string" || !search ? new URLSearchParams(search || "") : search;
  if (q.get("fbclid")) return true;
  return /^(facebook|fb|instagram|ig|meta|an|msg|messenger)$/i.test((q.get("utm_source") || "").trim());
}

/** The counter's body for one served split view, or null (bots are never counted).
 *  kind: "assign" = a new visitor's first view who came from an ad (counts the assignment AND the view; no
 *  separate view), "view" = a returning, pinned visitor, "qa" = a ?v= QA view, our own checks, or a new visitor
 *  who did NOT come from an ad (qa_views only: the split still pins them, they just aren't test visitors). */
export function hitBody(pick: SplitPick, host: string, test = false, adVisit = true): { host: string; variant: string; kind: "assign" | "view" | "qa" } | null {
  if (pick.how === "bot" || pick.how === "test") return null;
  return {
    host: String(host || "").toLowerCase().slice(0, 100),
    variant: pick.variant,
    // our own checks (header x-rankai-test: 1, lp_split_sim and launch verification) get the real split and
    // cookie but are counted as qa, never as visitors or views
    kind: test || pick.how === "qa" || (pick.how === "new" && !adVisit) ? "qa" : pick.how === "new" ? "assign" : "view",
  };
}

/** Our own test traffic (the launch-test convention): header x-rankai-test: 1. */
export function isTestRequest(headers: { get(name: string): string | null }): boolean {
  return (headers.get("x-rankai-test") || "").trim() === "1";
}

/** The counter endpoint: config countUrl, else the app's public edge function lp-split-hit
 *  (verify_jwt off, no auth header, rate-limited; 204 ok, 429 rate-limited, 400 bad body; it calls
 *  lp_split_hit). Its allow list is public.lp_split_hosts (host + variants): a NEW offer's deal host
 *  needs a row there (ask the Platform session) or nothing is counted. "" = no counting. */
export function counterUrl(cfg: SplitConfig, supabaseUrl?: string): string {
  if (!cfg.count) return "";
  if (cfg.countUrl) return cfg.countUrl;
  return supabaseUrl ? `${supabaseUrl.replace(/\/+$/, "")}/functions/v1/lp-split-hit` : "";
}

/** Count one view: POST {host, variant, kind}. NO database key on the page path. Never throws;
 *  give it to waitUntil. */
export async function countHit(url: string, body: ReturnType<typeof hitBody>, f: typeof fetch = fetch,
  visitorIp = ""): Promise<boolean> {
  if (!url || !body) return false;
  try {
    // x-lp-visitor-ip: the VISITOR's address for the function's per-IP rate limit (every count leaves from a
    // few Cloudflare egress IPs, so keyed on the caller it would cap all visitors together; 12-17 sim run 3
    // lost 18 of 26). Used for the limit only, never stored.
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (visitorIp) headers["x-lp-visitor-ip"] = visitorIp.slice(0, 64);
    const r = await f(url, { method: "POST", headers, body: JSON.stringify(body) });
    return r.ok;
  } catch {
    return false;
  }
}
