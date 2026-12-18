// Meta ads $49 drain cleaning pages (Meta Ads lane, Santino 11-28/11-29; round 7
// 12-04): A /lp/49-drain-cleaning/, B (quiz) /lp/49-drain-cleaning-quiz/,
// C /lp/49-drain-cleaning-v2/, D /lp/49-drain-cleaning-v3/.

// THE DEAL IS WEEKLY (round 12, Santino 12-05): a weekly deal with weekly spots. The
// countdown in the sticky bar runs to this Sunday 11:59 PM Pacific and rolls to the next
// Sunday each week (MetaLpRuntime). It is a REAL weekly close, the same for everyone.
export const DEAL_WEEK = { endsWeekday: "Sun", endsAt: "23:59:59", tz: "America/Los_Angeles" };

export const META_LP = {
  // The Meta tracking line (rings Bob's ServiceTitan line). The ONLY number
  // these pages show; the main NAP number never appears (the quiz's
  // out-of-area answer is the one exception, by Santino's spec).
  phone: "(951) 261-8890",
  phoneRaw: "+19512618890",
  // "BDA_RT0_Plumbing Pixel": PageView on these pages only, Lead on submit.
  pixelId: "1305893268143028",
  // round 7 (Santino 12-04): sentence case, the calm-fold button
  cta: "Claim my $49 drain cleaning",
  price: 49,
  // founded_year 2014 (plan-input intake, brand.ts foundedYear)
  since: "2014",
  // Ironclad header label (Santino 11-29). NOTE: whether (951) 261-8890 takes
  // TEXTS is unconfirmed (it rings his ServiceTitan line); if it does not,
  // change this to "Call us now".
  headerCallLabel: "Call or text us now",
  // The promo label (round 7, Santino 12-04: was "BLACK FRIDAY DEAL"). The
  // countdown is GONE on every variant; urgency is the words below, no timer.
  promoLabel: "HOLIDAY DEAL",
  // round 12: weekly wording everywhere ("this week only")
  urgency: "This week only",
  // round 9 mobile fold (Santino 12-05; Ads/meta/landing-page-checklist.md)
  hook: "Holiday grease hardens in your pipes",
  // round 10 avatar headline: "{City} Homeowners: ..." from ?city= (the 45-town allow-list,
  // src/lib/lpCity.ts serviceTown); no or invalid param = this default
  avatarDefault: "Corona & Inland Empire",
  bonus: "See inside your pipe. Your camera inspection is free (the video is texted to you)",
  guaranteeLine: "30-day clog-free guarantee · If we don't fix it, you don't pay",
  // the reason for the deal (Santino 12-04, Bob agreed the offer on 12-01)
  reason: "Holiday grease hardens in your pipes",
  // the offer (Bob 12-01): one drain, new customers, + these two
  freeCamera: "FREE camera inspection, with the video of your pipe texted to your phone",
  // Bob's own line, word for word
  bobLine: "If we don't fix it, you don't pay a dollar",
  // the calm mobile fold's one line under the headline
  foldLine: "+ FREE camera inspection · 30-day clog-free guarantee",
  // the name beside the logo in the nav (Santino 11-29 round 6)
  navName: "RT Olson Plumbing, Heating and Air",
  // Bob's REAL number of customers served: 11,000+, CONFIRMED by Bob via Santino 12-05.
  // Shown on every host (the top trust strip and About us). EMPTY = never shown.
  customersServed: "11,000",
  // THE OFFER the pages read at request time (Santino 12-13, app "Landing page settings" card):
  // ads_job_economics row abe08198 (countdown = offer.on_end, "X of N left" = offer.outline.scarcity).
  // No on_end on the offer = the weekly roll to Sunday above (DEAL_WEEK) stays; the spots line shows
  // only when the offer's scarcity is on AND client-confirmed (client_ok true), else hidden as today.
  offer: {
    companyId: "CO-1786206263495",
    id: "abe08198-e49c-445c-b200-7dfaffd9a440",
    landing: "/lp/49-drain-cleaning",
    tz: "America/Los_Angeles",
  },
};

export const OFFER_FLAGS = {
  // GUARANTEE: CONFIRMED by Bob (12-01 call; Santino 12-04 relayed by Meta
  // Ads). The 30-day clog-free guarantee replaces "Drain Flowing or You Pay
  // Nothing". confirmed = true, so it ships on every host. (Any future promise
  // still waiting on Bob uses data-unconfirmed: staging only, removed live.)
  guarantee: {
    on: true,
    confirmed: true,
    headline: "30-day clog-free guarantee",
    line: "If it clogs again within 30 days, we come back free.",
    badge: "30-day clog-free guarantee",
  },
  // Bob's REAL regular price for one drain (Santino 11-29: "Regular $129").
  regularPrice: {
    on: true,
    amount: 129,
  },
  // Ironclad claims NOT confirmed for Bob (Santino 11-29): off until Bob says
  // yes on Monday's call. On = the line shows on version C's offer card/ticks.
  sameDay: { on: false, copy: "Same-day service, 7 days a week" },
  noTripFee: { on: false, copy: "No trip fee, no after-hours fee" },
  // Monthly $49 spots counter: HIDDEN everywhere, staging included (Santino
  // 12-04: capacity still unconfirmed, no placeholder number anywhere, no
  // other fake scarcity). Set capacity to Bob's REAL monthly number and
  // capacityConfirmed true to turn it on; "used" is the real count from
  // /api/lp-claims, never set here.
  // WEEKLY $49 spots (round 12). LIVE PATH: the line under the hero button shows only when
  // capacityConfirmed is true (Bob confirms 25/week), with {left} = capacity minus the REAL
  // claims this week from GET /api/lp-claims?window=week (Mon 00:00 to Sun 23:59 PT, count
  // only, no PII); hidden if it can't be read. Never decremented by a timer on a real host.
  spots: {
    capacity: 25,
    capacityConfirmed: false,
    line: "But hurry: only {left} of {limit} left this week. Once they're gone, they're gone.",
  },
};

// BEFORE / AFTER strip under the headline (round 8, Santino 12-05). Today: RT Olson's own
// clean source photos from the 12-05 ad batch (gen-20261205-0617 photos/before.png +
// after.png: the same sink as his new Meta ads, no ad text), cropped centred on the drain
// so it shows in both tiles. Still AI-made, so the small "Example photos" note stays
// (Meta Ads 12-05) until Bob's REAL pair arrives: drop those in public/images/lp/, point
// src at them and set real: true (that also drops the note). on: false hides the strip.
export const BEFORE_AFTER = {
  on: true,
  real: false,
  note: "Example photos",
  before: { src: "/images/lp/drain-before-sink.webp", alt: "Before: a clogged sink full of standing water", label: "Before", pos: "center" },
  after: { src: "/images/lp/drain-after-sink.webp", alt: "After: the same sink, clear and draining", label: "After", pos: "center" },
};

// "Did you know?" (round 9): ONLY verified facts from the fact bank,
// Ads/meta/video-scripts/README.md, worded as the bank says, with its source label.
// Section switches for version A (Santino 12-05). didYouKnow false = the "A small clog can turn
// into a big bill" section (and its sources footnote) is hidden on A; set true to bring it back.
export const LP_SECTIONS = { A: { didYouKnow: false } };

// Round 13 (Santino 12-05): the big stat IS the headline and the line under it completes the
// sentence. Every fact is in the fact bank (Ads/meta/video-scripts/README.md), worded as it says.
export const DID_YOU_KNOW = [
  { icon: "backup", stat: "$2,000 to $10,000", rest: "is what most homeowners spend to clean up a sewage backup.", source: "Bob Vila (checked 2026-12-05; HomeGuide agrees on the $2,000 low end)" },
  { icon: "house-drop", stat: "1 in 60 homes", rest: "with insurance files a water damage or freezing claim every year.", source: "Insurance Information Institute, 2018-2022" },
  { icon: "money", stat: "$14,000 cost", rest: "on average for a water damage or freezing claim.", source: "Insurance Information Institute, 2018-2022" },
  { icon: "shield-x", stat: "Not always covered", rest: "Standard home insurance does not cover sewer backups unless you add it.", source: "Bankrate; NerdWallet" },
  { icon: "pipe", stat: "Grease hardens", rest: "when it cools in the pipe, and builds into blockages.", source: "EPA pretreatment fact sheet" },
];
export const DID_YOU_KNOW_SOURCES = "Sources: Bob Vila, HomeGuide, Insurance Information Institute (2018-2022), Bankrate, NerdWallet, EPA";

// The offer stack's BONUS lines (round 10, gold star). The camera bonus is Bob's (12-01).
// bonus2 waits for Bob's yes on his 12-05 call: on: true shows it.
export const BONUSES = {
  camera: "BONUS: FREE camera inspection, video of your pipe texted to your phone",
  bonus2: { on: false, text: "BONUS: $150 off hydro jetting if your line needs it" },
};

// Combined Google rating across his two profiles (round 10). Read live from
// marketing_gbp_profiles at BUILD time (src/lib/gbpCombined.ts); this snapshot is the
// fallback when the build has no Supabase env or the read fails (12-05 values).
export const GBP_COMBINED = {
  companyId: "CO-1786206263495",
  fallback: [
    { place: "Corona", rating: 4.9, count: 628 },
    { place: "Anaheim", rating: 5.0, count: 51 },
  ],
};

// =====================================================================================
// !!! DEMO, STAGING ONLY, NEVER SHIP !!!  (Santino 12-05, for presenting to Bob)
// LIVE USES /api/lp-claims?window=week (spots above). Both demos run ONLY when the page's
// hostname starts with "staging." on our pages.dev project: enforced in CODE, not by
// these flags (src/lib/lpDemo.ts isStagingHost, used at the edge AND in the browser;
// tests/test_rt_olson_meta_lp.py proves a production host can never show them).
//  - demoSpots: fake weekly "{left} of 25" that starts a little under 25 and ticks down
//    slowly. Default OFF; on a staging host it also turns on with ?demo_spots=1.
//  - customersServed: retired 12-05. Bob CONFIRMED 11,000+ (via Santino), so it moved to
//    META_LP.customersServed and shows on every host. Leave this empty.
// =====================================================================================
export const STAGING_DEMO = {
  demoSpots: false,
  customersServed: "",
};
