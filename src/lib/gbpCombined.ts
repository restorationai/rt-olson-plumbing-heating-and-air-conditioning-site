// gbpCombined: RT Olson's COMBINED Google rating across his profiles (Meta LP round 10,
// Santino 12-05). Read live from marketing_gbp_profiles at BUILD time (service key stays
// in the build, never in the page); any miss falls back to GBP_COMBINED.fallback.
// The average is review-weighted, and printed to one decimal only as it truly rounds.
import { GBP_COMBINED } from "../data/meta-lp";

type Row = { rating: number; count: number };

export function combine(rows: Row[]): { avg: string; total: number; exact: number } {
  const good = rows.filter((r) => r.rating > 0 && r.count > 0);
  const total = good.reduce((n, r) => n + r.count, 0);
  const exact = total ? good.reduce((n, r) => n + r.rating * r.count, 0) / total : 0;
  return { avg: (Math.round(exact * 10) / 10).toFixed(1), total, exact };
}

let cached: Promise<ReturnType<typeof combine> & { src: string }> | null = null;

export function combinedGoogleRating() {
  if (cached) return cached;
  cached = (async () => {
    const env = (globalThis as any).process?.env || {};
    const url = env.SUPABASE_URL, key = env.SUPABASE_SERVICE_ROLE_KEY;
    if (url && key) {
      try {
        const r = await fetch(
          `${url}/rest/v1/marketing_gbp_profiles?company_id=eq.${GBP_COMBINED.companyId}&select=rating,review_count`,
          { headers: { apikey: key, Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(8000) },
        );
        if (r.ok) {
          const rows = ((await r.json()) as { rating: number | null; review_count: number | null }[])
            .map((x) => ({ rating: Number(x.rating) || 0, count: Number(x.review_count) || 0 }));
          const c = combine(rows);
          if (c.total > 0) return { ...c, src: "live" };
        }
      } catch { /* fall back */ }
    }
    return { ...combine(GBP_COMBINED.fallback), src: "fallback" };
  })();
  return cached;
}
