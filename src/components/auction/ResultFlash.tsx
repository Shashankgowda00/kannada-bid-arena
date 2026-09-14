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
    const t = setTimeout(() => setShown(null), 3800);
    return () => clearTimeout(t);
  }, [results]);

  if (!shown) return null;
  const sold = shown.result === "SOLD";
  const player = playerById(shown.player_id);
  const team = teamById(shown.team_id);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/85 backdrop-blur-md">
      <div className="animate-bid-pop px-6 text-center">
        {sold ? (
          <Gavel className="animate-hammer mx-auto size-20 text-primary" />
        ) : (
          <XCircle className="mx-auto size-20 text-destructive" />
        )}
        <p
          className={`display mt-4 text-6xl sm:text-8xl ${sold ? "gold-text" : "text-destructive"}`}
        >
          {sold ? "SOLD!" : "UNSOLD"}
        </p>
        <p className="display mt-2 text-3xl">{player?.name ?? "Player"}</p>
        {sold && (
          <p className="mt-2 text-xl text-muted-foreground">
            {team?.name} · <span className="text-primary">{formatMoney(shown.final_price)}</span>
          </p>
        )}
      </div>
    </div>
  );
}
