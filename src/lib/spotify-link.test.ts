import { describe, expect, it } from "vitest";
import { findShortLink, findSpotifyItem } from "./spotify-link";

describe("Spotify share links", () => {
  it("reads a shared track link with tracking suffix", () => {
    const item = findSpotifyItem(
      "Check this out https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC?si=abc123",
    );
    expect(item?.mediaId).toBe("spotify://track/4uLU6hMCjMI75M1A2tKUQC");
    expect(item?.mediaType).toBe("track");
  });

  it("reads a playlist link with a language prefix", () => {
    const item = findSpotifyItem("https://open.spotify.com/intl-nl/playlist/37i9dQZF1DXcBWIGoYBM5M");
    expect(item?.mediaId).toBe("spotify://playlist/37i9dQZF1DXcBWIGoYBM5M");
    expect(item?.mediaType).toBe("playlist");
  });

  it("reads an app-style album address", () => {
    expect(findSpotifyItem("spotify:album:1DFixLWuPkv3KT3TnV35m3")?.mediaId).toBe(
      "spotify://album/1DFixLWuPkv3KT3TnV35m3",
    );
  });

  it("ignores links that are not from Spotify", () => {
    expect(findSpotifyItem("https://example.com/track/123")).toBeNull();
  });

  it("spots shortened share links", () => {
    expect(findShortLink("listen: https://spotify.link/AbCdEf123")).toBe(
      "https://spotify.link/AbCdEf123",
    );
  });
});

describe("webhook fields", () => {
  it("sends an open.spotify.com link the automation accepts", async () => {
    const { webhookFields } = await import("./webhook");
    const item = findSpotifyItem("https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC?si=x");
    expect(item).not.toBeNull();
    const fields = webhookFields(item!, "media_player.keuken_3", true);
    expect(fields).toEqual({
      player: "media_player.keuken_3",
      media_id: "https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC",
      media_type: "track",
      enqueue: "add",
    });
    expect(fields["media_id"]).toMatch(/^https:\/\/open\.spotify\.com\/.+$/);
  });
});
