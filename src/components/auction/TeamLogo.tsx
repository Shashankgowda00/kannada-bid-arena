import type { Team } from "@/hooks/useAuctionLive";
import { initials } from "@/lib/format";

export function TeamLogo({
  team,
  className = "size-10",
}: {
  team: Pick<Team, "name" | "short_name" | "logo_url"> | null | undefined;
  className?: string;
}) {
  return (
    <span
      className={`display flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-secondary text-xs text-muted-foreground ${className}`}
    >
      {team?.logo_url ? (
        <img src={team.logo_url} alt={`${team.name} logo`} className="size-full object-cover" />
      ) : (
        <span>{team ? team.short_name ?? initials(team.name) : "TEAM"}</span>
      )}
    </span>
  );
}