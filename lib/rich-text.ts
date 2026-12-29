import "server-only";
import sanitizeHtml from "sanitize-html";

// Pictures in the About text are the ones uploaded through the editor, which
// this app serves. Nothing from elsewhere, so pages cannot track visitors.
const ownPicture = /^\/about-images\/([a-f0-9]{32}\.(?:jpg|png|webp))$/;

/**
 * Keeps only what the editor can make, so text from the About editor is safe
 * to show to everyone. Returns "" when nothing is left but empty paragraphs.
 */
export function cleanAbout(html: string) {
  const clean = sanitizeHtml(html, {
    allowedTags: [
      "p", "br", "h2", "h3", "strong", "em", "u", "s",
      "a", "ul", "ol", "li", "blockquote", "hr", "img",
    ],
    allowedAttributes: { a: ["href", "target", "rel"], img: ["src", "alt"] },
    allowedSchemes: ["http", "https", "mailto", "tel"],
    allowedSchemesAppliedToAttributes: ["href"],
    allowProtocolRelative: false,
    transformTags: {
      // Other heading sizes, from pasted text, become the two the page uses.
      h1: "h2",
      h4: "h3",
      h5: "h3",
      h6: "h3",
      // Links open in a new tab and pass nothing on to the other site.
      a: (tagName, attribs) => ({
        tagName,
        attribs: { ...attribs, target: "_blank", rel: "noopener noreferrer nofollow" },
      }),
    },
    exclusiveFilter: (frame) =>
      frame.tag === "img" && !ownPicture.test(frame.attribs.src ?? ""),
  });
  const hasContent =
    clean.includes("<img") || sanitizeHtml(clean, { allowedTags: [] }).trim();
  return hasContent ? clean : "";
}

/** File names of the pictures in an About text. */
export function aboutPictures(html: string) {
  return [...html.matchAll(/src="(\/about-images\/[^"]+)"/g)]
    .map(([, src]) => ownPicture.exec(src)?.[1])
    .filter((name): name is string => !!name);
}
