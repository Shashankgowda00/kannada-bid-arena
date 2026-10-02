import { createFileRoute } from "@tanstack/react-router";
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

  return (
    <div className="obs-overlay flex min-h-screen flex-col justify-end bg-transparent p-6">
      <ResultFlash
        results={live.results}
        playerById={live.playerById}
        teamById={live.teamById}
      />
      <div className="mx-auto w-full max-w-6xl">
        <div className="glass flex flex-wrap items-center gap-5 rounded-2xl border border-primary/40 p-5 shadow-2xl">
          <div className="flex size-24 items-center justify-center overflow-hidden rounded-xl bg-secondary">
            {player?.photo_url ? (
              <img src={player.photo_url} alt={player.name} className="size-full object-cover" />
            ) : (
              <span className="display text-3xl text-muted-foreground">KGPL</span>
            )}
          </div>

          <div className="min-w-48">
            <p className="text-xs tracking-[0.3em] text-primary">
              ON THE BLOCK ·{" "}
              {(state?.auction_round ?? 1) > 1
                ? `RE-AUCTION ROUND ${(state?.auction_round ?? 1) - 1}`
                : "ROUND 1"}
            </p>
            <p className="display text-3xl leading-tight">{player?.name ?? "Waiting…"}</p>
            <p className="text-sm text-muted-foreground">
              {player ? `${player.category} · base ${formatMoney(player.base_price)}` : "Auction idle"}
            </p>
          </div>

          <div className="ml-auto text-right">
            <p className="text-xs tracking-[0.3em] text-primary">CURRENT BID</p>
            <p className="gold-text display text-5xl leading-none">
              {state?.current_bid != null
                ? formatMoney(state.current_bid)
                : formatMoney(player?.base_price)}
            </p>
            <p className="mt-1 text-sm">
              {team ? (
                <span className="inline-flex items-center gap-2">
                  <TeamLogo team={team} className="size-8" />
                  <span className="font-semibold">{team.name}</span>
                </span>
              ) : (
                <span className="text-muted-foreground">No bids yet</span>
              )}
            </p>
          </div>

          <div className="flex size-24 flex-col items-center justify-center rounded-xl border border-primary/50 bg-primary/10">
            <p className="display text-4xl">{bidding ? seconds : "--"}</p>
            <p className="text-[10px] tracking-[0.2em] text-muted-foreground">SECONDS</p>
          </div>
        </div>

        {state?.status === "PAUSED" && (
          <p className="display mt-3 text-center text-2xl text-destructive">AUCTION PAUSED</p>
        )}

        {lastResult && (
          <p className="mt-3 text-center text-sm text-muted-foreground">
            Last call:{" "}
            <span className="font-semibold text-foreground">
              {live.playerById(lastResult.player_id)?.name ?? "Player"}
            </span>{" "}
            {lastResult.result === "SOLD"
              ? `SOLD to ${live.teamById(lastResult.team_id)?.name ?? "team"} for ${formatMoney(
                  lastResult.final_price,
                )}`
              : "UNSOLD"}
          </p>
        )}
      </div>
    </div>
  );
}
