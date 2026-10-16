import type { AuctionState, Bid, Player, Result, Team } from "@/hooks/useAuctionLive";

const NAVY: [number, number, number] = [15, 24, 46];
const GOLD: [number, number, number] = [205, 161, 54];
const RED: [number, number, number] = [166, 35, 48];
const INK: [number, number, number] = [30, 38, 55];
const PALE: [number, number, number] = [241, 243, 247];

const rs = (n: number | null | undefined) =>
  n == null ? "-" : `Rs ${Number(n).toLocaleString("en-IN")}`;

const imageFormat = (url: string) =>
  url.startsWith("data:image/png") ? "PNG" : url.startsWith("data:image/webp") ? "WEBP" : "JPEG";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 3)
    .map((word) => word[0] ?? "")
    .join("")
    .toUpperCase();

export async function downloadAuctionPdf(input: {
  state: AuctionState | null;
  teams: Team[];
  players: Player[];
  results: Result[];
  bids: Bid[];
  summary?: string;
  notes?: string;
  completedAt?: string;
}) {
  const { jsPDF } = await import("jspdf");
  const { default: autoTable } = await import("jspdf-autotable");
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  const tournament = input.state?.tournament_name ?? "Kannada Gamers Premier League";
  const generatedAt = new Date();
  const completedAt = input.completedAt ? new Date(input.completedAt) : generatedAt;
  const teamName = (id: string | null) => input.teams.find((t) => t.id === id)?.name ?? "-";
  const playerName = (id: string) => input.players.find((p) => p.id === id)?.name ?? "Unknown";
  const lastY = () =>
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 90;

  const addLogo = (team: Team, x: number, y: number, size: number) => {
    doc.setFillColor(...PALE);
    doc.roundedRect(x, y, size, size, 6, 6, "F");
    if (team.logo_url?.startsWith("data:image/")) {
      try {
        doc.addImage(team.logo_url, imageFormat(team.logo_url), x + 4, y + 4, size - 8, size - 8);
        return;
      } catch {
        // The initials fallback keeps a damaged upload from blocking the report.
      }
    }
    doc.setTextColor(...NAVY);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(Math.max(8, size * 0.25));
    doc.text(team.short_name || initials(team.name), x + size / 2, y + size / 2 + 4, { align: "center" });
  };

  const addPageHeader = (title: string) => {
    doc.setFillColor(...NAVY);
    doc.rect(0, 0, width, 58, "F");
    doc.setFillColor(...GOLD);
    doc.rect(0, 56, width, 2, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text("KGPL  |  OFFICIAL AUCTION REPORT", 40, 25);
    doc.setFontSize(15);
    doc.text(title, 40, 45);
  };

  const footer = () => {
    doc.setDrawColor(215, 219, 228);
    doc.line(40, height - 34, width - 40, height - 34);
    doc.setTextColor(100, 108, 125);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text(tournament, 40, height - 19);
    doc.text(`Page ${doc.getNumberOfPages()}`, width - 40, height - 19, { align: "right" });
  };

  const sectionPage = (title: string) => {
    doc.addPage();
    addPageHeader(title);
    return 82;
  };

  // Cover
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, width, height, "F");
  doc.setFillColor(...GOLD);
  doc.rect(0, 0, 14, height, "F");
  doc.setDrawColor(...GOLD);
  doc.setLineWidth(2);
  doc.circle(width / 2, 142, 63, "S");
  doc.setTextColor(...GOLD);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(36);
  doc.text("KGPL", width / 2, 154, { align: "center" });
  doc.setFontSize(10);
  doc.text("KANNADA GAMERS PREMIER LEAGUE", width / 2, 178, { align: "center" });
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(28);
  const titleLines = doc.splitTextToSize(tournament, width - 110);
  doc.text(titleLines, width / 2, 260, { align: "center" });
  const afterTitle = 260 + titleLines.length * 32;
  doc.setFont("helvetica", "normal");
  doc.setTextColor(220, 224, 233);
  doc.setFontSize(14);
  doc.text("OFFICIAL PLAYER AUCTION REPORT", width / 2, afterTitle + 28, { align: "center" });
  doc.setFillColor(26, 38, 67);
  doc.roundedRect(55, afterTitle + 68, width - 110, 82, 8, 8, "F");
  doc.setTextColor(...GOLD);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("AUCTION COMPLETED", 78, afterTitle + 92);
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(13);
  doc.text(completedAt.toLocaleString("en-IN"), 78, afterTitle + 116);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(180, 187, 201);
  doc.text(`${input.teams.length} teams  |  ${input.players.length} players  |  Round ${input.state?.auction_round ?? 1}`, 78, afterTitle + 138);

  const logoY = Math.min(afterTitle + 195, 610);
  const logoSize = 54;
  const gap = 17;
  const rowWidth = input.teams.length * logoSize + Math.max(0, input.teams.length - 1) * gap;
  let logoX = Math.max(42, (width - rowWidth) / 2);
  input.teams.slice(0, 7).forEach((team) => {
    addLogo(team, logoX, logoY, logoSize);
    doc.setTextColor(232, 234, 240);
    doc.setFontSize(7);
    doc.setFont("helvetica", "bold");
    doc.text(team.short_name || initials(team.name), logoX + logoSize / 2, logoY + logoSize + 13, { align: "center" });
    logoX += logoSize + gap;
  });
  doc.setTextColor(150, 158, 176);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text(`Generated ${generatedAt.toLocaleString("en-IN")}`, width / 2, height - 45, { align: "center" });

  // Executive summary and team overview
  let y = sectionPage("Auction overview");
  if (input.summary) {
    doc.setTextColor(...INK);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.text("Post-auction summary", 40, y);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    const lines = doc.splitTextToSize(input.summary, width - 80);
    doc.text(lines, 40, y + 18);
    y += 32 + lines.length * 11;
  }
  if (input.notes) {
    doc.setFillColor(248, 246, 238);
    const lines = doc.splitTextToSize(input.notes, width - 112);
    const boxHeight = Math.min(96, 28 + lines.length * 10);
    doc.roundedRect(40, y, width - 80, boxHeight, 6, 6, "F");
    doc.setTextColor(116, 88, 28);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.text("AUCTIONEER NOTES", 56, y + 18);
    doc.setTextColor(...INK);
    doc.setFont("helvetica", "normal");
    doc.text(lines.slice(0, 7), 56, y + 34);
    y += boxHeight + 18;
  }
  autoTable(doc, {
    startY: y,
    margin: { left: 40, right: 40, bottom: 46 },
    head: [["Team", "Starting purse", "Spent", "Final purse", "Players"]],
    body: input.teams.map((team) => {
      const squad = input.players.filter((player) => player.sold_team_id === team.id);
      const spent = squad.reduce((total, player) => total + Number(player.sold_price ?? 0), 0);
      return [team.name, rs(team.initial_purse), rs(spent), rs(team.remaining_purse), String(squad.length)];
    }),
    headStyles: { fillColor: NAVY, textColor: [255, 255, 255] },
    alternateRowStyles: { fillColor: PALE },
    styles: { fontSize: 8.5, cellPadding: 6, textColor: INK },
    didDrawPage: footer,
  });

  // Team rosters
  sectionPage("Team rosters");
  input.teams.forEach((team, index) => {
    let startY = index === 0 ? 82 : lastY() + 22;
    if (startY > height - 150) {
      startY = sectionPage("Team rosters continued");
    }
    const squad = input.players.filter((player) => player.sold_team_id === team.id);
    addLogo(team, 40, startY, 34);
    doc.setTextColor(...INK);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.text(team.name, 84, startY + 15);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(105, 112, 127);
    doc.text(`${squad.length}/${team.max_squad} players  |  Final purse ${rs(team.remaining_purse)}`, 84, startY + 29);
    autoTable(doc, {
      startY: startY + 43,
      margin: { left: 40, right: 40, bottom: 46 },
      head: [["Player", "Category", "Role", "Base price", "Final price"]],
      body: squad.length
        ? squad.map((player) => [player.name, player.category, player.role ?? "-", rs(player.base_price), rs(player.sold_price)])
        : [["No players purchased", "", "", "", ""]],
      headStyles: { fillColor: GOLD, textColor: NAVY },
      styles: { fontSize: 8, cellPadding: 5, textColor: INK },
      didDrawPage: footer,
    });
  });

  // Player outcomes
  sectionPage("Player outcomes");
  autoTable(doc, {
    startY: 82,
    margin: { left: 40, right: 40, bottom: 46 },
    head: [["Player", "Category", "Result", "Team", "Base", "Final"]],
    body: input.players.map((player) => [
      player.name,
      player.category,
      player.status,
      teamName(player.sold_team_id),
      rs(player.base_price),
      player.status === "SOLD" ? rs(player.sold_price) : "-",
    ]),
    headStyles: { fillColor: NAVY, textColor: [255, 255, 255] },
    alternateRowStyles: { fillColor: PALE },
    styles: { fontSize: 8, cellPadding: 5, textColor: INK },
    didDrawPage: footer,
  });

  // Complete transaction history
  const transactions = [
    ...input.bids.map((bid) => ({
      at: bid.created_at,
      row: ["BID", playerName(bid.player_id), teamName(bid.team_id), rs(bid.amount)],
    })),
    ...input.results.map((result) => ({
      at: result.created_at,
      row: [result.result, playerName(result.player_id), teamName(result.team_id), rs(result.final_price)],
    })),
  ].sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
  sectionPage("Transaction history");
  autoTable(doc, {
    startY: 82,
    margin: { left: 40, right: 40, bottom: 46 },
    head: [["Time", "Type", "Player", "Team", "Amount"]],
    body: transactions.map((transaction) => [new Date(transaction.at).toLocaleString("en-IN"), ...transaction.row]),
    headStyles: { fillColor: RED, textColor: [255, 255, 255] },
    alternateRowStyles: { fillColor: PALE },
    styles: { fontSize: 7.5, cellPadding: 4.5, textColor: INK },
    didDrawPage: footer,
  });

  const safeName = tournament.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  doc.save(`${safeName || "kgpl"}-auction-report.pdf`);
}

export async function downloadPlayerDirectoryPdf(input: {
  tournamentName: string;
  players: Player[];
  phones: Record<string, string>;
  teams: Team[];
}) {
  const { jsPDF } = await import("jspdf");
  const { default: autoTable } = await import("jspdf-autotable");
  const doc = new jsPDF({ unit: "pt", format: "a4", orientation: "landscape" });
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  const players = [...input.players].sort((a, b) => a.auction_order - b.auction_order);
  const teamName = (teamId: string | null) => input.teams.find((team) => team.id === teamId)?.name ?? "—";

  autoTable(doc, {
    startY: 96,
    margin: { left: 32, right: 32, bottom: 48, top: 96 },
    head: [["No.", "Photo", "Player", "Mobile number", "Category", "Role", "Status", "Winning team", "Final price"]],
    body: players.map((player, index) => [
      String(index + 1),
      "",
      `${player.name}${player.player_code ? `\n${player.player_code}` : ""}`,
      input.phones[player.id] || "—",
      player.category || "—",
      player.role || "—",
      player.status || "—",
      player.status === "SOLD" ? teamName(player.sold_team_id) : "—",
      player.status === "SOLD" ? rs(player.sold_price) : "—",
    ]),
    styles: { fontSize: 7.5, cellPadding: 5, minCellHeight: 52, textColor: INK, valign: "middle" },
    headStyles: { fillColor: NAVY, textColor: [255, 255, 255], fontStyle: "bold" },
    alternateRowStyles: { fillColor: PALE },
    columnStyles: {
      0: { cellWidth: 27, halign: "center" },
      1: { cellWidth: 48, halign: "center" },
      2: { cellWidth: 112 },
      3: { cellWidth: 91 },
      4: { cellWidth: 70 },
      5: { cellWidth: 65 },
      6: { cellWidth: 60 },
      7: { cellWidth: 126 },
      8: { cellWidth: 82, halign: "right" },
    },
    didDrawCell: (data) => {
      if (data.section !== "body" || data.column.index !== 1) return;
      const photo = players[data.row.index]?.photo_url;
      if (!photo?.startsWith("data:image/")) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(6);
        doc.setTextColor(100, 108, 125);
        doc.text("No photo", data.cell.x + data.cell.width / 2, data.cell.y + data.cell.height / 2 + 2, {
          align: "center",
        });
        return;
      }
      try {
        doc.addImage(photo, imageFormat(photo), data.cell.x + 7, data.cell.y + 6, 40, 40);
      } catch {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(6);
        doc.setTextColor(100, 108, 125);
        doc.text("Photo unavailable", data.cell.x + data.cell.width / 2, data.cell.y + data.cell.height / 2 + 2, {
          align: "center",
        });
      }
    },
    didDrawPage: () => {
      doc.setFillColor(...NAVY);
      doc.rect(0, 0, width, 66, "F");
      doc.setFillColor(...GOLD);
      doc.rect(0, 64, width, 2, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(12);
      doc.text("KGPL  |  PLAYER AUCTION DIRECTORY", 34, 28);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.text(input.tournamentName || "Kannada Gamers Premier League", 34, 47);
      doc.setDrawColor(215, 219, 228);
      doc.line(34, height - 34, width - 34, height - 34);
      doc.setTextColor(100, 108, 125);
      doc.setFontSize(8);
      doc.text(`${players.length} players · Contact details and auction outcomes · Generated ${new Date().toLocaleDateString("en-IN")}`, 34, height - 19);
      doc.text(`Page ${doc.getNumberOfPages()}`, width - 34, height - 19, { align: "right" });
    },
  });

  const safeName = input.tournamentName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  doc.save(`${safeName || "kgpl"}-players.pdf`);
}