import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Maximize2, RotateCcw, Share2 } from "lucide-react";
import { toast } from "sonner";
import { SiteHeader } from "@/components/auction/SiteHeader";
import { PlayerSpotlight } from "@/components/auction/PlayerSpotlight";
import { BidBoard } from "@/components/auction/BidBoard";
import { TeamsRail } from "@/components/auction/TeamsRail";
import { ActivityFeed } from "@/components/auction/ActivityFeed";
import { ResultFlash } from "@/components/auction/ResultFlash";
import { useAuctionLive } from "@/hooks/useAuctionLive";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/format";

export const Route = createFileRoute("/live")({
  head: () => ({
    meta: [
      { title: "Live Auction — Kannada Gamers Premier League" },
      {
        name: "description",
        content:
          "Follow every bid of the KGPL auction live: current player, highest bid, team purses and squad counts in real time.",
      },
      { property: "og:title", content: "KGPL Live Auction" },
      {
        property: "og:description",
        content: "Real-time bids, purses and SOLD calls from the KGPL player auction.",
      },
    ],
  }),
  component: LivePage,
});

function LivePage() {
  const live = useAuctionLive();
  const [obs, setObs] = useState(false);

  const sold = live.results.filter((r) => r.result === "SOLD");
  const spend = sold.reduce((s, r) => s + Number(r.final_price ?? 0), 0);

  function share() {
    const url = window.location.href;
    navigator.clipboard?.writeText(url);
    toast.success("Public auction link copied");
  }

  function goFullscreen() {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen();
  }

  return (
    <div className="stadium-bg min-h-screen">
      {!obs && <SiteHeader />}
      <ResultFlash
        results={live.results}
        playerById={live.playerById}
        teamById={live.teamById}
      />

      <main className="mx-auto max-w-7xl px-4 py-6">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs tracking-[0.3em] text-primary">LIVE AUCTION</p>
            <h1 className="text-3xl sm:text-4xl">
              {live.state?.tournament_name ?? "Kannada Gamers Premier League"}
            </h1>
            <RoundBadge round={live.state?.auction_round ?? 1} />
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" onClick={share}>
              <Share2 className="size-4" /> Share
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setObs((v) => !v)}>
              {obs ? "Exit display mode" : "Display mode"}
            </Button>
            <Button variant="secondary" size="sm" onClick={goFullscreen}>
              <Maximize2 className="size-4" /> Fullscreen
            </Button>
            <Button variant="secondary" size="sm" asChild>
              <Link to="/overlay">Stream overlay</Link>
            </Button>
            <Button variant="secondary" size="sm" asChild>
              <Link to="/go-live">Go-live guide</Link>
            </Button>
          </div>
        </div>

        {live.state?.status === "PAUSED" && (
          <div className="mb-5 rounded-xl border border-destructive/50 bg-destructive/15 p-4 text-center">
            <p className="display text-2xl text-destructive">AUCTION PAUSED</p>
            <p className="text-sm text-muted-foreground">
              The auctioneer has paused bidding. Stay tuned.
            </p>
          </div>
        )}

        <div className="grid gap-4 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <PlayerSpotlight player={live.currentPlayer} />
          </div>
          <div className="lg:col-span-4">
            <BidBoard
              state={live.state}
              player={live.currentPlayer}
              leadingTeam={live.leadingTeam}
            />
          </div>
          <div className="lg:col-span-3">
            <TeamsRail
              teams={live.teams}
              leadingTeamId={live.state?.current_bid_team_id ?? null}
              squadCount={live.squadCount}
            />
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Players sold" value={String(sold.length)} />
          <Stat
            label="Unsold"
            value={String(live.results.filter((r) => r.result === "UNSOLD").length)}
          />
          <Stat label="Total spend" value={formatMoney(spend)} />
          <Stat
            label="Highest buy"
            value={formatMoney(Math.max(0, ...sold.map((r) => Number(r.final_price ?? 0))))}
          />
        </div>

        <div className="mt-4">
          <ActivityFeed
            bids={live.bids}
            results={live.results}
            playerById={live.playerById}
            teamById={live.teamById}
          />
        </div>
      </main>
    </div>
  );
}

function RoundBadge({ round }: { round: number }) {
  const reauction = round > 1;
  return (
    <span
      className={`mt-2 inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold tracking-wide ${
        reauction
          ? "border-destructive/60 bg-destructive/15 text-destructive"
          : "border-primary/60 bg-primary/15 text-primary"
      }`}
    >
      <RotateCcw className="size-3.5" />
      {reauction ? `RE-AUCTION ROUND ${round - 1}` : "ROUND 1 — FIRST CALL"}
    </span>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="glass rounded-xl p-4 text-center">
      <p className="display gold-text text-2xl">{value}</p>
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
    </div>
  );
}
