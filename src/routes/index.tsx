import { createFileRoute, Link } from "@tanstack/react-router";
import { Gavel, Radio, ShieldCheck, Users } from "lucide-react";
import { SiteHeader } from "@/components/auction/SiteHeader";
import { useAuctionLive } from "@/hooks/useAuctionLive";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/format";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Kannada Gamers Premier League — Live Player Auction" },
      {
        name: "description",
        content:
          "KGPL: the Kannada Gamers Premier League live player auction. Watch real-time bidding, team purses and squad building as it happens.",
      },
      { property: "og:title", content: "Kannada Gamers Premier League Auction" },
      {
        property: "og:description",
        content: "Live IPL-style player auction for the Kannada Gamers Premier League.",
      },
    ],
  }),
  component: Home,
});

function Home() {
  const live = useAuctionLive();
  const status = live.state?.status ?? "IDLE";
  const soldCount = live.players.filter((p) => p.status === "SOLD").length;

  return (
    <div className="stadium-bg min-h-screen">
      <SiteHeader />

      <section className="mx-auto max-w-5xl px-4 py-16 text-center sm:py-24">
        <span className="inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/10 px-4 py-1 text-xs tracking-[0.25em] text-primary">
          <Radio className="size-3" /> {status === "LIVE" ? "AUCTION IS LIVE" : `STATUS: ${status}`}
        </span>
        <h1 className="display mt-6 text-5xl leading-none sm:text-7xl">
          KANNADA GAMERS
          <br />
          <span className="gold-text">PREMIER LEAGUE</span>
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-muted-foreground">
          The official live player auction. Six franchises, one draft board, and every bid decided in
          real time by the auctioneer.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button size="lg" asChild>
            <Link to="/live">
              <Gavel className="size-5" /> Watch live auction
            </Link>
          </Button>
          <Button size="lg" variant="secondary" asChild>
            <Link to="/results">View results</Link>
          </Button>
          <Button size="lg" variant="secondary" asChild>
            <Link to="/auth">
              <ShieldCheck className="size-5" /> Auctioneer / owner login
            </Link>
          </Button>
        </div>

        <div className="mt-12 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Teams" value={String(live.teams.length)} />
          <Stat label="Players" value={String(live.players.length)} />
          <Stat label="Sold" value={String(soldCount)} />
          <Stat label="Bid increment" value={formatMoney(live.state?.bid_increment)} />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-20">
        <h2 className="mb-4 flex items-center gap-2 text-2xl">
          <Users className="size-5 text-primary" /> The franchises
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {live.teams.map((t) => (
            <div key={t.id} className="glass rounded-2xl p-5">
              <div className="flex items-center gap-3">
                <span
                  className="display flex size-12 items-center justify-center rounded-xl text-background"
                  style={{ backgroundColor: t.color }}
                >
                  {t.short_name ?? t.name.slice(0, 3).toUpperCase()}
                </span>
                <div>
                  <p className="font-semibold">{t.name}</p>
                  <p className="text-xs text-muted-foreground">{t.owner_name ?? "Owner TBA"}</p>
                </div>
              </div>
              <div className="mt-4 flex justify-between text-sm">
                <span className="text-muted-foreground">Purse left</span>
                <span className="display text-primary">{formatMoney(t.remaining_purse)}</span>
              </div>
              <div className="mt-1 flex justify-between text-sm">
                <span className="text-muted-foreground">Squad</span>
                <span>
                  {live.squadCount(t.id)}/{t.max_squad}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="glass rounded-xl p-4">
      <p className="display gold-text text-2xl">{value}</p>
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
    </div>
  );
}
