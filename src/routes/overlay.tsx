import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { playCue, setCueVolume } from "@/lib/overlay-sounds";

type CueKind = "bid" | "sold" | "unsold";
const CUE_LABELS: Record<CueKind, string> = { bid: "New bid", sold: "SOLD", unsold: "UNSOLD" };

function loadSettings() {
  try {
    const raw = window.localStorage.getItem("kgpl-overlay-sound");
    if (raw) return JSON.parse(raw) as { enabled: Record<CueKind, boolean>; volume: number };
  } catch { /* ignore */ }
  return { enabled: { bid: true, sold: true, unsold: true }, volume: 0.8 };
}
import { useAuctionLive, useCountdown } from "@/hooks/useAuctionLive";
import { formatMoney } from "@/lib/format";
import { TeamLogo } from "@/components/auction/TeamLogo";
import { ResultFlash } from "@/components/auction/ResultFlash";

export const Route = createFileRoute("/overlay")({
  head: () => ({
    meta: [
      { title: "Stream Overlay — KGPL Auction" },
      {
        name: "description",
        content:
          "Clean broadcast overlay for the KGPL auction: current player, live bid, leading team and countdown for OBS livestreams.",
      },
      { property: "og:title", content: "KGPL Auction Stream Overlay" },
      {
        property: "og:description",
        content: "Broadcast-ready live bid strip for the KGPL player auction.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: OverlayPage,
});

function OverlayPage() {
  const live = useAuctionLive();
  const state = live.state;
  const player = live.currentPlayer;
  const team = live.leadingTeam;
  const bidding = state?.status === "LIVE" && state?.bidding_open === true;
  const seconds = useCountdown(state?.timer_ends_at ?? null, bidding);
  const lastResult = live.results[0] ?? null;
  const playerResult = player
    ? live.results.find((r) => r.player_id === player.id) ?? null
    : null;
  const [failedPhotoUrl, setFailedPhotoUrl] = useState<string | null>(null);
  const photoUrl = player?.photo_url ?? null;
  const outcome =
    player?.status === "SOLD" ? "SOLD" : player?.status === "UNSOLD" ? "UNSOLD" : bidding ? "OPEN" : "WAIT";
  const bidKey = `${state?.current_bid ?? "base"}-${state?.current_bid_team_id ?? "none"}`;

  // Sound cues: ?sound=on enables; per-event toggles + volume persist in localStorage.
  const [soundOn, setSoundOn] = useState(false);
  const [settings, setSettings] = useState(loadSettings);
  const [panelOpen, setPanelOpen] = useState(false);
  useEffect(() => {
    setSoundOn(new URLSearchParams(window.location.search).get("sound") === "on");
  }, []);
  useEffect(() => {
    setCueVolume(settings.volume);
    try {
      window.localStorage.setItem("kgpl-overlay-sound", JSON.stringify(settings));
    } catch { /* ignore */ }
  }, [settings]);
  const cueOn = (kind: CueKind) => soundOn && settings.enabled[kind];
  const prevBid = useRef<string | null>(null);
  const prevResult = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (prevBid.current !== null && prevBid.current !== bidKey && cueOn("bid") && state?.current_bid_team_id) playCue("bid");
    prevBid.current = bidKey;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bidKey, soundOn, settings.enabled, state?.current_bid_team_id]);
  useEffect(() => {
    if (live.loading) return;
    const id = lastResult?.id ?? null;
    if (prevResult.current !== undefined && id && id !== prevResult.current) {
      const kind: CueKind = lastResult?.result === "SOLD" ? "sold" : "unsold";
      if (cueOn(kind)) playCue(kind);
    }
    prevResult.current = id;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastResult?.id, lastResult?.result, soundOn, settings.enabled, live.loading]);

  return (
    <div className="obs-overlay flex min-h-screen items-center justify-center bg-transparent p-[clamp(8px,2.5vmin,32px)]">
      <ResultFlash
        results={live.results}
        playerById={live.playerById}
        teamById={live.teamById}
      />
      <article className="obs-player-card animate-bid-pop obs-card-size w-full" aria-live="polite">
        <div className="obs-frame-line" aria-hidden="true" />
        <header className="flex items-center justify-between px-6 pb-3 pt-5">
          <div>
            <p className="display text-2xl leading-none text-primary">KGPL</p>
            <p className="mt-1 text-[10px] uppercase text-muted-foreground">Player Auction</p>
          </div>
          <div className="text-right">
            <p className="text-[10px] uppercase text-muted-foreground">Auction round</p>
            <p className="display text-lg text-primary">
              {(state?.auction_round ?? 1) > 1
                ? `RE-AUCTION ${(state?.auction_round ?? 1) - 1}`
                : "ROUND 1"}
            </p>
          </div>
        </header>

        <div className="obs-portrait mx-4 overflow-hidden">
          {photoUrl && failedPhotoUrl !== photoUrl ? (
            <img
              key={`${player?.id}:${photoUrl}`}
              src={photoUrl}
              alt={player?.name ?? "Auction player"}
              className="h-full w-full object-cover object-top"
              onError={() => setFailedPhotoUrl(photoUrl)}
            />
          ) : (
            <div className="flex h-full items-center justify-center bg-secondary">
              <span className="display text-6xl text-muted-foreground">KGPL</span>
            </div>
          )}
          <div className="obs-portrait-shade" aria-hidden="true" />
          <span className="absolute left-4 top-4 border border-primary/60 bg-card/90 px-2 py-1 text-[10px] uppercase text-primary">
            On the block
          </span>
          <div className="absolute bottom-3 right-4 border border-primary/50 bg-card/90 px-3 py-1 text-center">
            <p
              key={bidding ? seconds : "idle"}
              className={`display text-2xl leading-none ${bidding && seconds <= 5 && seconds > 0 ? "animate-timer-urgent" : "animate-bid-pop"}`}
            >
              {bidding ? seconds : "--"}
            </p>
            <p className="text-[9px] uppercase text-muted-foreground">Seconds</p>
          </div>
        </div>

        <section className="obs-nameplate mx-4 text-center">
          <h1 className="display px-4 pt-3 text-3xl uppercase leading-tight">
            {player?.name ?? "Waiting for player"}
          </h1>
          <p className="pb-3 text-[10px] uppercase text-muted-foreground">
            {player?.player_code ?? state?.tournament_name ?? "Kannada Gamers Premier League"}
          </p>
        </section>

        <div className="mx-4 my-2" aria-live="assertive">
          {outcome === "OPEN" && (
            <p className="obs-state-open animate-live-pulse display py-1.5 text-center text-lg uppercase">● Bidding open</p>
          )}
          {outcome === "SOLD" && (
            <p key="sold" className="obs-state-sold animate-hammer display py-1.5 text-center text-lg uppercase">
              Sold · {live.teamById(player?.sold_team_id ?? playerResult?.team_id)?.name ?? "team"} · {formatMoney(player?.sold_price ?? playerResult?.final_price)}
            </p>
          )}
          {outcome === "UNSOLD" && (
            <p key="unsold" className="obs-state-unsold animate-bid-pop display py-1.5 text-center text-lg uppercase">Unsold</p>
          )}
          {outcome === "WAIT" && state?.status !== "PAUSED" && (
            <p className="display border border-border py-1.5 text-center text-lg uppercase text-muted-foreground">Bidding closed</p>
          )}
        </div>

        <div className="mx-4 grid grid-cols-2 border-x border-primary/45">
          <div className="border-r border-primary/45 px-4 py-3 text-center">
            <p className="text-[9px] uppercase text-muted-foreground">Role</p>
            <p className="display mt-1 text-lg uppercase">{player?.role ?? "Player"}</p>
          </div>
          <div className="px-4 py-3 text-center">
            <p className="text-[9px] uppercase text-muted-foreground">Category</p>
            <p className="display mt-1 text-lg uppercase">{player?.category ?? "—"}</p>
          </div>
        </div>

        <section className="mx-4 mb-4 border border-primary/55 p-2">
          <p className="obs-section-title mx-auto -mt-5 w-fit px-3 text-[10px] uppercase text-primary">Bid info</p>
          <div className="mt-1 grid grid-cols-2">
            <div className="border-r border-primary/45 px-2 py-3 text-center">
              <p className="text-[9px] uppercase text-muted-foreground">Current bid</p>
              <p key={bidKey} className="display mt-1 text-3xl text-primary animate-bid-pop">
                {state?.current_bid != null
                  ? formatMoney(state.current_bid)
                  : formatMoney(player?.base_price)}
              </p>
              <p className="text-[9px] uppercase text-muted-foreground">Base {formatMoney(player?.base_price)}</p>
            </div>
            <div className="flex min-w-0 flex-col items-center justify-center px-2 py-3 text-center">
              <p className="text-[9px] uppercase text-muted-foreground">Current bidder</p>
              {team ? (
                <>
                  <span key={team.id} className="animate-scale-in mt-2 block">
                    <TeamLogo team={team} className="size-10 rounded-none border-primary/50" />
                  </span>
                  <p className="display mt-1 max-w-full text-lg uppercase leading-tight">{team.name}</p>
                </>
              ) : (
                <p className="display mt-2 text-lg uppercase text-muted-foreground">No bid</p>
              )}
            </div>
          </div>
        </section>

        {state?.status === "PAUSED" && (
          <p className="obs-status display mx-4 mb-4 py-2 text-center text-xl text-destructive">AUCTION PAUSED</p>
        )}

        {lastResult && (
          <footer className="border-t border-primary/35 px-5 py-2 text-center text-[10px] uppercase text-muted-foreground">
            Last result · {live.playerById(lastResult.player_id)?.name ?? "Player"} ·{" "}
            <span className="text-foreground">
              {lastResult.result === "SOLD"
                ? `Sold to ${live.teamById(lastResult.team_id)?.name ?? "team"} for ${formatMoney(lastResult.final_price)}`
                : "Unsold"}
            </span>
          </footer>
        )}
      </article>

      {soundOn && (
        <div className="fixed bottom-3 right-3 z-50 flex flex-col items-end gap-2">
          {panelOpen && (
            <div className="w-64 space-y-3 border border-primary/40 bg-card/95 p-4 shadow-broadcast backdrop-blur">
              <p className="display text-xs uppercase text-primary">Sound settings</p>
              {(Object.keys(CUE_LABELS) as CueKind[]).map((kind) => (
                <div key={kind} className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-2 text-xs uppercase text-foreground">
                    <input
                      type="checkbox"
                      checked={settings.enabled[kind]}
                      onChange={(e) =>
                        setSettings((s) => ({ ...s, enabled: { ...s.enabled, [kind]: e.target.checked } }))
                      }
                      className="size-4 accent-[hsl(var(--primary))]"
                    />
                    {CUE_LABELS[kind]}
                  </label>
                  <button
                    type="button"
                    onClick={() => playCue(kind)}
                    className="border border-primary/50 px-2 py-0.5 text-[10px] uppercase text-primary hover:bg-primary/10"
                  >
                    Test
                  </button>
                </div>
              ))}
              <label className="block text-xs uppercase text-foreground">
                Volume · {Math.round(settings.volume * 100)}%
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(settings.volume * 100)}
                  onChange={(e) => setSettings((s) => ({ ...s, volume: Number(e.target.value) / 100 }))}
                  className="mt-1 w-full accent-[hsl(var(--primary))]"
                />
              </label>
            </div>
          )}
          <button
            type="button"
            onClick={() => setPanelOpen((v) => !v)}
            className="border border-primary/50 bg-card/90 px-3 py-1 text-[10px] uppercase text-primary hover:bg-primary/10"
          >
            {panelOpen ? "Close sound settings" : "Sound settings"}
          </button>
        </div>
      )}
      </div>
  );
}
