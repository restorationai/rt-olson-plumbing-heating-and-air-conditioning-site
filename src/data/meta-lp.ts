// Meta ads landing pages (/lp/49-drain-cleaning/ = A, /lp/49-drain-cleaning-quiz/ = B).
// Meta Ads lane, Santino 11-28/11-29.

export const META_LP = {
  // The Meta tracking line (rings Bob's ServiceTitan line). The ONLY number
  // these pages show; the main NAP number never appears (B's out-of-area
  // message is the one exception, by Santino's spec).
  phone: "(951) 261-8890",
  phoneRaw: "+19512618890",
  // "BDA_RT0_Plumbing Pixel": PageView on these pages only, Lead on submit.
  pixelId: "1305893268143028",
  cta: "Claim My $49 Drain Cleaning",
};

// HELD FOR BOB'S OK (Santino 11-29): nothing below renders until Bob agrees
// on Monday's call and the flag is switched on. Never invent these: the
// guarantee wording and the regular price must be Bob's.
export const OFFER_FLAGS = {
  guarantee: {
    on: false,
    copy: "If it clogs again within 30 days, we come back free.",
  },
  regularPrice: {
    on: false,
    // Bob's real regular price for one drain, e.g. "$149". Empty = never shown.
    amount: "",
  },
};
