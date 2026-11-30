import { useState } from "react";
import { User } from "lucide-react";
import type { Player } from "@/hooks/useAuctionLive";
import { formatMoney, initials } from "@/lib/format";
import { Badge } from "@/components/ui/badge";

export function PlayerSpotlight({ player }: { player: Player | null }) {
  if (!player) {
    return (
      <div className="glass flex min-h-[22rem] flex-col items-center justify-center gap-3 rounded-2xl p-8 text-center">
        <User className="size-10 text-muted-foreground" />
        <p className="display text-xl text-muted-foreground">No player on the block</p>
        <p className="text-sm text-muted-foreground">
          The auctioneer will bring up the next player shortly.
        </p>
      </div>
    );
  }

  const stats = (player.stats ?? {}) as Record<string, unknown>;
  const statEntries = Object.entries(stats).slice(0, 6);

  return (
    <div className="glass overflow-hidden rounded-2xl">
      <div className="relative flex items-center gap-4 border-b border-border/70 bg-gradient-to-r from-primary/15 to-transparent p-5">
        <div className="relative size-20 shrink-0 overflow-hidden rounded-xl border border-primary/40 bg-secondary">
          <PlayerPhoto player={player} />
        </div>
        <div className="min-w-0">
          <p className="text-xs tracking-[0.2em] text-primary">
            {player.player_code ?? "PLAYER"}
          </p>
          <h2 className="truncate text-2xl leading-tight sm:text-3xl">{player.name}</h2>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <Badge className="bg-primary/20 text-primary hover:bg-primary/20">
              {player.category}
            </Badge>
            {player.role && (
              <span className="text-sm text-muted-foreground">{player.role}</span>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-px bg-border/50 text-sm">
        <Cell label="Base price" value={formatMoney(player.base_price)} highlight />
        <Cell label="Status" value={player.status.replace("_", " ")} />
        <Cell label="Batting" value={player.batting_style ?? "—"} />
        <Cell label="Bowling" value={player.bowling_style ?? "—"} />
      </div>

      {statEntries.length > 0 && (
        <div className="p-5">
          <p className="mb-3 text-xs tracking-[0.2em] text-muted-foreground">CAREER STATS</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {statEntries.map(([k, v]) => (
              <div key={k} className="rounded-lg border border-border/60 bg-secondary/50 p-3">
                <p className="display text-xl text-primary">{String(v)}</p>
                <p className="text-xs uppercase text-muted-foreground">{k}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function PlayerPhoto({ player }: { player: Player }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const photoUrl = player.photo_url;

  if (photoUrl && failedUrl !== photoUrl) {
    return (
      <img
        key={`${player.id}:${photoUrl}`}
        src={photoUrl}
        alt={player.name}
        className="size-full object-cover"
        onError={() => setFailedUrl(photoUrl)}
      />
    );
  }

  return (
    <div className="display flex size-full items-center justify-center text-2xl text-primary">
      {initials(player.name)}
    </div>
  );
}

function Cell({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div className="bg-card/80 p-4">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className={highlight ? "display text-lg text-primary" : "text-base font-semibold"}>
        {value}
      </p>
    </div>
  );
}
