import { useEffect, useRef, useState } from "react";
import { Gavel, XCircle } from "lucide-react";
import type { Player, Result, Team } from "@/hooks/useAuctionLive";
import { formatMoney } from "@/lib/format";

/** Full-screen SOLD / UNSOLD flash, triggered whenever a new result lands. */
export function ResultFlash({
  results,
  playerById,
  teamById,
}: {
  results: Result[];
  playerById: (id: string | null | undefined) => Player | null;
  teamById: (id: string | null | undefined) => Team | null;
}) {
  const [shown, setShown] = useState<Result | null>(null);
  const lastSeen = useRef<string | null>(null);
  const first = useRef(true);

  useEffect(() => {
    const latest = results[0];
    if (!latest) return;
    if (first.current) {
      first.current = false;
      lastSeen.current = latest.id;
      return;
    }
    if (latest.id === lastSeen.current) return;
    lastSeen.current = latest.id;
    setShown(latest);
    const t = setTimeout(() => setShown(null), 5000);
    return () => clearTimeout(t);
  }, [results]);

  if (!shown) return null;
  const sold = shown.result === "SOLD";
  const player = playerById(shown.player_id);
  const team = teamById(shown.team_id);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-background/90 px-4 backdrop-blur-md"
      onClick={() => setShown(null)}
      role="dialog"
      aria-live="assertive"
    >
      <div className="animate-bid-pop w-full max-w-2xl text-center">
        {sold ? (
          <>
            <Gavel className="animate-hammer mx-auto size-16 text-primary" />
            <p className="display gold-text mt-3 text-5xl sm:text-7xl">SOLD!</p>
            <p className="display mt-2 text-3xl sm:text-4xl">{player?.name ?? "Player"}</p>

            <div
              className="glass mx-auto mt-5 flex items-center justify-center gap-4 rounded-2xl border p-5"
              style={{ borderColor: team?.color ?? undefined }}
            >
              <span
                className="display flex size-16 items-center justify-center overflow-hidden rounded-xl text-background"
                style={{ backgroundColor: team?.color ?? "#c9a227" }}
              >
                {team?.logo_url ? (
                  <img
                    src={team.logo_url}
                    alt={`${team.name} logo`}
                    className="size-full object-cover"
                  />
                ) : (
                  (team?.short_name ?? team?.name?.slice(0, 3) ?? "TBD").toUpperCase()
                )}
              </span>
              <div className="text-left">
                <p className="text-xs tracking-[0.3em] text-muted-foreground">SOLD TO</p>
                <p className="display text-3xl sm:text-4xl" style={{ color: team?.color }}>
                  {team?.name ?? "Team"}
                </p>
                <p className="display gold-text text-2xl">{formatMoney(shown.final_price)}</p>
              </div>
            </div>
          </>
        ) : (
          <>
            <XCircle className="mx-auto size-16 text-destructive" />
            <p className="display mt-3 text-5xl text-destructive sm:text-7xl">UNSOLD</p>
            <p className="display mt-2 text-3xl">{player?.name ?? "Player"}</p>
            <p className="mt-2 text-sm text-muted-foreground">
              Returns in the re-auction round.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
