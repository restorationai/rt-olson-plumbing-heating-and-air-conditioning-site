// Meta ads $49 drain cleaning page (Meta Ads lane, Santino 11-28/11-29).
// One page (MetaDrainLp) served at two URLs for a later split test:
//   /lp/49-drain-cleaning/ (variant A) and /lp/49-drain-cleaning-quiz/ (variant B).

export const META_LP = {
  // The Meta tracking line (rings Bob's ServiceTitan line). The ONLY number
  // these pages show; the main NAP number never appears (the quiz's
  // out-of-area answer is the one exception, by Santino's spec).
  phone: "(951) 261-8890",
  phoneRaw: "+19512618890",
  // "BDA_RT0_Plumbing Pixel": PageView on these pages only, Lead on submit.
  pixelId: "1305893268143028",
  cta: "Claim My $49 Drain Cleaning",
  price: 49,
  // founded_year 2014 (plan-input intake, brand.ts foundedYear)
  since: "2014",
};

export const OFFER_FLAGS = {
  // GUARANTEE (Santino 11-29: "a strong guarantee and a very sexy offer are
  // really what convert"). It is Bob's promise, so the exact wording needs his
  // OK on Monday's call: until confirmed is true it shows ONLY on staging
  // previews; the edge middleware strips it from the live domain, and the live
  // deploy is not made while confirmed is false.
  guarantee: {
    on: true,
    confirmed: false,
    headline: "Drain Flowing or You Pay Nothing",
    line: "If your drain isn't flowing when we're done, we leave and you pay nothing.",
    badge: "Drain flowing or you pay nothing",
  },
  // Bob's REAL regular price for one drain (Santino 11-29: "Regular $129").
  regularPrice: {
    on: true,
    amount: 129,
  },
  // Monthly $49 spots counter. capacity = Bob's monthly capacity. 40 is a
  // PLACEHOLDER: until capacityConfirmed is true the counter never shows on
  // his real domain (staging previews show it with a "placeholder" label).
  // "used" is never set here: it is the real count from /api/lp-claims.
  spots: {
    capacity: 40,
    capacityConfirmed: false,
  },
};
