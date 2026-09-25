import type { AuctionState, Bid, Player, Result, Team } from "@/hooks/useAuctionLive";

const rs = (n: number | null | undefined) =>
  n == null ? "-" : `Rs ${Number(n).toLocaleString("en-IN")}`;

export async function downloadAuctionPdf(input: {
  state: AuctionState | null;
  teams: Team[];
  players: Player[];
  results: Result[];
  bids: Bid[];
  summary?: string;
}) {
  const { jsPDF } = await import("jspdf");
  const { default: autoTable } = await import("jspdf-autotable");
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const team = (id: string | null) => input.teams.find((t) => t.id === id)?.name ?? "-";
  const player = (id: string) => input.players.find((p) => p.id === id)?.name ?? "Unknown";
  const lastY = () => (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;

  doc.setFontSize(18);
  doc.text(input.state?.tournament_name ?? "KGPL Auction", 40, 50);
  doc.setFontSize(10);
  doc.text(`Auction report · generated ${new Date().toLocaleString("en-IN")}`, 40, 68);
  let y = 90;

  if (input.summary) {
    doc.setFontSize(13);
    doc.text("Summary", 40, y);
    doc.setFontSize(9);
    const lines = doc.splitTextToSize(input.summary, 515);
    doc.text(lines, 40, y + 16);
    y += 30 + lines.length * 11;
  }

  autoTable(doc, {
    startY: y,
    head: [["Team", "Starting purse", "Spent", "Final purse", "Players"]],
    body: input.teams.map((t) => {
      const squad = input.players.filter((p) => p.sold_team_id === t.id);
      const spent = squad.reduce((s, p) => s + Number(p.sold_price ?? 0), 0);
      return [t.name, rs(t.initial_purse), rs(spent), rs(t.remaining_purse), String(squad.length)];
    }),
    headStyles: { fillColor: [20, 30, 60] },
  });

  for (const t of input.teams) {
    const squad = input.players.filter((p) => p.sold_team_id === t.id);
    autoTable(doc, {
      startY: lastY() + 20,
      head: [[`${t.name} — roster`, "Category", "Base", "Price"]],
      body: squad.length
        ? squad.map((p) => [p.name, p.category, rs(p.base_price), rs(p.sold_price)])
        : [["No players bought", "", "", ""]],
      headStyles: { fillColor: [150, 110, 20] },
    });
  }

  autoTable(doc, {
    startY: lastY() + 20,
    head: [["Player", "Category", "Result", "Team", "Base", "Final"]],
    body: input.players.map((p) => [
      p.name,
      p.category,
      p.status,
      team(p.sold_team_id),
      rs(p.base_price),
      p.status === "SOLD" ? rs(p.sold_price) : "-",
    ]),
    headStyles: { fillColor: [20, 30, 60] },
  });

  const tx = [
    ...input.bids.map((b) => ({
      at: b.created_at,
      row: ["BID", player(b.player_id), team(b.team_id), rs(b.amount)],
    })),
    ...input.results.map((r) => ({
      at: r.created_at,
      row: [r.result, player(r.player_id), team(r.team_id), rs(r.final_price)],
    })),
  ].sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());

  autoTable(doc, {
    startY: lastY() + 20,
    head: [["Time", "Type", "Player", "Team", "Amount"]],
    body: tx.map((t) => [new Date(t.at).toLocaleString("en-IN"), ...t.row]),
    headStyles: { fillColor: [160, 30, 40] },
    styles: { fontSize: 8 },
  });

  doc.save("kgpl-auction-report.pdf");
}
