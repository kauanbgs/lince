// Fills a public profile's name, bio and picture into profile.html, so a
// shared /profile/<username> link shows that player in its preview (Discord,
// WhatsApp, X) and search engines index it under their name.

const SITE = "https://lincee.site";

const escape = (text) =>
  String(text)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

/** Sets the content of the <meta> whose attribute is name or property. */
function setMeta(html, attribute, key, value) {
  const tag = `<meta ${attribute}="${key}" content="${escape(value)}" />`;
  const pattern = new RegExp(`<meta\\s+${attribute}="${key}"[^>]*>`);
  return pattern.test(html)
    ? html.replace(pattern, () => tag)
    : html.replace("</head>", () => `  ${tag}\n  </head>`);
}

/**
 * @param {string} html profile.html as built
 * @param {string} username the lowercase name in the address
 * @param {null | { displayName: string, bio?: string | null, avatarImage?: string | null }} profile
 *   what the account service shows anyone, or null when there is none
 * @param {string} api the account service's address
 */
export function profileHtml(html, username, profile, api) {
  const url = `${SITE}/profile/${encodeURIComponent(username)}`;
  if (!profile)
    return setMeta(html, "name", "robots", "noindex").replace(
      /<title>[^<]*<\/title>/,
      () => "<title>Profile not found · Lince</title>",
    );
  const title = `${profile.displayName} (@${username}) on Lince`;
  const description =
    profile.bio?.trim() ||
    `See ${profile.displayName}'s games and achievements, and add them as a friend on Lince, the free retro game launcher.`;
  const picture =
    profile.avatarImage && /^\/media\/[0-9a-f]{32}$/.test(profile.avatarImage)
      ? api + profile.avatarImage
      : null;
  html = html.replace(/<title>[^<]*<\/title>/, () => `<title>${escape(title)}</title>`);
  html = setMeta(html, "name", "description", description);
  html = setMeta(html, "property", "og:title", title);
  html = setMeta(html, "property", "og:description", description);
  html = setMeta(html, "property", "og:url", url);
  html = setMeta(html, "name", "twitter:title", title);
  html = setMeta(html, "name", "twitter:description", description);
  if (picture) {
    // A profile picture is square: the small card suits it.
    html = setMeta(html, "property", "og:image", picture);
    html = setMeta(html, "name", "twitter:card", "summary");
  }
  return html.replace(
    "</head>",
    () => `  <link rel="canonical" href="${escape(url)}" />\n  </head>`,
  );
}
