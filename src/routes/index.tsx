import { createFileRoute, useNavigate } from "@tanstack/react-router";

import { Handoff, type Shared } from "@/components/Handoff";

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
  return (
    <Handoff
      shared={shared}
      onShareHandled={() => void navigate({ to: "/", search: {}, replace: true })}
    />
  );
}
