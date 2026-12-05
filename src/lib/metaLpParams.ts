// metaLpParams: what the Meta $49 drain page reads from the ad URL (Meta Ads
// lane 11-29). Every RT Olson Meta ad sends ?city=<Town> &utm_source=facebook|
// instagram &utm_medium=paid_social &utm_campaign={{campaign.id}}
// &utm_content={{ad.id}} &utm_term={{adset.id}} &v=A|B, plus Meta's fbclid.
// Pure, so tests run it under plain node (tests/test_rt_olson_meta_lp.py).

/** URL params copied onto every lead, as sent (clipped). */
export const ATTR_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "fbclid"] as const;

export type Variant = "A" | "B" | "C" | "D" | "E";
/** ?v= only when it is A, B, C, D or E (any case); otherwise the page's own variant. */
export function pickVariant(v: string | null | undefined, pageVariant: Variant): Variant {
  const x = String(v ?? "").trim().toUpperCase();
  return x === "A" || x === "B" || x === "C" || x === "D" || x === "E" ? x : pageVariant;
}

/** The ad-URL params a lead keeps. */
export function adParams(q: URLSearchParams): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of ATTR_KEYS) {
    const v = q.get(k);
    if (v) out[k] = v.slice(0, 120);
  }
  return out;
}

/** A visit that came from a Meta ad (Facebook or Instagram). */
export function isMetaVisit(q: URLSearchParams): boolean {
  const us = (q.get("utm_source") || "").toLowerCase();
  return !!q.get("fbclid") || /facebook|^fb$|meta|instagram|^ig$/.test(us);
}

/** _fbc cookie value, or one built from fbclid the way the pixel builds it. */
export function fbcValue(cookieFbc: string, fbclid: string | undefined, now = Date.now()): string {
  if (cookieFbc) return cookieFbc;
  return fbclid ? `fb.1.${now}.${fbclid}` : "";
}
