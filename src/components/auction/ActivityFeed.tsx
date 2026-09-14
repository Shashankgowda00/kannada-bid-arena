import type { Bid, Player, Result, Team } from "@/hooks/useAuctionLive";
import { formatMoney, formatTime } from "@/lib/format";

export function ActivityFeed({
  bids,
  results,
  playerById,
  teamById,
}: {
  bids: Bid[];
  results: Result[];
  playerById: (id: string | null | undefined) => Player | null;
  teamById: (id: string | null | undefined) => Team | null;
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="glass rounded-2xl p-4">
        <p className="mb-3 text-xs tracking-[0.2em] text-muted-foreground">RECENT BIDS</p>
        <div className="flex max-h-64 flex-col gap-2 overflow-y-auto">
          {bids.slice(0, 25).map((b) => {
            const team = teamById(b.team_id);
            return (
              <div
                key={b.id}
                className="flex items-center justify-between rounded-lg border border-border/60 bg-secondary/40 px-3 py-2 text-sm"
              >
                <span className="flex items-center gap-2">
                  <span
                    className="size-2.5 rounded-full"
                    style={{ backgroundColor: team?.color ?? "#888" }}
                  />
                  <span className="font-medium">{team?.name ?? "Team"}</span>
                  <span className="text-muted-foreground">
                    · {playerById(b.player_id)?.name ?? "Player"}
                  </span>
                </span>
                <span className="display text-primary">{formatMoney(b.amount)}</span>
              </div>
            );
          })}
          {bids.length === 0 && (
            <p className="py-6 text-center text-sm text-muted-foreground">No bids yet.</p>
          )}
        </div>
      </div>

      <div className="glass rounded-2xl p-4">
        <p className="mb-3 text-xs tracking-[0.2em] text-muted-foreground">AUCTION ACTIVITY</p>
        <div className="flex max-h-64 flex-col gap-2 overflow-y-auto">
          {results.slice(0, 25).map((r) => {
            const team = teamById(r.team_id);
            const sold = r.result === "SOLD";
            return (
              <div
                key={r.id}
                className="flex items-center justify-between rounded-lg border border-border/60 bg-secondary/40 px-3 py-2 text-sm"
              >
                <span>
                  <span className="font-medium">{playerById(r.player_id)?.name ?? "Player"}</span>
                  <span className="text-muted-foreground">
                    {" "}
                    · {sold ? (team?.name ?? "Team") : "Unsold"}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {formatTime(r.created_at)}
                  </span>
                </span>
                <span
                  className={`display ${sold ? "text-[var(--sold)]" : "text-[var(--unsold)]"}`}
                >
                  {sold ? formatMoney(r.final_price) : "UNSOLD"}
                </span>
              </div>
            );
          })}
          {results.length === 0 && (
            <p className="py-6 text-center text-sm text-muted-foreground">
              No players finalised yet.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
