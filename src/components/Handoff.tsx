import { Check, ClipboardPaste, ListPlus, Loader2, Play, Speaker } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { SPEAKERS } from "@/lib/speakers";
import { findShortLink, findSpotifyItem } from "@/lib/spotify-link";
import { sendToWebhook, webhookConfigured } from "@/lib/webhook";

export type Shared = { title?: string; text?: string; url?: string };

const STORAGE_KEY = "handoff-settings";

type Notice = { good: boolean; text: string };

function readPlayerId(): string {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return "";
    const saved = JSON.parse(raw) as { playerId?: unknown };
    return typeof saved.playerId === "string" ? saved.playerId : "";
  } catch {
    return "";
  }
}

function savePlayerId(playerId: string) {
  // Only the speaker is stored. Older versions also kept a Home Assistant address and
  // token here; writing the object again drops those.
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ playerId }));
}

/**
 * The Handoff screen. Router-agnostic, so the GitHub Pages build and the Lovable
 * (TanStack Start) route can both render it.
 */
export function Handoff({
  shared,
  onShareHandled,
}: {
  shared: Shared;
  onShareHandled: () => void;
}) {
  const [playerId, setPlayerId] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const handledShare = useRef(false);
  const configured = webhookConfigured();

  useEffect(() => {
    const saved = readPlayerId();
    setPlayerId(SPEAKERS.some((s) => s.id === saved) ? saved : "");
    setLoaded(true);
  }, []);

  const chosen = SPEAKERS.find((s) => s.id === playerId);

  const play = async (text: string, queue: boolean, speaker: string) => {
    setNotice(null);
    const item = findSpotifyItem(text);
    if (!item) {
      setNotice({
        good: false,
        text: findShortLink(text)
          ? "Short spotify.link links can't be opened here. In Spotify, use Share → Copy link to get the full open.spotify.com link."
          : "That doesn't look like a Spotify track, album, playlist or artist.",
      });
      return;
    }
    setBusy(true);
    try {
      await sendToWebhook(item, speaker, queue);
      setNotice({
        good: true,
        text: `${queue ? "Added" : "Sent"} the ${item.kind} to Music Assistant.`,
      });
    } catch (err) {
      setNotice({
        good: false,
        text:
          err instanceof Error && err.message === "not-configured"
            ? "This copy of the app has no Home Assistant webhook set."
            : "Couldn't reach Home Assistant. Check your internet connection and try again.",
      });
    } finally {
      setBusy(false);
    }
  };

  // Arriving from the phone's Share menu: start playing straight away.
  useEffect(() => {
    if (!loaded || handledShare.current) return;
    const incoming = [shared.url, shared.text, shared.title].filter(Boolean).join(" ");
    if (!incoming) return;
    handledShare.current = true;
    setLink(incoming);
    if (playerId) {
      void play(incoming, false, playerId);
    } else {
      setNotice({ good: false, text: "Pick a default speaker below, then tap Play." });
    }
    onShareHandled();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, shared, playerId]);

  const paste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) setLink(text.trim());
    } catch {
      setNotice({ good: false, text: "Couldn't read the clipboard. Paste into the box instead." });
    }
  };

  const linkOk = findSpotifyItem(link) !== null || findShortLink(link) !== null;
  const ready = configured && playerId !== "" && linkOk;

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col gap-5 px-5 pt-10 pb-12">
      <header>
        <p className="eyebrow">Spotify → Music Assistant</p>
        <h1 className="mt-2 font-display text-5xl leading-none font-bold tracking-tight">
          Handoff
        </h1>
        <p className="mt-3 text-muted-foreground">
          Share from Spotify, and your speaker takes it from there.
        </p>
      </header>

      <section className="panel" aria-labelledby="play-heading">
        <h2 id="play-heading" className="eyebrow">
          Play
        </h2>
        <div className="mt-3 flex gap-2">
          <input
            className="field"
            inputMode="url"
            aria-label="Spotify link"
            placeholder="Spotify link"
            value={link}
            onChange={(e) => setLink(e.target.value)}
          />
          <button type="button" className="btn btn-quiet" onClick={paste} aria-label="Paste">
            <ClipboardPaste className="size-5" />
          </button>
        </div>
        <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
          <button
            type="button"
            className="btn btn-primary"
            disabled={!ready || busy}
            onClick={() => void play(link, false, playerId)}
          >
            {busy ? <Loader2 className="size-5 animate-spin" /> : <Play className="size-5" />}
            Play{chosen ? ` on ${chosen.name}` : ""}
          </button>
          <button
            type="button"
            className="btn btn-quiet"
            disabled={!ready || busy}
            onClick={() => void play(link, true, playerId)}
            aria-label="Add to queue"
          >
            <ListPlus className="size-5" />
          </button>
        </div>
        {!configured && (
          <p className="mt-3 text-sm text-destructive">
            This copy of the app has no Home Assistant webhook set.
          </p>
        )}
        {notice && (
          <p
            role="status"
            className={`mt-3 text-sm ${notice.good ? "text-success" : "text-destructive"}`}
          >
            {notice.text}
          </p>
        )}
      </section>

      <section className="panel" aria-labelledby="speaker-heading">
        <h2 id="speaker-heading" className="eyebrow">
          Default speaker
        </h2>
        <ul className="mt-3 flex flex-col gap-2">
          {SPEAKERS.map((s) => {
            const active = s.id === playerId;
            return (
              <li key={s.id}>
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setPlayerId(s.id);
                    savePlayerId(s.id);
                  }}
                  className={`btn w-full justify-start border text-left ${
                    active
                      ? "border-primary bg-accent text-accent-foreground"
                      : "border-border bg-background text-foreground"
                  }`}
                >
                  <Speaker className="size-5 shrink-0 text-primary" />
                  <span className="min-w-0 flex-1 truncate">{s.name}</span>
                  {active && <Check className="size-5 shrink-0 text-primary" />}
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </main>
  );
}
