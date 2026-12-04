/** Turn a pasted YouTube / Vimeo link into a privacy-friendly embed URL. Returns null if not recognised. */
export function toEmbedUrl(input: string): string | null {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  const host = url.hostname.replace(/^www\.|^m\./, "");
  const idOk = (id: string | null | undefined) => (id && /^[A-Za-z0-9_-]{6,20}$/.test(id) ? id : null);
  let id: string | null = null;
  if (host === "youtu.be") id = idOk(url.pathname.slice(1).split("/")[0]);
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (url.pathname === "/watch") id = idOk(url.searchParams.get("v"));
    else {
      const m = url.pathname.match(/^\/(embed|shorts|live)\/([^/?#]+)/);
      id = idOk(m?.[2]);
    }
  } else if (host === "vimeo.com" || host === "player.vimeo.com") {
    const m = url.pathname.match(/(\d{6,12})/);
    return m ? `https://player.vimeo.com/video/${m[1]}` : null;
  }
  return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
}
