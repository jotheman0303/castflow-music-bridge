// Pure helpers for turning whatever Spotify shares into something Music Assistant can play.

export type SpotifyKind = "track" | "album" | "playlist" | "artist" | "show" | "episode";

export type SpotifyItem = {
  kind: SpotifyKind;
  id: string;
  /** Value sent to Music Assistant as media_id. */
  mediaId: string;
  /** Music Assistant media_type, when it has a matching one. */
  mediaType?: "track" | "album" | "playlist" | "artist";
};

const KINDS = "track|album|playlist|artist|show|episode";
const WEB_LINK = new RegExp(
  `https?://open\\.spotify\\.com/(?:intl-[a-z-]+/)?(?:embed/)?(${KINDS})/([A-Za-z0-9]+)`,
  "i",
);
const APP_URI = new RegExp(`spotify:(${KINDS}):([A-Za-z0-9]+)`, "i");
const SHORT_LINK = /https?:\/\/(?:spotify\.link|spotify\.app\.link)\/[A-Za-z0-9_-]+/i;

function toItem(kindRaw: string, id: string): SpotifyItem {
  const kind = kindRaw.toLowerCase() as SpotifyKind;
  if (kind === "show" || kind === "episode") {
    return { kind, id, mediaId: `https://open.spotify.com/${kind}/${id}` };
  }
  return { kind, id, mediaId: `spotify://${kind}/${id}`, mediaType: kind };
}

/** Finds a Spotify track/album/playlist/artist in any shared text. */
export function findSpotifyItem(text: string): SpotifyItem | null {
  const web = WEB_LINK.exec(text);
  if (web?.[1] && web[2]) return toItem(web[1], web[2]);
  const uri = APP_URI.exec(text);
  if (uri?.[1] && uri[2]) return toItem(uri[1], uri[2]);
  return null;
}

/** Finds a shortened Spotify share link (these must be opened to learn what they point to). */
export function findShortLink(text: string): string | null {
  return SHORT_LINK.exec(text)?.[0] ?? null;
}

export function looksLikeSpotify(text: string): boolean {
  return findSpotifyItem(text) !== null || findShortLink(text) !== null;
}
