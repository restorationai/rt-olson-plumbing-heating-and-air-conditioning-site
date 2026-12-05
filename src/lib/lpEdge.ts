// lpEdge: the edge step of the Meta $49 drain page (functions/lp/<path>/_middleware.ts).
//  1. {City}: every [data-city] element + <meta name="lp-city"> get pickCity()
//     (?city= first, then Cloudflare's city, only his 45 service-area towns,
//     else Corona), set as text, never HTML.
//  2. Unconfirmed promises ([data-unconfirmed], e.g. the guarantee until Bob
//     OKs its wording): revealed on *.pages.dev previews, REMOVED from the HTML
//     on his real domain. They ship hidden, so without this step they never show.
//  3. The avatar headline ([data-city-avatar], round 10): ONLY a valid ?city= town
//     replaces the default ("Corona & Inland Empire"); no visitor geo here.
//  4. STAGING-ONLY demo content ([data-staging-only], round 12): revealed only on the
//     staging host (lpDemo.isStagingHost), REMOVED from the HTML everywhere else.
import { pickCity, serviceTown } from "./lpCity.ts";
import { isStagingHost } from "./lpDemo.ts";

export const isPreviewHost = (host: string) => /\.pages\.dev$/.test(host) || host === "localhost";

export const lpEdge: PagesFunction = async ({ request, next }) => {
  const res = await next();
  if (request.method !== "GET") return res;
  if (!(res.headers.get("content-type") || "").includes("text/html")) return res;
  const url = new URL(request.url);
  let city = "Corona";
  try { city = pickCity(url.searchParams.get("city"), (request as any).cf); } catch { /* keep Corona */ }
  const preview = isPreviewHost(url.hostname);
  const staging = isStagingHost(url.hostname);
  let avatar = "";
  try { avatar = serviceTown(url.searchParams.get("city")); } catch { /* keep the default */ }
  const out = new HTMLRewriter()
    .on("[data-city]", { element(e) { e.setInnerContent(city); } })
    .on('meta[name="lp-city"]', { element(e) { e.setAttribute("content", city); } })
    .on("[data-staging-only]", {
      element(e) {
        if (!staging) { e.remove(); return; }
        if (/display:\s*none/.test(e.getAttribute("style") || "")) e.removeAttribute("style");
      },
    })
    // its production stand-in (e.g. the "4.9★ Google Rating" column): gone on staging only
    .on("[data-not-staging]", { element(e) { if (staging) e.remove(); } })
    .on("[data-city-avatar]", { element(e) { if (avatar) e.setInnerContent(avatar); } })
    .on("[data-unconfirmed]", {
      element(e) {
        if (!preview) { e.remove(); return; }
        e.setAttribute("class", (e.getAttribute("class") || "").replace(/(^|\s)hidden(\s|$)/, " ").trim());
        if (/display:\s*none/.test(e.getAttribute("style") || "")) e.removeAttribute("style");
      },
    })
    .transform(res);
  const h = new Headers(out.headers);
  h.set("Cache-Control", "private, no-store");
  return new Response(out.body, { status: out.status, headers: h });
};
