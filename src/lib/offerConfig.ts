// offerConfig: what a Meta landing page reads from its offer at request time (Santino 12-13: the
// app's "Landing page settings" card writes ads_job_economics.offer, the pages follow it).
// Pure, so it is tested (tests/test_meta_lp_offer_config.py) and shared by the server
// (functions/api/offer-config.ts) and the browser (components/lp/MetaOfferConfig.astro).
// The SAME file lives in every site that has Meta pages and in templates/meta-lp-kit.
//
// COUNTDOWN  offer.on_end {action, first_end, current_end, every_days, status}
//   end = current_end, else first_end. 'restart' + every_days rolls to the next boundary
//   (rank-ai meta_offer_cycle.py moves current_end every 15 min; we roll again here and in the
//   browser so a stale value never shows an expired timer). 'none' = no date (the page keeps its
//   non-date urgency line, the timer hides). 'pause' + status 'ended' = the offer ended.
//   No on_end at all = "default": the page keeps its own hand-set countdown.
// SCARCITY   offer.outline.scarcity {on, limit, per (offer|total|cycle|week|month), claimed, claimed_as_of, client_ok}
//   Shown only when on AND client_ok === true (a real, client-confirmed number; never fake
//   scarcity). left = limit - claimed - REAL claims in the window ('offer'/'total' = since the day
//   after claimed_as_of; 'cycle' = since the current cycle began; 'week'/'month' = calendar, in
//   the page's time zone). No scarcity object = "default": the page keeps its hand-set bar.

export type EndState =
  | { mode: "default" }
  | { mode: "none" }
  | { mode: "ended"; end: number | null }
  | { mode: "date"; end: number; every_days: number };

export type ScarcityState =
  | { mode: "default" }
  | { mode: "off" }
  | { mode: "on"; limit: number; claimed: number; per: string; claimed_as_of: string };

const DAY = 86400000;

const ts = (s: unknown): number | null => {
  if (s === null || s === undefined || s === "") return null;
  const t = new Date(String(s)).getTime();
  return Number.isFinite(t) ? t : null;
};

/** The first end strictly after `now`: end + n * every_days (n >= 0). every_days 0 = no roll. */
export function rollEnd(end: number, everyDays: number, now: number): number {
  if (!everyDays || everyDays < 0 || now < end) return end;
  const step = Math.max(1, Math.floor(everyDays)) * DAY;
  return end + (Math.floor((now - end) / step) + 1) * step;
}

/** offer.on_end -> the countdown the page shows. */
export function endState(onEnd: any, now: number): EndState {
  if (!onEnd || typeof onEnd !== "object" || !onEnd.action) return { mode: "default" };
  const action = String(onEnd.action);
  if (action === "none") return { mode: "none" };
  const first = ts(onEnd.first_end);
  const cur = ts(onEnd.current_end) ?? first;
  if (onEnd.status === "ended") return { mode: "ended", end: cur };
  if (cur === null) return { mode: "default" };
  if (action === "restart") {
    const every = Math.max(1, Math.floor(Number(onEnd.every_days) || 7));
    if (now < cur) return { mode: "date", end: cur, every_days: every };
    // past it: the next boundary from first_end (the boundaries never drift), else from the current end
    const base = first !== null && first <= cur ? first : cur;
    return { mode: "date", end: rollEnd(base, every, now), every_days: every };
  }
  if (action === "pause") return now >= cur ? { mode: "ended", end: cur } : { mode: "date", end: cur, every_days: 0 };
  return { mode: "default" };
}

/** offer.outline.scarcity -> the bar's settings (the count comes separately). */
export function scarcityState(s: any): ScarcityState {
  if (!s || typeof s !== "object") return { mode: "default" };
  const limit = Math.floor(Number(s.limit));
  if (!s.on || s.client_ok !== true || !Number.isFinite(limit) || limit <= 0) return { mode: "off" };
  const claimed = Math.max(0, Math.floor(Number(s.claimed) || 0));
  const per = ["offer", "total", "cycle", "week", "month"].includes(String(s.per)) ? String(s.per) : "offer";
  return { mode: "on", limit, claimed, per, claimed_as_of: /^\d{4}-\d{2}-\d{2}$/.test(String(s.claimed_as_of || "")) ? String(s.claimed_as_of) : "" };
}

// ------------------------------------------------------------------ time zone helpers

function parts(t: number, tz: string): Record<string, string> {
  return Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", weekday: "short", hourCycle: "h23" })
      .formatToParts(new Date(t)).map((p) => [p.type, p.value]),
  );
}

/** 00:00 on a local calendar day (YYYY-MM-DD) in tz, as epoch ms (DST-safe). */
export function zonedMidnight(day: string, tz: string): number {
  const noon = new Date(`${day}T12:00:00Z`);
  const off = (new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "shortOffset" })
    .formatToParts(noon).find((p) => p.type === "timeZoneName")?.value || "GMT").replace("GMT", "");
  const m = off.match(/^([+-])(\d{1,2})(?::(\d{2}))?$/);
  const z = m ? `${m[1]}${m[2].padStart(2, "0")}:${m[3] || "00"}` : "+00:00";
  return new Date(`${day}T00:00:00${z}`).getTime();
}

const ymd = (t: number) => {
  const d = new Date(t);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
};

/** "December 17": the local calendar date of an instant in tz. */
export function dayWords(t: number, tz: string): string {
  return new Intl.DateTimeFormat("en-US", { timeZone: tz, month: "long", day: "numeric" }).format(new Date(t));
}

/** Where the REAL claims count starts, as epoch ms. */
export function windowStart(sc: Extract<ScarcityState, { mode: "on" }>, end: EndState, now: number, tz: string, offerCreated: number | null): number {
  if (sc.per === "week") {
    const p = parts(now, tz);
    const back = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(p.weekday);
    return zonedMidnight(ymd(new Date(`${p.year}-${p.month}-${p.day}T12:00:00Z`).getTime() - Math.max(0, back) * DAY), tz);
  }
  if (sc.per === "month") {
    const p = parts(now, tz);
    return zonedMidnight(`${p.year}-${p.month}-01`, tz);
  }
  if (sc.per === "cycle" && end.mode === "date" && end.every_days > 0) return end.end - end.every_days * DAY;
  // 'offer' / 'total' (and 'cycle' on an offer that does not restart): the whole offer, after
  // the client's own count (claimed as of that day, so ours start the day after)
  if (sc.claimed_as_of) return zonedMidnight(ymd(new Date(`${sc.claimed_as_of}T12:00:00Z`).getTime() + DAY), tz);
  return offerCreated ?? 0;
}

/** When the REAL claims count starts for this offer, or null when the page shows no bar. */
export function claimsSince(offer: any, now: number, tz: string, offerCreated: number | null = null): number | null {
  const sc = scarcityState(offer?.outline?.scarcity);
  if (sc.mode !== "on") return null;
  return windowStart(sc, endState(offer?.on_end, now), now, tz, offerCreated);
}

/** The public answer of /api/offer-config: dates and numbers only. */
export function publicConfig(offer: any, now: number, tz: string, opts: { count?: number | null; offerCreated?: number | null } = {}) {
  const end = endState(offer?.on_end, now);
  const sc = scarcityState(offer?.outline?.scarcity);
  const out: any = { ok: true, end: { mode: end.mode } };
  if (end.mode === "date") Object.assign(out.end, { end: new Date(end.end).toISOString(), every_days: end.every_days, label: dayWords(end.end, tz) });
  if (end.mode === "ended" && end.end !== null) Object.assign(out.end, { end: new Date(end.end).toISOString(), label: dayWords(end.end, tz) });
  out.scarcity = { mode: sc.mode };
  if (sc.mode === "on") {
    const count = typeof opts.count === "number" && opts.count >= 0 ? opts.count : null;
    const accepted = sc.claimed + (count ?? 0);
    Object.assign(out.scarcity, {
      limit: sc.limit, per: sc.per, claimed: sc.claimed, count, accepted: Math.min(sc.limit, accepted),
      left: Math.max(0, sc.limit - accepted),
      claimed_as_of_label: sc.claimed_as_of ? dayWords(new Date(`${sc.claimed_as_of}T12:00:00Z`).getTime(), "UTC") : "",
      since: new Date(windowStart(sc, end, now, tz, opts.offerCreated ?? null)).toISOString(),
    });
  }
  return out;
}

export const OFFER_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const LANDING_RE = /^\/lp\/[a-z0-9][a-z0-9\-\/]{0,80}$/;
