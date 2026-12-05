// Root middleware: ONLY deal.rtolsonplumbing.com is handled here (src/lib/dealHost.ts). Every other
// host (rtolsonplumbing.com, www, pages.dev previews) returns next() untouched, so the main site's
// responses do not change. On the deal host: / = page A, /e = page E (both through the same edge
// step as their /lp/ URLs: lpEdge, production rules, no staging demos), /api/* and the pages'
// assets pass, everything else redirects to /, and EVERY response carries X-Robots-Tag noindex.
import { dealRoute } from "../src/lib/dealHost";
import { lpEdge } from "../src/lib/lpEdge";

export const onRequest: PagesFunction<{ ASSETS: Fetcher }> = async (ctx) => {
  const url = new URL(ctx.request.url);
  const route = dealRoute(url.hostname, url.pathname, url.search);
  if (!route) return ctx.next();

  let res: Response;
  if (route.kind === "pass") {
    res = await ctx.next();
  } else if (route.kind === "redirect") {
    res = new Response(null, { status: route.status, headers: { Location: route.to, "Cache-Control": "private, no-store" } });
  } else {
    const assetUrl = new URL(route.asset, url.origin).toString();
    res = await lpEdge({
      ...ctx,
      next: () => ctx.env.ASSETS.fetch(new Request(assetUrl, { method: "GET", headers: ctx.request.headers })),
    } as any);
  }
  const h = new Headers(res.headers);
  h.set("X-Robots-Tag", "noindex, nofollow");
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
};
