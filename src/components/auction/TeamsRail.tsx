import type { Team } from "@/hooks/useAuctionLive";
import { formatMoney, initials } from "@/lib/format";

export function TeamsRail({
  teams,
  leadingTeamId,
  squadCount,
  compact,
}: {
  teams: Team[];
  leadingTeamId?: string | null;
  squadCount: (id: string) => number;
  compact?: boolean;
}) {
  return (
    <div className="glass rounded-2xl p-4">
      <p className="mb-3 text-xs tracking-[0.2em] text-muted-foreground">TEAMS &amp; PURSE</p>
      <div className={compact ? "grid grid-cols-2 gap-2" : "flex flex-col gap-2"}>
        {teams.map((team) => {
          const squad = squadCount(team.id);
          const pct = Math.max(
            0,
            Math.min(100, (Number(team.remaining_purse) / Number(team.initial_purse)) * 100),
          );
          const leading = leadingTeamId === team.id;
          return (
            <div
              key={team.id}
              className={`rounded-xl border p-3 transition-colors ${
                leading ? "border-primary bg-primary/10" : "border-border/60 bg-secondary/40"
              } ${team.active ? "" : "opacity-50"}`}
            >
              <div className="flex items-center gap-2">
                <span
                  className="display flex size-8 shrink-0 items-center justify-center rounded-lg text-xs text-background"
                  style={{ backgroundColor: team.color }}
                >
                  {team.short_name ?? initials(team.name)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{team.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {squad}/{team.max_squad} players
                  </p>
                </div>
                <span className="display text-sm text-primary">
                  {formatMoney(team.remaining_purse)}
                </span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-background/60">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${pct}%`, backgroundColor: team.color }}
                />
              </div>
              {!team.bidding_enabled && (
                <p className="mt-1 text-xs text-destructive">Bidding disabled</p>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
