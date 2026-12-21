// POST /api/call-tap   (Santino 12-20: "build your suggestion for server-side tap-to-call matching")
// A tap on Call on a Meta landing page, sent by MetaCallTaps (navigator.sendBeacon, same origin, so no ad
// blocker or CORS in the way). Stored as ONE ops_kv row, call-tap:{COMPANY_ID}:{iso time}:{rand}; the server job
// scripts/call_tap_match.py ties it to the call that arrives on that number a moment later (one number, the
// page version AND the ad that drove the call).
//
// Body (JSON, any content-type): { number, variant?, path?, campaign_id?, adset_id?, ad_id? }
// Only this site's company (env COMPANY_ID); every field is checked and capped, nothing else is stored (no IP,
// no user agent, no fbclid). Test mode (rankai_tester=1 cookie) and bots: not stored. Always answers 204.
// Same env as /api/offer-config (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, COMPANY_ID); the key stays server side.

type Env = { SUPABASE_URL?: string; SUPABASE_SERVICE_ROLE_KEY?: string; COMPANY_ID?: string };

const quiet = () => new Response(null, { status: 204, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
const BOT = /bot|crawl|spider|slurp|facebookexternalhit|preview|headless|lighthouse/i;

/** Pure: the row to store, or null when the tap is not worth keeping. */
export function tapRow(body: any, company: string, host: string, now: Date, rand: string): { k: string; v: Record<string, unknown> } | null {
  const digits = (x: unknown, max: number) => String(x ?? "").replace(/\D/g, "").slice(0, max);
  const number = digits(body?.number, 15);
  if (number.length < 10 || !/^CO-[A-Za-z0-9-]{3,60}$/.test(company)) return null;
  const variant = /^[A-Z][A-Z0-9]?$/.test(String(body?.variant || "")) ? String(body.variant) : "";
  const path = String(body?.path || "").slice(0, 120);
  const v: Record<string, unknown> = {
    company_id: company, host: host.slice(0, 120), number: number.length === 10 ? `1${number}` : number,
    variant, path: path.startsWith("/") ? path : "", at: now.toISOString(),
    campaign_id: digits(body?.campaign_id, 25), adset_id: digits(body?.adset_id, 25), ad_id: digits(body?.ad_id, 25),
  };
  return { k: `call-tap:${company}:${v.at}:${rand}`, v };
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  try {
    if (/(?:^|;\s*)rankai_tester=1(?:;|$)/.test(request.headers.get("cookie") || "")) return quiet();
    if (BOT.test(request.headers.get("user-agent") || "")) return quiet();
    if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY || !env.COMPANY_ID) return quiet();
    const text = (await request.text()).slice(0, 2000);
    let body: any = {};
    try { body = JSON.parse(text); } catch { return quiet(); }
    const row = tapRow(body, env.COMPANY_ID, new URL(request.url).hostname, new Date(), Math.random().toString(36).slice(2, 8));
    if (!row) return quiet();
    await fetch(`${env.SUPABASE_URL}/rest/v1/ops_kv`, {
      method: "POST",
      headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
                 "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify({ k: row.k, v: row.v, updated_at: row.v.at }),
    });
  } catch { /* fail quiet: a lost tap only means that call stays unmatched */ }
  return quiet();
};
