// Sends a play request to the Home Assistant webhook (a Nabu Casa cloudhook).
// The automation behind it checks the speaker and the link, then calls
// music_assistant.play_media.
//
// The request is a "simple" cross-origin POST (form-encoded, no-cors), so Home Assistant
// needs no CORS setup. The trade-off: the browser can't read the answer, so we only know
// the request was sent, not whether the music started.

import type { SpotifyItem } from "./spotify-link";

export const WEBHOOK_URL: string = (import.meta.env["VITE_HANDOFF_WEBHOOK_URL"] as string | undefined) ?? "";

export function webhookConfigured(): boolean {
  return /^https:\/\//.test(WEBHOOK_URL);
}

/** Form fields the Home Assistant automation reads from trigger.data. */
export function webhookFields(
  item: SpotifyItem,
  playerId: string,
  queue: boolean,
): Record<string, string> {
  return {
    player: playerId,
    // The automation accepts open.spotify.com links, which Music Assistant also understands.
    media_id: `https://open.spotify.com/${item.kind}/${item.id}`,
    media_type: item.mediaType ?? "",
    enqueue: queue ? "add" : "replace",
  };
}

export async function sendToWebhook(
  item: SpotifyItem,
  playerId: string,
  queue: boolean,
): Promise<void> {
  if (!webhookConfigured()) throw new Error("not-configured");
  await fetch(WEBHOOK_URL, {
    method: "POST",
    mode: "no-cors",
    body: new URLSearchParams(webhookFields(item, playerId, queue)),
  });
}
