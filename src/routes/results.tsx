import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Download } from "lucide-react";
import { SiteHeader } from "@/components/auction/SiteHeader";
import { useAuctionLive } from "@/hooks/useAuctionLive";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatMoney, formatTime } from "@/lib/format";
import { downloadCsv } from "@/lib/csv";
import { TeamLogo } from "@/components/auction/TeamLogo";

export const Route = createFileRoute("/results")({
  head: () => ({
    meta: [
      { title: "Auction Results — KGPL" },
      {
        name: "description",
        content:
          "Complete KGPL auction results: every sold and unsold player, winning teams, final bids and team-wise spend summaries.",
      },
      { property: "og:title", content: "KGPL Auction Results" },
      {
        property: "og:description",
        content: "Sold and unsold players, winning teams and final bid amounts from the KGPL auction.",
      },
    ],
  }),
  component: ResultsPage,
});

type SortKey = "time" | "price" | "name";

function ResultsPage() {
  const live = useAuctionLive();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"ALL" | "SOLD" | "UNSOLD">("ALL");
  const [sort, setSort] = useState<SortKey>("time");

  const rows = useMemo(() => {
    const mapped = live.results.map((r) => {
      const p = live.playerById(r.player_id);
      const t = r.team_id ? live.teamById(r.team_id) : null;
      return {
        id: r.id,
        player: p?.name ?? "Unknown",
        category: p?.category ?? "",
        result: r.result,
        team: t?.name ?? "—",
        base_price: Number(r.base_price ?? 0),
        final_price: Number(r.final_price ?? 0),
        created_at: r.created_at,
      };
    });
    return mapped
      .filter((r) => (filter === "ALL" ? true : r.result === filter))
      .filter((r) => `${r.player} ${r.team} ${r.category}`.toLowerCase().includes(q.toLowerCase()))
      .sort((a, b) =>
        sort === "price"
          ? b.final_price - a.final_price
          : sort === "name"
            ? a.player.localeCompare(b.player)
            : new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      );
  }, [live.results, live.playerById, live.teamById, filter, q, sort]);

  const sold = rows.filter((r) => r.result === "SOLD");
  const top = sold.reduce(
    (best, r) => (r.final_price > (best?.final_price ?? 0) ? r : best),
    null as (typeof sold)[number] | null,
  );

  return (
    <div className="stadium-bg min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-7xl px-4 py-6">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs tracking-[0.3em] text-primary">RESULTS & HISTORY</p>
            <h1 className="text-3xl">Auction Report</h1>
          </div>
          <Button
            variant="secondary"
            onClick={() =>
              downloadCsv(
                "kgpl-auction-results.csv",
                rows.map((r) => ({
                  player: r.player,
                  category: r.category,
                  result: r.result,
                  team: r.team,
                  base_price: r.base_price,
                  final_price: r.final_price,
                  time: r.created_at,
                })),
              )
            }
          >
            <Download className="size-4" /> Download report
          </Button>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Sold" value={String(sold.length)} />
          <Stat label="Unsold" value={String(rows.length - sold.length)} />
          <Stat
            label="Total spend"
            value={formatMoney(sold.reduce((s, r) => s + r.final_price, 0))}
          />
          <Stat
            label="Top buy"
            value={top ? `${top.player} · ${formatMoney(top.final_price)}` : "—"}
          />
        </div>

        <div className="glass mb-4 rounded-2xl p-4">
          <p className="mb-3 text-xs tracking-[0.2em] text-muted-foreground">TEAM-WISE SUMMARY</p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {live.teams.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between rounded-xl border border-border/60 bg-secondary/40 p-3"
              >
                <TeamLogo team={t} className="size-10" />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{t.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {live.squadCount(t.id)}/{t.max_squad} players · spent{" "}
                    {formatMoney(live.spent(t.id))}
                  </p>
                </div>
                <span className="display text-primary">{formatMoney(t.remaining_purse)}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="glass rounded-2xl p-4">
          <div className="mb-3 flex flex-wrap gap-2">
            <Input
              placeholder="Search player or team…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="max-w-xs"
            />
            <select
              className="rounded-md border border-input bg-background px-3 text-sm"
              value={filter}
              onChange={(e) => setFilter(e.target.value as typeof filter)}
            >
              <option value="ALL">All results</option>
              <option value="SOLD">Sold only</option>
              <option value="UNSOLD">Unsold only</option>
            </select>
            <select
              className="rounded-md border border-input bg-background px-3 text-sm"
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
            >
              <option value="time">Latest first</option>
              <option value="price">Highest price</option>
              <option value="name">Player name</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="p-2">Player</th>
                  <th className="p-2">Category</th>
                  <th className="p-2">Result</th>
                  <th className="p-2">Team</th>
                  <th className="p-2">Base</th>
                  <th className="p-2">Final</th>
                  <th className="p-2">Time</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-t border-border/50">
                    <td className="p-2 font-medium">{r.player}</td>
                    <td className="p-2">{r.category}</td>
                    <td
                      className={`p-2 font-semibold ${
                        r.result === "SOLD" ? "text-[var(--sold)]" : "text-destructive"
                      }`}
                    >
                      {r.result}
                    </td>
                    <td className="p-2">{r.team}</td>
                    <td className="p-2">{formatMoney(r.base_price)}</td>
                    <td className="p-2">{r.result === "SOLD" ? formatMoney(r.final_price) : "—"}</td>
                    <td className="p-2 text-xs text-muted-foreground">
                      {formatTime(r.created_at)}
                    </td>
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-muted-foreground">
                      No results yet — the auction hasn't produced any calls.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="glass rounded-xl p-4 text-center">
      <p className="display gold-text text-xl">{value}</p>
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
    </div>
  );
}
