// GET /api/lp-claims: how many people claimed the $49 drain cleaning this
// month (Meta LP spots counter + "N customers claimed theirs", Santino 11-29).
// ?window=week (round 12, Santino 12-05: the deal and its spots are WEEKLY): this
// week instead, Monday 00:00 to Sunday 23:59 Pacific. Response {count, week} then.
//
// Read-only, returns ONLY {count, month}: no names, phones or anything else.
// count = distinct phone numbers among this company's form leads from the
// /lp/49-drain-cleaning* pages since the 1st of the month (Pacific time),
// test-mode rows excluded. Cached ~1 minute at the edge. The service key
// stays server side. Any failure answers {count: null}: the page then hides
// the counters, it never shows a made-up number.

type Env = { SUPABASE_URL?: string; SUPABASE_SERVICE_ROLE_KEY?: string; COMPANY_ID?: string };

const OFFER_LANDING = "landing=/lp/49-drain-cleaning";

const reply = (body: unknown, maxAge: number) =>
  new Response(JSON.stringify(body), {
    headers: { "Content-Type": "application/json", "Cache-Control": `public, max-age=${maxAge}` },
  });

function monthStartPacific(now = new Date()): { iso: string; month: string } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", timeZoneName: "shortOffset" })
      .formatToParts(now).map((p) => [p.type, p.value]),
  );
  // offset of the 1st can differ from today's only across a DST change; the
  // first is checked on its own so the window starts at local midnight
  const first = new Date(`${parts.year}-${parts.month}-01T12:00:00Z`);
  const off = (new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", timeZoneName: "shortOffset" })
    .formatToParts(first).find((p) => p.type === "timeZoneName")?.value || "GMT-8").replace("GMT", "");
  const m = off.match(/^([+-])(\d{1,2})(?::(\d{2}))?$/);
  const tz = m ? `${m[1]}${m[2].padStart(2, "0")}:${m[3] || "00"}` : "-08:00";
  return { iso: new Date(`${parts.year}-${parts.month}-01T00:00:00${tz}`).toISOString(), month: `${parts.year}-${parts.month}` };
}

// Monday 00:00 Pacific of the current week, as an ISO instant, + the label YYYY-MM-DD.
export function weekStartPacific(now = new Date()): { iso: string; week: string } {
  const f = (d: Date) => Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit", weekday: "short", timeZoneName: "shortOffset" })
      .formatToParts(d).map((p) => [p.type, p.value]),
  );
  const p = f(now);
  const back = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(p.weekday);
  const noon = new Date(`${p.year}-${p.month}-${p.day}T12:00:00Z`);
  const mon = new Date(noon.getTime() - Math.max(0, back) * 86400000);
  const q = f(mon);
  const off = (q.timeZoneName || "GMT-8").replace("GMT", "");
  const m = off.match(/^([+-])(\d{1,2})(?::(\d{2}))?$/);
  const tz = m ? `${m[1]}${m[2].padStart(2, "0")}:${m[3] || "00"}` : "-08:00";
  const day = `${mon.getUTCFullYear()}-${String(mon.getUTCMonth() + 1).padStart(2, "0")}-${String(mon.getUTCDate()).padStart(2, "0")}`;
  return { iso: new Date(`${day}T00:00:00${tz}`).toISOString(), week: day };
}

export const onRequestGet: PagesFunction<Env> = async ({ request, env, waitUntil }) => {
  const cache = caches.default;
  const weekly = new URL(request.url).searchParams.get("window") === "week";
  const key = new Request(new URL(weekly ? "/api/lp-claims?window=week" : "/api/lp-claims", request.url).toString());
  const hit = await cache.match(key);
  if (hit) return hit;
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY || !env.COMPANY_ID) return reply({ count: null }, 30);
  const { iso, month } = weekly ? (() => { const w = weekStartPacific(); return { iso: w.iso, month: "" }; })() : monthStartPacific();
  const week = weekly ? weekStartPacific().week : "";
  const q = `${env.SUPABASE_URL}/rest/v1/marketing_form_submissions?company_id=eq.${env.COMPANY_ID}` +
    `&created_at=gte.${encodeURIComponent(iso)}` +
    `&attribution=like.${encodeURIComponent(`*${OFFER_LANDING}*`)}` +
    `&notify_status->>test=is.null&select=phone&limit=5000`;
  try {
    const r = await fetch(q, {
      headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` },
    });
    if (!r.ok) return reply({ count: null }, 30);
    const rows = (await r.json()) as { phone?: string }[];
    const phones = new Set(rows.map((x) => String(x.phone || "").replace(/\D/g, "").slice(-10)).filter((p) => p.length === 10));
    const res = reply(weekly ? { count: phones.size, week } : { count: phones.size, month }, 60);
    waitUntil(cache.put(key, res.clone()));
    return res;
  } catch {
    return reply({ count: null }, 30);
  }
};
