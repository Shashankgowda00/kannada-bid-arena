import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Gavel, Wallet, Users, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { SiteHeader } from "@/components/auction/SiteHeader";
import { PlayerSpotlight } from "@/components/auction/PlayerSpotlight";
import { BidBoard } from "@/components/auction/BidBoard";
import { TeamsRail } from "@/components/auction/TeamsRail";
import { ActivityFeed } from "@/components/auction/ActivityFeed";
import { ResultFlash } from "@/components/auction/ResultFlash";
import { TeamRegistration } from "@/components/auction/TeamRegistration";
import { useAuctionLive } from "@/hooks/useAuctionLive";
import { useAccess } from "@/hooks/useSession";
import { placeBid } from "@/lib/auction.functions";
import { Button } from "@/components/ui/button";
import { formatMoney, formatTime } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/owner")({
  component: OwnerDashboard,
});

function OwnerDashboard() {
  const live = useAuctionLive();
  const access = useAccess();
  const bid = useServerFn(placeBid);
  const [busy, setBusy] = useState(false);
  const lastLeader = useRef<string | null>(null);

  const team = live.teams.find((t) => t.id === (access.team?.id as string | undefined)) ?? null;
  const squad = team ? live.players.filter((p) => p.sold_team_id === team.id) : [];
  const spent = squad.reduce((s, p) => s + Number(p.sold_price ?? 0), 0);

  // Outbid / winning notifications
  useEffect(() => {
    const leader = live.state?.current_bid_team_id ?? null;
    if (!team || leader === lastLeader.current) return;
    const prev = lastLeader.current;
    lastLeader.current = leader;
    if (leader === team.id) toast.success("Your bid is the highest!");
    else if (prev === team.id && leader) toast.warning("You have been outbid");
  }, [live.state?.current_bid_team_id, team]);

  async function submitBid() {
    setBusy(true);
    try {
      const res = await bid({ data: {} });
      toast.success(`Bid placed at ${formatMoney(res.amount)}`);
      try {
        const ctx = new AudioContext();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.frequency.value = 880;
        gain.gain.value = 0.05;
        osc.connect(gain).connect(ctx.destination);
        osc.start();
        setTimeout(() => {
          osc.stop();
          void ctx.close();
        }, 120);
      } catch {
        /* sound is optional */
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Bid rejected");
    } finally {
      setBusy(false);
    }
  }

  const myTeam = access.team as (Record<string, unknown> & { id: string; name: string }) | null;

  if (access.ready && !myTeam) {
    return (
      <div className="stadium-bg min-h-screen">
        <SiteHeader />
        <div className="px-4 py-10">
          <TeamRegistration
            defaultEmail={access.email}
            onDone={() => void access.refetch()}
          />
        </div>
      </div>
    );
  }

  if (access.ready && myTeam && myTeam["approval_status"] !== "APPROVED") {
    const rejected = myTeam["approval_status"] === "REJECTED";
    return (
      <div className="stadium-bg min-h-screen">
        <SiteHeader />
        <div className="mx-auto max-w-lg px-4 py-20 text-center">
          <ShieldAlert className="mx-auto size-10 text-primary" />
          <h1 className="mt-3 text-2xl">
            {rejected ? "Your team was not approved" : "Waiting for auctioneer approval"}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {rejected
              ? "Please contact the auctioneer for details."
              : `${myTeam.name} has been submitted. Once the auctioneer approves your team and sets your purse, bidding will unlock here.`}
          </p>
          <Button className="mt-5" asChild>
            <Link to="/live">Watch the live auction</Link>
          </Button>
        </div>
      </div>
    );
  }

  const nextBid =
    live.state?.current_bid == null
      ? Number(live.currentPlayer?.base_price ?? 0)
      : Number(live.state.current_bid) + Number(live.state.bid_increment);
  const canBid =
    !!team &&
    team.active &&
    team.bidding_enabled &&
    live.state?.status === "LIVE" &&
    live.state?.bidding_open === true &&
    !!live.currentPlayer &&
    live.state?.current_bid_team_id !== team.id &&
    nextBid <= Number(team.remaining_purse) &&
    squad.length < Number(team.max_squad);

  return (
    <div className="stadium-bg min-h-screen">
      <SiteHeader />
      <ResultFlash results={live.results} playerById={live.playerById} teamById={live.teamById} />
      <main className="mx-auto max-w-7xl px-4 py-6">
        {team && (
          <div className="glass mb-5 flex flex-wrap items-center gap-4 rounded-2xl p-5">
            <span
              className="display flex size-14 items-center justify-center rounded-xl text-lg text-background"
              style={{ backgroundColor: team.color }}
            >
              {team.short_name ?? team.name.slice(0, 3).toUpperCase()}
            </span>
            <div className="mr-auto">
              <h1 className="text-2xl leading-tight">{team.name}</h1>
              <p className="text-sm text-muted-foreground">Owner: {team.owner_name ?? "—"}</p>
            </div>
            <Metric icon={<Wallet className="size-4" />} label="Purse left" value={formatMoney(team.remaining_purse)} />
            <Metric icon={<Users className="size-4" />} label="Squad" value={`${squad.length}/${team.max_squad}`} />
            <Metric label="Spent" value={formatMoney(spent)} />
            <Metric label="Slots left" value={String(Number(team.max_squad) - squad.length)} />
          </div>
        )}

        <div className="grid gap-4 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <PlayerSpotlight player={live.currentPlayer} />
          </div>
          <div className="lg:col-span-4">
            <BidBoard state={live.state} player={live.currentPlayer} leadingTeam={live.leadingTeam}>
              <Button
                size="lg"
                className="h-16 w-full text-lg"
                disabled={!canBid || busy}
                onClick={submitBid}
              >
                <Gavel className="size-5" />
                Bid {formatMoney(nextBid)}
              </Button>
              {!canBid && (
                <p className="text-center text-xs text-muted-foreground">
                  {live.state?.bidding_open
                    ? live.state?.current_bid_team_id === team?.id
                      ? "You hold the highest bid"
                      : nextBid > Number(team?.remaining_purse ?? 0)
                        ? "Not enough purse for the next bid"
                        : squad.length >= Number(team?.max_squad ?? 0)
                          ? "Your squad is full"
                          : "Bidding unavailable"
                    : "Waiting for the auctioneer to open bidding"}
                </p>
              )}
            </BidBoard>
          </div>
          <div className="lg:col-span-3">
            <TeamsRail
              teams={live.teams}
              leadingTeamId={live.state?.current_bid_team_id ?? null}
              squadCount={live.squadCount}
            />
          </div>
        </div>

        <div className="glass mt-4 rounded-2xl p-4">
          <p className="mb-3 text-xs tracking-[0.2em] text-muted-foreground">MY SQUAD</p>
          {squad.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">
              No players purchased yet.
            </p>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {squad.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-xl border border-border/60 bg-secondary/40 p-3"
                >
                  <div>
                    <p className="font-semibold">{p.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {p.category} · base {formatMoney(p.base_price)}
                    </p>
                  </div>
                  <span className="display text-primary">{formatMoney(p.sold_price)}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="glass mt-4 rounded-2xl p-4">
          <p className="mb-3 text-xs tracking-[0.2em] text-muted-foreground">PURCHASE HISTORY</p>
          <div className="flex flex-col gap-2">
            {live.results
              .filter((r) => r.team_id === team?.id)
              .map((r) => (
                <div key={r.id} className="flex justify-between text-sm">
                  <span>{live.playerById(r.player_id)?.name}</span>
                  <span className="text-muted-foreground">{formatTime(r.created_at)}</span>
                  <span className="display text-primary">{formatMoney(r.final_price)}</span>
                </div>
              ))}
          </div>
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

function Metric({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-border/60 bg-secondary/40 px-4 py-2">
      <p className="flex items-center gap-1 text-xs uppercase text-muted-foreground">
        {icon}
        {label}
      </p>
      <p className="display text-lg text-primary">{value}</p>
    </div>
  );
}
