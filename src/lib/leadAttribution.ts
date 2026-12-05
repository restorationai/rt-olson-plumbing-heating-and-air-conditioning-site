// leadAttribution: the one "k=v | k=v" attribution string a site form lead
// carries (functions/api/estimate.ts). Pure, so tests run it under plain node
// (tests/test_rt_olson_meta_lp.py).

export const clean = (v: unknown, max: number) =>
  String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

export function buildAttribution(data: Record<string, unknown>, userAgent?: string | null): string {
  const variant = clean(data.variant, 8).toUpperCase();
  // the browser User-Agent (Meta Ads 12-05: the CAPI job sends it as client_user_agent). Any "|"
  // inside it becomes "/" so it can never break the " | " k=v split. No IP is ever stored.
  const ua = clean(userAgent, 250).replace(/\|/g, "/");
  return [
    data.utm_source && `utm_source=${clean(data.utm_source, 80)}`,
    data.utm_medium && `utm_medium=${clean(data.utm_medium, 80)}`,
    data.utm_campaign && `utm_campaign=${clean(data.utm_campaign, 120)}`,
    // Meta ads (11-29): utm_content = ad id, utm_term = ad set id; _fbp/_fbc
    // cookies + the pixel's Lead event_id are kept for the later Conversions
    // API match and dedupe.
    data.utm_content && `utm_content=${clean(data.utm_content, 120)}`,
    data.utm_term && `utm_term=${clean(data.utm_term, 120)}`,
    // D17 (2026-09-16): real click-id values, not just "present": the id is
    // what ties a lead (and any later offline conversion upload) back to the
    // exact ad click.
    data.gclid && `gclid=${clean(data.gclid, 120)}`,
    data.msclkid && `msclkid=${clean(data.msclkid, 120)}`,
    data.fbclid && `fbclid=${clean(data.fbclid, 120)}`,
    data.fbp && `fbp=${clean(data.fbp, 80)}`,
    data.fbc && `fbc=${clean(data.fbc, 200)}`,
    data.meta_event_id && `meta_event_id=${clean(data.meta_event_id, 60)}`,
    data.offer && `offer=${clean(data.offer, 60)}`,
    // split test (Santino 11-29; E added 12-05): only A, B, C, D or E is ever recorded
    (variant === "A" || variant === "B" || variant === "C" || variant === "D" || variant === "E") && `variant=${variant}`,
    data.quiz && `quiz=${clean(data.quiz, 250)}`,
    data.referrer && `ref=${clean(data.referrer, 200)}`,
    data.landing_page && `landing=${clean(data.landing_page, 200)}`,
    ua && `ua=${ua}`,
  ].filter(Boolean).join(" | ");
}
