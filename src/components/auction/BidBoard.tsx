import { Gavel, Timer as TimerIcon, TrendingUp } from "lucide-react";
import type { AuctionState, Player, Team } from "@/hooks/useAuctionLive";
import { useCountdown } from "@/hooks/useAuctionLive";
import { formatMoney } from "@/lib/format";

export function BidBoard({
  state,
  player,
  leadingTeam,
  children,
}: {
  state: AuctionState | null;
  player: Player | null;
  leadingTeam: Team | null;
  children?: React.ReactNode;
}) {
  const live = state?.bidding_open === true && state?.status === "LIVE";
  const secondsLeft = useCountdown(state?.timer_ends_at ?? null, live);
  const total = state?.timer_seconds ?? 30;
  const pct = Math.min(100, Math.max(0, (secondsLeft / total) * 100));
  const nextBid =
    state?.current_bid == null
      ? Number(player?.base_price ?? 0)
      : Number(state.current_bid) + Number(state.bid_increment);

  return (
    <div className="glass flex flex-col gap-5 rounded-2xl p-5">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-2 text-xs tracking-[0.2em] text-muted-foreground">
          <Gavel className="size-4 text-primary" /> LIVE BIDDING
        </span>
        <StatusPill status={state?.status ?? "IDLE"} open={state?.bidding_open ?? false} />
      </div>

      <div
        key={state?.current_bid ?? "none"}
        className="animate-bid-pop rounded-xl border border-primary/40 bg-primary/10 p-5 text-center"
      >
        <p className="text-xs tracking-[0.2em] text-primary">CURRENT BID</p>
        <p className="gold-text display text-4xl leading-none sm:text-5xl">
          {state?.current_bid != null ? formatMoney(state.current_bid) : formatMoney(player?.base_price)}
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          {leadingTeam ? (
            <span className="inline-flex items-center gap-2">
              <span
                className="inline-block size-3 rounded-full"
                style={{ backgroundColor: leadingTeam.color }}
              />
              <span className="font-semibold text-foreground">{leadingTeam.name}</span> leads
            </span>
          ) : (
            "Opening price — no bids yet"
          )}
        </p>
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between text-sm">
          <span className="flex items-center gap-2 text-muted-foreground">
            <TimerIcon className="size-4" /> Clock
          </span>
          <span className="display text-2xl">{live ? `${secondsLeft}s` : "--"}</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-secondary">
          <div
            className="h-full rounded-full bg-gradient-to-r from-primary to-destructive transition-all duration-200"
            style={{ width: `${live ? pct : 0}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 text-sm">
        <Info label="Increment" value={formatMoney(state?.bid_increment)} />
        <Info label="Next valid bid" value={formatMoney(nextBid)} icon />
      </div>

      {children}
    </div>
  );
}

function Info({ label, value, icon }: { label: string; value: string; icon?: boolean }) {
  return (
    <div className="rounded-lg border border-border/60 bg-secondary/40 p-3">
      <p className="text-xs uppercase text-muted-foreground">{label}</p>
      <p className="flex items-center gap-1 font-semibold">
        {icon && <TrendingUp className="size-4 text-primary" />}
        {value}
      </p>
    </div>
  );
}

export function StatusPill({ status, open }: { status: string; open: boolean }) {
  const label = status === "LIVE" ? (open ? "BIDDING OPEN" : "LIVE — HELD") : status;
  const tone =
    status === "LIVE" && open
      ? "border-primary/60 bg-primary/20 text-primary animate-pulse-ring"
      : status === "PAUSED"
        ? "border-destructive/50 bg-destructive/20 text-destructive"
        : "border-border bg-secondary text-muted-foreground";
  return (
    <span
      className={`rounded-full border px-3 py-1 text-xs font-semibold tracking-wider ${tone}`}
    >
      {label}
    </span>
  );
}
