import { createServerFn } from "@tanstack/react-start";
import { findShortLink, findSpotifyItem, type SpotifyItem } from "./spotify-link";

type Connection = { baseUrl: string; token: string };

export type Player = { id: string; name: string; state: string };

const PRIVATE_HOST =
  /^(localhost|.*\.local|.*\.lan|.*\.internal|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.|\[)/i;

function str(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function readConnection(data: unknown): Connection {
  const d = (data ?? {}) as Record<string, unknown>;
  return { baseUrl: str(d["baseUrl"], 300), token: str(d["token"], 600) };
}

/** Returns the cleaned address, or a message explaining why it can't be used. */
function checkAddress(raw: string): { origin: string } | { error: string } {
  let url: URL;
  try {
    url = new URL(raw.includes("://") ? raw : `https://${raw}`);
  } catch {
    return { error: "That Home Assistant address doesn't look right." };
  }
  if (url.protocol !== "https:") {
    return { error: "The Home Assistant address must start with https://." };
  }
  if (PRIVATE_HOST.test(url.hostname)) {
    return {
      error:
        "That is a home-network address. Use the address that reaches Home Assistant from outside your home.",
    };
  }
  return { origin: url.origin };
}

async function callHomeAssistant(
  origin: string,
  token: string,
  path: string,
  body?: unknown,
): Promise<{ ok: true; json: unknown } | { ok: false; error: string }> {
  let res: Response;
  try {
    res = await fetch(`${origin}${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(20000),
    });
  } catch (err) {
    console.error("Home Assistant unreachable", err);
    return { ok: false, error: "Couldn't reach Home Assistant at that address." };
  }
  if (res.status === 401 || res.status === 403) {
    return { ok: false, error: "Home Assistant didn't accept the access token." };
  }
  const text = await res.text();
  if (!res.ok) {
    console.error("Home Assistant error", res.status, text.slice(0, 500));
    let detail = "";
    try {
      const parsed = JSON.parse(text) as { message?: unknown };
      if (typeof parsed.message === "string") detail = parsed.message.slice(0, 200);
    } catch {
      // not JSON
    }
    return {
      ok: false,
      error: detail
        ? `Home Assistant refused: ${detail}`
        : `Home Assistant answered with an error (${res.status}).`,
    };
  }
  try {
    return { ok: true, json: text ? JSON.parse(text) : null };
  } catch {
    return { ok: false, error: "That address didn't answer like Home Assistant." };
  }
}

export const listPlayers = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => readConnection(data))
  .handler(async ({ data }): Promise<{ players: Player[]; error: string | null }> => {
    const address = checkAddress(data.baseUrl);
    if ("error" in address) return { players: [], error: address.error };
    if (!data.token) return { players: [], error: "Add your access token first." };

    const result = await callHomeAssistant(address.origin, data.token, "/api/states");
    if (!result.ok) return { players: [], error: result.error };
    if (!Array.isArray(result.json)) {
      return { players: [], error: "That address didn't answer like Home Assistant." };
    }

    const all: (Player & { fromMusicAssistant: boolean })[] = [];
    for (const raw of result.json as unknown[]) {
      const entity = (raw ?? {}) as Record<string, unknown>;
      const id = typeof entity["entity_id"] === "string" ? entity["entity_id"] : "";
      if (!id.startsWith("media_player.")) continue;
      const attrs = (entity["attributes"] ?? {}) as Record<string, unknown>;
      const friendly = attrs["friendly_name"];
      all.push({
        id,
        name: typeof friendly === "string" && friendly ? friendly : id,
        state: typeof entity["state"] === "string" ? entity["state"] : "unknown",
        fromMusicAssistant: "mass_player_type" in attrs,
      });
    }
    // Prefer Music Assistant's own speakers; fall back to every speaker if none are marked.
    const preferred = all.filter((p) => p.fromMusicAssistant);
    const players = (preferred.length ? preferred : all)
      .map(({ id, name, state }) => ({ id, name, state }))
      .sort((a, b) => a.name.localeCompare(b.name));
    return { players, error: null };
  });

async function resolveShortLink(url: string): Promise<SpotifyItem | null> {
  try {
    const res = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(15000) });
    const direct = findSpotifyItem(res.url);
    if (direct) return direct;
    return findSpotifyItem((await res.text()).slice(0, 200000));
  } catch (err) {
    console.error("Could not open short Spotify link", err);
    return null;
  }
}

export const playLink = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => {
    const d = (data ?? {}) as Record<string, unknown>;
    return {
      ...readConnection(data),
      playerId: str(d["playerId"], 200),
      link: str(d["link"], 2000),
      queue: d["queue"] === true,
    };
  })
  .handler(async ({ data }): Promise<{ ok: boolean; error: string | null; kind: string | null }> => {
    const fail = (error: string) => ({ ok: false, error, kind: null });
    const address = checkAddress(data.baseUrl);
    if ("error" in address) return fail(address.error);
    if (!data.token) return fail("Add your access token first.");
    if (!/^media_player\.[a-z0-9_]+$/i.test(data.playerId)) return fail("Choose a speaker first.");

    let item = findSpotifyItem(data.link);
    if (!item) {
      const short = findShortLink(data.link);
      if (short) item = await resolveShortLink(short);
    }
    if (!item) return fail("That doesn't look like a Spotify track, album, playlist or artist.");

    const result = await callHomeAssistant(
      address.origin,
      data.token,
      "/api/services/music_assistant/play_media",
      {
        entity_id: data.playerId,
        media_id: item.mediaId,
        ...(item.mediaType ? { media_type: item.mediaType } : {}),
        enqueue: data.queue ? "add" : "replace",
      },
    );
    if (!result.ok) return fail(result.error);
    return { ok: true, error: null, kind: item.kind };
  });
