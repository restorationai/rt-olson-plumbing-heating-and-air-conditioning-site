// /lp/49-drain-cleaning-v2/: VERSION C is RETIRED (round 9, Santino 12-05). Any old ad
// link or bookmark goes to version A with its query string (utm, fbclid, city) intact.
// 301, and noindex on the redirect itself.
export const onRequest: PagesFunction = async ({ request }) => {
  const url = new URL(request.url);
  const to = new URL("/lp/49-drain-cleaning/", url.origin);
  to.search = url.search;
  return new Response(null, {
    status: 301,
    headers: { Location: to.toString(), "X-Robots-Tag": "noindex, nofollow", "Cache-Control": "private, no-store" },
  });
};
