import { useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Check, ClipboardPaste, ListPlus, Loader2, Play, Speaker } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { listPlayers, playLink } from "@/lib/home-assistant.functions";
import { looksLikeSpotify } from "@/lib/spotify-link";

type Shared = { title?: string; text?: string; url?: string };
type Settings = { baseUrl: string; token: string; playerId: string };

const STORAGE_KEY = "handoff-settings";
const EMPTY: Settings = { baseUrl: "", token: "", playerId: "" };
const TITLE = "Handoff — Spotify to Music Assistant";
const DESCRIPTION =
  "Share a Spotify track or playlist and have Music Assistant play it on your speaker.";

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): Shared => {
    const out: Shared = {};
    if (typeof search["title"] === "string") out.title = search["title"];
    if (typeof search["text"] === "string") out.text = search["text"];
    if (typeof search["url"] === "string") out.url = search["url"];
    return out;
  },
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

function Index() {
  const shared = Route.useSearch();
  const navigate = useNavigate();
  const listFn = useServerFn(listPlayers);
  const playFn = useServerFn(playLink);

  const [settings, setSettings] = useState<Settings>(EMPTY);
  const [loaded, setLoaded] = useState(false);
  const [draftUrl, setDraftUrl] = useState("");
  const [draftToken, setDraftToken] = useState("");
  const [showConnection, setShowConnection] = useState(false);
  const [link, setLink] = useState("");
  const [notice, setNotice] = useState<{ good: boolean; text: string } | null>(null);
  const handledShare = useRef(false);

  const save = (next: Settings) => {
    setSettings(next);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  };

  // Saved settings live on this phone only, so read them after the page is on screen.
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = { ...EMPTY, ...(JSON.parse(raw) as Partial<Settings>) };
        setSettings(saved);
        setDraftUrl(saved.baseUrl);
        setDraftToken(saved.token);
      } else {
        setShowConnection(true);
      }
    } catch {
      setShowConnection(true);
    }
    setLoaded(true);
  }, []);

  const connected = loaded && settings.baseUrl !== "" && settings.token !== "";

  const players = useQuery({
    queryKey: ["players", settings.baseUrl, settings.token],
    queryFn: () => listFn({ data: { baseUrl: settings.baseUrl, token: settings.token } }),
    enabled: connected,
    staleTime: 60_000,
  });
  const playerList = players.data?.players ?? [];
  const connectionError = players.data?.error ?? (players.isError ? "Something went wrong." : null);
  const chosen = playerList.find((p) => p.id === settings.playerId);

  const play = useMutation({
    mutationFn: (input: { link: string; queue: boolean; s: Settings }) =>
      playFn({
        data: {
          baseUrl: input.s.baseUrl,
          token: input.s.token,
          playerId: input.s.playerId,
          link: input.link,
          queue: input.queue,
        },
      }),
    onMutate: () => setNotice(null),
    onSuccess: (result, input) => {
      if (result.ok) {
        setNotice({
          good: true,
          text: `${input.queue ? "Added" : "Sent"} the ${result.kind ?? "music"} to Music Assistant.`,
        });
      } else {
        setNotice({ good: false, text: result.error ?? "Something went wrong." });
      }
    },
    onError: () => setNotice({ good: false, text: "Something went wrong. Try again." }),
  });

  // Arriving from the phone's Share menu: start playing straight away.
  useEffect(() => {
    if (!loaded || handledShare.current) return;
    const incoming = [shared.url, shared.text, shared.title].filter(Boolean).join(" ");
    if (!incoming) return;
    handledShare.current = true;
    setLink(incoming);
    if (settings.baseUrl && settings.token && settings.playerId) {
      play.mutate({ link: incoming, queue: false, s: settings });
    } else {
      setNotice({ good: false, text: "Finish the setup below, then tap Play." });
    }
    void navigate({ to: "/", search: {}, replace: true });
  }, [loaded, shared, settings, play, navigate]);

  const paste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) setLink(text.trim());
    } catch {
      setNotice({ good: false, text: "Couldn't read the clipboard. Paste into the box instead." });
    }
  };

  const ready = connected && settings.playerId !== "" && looksLikeSpotify(link);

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
            disabled={!ready || play.isPending}
            onClick={() => play.mutate({ link, queue: false, s: settings })}
          >
            {play.isPending ? (
              <Loader2 className="size-5 animate-spin" />
            ) : (
              <Play className="size-5" />
            )}
            Play{chosen ? ` on ${chosen.name}` : ""}
          </button>
          <button
            type="button"
            className="btn btn-quiet"
            disabled={!ready || play.isPending}
            onClick={() => play.mutate({ link, queue: true, s: settings })}
            aria-label="Add to queue"
          >
            <ListPlus className="size-5" />
          </button>
        </div>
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
        {!connected ? (
          <p className="mt-3 text-sm text-muted-foreground">
            Connect to Home Assistant below to see your speakers.
          </p>
        ) : players.isPending ? (
          <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Looking for speakers…
          </p>
        ) : connectionError ? (
          <p className="mt-3 text-sm text-destructive">{connectionError}</p>
        ) : playerList.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">No speakers found.</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-2">
            {playerList.map((p) => {
              const active = p.id === settings.playerId;
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => save({ ...settings, playerId: p.id })}
                    className={`btn w-full justify-start border text-left ${
                      active
                        ? "border-primary bg-accent text-accent-foreground"
                        : "border-border bg-background text-foreground"
                    }`}
                  >
                    <Speaker className="size-5 shrink-0 text-primary" />
                    <span className="min-w-0 flex-1 truncate">{p.name}</span>
                    {active && <Check className="size-5 shrink-0 text-primary" />}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="panel" aria-labelledby="connection-heading">
        <button
          type="button"
          className="flex w-full items-center justify-between"
          aria-expanded={showConnection}
          onClick={() => setShowConnection((v) => !v)}
        >
          <h2 id="connection-heading" className="eyebrow">
            Home Assistant
          </h2>
          <span className="text-sm text-muted-foreground">
            {connected && !connectionError ? "Connected" : "Set up"}
          </span>
        </button>
        {showConnection && (
          <form
            className="mt-4 flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              save({ ...settings, baseUrl: draftUrl.trim(), token: draftToken.trim() });
              setShowConnection(false);
            }}
          >
            <label className="flex flex-col gap-1.5 text-sm">
              Address (reachable outside your home)
              <input
                className="field"
                inputMode="url"
                autoCapitalize="none"
                placeholder="https://your-home.example.com"
                value={draftUrl}
                onChange={(e) => setDraftUrl(e.target.value)}
                required
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm">
              Long-lived access token
              <input
                className="field"
                type="password"
                autoComplete="off"
                value={draftToken}
                onChange={(e) => setDraftToken(e.target.value)}
                required
              />
            </label>
            <p className="text-xs text-muted-foreground">
              Create the token in Home Assistant: your profile → Security → Long-lived access
              tokens. It is kept on this phone only.
            </p>
            <button type="submit" className="btn btn-quiet">
              Save
            </button>
          </form>
        )}
      </section>
    </main>
  );
}
