// GET /api/offer-config?company=<id>&offer=<uuid>&landing=/lp/<path>&tz=<IANA>
// What a Meta landing page reads from its offer at request time (Santino 12-13): the countdown end
// and the "X of N left" bar, from ads_job_economics.offer (the app's "Landing page settings" card).
// Logic: src/lib/offerConfig.ts (pure, tested). Next to /api/lp-claims; same site env
// (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, COMPANY_ID), the service key stays server side.
//
// Read-only. Returns dates and numbers only (no names, phones, prices or ad data). Only THIS site's
// company (env COMPANY_ID) and only an offer row of that company. The real claims count = distinct
// phone numbers among the company's form leads from the page's landing path since the bar's window
// start, test-mode rows excluded. split_winner = offer.page_split.winner (the edge split's winner, or "").
// Cached ~1 minute at the edge. Any failure answers {ok: false}:
// the page then keeps its hand-set values.
import { publicConfig, claimsSince, OFFER_ID_RE, LANDING_RE } from "../../src/lib/offerConfig";

type Env = { SUPABASE_URL?: string; SUPABASE_SERVICE_ROLE_KEY?: string; COMPANY_ID?: string };

const reply = (body: unknown, maxAge: number) =>
  new Response(JSON.stringify(body), {
    headers: { "Content-Type": "application/json", "Cache-Control": `public, max-age=${maxAge}`, "X-Robots-Tag": "noindex" },
  });

const validTz = (tz: string) => {
  try { new Intl.DateTimeFormat("en-US", { timeZone: tz }); return true; } catch { return false; }
};

export const onRequestGet: PagesFunction<Env> = async ({ request, env, waitUntil }) => {
  const url = new URL(request.url);
  const company = url.searchParams.get("company") || "";
  const offer = (url.searchParams.get("offer") || "").toLowerCase();
  const landing = url.searchParams.get("landing") || "";
  const tz = url.searchParams.get("tz") || "America/New_York";
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY || !env.COMPANY_ID) return reply({ ok: false }, 30);
  if (company !== env.COMPANY_ID || !OFFER_ID_RE.test(offer) || (landing && !LANDING_RE.test(landing)) || !validTz(tz)) {
    return reply({ ok: false }, 300);
  }
  const cache = caches.default;
  const key = new Request(new URL(`/api/offer-config?company=${encodeURIComponent(company)}&offer=${offer}` +
    `&landing=${encodeURIComponent(landing)}&tz=${encodeURIComponent(tz)}`, url.origin).toString());
  const hit = await cache.match(key);
  if (hit) return hit;
  const h = { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` };
  try {
    const r = await fetch(`${env.SUPABASE_URL}/rest/v1/ads_job_economics?id=eq.${offer}&company_id=eq.${encodeURIComponent(company)}` +
      `&select=created_at,on_end:offer->on_end,scarcity:offer->outline->scarcity,page_split:offer->page_split`, { headers: h });
    if (!r.ok) return reply({ ok: false }, 30);
    const rows = (await r.json()) as { created_at?: string; on_end?: unknown; scarcity?: unknown; page_split?: { winner?: unknown; weights?: unknown } | null }[];
    if (!rows.length) return reply({ ok: false }, 60);
    const row = rows[0];
    const o = { on_end: row.on_end, outline: { scarcity: row.scarcity } };
    const now = Date.now();
    const created = row.created_at ? new Date(row.created_at).getTime() : null;
    const since = claimsSince(o, now, tz, created);
    let count: number | null = null;
    if (since !== null && landing) {
      try {
        const q = `${env.SUPABASE_URL}/rest/v1/marketing_form_submissions?company_id=eq.${encodeURIComponent(company)}` +
          `&created_at=gte.${encodeURIComponent(new Date(since).toISOString())}` +
          `&attribution=like.${encodeURIComponent(`*landing=${landing}*`)}` +
          `&notify_status->>test=is.null&select=phone&limit=5000`;
        const c = await fetch(q, { headers: h });
        if (c.ok) {
          const leads = (await c.json()) as { phone?: string }[];
          count = new Set(leads.map((x) => String(x.phone || "").replace(/\D/g, "").slice(-10)).filter((p) => p.length === 10)).size;
        }
      } catch { /* count stays null: the bar shows the client's own count */ }
    }
    // split_winner: the app's "Make winner" on an edge split (offer.page_split.winner, one capital letter or "").
    // The deal host's middleware reads it here (src/lib/lpSplit.ts winnerFrom) and serves only that version.
    const w = String(row.page_split?.winner ?? "").trim().toUpperCase();
    // split_weights: the app's "New split test" (offer.page_split.weights, {LETTER: share}): which versions are live
    // and how much each gets. The middleware (lpSplit.ts liveWeightsFrom) uses them over the baked weights.
    const sw: Record<string, number> = {};
    const raw = row.page_split?.weights;
    if (raw && typeof raw === "object") {
      for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
        const n = Number(v);
        if (/^[A-Z]$/.test(k) && Number.isFinite(n) && n >= 0 && n <= 100) sw[k] = n;
      }
    }
    const res = reply({ ...publicConfig(o, now, tz, { count, offerCreated: created }), split_winner: /^[A-Z]$/.test(w) ? w : "",
                        split_weights: sw }, 60);
    waitUntil(cache.put(key, res.clone()));
    return res;
  } catch {
    return reply({ ok: false }, 30);
  }
};
