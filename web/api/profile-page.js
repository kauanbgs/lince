// Vercel serves /profile/<username> from here (vercel.json): profile.html with
// that player's name, bio and picture in its <head>. The page then loads the
// profile in the browser as before. Hosts without functions (GitHub Pages)
// serve plain profile.html, through 404.html.
import { profileHtml } from "./_profileMeta.js";

// Same as src-tauri/src/remote_play/party-url.txt.
const API = "https://party.lincee.site";
const USERNAME = /^[a-z0-9_]{3,20}$/;

export async function GET(request) {
  const address = new URL(request.url);
  const username = (address.searchParams.get("username") || "").toLowerCase();
  // The built page; the cookie passes a preview deployment's protection.
  const page = await fetch(new URL("/profile.html", address), {
    headers: { cookie: request.headers.get("cookie") || "" },
  });
  if (!page.ok) return new Response("Profile page unavailable", { status: 502 });
  const html = await page.text();

  let profile = null;
  let found = true;
  if (USERNAME.test(username)) {
    try {
      const response = await fetch(`${API}/api/profile/${username}`, {
        signal: AbortSignal.timeout(2500),
      });
      if (response.ok) profile = await response.json();
      else if (response.status === 404) found = false;
    } catch {
      // A slow or failing service only costs the preview, not the page.
    }
  } else found = false;

  // Without the profile (service down, busy), the plain page still works.
  const body =
    profile || !found ? profileHtml(html, username, profile, API) : html;
  return new Response(body, {
    status: found ? 200 : 404,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      // Edits to a profile show up in previews within minutes.
      "Cache-Control": "public, max-age=0, s-maxage=300, stale-while-revalidate=3600",
    },
  });
}
