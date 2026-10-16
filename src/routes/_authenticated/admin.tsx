import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import {
  Download,
  ExternalLink,
  FileText,
  Gavel,
  Pause,
  Play,
  RotateCcw,
  Save,
  ShieldAlert,
  SkipBack,
  SkipForward,
  Square,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { SiteHeader } from "@/components/auction/SiteHeader";
import { PlayerSpotlight } from "@/components/auction/PlayerSpotlight";
import { BidBoard } from "@/components/auction/BidBoard";
import { TeamsRail } from "@/components/auction/TeamsRail";
import { ActivityFeed } from "@/components/auction/ActivityFeed";
import { ResultFlash } from "@/components/auction/ResultFlash";
import { TeamLogo } from "@/components/auction/TeamLogo";
import {
  useAuctionLive,
  type AuctionState,
  type Bid,
  type Player,
  type Result,
  type Team,
} from "@/hooks/useAuctionLive";
import { useAccess } from "@/hooks/useSession";
import {
  adminAction,
  assignTeamOwner,
  deletePlayer,
  deleteTeam,
  importPlayers,
  listPlayerPhones,
  listTeamEmails,
  listAccounts,
  listAuditLogs,
  savePlayer,
  saveTeam,
  setRole,
  reviewTeam,
  createTeamOwnerAccount,
} from "@/lib/auction.functions";
import { generateAuctionSummary, listAuctionReports, saveAuctionReport } from "@/lib/report.functions";
import { downloadAuctionPdf, downloadPlayerDirectoryPdf } from "@/lib/pdf-report";
import { Textarea } from "@/components/ui/textarea";
import { fileToSquareDataUrl } from "@/lib/image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { formatMoney, formatTime } from "@/lib/format";
import { downloadCsv, parseCsv } from "@/lib/csv";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Auctioneer Control — Kannada Gamers Premier League" },
      { name: "description", content: "Manage the KGPL player auction, teams, results and reports." },
      { property: "og:title", content: "KGPL Auctioneer Control" },
      { property: "og:description", content: "Manage the KGPL player auction, teams, results and reports." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminPage,
});

function AdminPage() {
  const access = useAccess();
  const live = useAuctionLive();
  const fetchTeamEmails = useServerFn(listTeamEmails);
  const teamEmailsQ = useQuery({
    queryKey: ["team_emails", live.allTeams.map((t) => t.id).join(",")],
    queryFn: () => fetchTeamEmails(),
    enabled: !!access.isAdmin,
  });
  const teamEmails = teamEmailsQ.data?.emails ?? {};
  const act = useServerFn(adminAction);
  const [busy, setBusy] = useState<string | null>(null);

  async function run(action: string, extra: Record<string, unknown> = {}, okMsg?: string) {
    setBusy(action);
    try {
      await act({ data: { action, ...extra } as never });
      if (okMsg) toast.success(okMsg);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Action failed");
    } finally {
      setBusy(null);
    }
  }

  if (access.ready && !access.isAdmin) {
    return (
      <div className="stadium-bg min-h-screen">
        <SiteHeader />
        <div className="mx-auto max-w-lg px-4 py-20 text-center">
          <ShieldAlert className="mx-auto size-10 text-destructive" />
          <h1 className="mt-3 text-2xl">Auctioneer access only</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            This dashboard is restricted to the auctioneer account.
          </p>
          <Button className="mt-5" asChild>
            <Link to="/live">Watch the live auction</Link>
          </Button>
        </div>
      </div>
    );
  }

  const state = live.state;

  return (
    <div className="stadium-bg min-h-screen">
      <SiteHeader />
      <ResultFlash results={live.results} playerById={live.playerById} teamById={live.teamById} />
      <main className="mx-auto max-w-7xl px-4 py-6">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs tracking-[0.3em] text-primary">AUCTIONEER CONTROL</p>
            <h1 className="text-3xl">{state?.tournament_name}</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" asChild>
              <a href="/overlay" target="_blank" rel="noreferrer">
                <ExternalLink className="size-4" /> OBS Overlay
              </a>
            </Button>
            <Button variant="secondary" asChild>
              <Link to="/go-live">
                <FileText className="size-4" /> Go-live guide
              </Link>
            </Button>
          </div>
        </div>

        <Tabs defaultValue="control">
          <TabsList className="flex-wrap">
            <TabsTrigger value="control">Auction</TabsTrigger>
            <TabsTrigger value="players">Players</TabsTrigger>
            <TabsTrigger value="teams">Teams</TabsTrigger>
            <TabsTrigger value="accounts">Owners</TabsTrigger>
            <TabsTrigger value="logs">Audit</TabsTrigger>
            <TabsTrigger value="report">Report</TabsTrigger>
          </TabsList>

          {/* ---------------- AUCTION CONTROL ---------------- */}
          <TabsContent value="control" className="mt-4 space-y-4">
            <div className="grid gap-4 lg:grid-cols-12">
              <div className="lg:col-span-4">
                <PlayerSpotlight player={live.currentPlayer} />
              </div>
              <div className="lg:col-span-5 space-y-4">
                <BidBoard
                  state={state}
                  player={live.currentPlayer}
                  leadingTeam={live.leadingTeam}
                />
                <div className="glass grid grid-cols-2 gap-2 rounded-2xl p-4 sm:grid-cols-3">
                  <Button disabled={!!busy} onClick={() => run("START", {}, "Auction started")}>
                    <Play className="size-4" /> Start
                  </Button>
                  <Button
                    disabled={!!busy}
                    onClick={() => run("OPEN_BIDDING", {}, "Bidding open")}
                  >
                    <Gavel className="size-4" /> Open bidding
                  </Button>
                  <Button
                    variant="secondary"
                    disabled={!!busy}
                    onClick={() => run("PAUSE", {}, "Bidding paused")}
                  >
                    <Pause className="size-4" /> Pause
                  </Button>
                  <Button
                    variant="secondary"
                    disabled={!!busy}
                    onClick={() => run("RESUME", {}, "Bidding resumed")}
                  >
                    <Play className="size-4" /> Resume
                  </Button>
                  <Button
                    variant="secondary"
                    disabled={!!busy}
                    onClick={() => run("RESET_TIMER", {}, "Timer restarted")}
                  >
                    <RotateCcw className="size-4" /> Reset timer
                  </Button>
                  <Button
                    variant="secondary"
                    disabled={!!busy}
                    onClick={() => run("END", {}, "Auction ended")}
                  >
                    <Square className="size-4" /> End auction
                  </Button>

                  <ConfirmButton
                    label="SOLD"
                    className="col-span-2 h-14 bg-[var(--sold)] text-background hover:bg-[var(--sold)]/90 sm:col-span-2"
                    icon={<Gavel className="size-5" />}
                    title="Confirm sale"
                    description={`Sell ${live.currentPlayer?.name ?? "this player"} to ${
                      live.leadingTeam?.name ?? "the leading team"
                    } for ${formatMoney(state?.current_bid)}?`}
                    onConfirm={() => run("SOLD", {}, "Player sold")}
                  />
                  <ConfirmButton
                    label="UNSOLD"
                    className="h-14 bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    icon={<XCircle className="size-5" />}
                    title="Mark unsold"
                    description={`Mark ${live.currentPlayer?.name ?? "this player"} as unsold?`}
                    onConfirm={() => run("UNSOLD", {}, "Player marked unsold")}
                  />

                  <Button
                    variant="secondary"
                    disabled={!!busy}
                    onClick={() => run("PREV")}
                  >
                    <SkipBack className="size-4" /> Previous
                  </Button>
                  <Button variant="secondary" disabled={!!busy} onClick={() => run("NEXT")}>
                    <SkipForward className="size-4" /> Next player
                  </Button>
                  <ConfirmButton
                    label="Undo last"
                    className="bg-secondary text-secondary-foreground hover:bg-secondary/80"
                    icon={<Undo2 className="size-4" />}
                    title="Undo the last result"
                    description="This reverses the last SOLD or UNSOLD call, refunds the purse and puts the player back on the block."
                    onConfirm={() => run("UNDO", {}, "Last result undone")}
                  />
                </div>

                <div className="glass rounded-2xl p-4">
                  <div className="sticky top-2 z-10 mb-3 flex items-center justify-between rounded-lg border border-primary/30 bg-background/95 px-3 py-2 backdrop-blur">
                    <span className="text-xs uppercase tracking-wider text-muted-foreground">Current increment</span>
                    <span className="text-lg font-semibold text-primary">{formatMoney(state?.bid_increment)}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {[10000, 25000, 50000, 100000, 500000].map((amt) => (
                      <Button
                        key={amt}
                        variant="secondary"
                        className="h-11 w-full"
                        disabled={busy === "SET_INCREMENT"}
                        onClick={() =>
                          run(
                            "SET_INCREMENT",
                            { value: Number(state?.bid_increment ?? 0) + amt },
                            "Increment increased",
                          )
                        }
                      >
                        + {formatMoney(amt)}
                      </Button>
                    ))}
                    <Button
                      variant="secondary"
                      className="h-11 w-full"
                      disabled={busy === "SET_INCREMENT"}
                      onClick={() =>
                        run("SET_INCREMENT", { value: Number(state?.bid_increment ?? 0) * 2 }, "Increment doubled")
                      }
                    >
                      × 2
                    </Button>
                  </div>
                </div>

                <div className="glass grid gap-3 rounded-2xl p-4 sm:grid-cols-3">
                  <NumberSetting
                    key={`inc-${state?.bid_increment}`}
                    label="Bid increment"
                    value={Number(state?.bid_increment ?? 0)}
                    onSave={(v) => run("SET_INCREMENT", { value: v }, "Increment updated")}
                  />
                  <NumberSetting
                    label="Timer (seconds)"
                    value={Number(state?.timer_seconds ?? 30)}
                    onSave={(v) => run("SET_TIMER", { value: v }, "Timer updated")}
                  />
                  <div className="flex items-center justify-between rounded-lg border border-border/60 bg-secondary/40 p-3">
                    <span className="text-sm">Auto-extend timer</span>
                    <Switch
                      checked={state?.auto_extend ?? false}
                      onCheckedChange={() => run("TOGGLE_AUTO_EXTEND")}
                    />
                  </div>
                </div>

                <div className="glass rounded-2xl p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-xs tracking-[0.2em] text-muted-foreground">DANGER ZONE</p>
                    <ConfirmButton
                      label="Reset entire auction"
                      className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      icon={<RotateCcw className="size-4" />}
                      title="Reset the whole auction?"
                      description="Every bid, result and squad is cleared and all purses go back to their starting value. This cannot be undone."
                      onConfirm={() => run("RESET_AUCTION", {}, "Auction reset")}
                    />
                  </div>
                </div>
              </div>
              <div className="lg:col-span-3 space-y-4">
                <TeamsRail
                  teams={live.teams}
                  leadingTeamId={state?.current_bid_team_id ?? null}
                  squadCount={live.squadCount}
                />
                <div className="glass rounded-2xl p-4">
                  <p className="mb-3 text-xs tracking-[0.2em] text-muted-foreground">
                    PLAYER QUEUE
                  </p>
                  <div className="flex max-h-72 flex-col gap-1 overflow-y-auto">
                    {live.players.map((p) => (
                      <button
                        key={p.id}
                        onClick={() => run("SET_PLAYER", { playerId: p.id })}
                        className={`flex items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-accent ${
                          p.id === state?.current_player_id
                            ? "border border-primary bg-primary/10"
                            : "border border-border/50 bg-secondary/30"
                        }`}
                      >
                        <span className="truncate">
                          {p.auction_order}. {p.name}
                        </span>
                        <span
                          className={
                            p.status === "SOLD"
                              ? "text-[var(--sold)]"
                              : p.status === "UNSOLD"
                                ? "text-destructive"
                                : "text-muted-foreground"
                          }
                        >
                          {p.status === "IN_AUCTION" ? "ON BLOCK" : p.status}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <ActivityFeed
              bids={live.bids}
              results={live.results}
              playerById={live.playerById}
              teamById={live.teamById}
            />
          </TabsContent>

          {/* ---------------- PLAYERS ---------------- */}
          <TabsContent value="players" className="mt-4">
            <PlayersTab
              players={live.players}
              teams={live.teams}
              auctionState={state}
              onAction={run}
            />
          </TabsContent>

          {/* ---------------- TEAMS ---------------- */}
          <TabsContent value="teams" className="mt-4 space-y-4">
            <PendingTeams teams={live.pendingTeams.map((t) => ({ ...t, owner_email: teamEmails[t.id] ?? null }))} />
            <TeamsTab teams={live.allTeams.map((t) => ({ ...t, owner_email: teamEmails[t.id] ?? null }))} squadCount={live.squadCount} spent={live.spent} />
          </TabsContent>

          {/* ---------------- OWNERS ---------------- */}
          <TabsContent value="accounts" className="mt-4">
            <AccountsTab teams={live.teams} />
          </TabsContent>

          {/* ---------------- AUDIT ---------------- */}
          <TabsContent value="logs" className="mt-4">
            <AuditTab />
          </TabsContent>

          {/* ---------------- REPORT ---------------- */}
          <TabsContent value="report" className="mt-4">
            <ReportTab live={live} />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function ConfirmButton({
  label,
  description,
  title,
  onConfirm,
  className,
  icon,
}: {
  label: string;
  description: string;
  title: string;
  onConfirm: () => void;
  className?: string;
  icon?: React.ReactNode;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button className={className}>
          {icon}
          {label}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>Confirm</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function NumberSetting({
  label,
  value,
  onSave,
}: {
  label: string;
  value: number;
  onSave: (v: number) => void;
}) {
  const [v, setV] = useState(String(value));
  return (
    <div className="rounded-lg border border-border/60 bg-secondary/40 p-3">
      <Label className="text-xs uppercase text-muted-foreground">{label}</Label>
      <div className="mt-1 flex gap-2">
        <Input value={v} onChange={(e) => setV(e.target.value)} className="h-9" />
        <Button size="sm" className="h-9" onClick={() => onSave(Number(v))}>
          Set
        </Button>
      </div>
    </div>
  );
}

/* ------------------------------ Players ------------------------------ */

const emptyPlayer = {
  name: "",
  player_code: "",
  category: "Assaulter",
  base_price: 100000,
  role: "",
  batting_style: "",
  bowling_style: "",
  phone: "",
  photo_url: "",
  auction_order: 99,
};

function PlayersTab({
  players,
  teams,
  auctionState,
  onAction,
}: {
  players: Player[];
  teams: Team[];
  auctionState: AuctionState | null;
  onAction: (a: string, extra?: Record<string, unknown>, msg?: string) => Promise<void>;
}) {
  const save = useServerFn(savePlayer);
  const del = useServerFn(deletePlayer);
  const importFn = useServerFn(importPlayers);
  const fetchPhones = useServerFn(listPlayerPhones);
  const phonesQ = useQuery({ queryKey: ["player_phones"], queryFn: () => fetchPhones() });
  const phones = phonesQ.data?.phones ?? {};
  const [search, setSearch] = useState("");
  const [form, setForm] = useState<Record<string, unknown>>({ ...emptyPlayer });
  const [open, setOpen] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const canDownloadDirectory = auctionState?.status === "IDLE" || auctionState?.status === "ENDED";

  const filtered = players.filter((p) =>
    `${p.name} ${p.category} ${p.player_code ?? ""}`.toLowerCase().includes(search.toLowerCase()),
  );

  async function submit() {
    try {
      await save({ data: { ...form, base_price: Number(form["base_price"]), auction_order: Number(form["auction_order"]) } as never });
      toast.success("Player saved");
      phonesQ.refetch();
      setOpen(false);
      setForm({ ...emptyPlayer });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save player");
    }
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const rows = parseCsv(await file.text()).map((r) => ({
      name: r["name"],
      player_code: r["player_code"] ?? null,
      phone: r["phone"] ?? null,
      category: r["category"] || "Assaulter",
      base_price: Number(r["base_price"] || 100000),
      role: r["role"] ?? null,
      batting_style: r["batting_style"] ?? null,
      bowling_style: r["bowling_style"] ?? null,
      auction_order: Number(r["auction_order"] || 99),
    }));
    try {
      const res = await importFn({ data: { rows } as never });
      toast.success(`Imported ${res.count} players`);
      phonesQ.refetch();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Import failed");
    }
    e.target.value = "";
  }

  return (
    <div className="glass rounded-2xl p-4">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Input
          placeholder="Search players…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-xs"
        />
        <div className="ml-auto flex flex-wrap gap-2">
          <Button
            variant="secondary"
            disabled={!canDownloadDirectory || pdfBusy || phonesQ.isLoading}
            title={canDownloadDirectory ? "Download player photos, mobile numbers and auction outcomes. Share the PDF only with intended recipients." : "Available before the auction starts or after it ends"}
            onClick={async () => {
              setPdfBusy(true);
              try {
                const phoneData = phonesQ.data ?? (await fetchPhones());
                await downloadPlayerDirectoryPdf({
                  tournamentName: auctionState?.tournament_name ?? "Kannada Gamers Premier League",
                  players,
                  phones: phoneData.phones,
                  teams,
                });
                toast.success("Player PDF downloaded");
              } catch (err) {
                toast.error(err instanceof Error ? err.message : "Could not create player PDF");
              } finally {
                setPdfBusy(false);
              }
            }}
          >
            <FileText className="size-4" /> {pdfBusy ? "Preparing PDF…" : "Players PDF"}
          </Button>
          <Button variant="secondary" asChild>
            <label className="cursor-pointer">
              <Upload className="size-4" /> Import CSV
              <input type="file" accept=".csv" className="hidden" onChange={onFile} />
            </label>
          </Button>
          <Button
            variant="secondary"
            onClick={() =>
              downloadCsv(
                "kgpl-players.csv",
                players.map((p) => ({
                  player_code: p.player_code,
                  name: p.name,
                  phone: phones[p.id] ?? "",
                  category: p.category,
                  base_price: p.base_price,
                  role: p.role,
                  batting_style: p.batting_style,
                  bowling_style: p.bowling_style,
                  auction_order: p.auction_order,
                  status: p.status,
                  sold_price: p.sold_price,
                  team: teams.find((t) => t.id === p.sold_team_id)?.name ?? "",
                })),
              )
            }
          >
            <Download className="size-4" /> Export CSV
          </Button>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button onClick={() => setForm({ ...emptyPlayer })}>Add player</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{form["id"] ? "Edit player" : "Add player"}</DialogTitle>
              </DialogHeader>
              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  ["name", "Full name"],
                  ["player_code", "Player ID"],
                  ["phone", "Phone number"],
                  ["category", "Category"],
                  ["base_price", "Base price"],
                  ["role", "Role"],
                  ["batting_style", "Batting style"],
                  ["bowling_style", "Bowling style"],
                  ["auction_order", "Auction order"],
                ].map(([key, label]) => (
                  <div key={key}>
                    <Label className="text-xs">{label}</Label>
                    <Input
                      value={String(form[key!] ?? "")}
                      onChange={(e) => setForm({ ...form, [key!]: e.target.value })}
                    />
                  </div>
                ))}
                <div className="sm:col-span-2">
                  <Label className="text-xs">Player photo (JPG / PNG file)</Label>
                  <div className="mt-1 flex items-center gap-3">
                    <span className="flex size-16 items-center justify-center overflow-hidden rounded-lg bg-secondary text-xs text-muted-foreground">
                      {form["photo_url"] ? (
                        <img
                          src={String(form["photo_url"])}
                          alt="Player photo preview"
                          className="size-full object-cover"
                        />
                      ) : (
                        "No photo"
                      )}
                    </span>
                    <Input
                      type="file"
                      accept="image/jpeg,image/jpg,image/png"
                      className="max-w-xs"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        try {
                          setForm({ ...form, photo_url: await fileToSquareDataUrl(file, 320) });
                        } catch (err) {
                          toast.error(
                            err instanceof Error ? err.message : "Could not use that photo",
                          );
                        }
                      }}
                    />
                    {form["photo_url"] ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => setForm({ ...form, photo_url: "" })}
                      >
                        Remove
                      </Button>
                    ) : null}
                  </div>
                </div>
              </div>
              <Button onClick={submit}>Save player</Button>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-xs uppercase text-muted-foreground">
            <tr>
              <th className="p-2">#</th>
              <th className="p-2">Player</th>
              <th className="p-2">Category</th>
              <th className="p-2">Base</th>
              <th className="p-2">Status</th>
              <th className="p-2">Sold to</th>
              <th className="p-2" />
            </tr>
          </thead>
          <tbody>
            {filtered.map((p) => (
              <tr key={p.id} className="border-t border-border/50">
                <td className="p-2 text-muted-foreground">{p.auction_order}</td>
                <td className="p-2 font-medium">{p.name}</td>
                <td className="p-2">{p.category}</td>
                <td className="p-2">{formatMoney(p.base_price)}</td>
                <td className="p-2">{p.status}</td>
                <td className="p-2">
                  {teams.find((t) => t.id === p.sold_team_id)?.name ?? "—"}
                  {p.sold_price ? ` · ${formatMoney(p.sold_price)}` : ""}
                </td>
                <td className="flex flex-wrap gap-1 p-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setForm({
                        id: p.id,
                        name: p.name,
                        player_code: p.player_code ?? "",
                        phone: phones[p.id] ?? "",
                        category: p.category,
                        base_price: p.base_price,
                        role: p.role ?? "",
                        batting_style: p.batting_style ?? "",
                        bowling_style: p.bowling_style ?? "",
                        photo_url: p.photo_url ?? "",
                        auction_order: p.auction_order,
                      });
                      setOpen(true);
                    }}
                  >
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => onAction("SET_PLAYER", { playerId: p.id }, "Player on the block")}
                  >
                    On block
                  </Button>
                  {(p.status === "UNSOLD" || p.status === "SOLD") && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => onAction("RE_AUCTION", { playerId: p.id }, "Player re-auctioned")}
                    >
                      Re-auction
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={async () => {
                      try {
                        await del({ data: { id: p.id } });
                        toast.success("Player removed");
                      } catch (err) {
                        toast.error(err instanceof Error ? err.message : "Delete failed");
                      }
                    }}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ------------------------------ Teams ------------------------------ */

const emptyTeam = {
  name: "",
  short_name: "",
  owner_name: "",
  initial_purse: 10000000,
  max_squad: 8,
  min_squad: 5,
  logo_url: "",
};

function TeamsTab({
  teams,
  squadCount,
  spent,
}: {
  teams: Team[];
  squadCount: (id: string) => number;
  spent: (id: string) => number;
}) {
  const save = useServerFn(saveTeam);
  const del = useServerFn(deleteTeam);
  const makeOwner = useServerFn(createTeamOwnerAccount);
  const [form, setForm] = useState<Record<string, unknown>>({ ...emptyTeam });
  const [open, setOpen] = useState(false);
  const [login, setLogin] = useState<{ team: Team; email: string; password: string } | null>(null);
  const [savingLogin, setSavingLogin] = useState(false);

  async function saveLogin() {
    if (!login) return;
    setSavingLogin(true);
    try {
      await makeOwner({
        data: { teamId: login.team.id, email: login.email, password: login.password },
      });
      toast.success(`Login ready for ${login.team.name} — share it with the owner`);
      setLogin(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create that login");
    } finally {
      setSavingLogin(false);
    }
  }

  async function submit() {
    try {
      await save({
        data: {
          ...form,
          initial_purse: Number(form["initial_purse"]),
          max_squad: Number(form["max_squad"]),
          min_squad: Number(form["min_squad"]),
        } as never,
      });
      toast.success("Team saved");
      setOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save team");
    }
  }

  async function patch(id: string, values: Record<string, unknown>) {
    try {
      await save({ data: { id, ...values } as never });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    }
  }

  return (
    <div className="glass rounded-2xl p-4">
      <div className="mb-4 flex items-center gap-2">
        <p className="text-xs tracking-[0.2em] text-muted-foreground">TEAMS</p>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="ml-auto" onClick={() => setForm({ ...emptyTeam })}>
              Add team
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{form["id"] ? "Edit team" : "Add team"}</DialogTitle>
            </DialogHeader>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                ["name", "Team name"],
                ["short_name", "Short code"],
                ["owner_name", "Owner name"],
                ["owner_email", "Owner email"],
                ["initial_purse", "Initial purse"],
                ["max_squad", "Max squad"],
                ["min_squad", "Min squad"],
              ].map(([key, label]) => (
                <div key={key}>
                  <Label className="text-xs">{label}</Label>
                  <Input
                    value={String(form[key!] ?? "")}
                    onChange={(e) => setForm({ ...form, [key!]: e.target.value })}
                  />
                </div>
              ))}
              <div className="sm:col-span-2">
                <Label className="text-xs">Team logo (JPG / PNG file)</Label>
                <div className="mt-1 flex items-center gap-3">
                  <span className="flex size-16 items-center justify-center overflow-hidden rounded-xl bg-secondary text-xs text-muted-foreground">
                    {form["logo_url"] ? (
                      <img
                        src={String(form["logo_url"])}
                        alt="Team logo preview"
                        className="size-full object-cover"
                      />
                    ) : (
                      "No logo"
                    )}
                  </span>
                  <Input
                    type="file"
                    accept="image/jpeg,image/jpg,image/png"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      try {
                        setForm({ ...form, logo_url: await fileToSquareDataUrl(file, 256) });
                      } catch (err) {
                        toast.error(
                          err instanceof Error ? err.message : "Could not use that photo",
                        );
                      }
                    }}
                  />
                  {form["logo_url"] ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => setForm({ ...form, logo_url: "" })}
                    >
                      Remove
                    </Button>
                  ) : null}
                </div>
              </div>
            </div>
            <Button onClick={submit}>Save team</Button>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {teams.map((t) => (
          <div key={t.id} className="rounded-xl border border-border/60 bg-secondary/40 p-4">
            <div className="flex items-center gap-3">
              <TeamLogo team={t} className="size-10" />
              <div className="mr-auto">
                <p className="font-semibold">{t.name}</p>
                <p className="text-xs text-muted-foreground">{t.owner_name ?? "No owner"}</p>
              </div>
              <div className="text-right text-sm">
                <p className="display text-primary">{formatMoney(t.remaining_purse)}</p>
                <p className="text-xs text-muted-foreground">
                  {squadCount(t.id)}/{t.max_squad} · spent {formatMoney(spent(t.id))}
                </p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
              <label className="flex items-center gap-2">
                <Switch
                  checked={t.bidding_enabled}
                  onCheckedChange={(v) => patch(t.id, { bidding_enabled: v })}
                />
                Bidding
              </label>
              <label className="flex items-center gap-2">
                <Switch
                  checked={t.active}
                  onCheckedChange={(v) => patch(t.id, { active: v })}
                />
                Active
              </label>
              <Button
                size="sm"
                variant="secondary"
                className="ml-auto"
                onClick={() => {
                  setForm({
                    id: t.id,
                    name: t.name,
                    short_name: t.short_name ?? "",
                    owner_name: t.owner_name ?? "",
                    owner_email: t.owner_email ?? "",
                    initial_purse: t.initial_purse,
                    max_squad: t.max_squad,
                    min_squad: t.min_squad,
                    logo_url: t.logo_url ?? "",
                  });
                  setOpen(true);
                }}
              >
                Edit
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() =>
                  setLogin({ team: t, email: t.owner_email ?? "", password: "" })
                }
              >
                Owner login
              </Button>
              <Button
                size="sm"
                variant="destructive"
                onClick={async () => {
                  try {
                    await del({ data: { id: t.id } });
                    toast.success("Team removed");
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : "Delete failed");
                  }
                }}
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
          </div>
        ))}
      </div>

      <Dialog open={!!login} onOpenChange={(v) => !v && setLogin(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Owner login for {login?.team.name}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Choose the email and password this team owner will use to sign in. They can only bid —
            nothing else. Re-entering an existing email resets that owner&apos;s password.
          </p>
          <div className="grid gap-3">
            <div>
              <Label className="text-xs">Owner email</Label>
              <Input
                type="email"
                value={login?.email ?? ""}
                onChange={(e) => setLogin(login && { ...login, email: e.target.value })}
              />
            </div>
            <div>
              <Label className="text-xs">Password (min 6 characters)</Label>
              <Input
                value={login?.password ?? ""}
                onChange={(e) => setLogin(login && { ...login, password: e.target.value })}
              />
            </div>
          </div>
          <Button onClick={saveLogin} disabled={savingLogin}>
            Save owner login
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ------------------------------ Accounts ------------------------------ */

function AccountsTab({ teams }: { teams: Team[] }) {
  const list = useServerFn(listAccounts);
  const assign = useServerFn(assignTeamOwner);
  const role = useServerFn(setRole);
  const accounts = useQuery({ queryKey: ["accounts"], queryFn: () => list() });

  const roleOf = (id: string) =>
    (accounts.data?.roles ?? []).filter((r) => r.user_id === id).map((r) => r.role);

  return (
    <div className="glass rounded-2xl p-4">
      <p className="mb-3 text-xs tracking-[0.2em] text-muted-foreground">
        REGISTERED ACCOUNTS — assign owners to teams
      </p>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-xs uppercase text-muted-foreground">
            <tr>
              <th className="p-2">Account</th>
              <th className="p-2">Roles</th>
              <th className="p-2">Team</th>
              <th className="p-2" />
            </tr>
          </thead>
          <tbody>
            {(accounts.data?.profiles ?? []).map((p: Record<string, unknown>) => {
              const id = String(p["id"]);
              const team = teams.find((t) => t.owner_user_id === id);
              return (
                <tr key={id} className="border-t border-border/50">
                  <td className="p-2">
                    <p className="font-medium">{String(p["display_name"] ?? "—")}</p>
                    <p className="text-xs text-muted-foreground">{String(p["email"] ?? "")}</p>
                  </td>
                  <td className="p-2">{roleOf(id).join(", ") || "viewer"}</td>
                  <td className="p-2">{team?.name ?? "—"}</td>
                  <td className="flex flex-wrap gap-1 p-2">
                    <select
                      className="rounded-md border border-input bg-background px-2 py-1 text-sm"
                      value={team?.id ?? ""}
                      onChange={async (e) => {
                        try {
                          await assign({
                            data: { teamId: e.target.value, userId: id },
                          });
                          toast.success("Owner assigned");
                          await accounts.refetch();
                        } catch (err) {
                          toast.error(err instanceof Error ? err.message : "Assign failed");
                        }
                      }}
                    >
                      <option value="">Assign team…</option>
                      {teams.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={async () => {
                        const has = roleOf(id).includes("admin");
                        try {
                          await role({ data: { userId: id, role: "admin", grant: !has } });
                          toast.success(has ? "Auctioneer access removed" : "Auctioneer access granted");
                          await accounts.refetch();
                        } catch (err) {
                          toast.error(err instanceof Error ? err.message : "Role change failed");
                        }
                      }}
                    >
                      {roleOf(id).includes("admin") ? "Revoke admin" : "Make admin"}
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function AuditTab() {
  const list = useServerFn(listAuditLogs);
  const logs = useQuery({ queryKey: ["audit"], queryFn: () => list() });
  return (
    <div className="glass rounded-2xl p-4">
      <p className="mb-3 text-xs tracking-[0.2em] text-muted-foreground">ADMIN AUDIT TRAIL</p>
      <div className="flex flex-col gap-2 text-sm">
        {(logs.data ?? []).map((l: Record<string, unknown>) => (
          <div
            key={String(l["id"])}
            className="flex flex-wrap justify-between gap-2 rounded-lg border border-border/60 bg-secondary/40 px-3 py-2"
          >
            <span className="font-medium text-primary">{String(l["action"])}</span>
            <span className="text-muted-foreground">{JSON.stringify(l["details"])}</span>
            <span className="text-xs text-muted-foreground">
              {formatTime(String(l["created_at"]))}
            </span>
          </div>
        ))}
        {(logs.data ?? []).length === 0 && (
          <p className="py-6 text-center text-muted-foreground">No admin actions logged yet.</p>
        )}
      </div>
    </div>
  );
}

/* --------------------- Pending team approvals --------------------- */

function PendingTeams({ teams }: { teams: Team[] }) {
  const review = useServerFn(reviewTeam);
  const [purse, setPurse] = useState<Record<string, string>>({});

  if (!teams.length) return null;

  async function decide(id: string, approve: boolean) {
    try {
      const value = Number(purse[id]);
      await review({
        data: {
          teamId: id,
          approve,
          ...(approve && Number.isFinite(value) && value > 0 ? { initial_purse: value } : {}),
        },
      });
      toast.success(approve ? "Team approved" : "Team rejected");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update team");
    }
  }

  return (
    <div className="glass rounded-2xl border border-primary/40 p-4">
      <p className="mb-3 text-xs tracking-[0.2em] text-primary">
        PENDING TEAM REQUESTS ({teams.length})
      </p>
      <div className="grid gap-3 md:grid-cols-2">
        {teams.map((t) => (
          <div key={t.id} className="rounded-xl border border-border/60 bg-secondary/40 p-4">
            <div className="flex items-center gap-3">
              <TeamLogo team={t} className="size-12" />
              <div>
                <p className="font-semibold">{t.name}</p>
                <p className="text-xs text-muted-foreground">
                  {t.owner_name} · {t.owner_email}
                </p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-end gap-2">
              <div className="grow">
                <Label className="text-xs">Purse for this team</Label>
                <Input
                  inputMode="numeric"
                  placeholder={String(t.initial_purse)}
                  value={purse[t.id] ?? ""}
                  onChange={(e) => setPurse({ ...purse, [t.id]: e.target.value })}
                />
              </div>
              <Button size="sm" onClick={() => decide(t.id, true)}>
                Approve
              </Button>
              <Button size="sm" variant="destructive" onClick={() => decide(t.id, false)}>
                Reject
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------ Report ------------------------------ */

function ReportTab({ live }: { live: ReturnType<typeof useAuctionLive> }) {
  const listReports = useServerFn(listAuctionReports);
  const saveReport = useServerFn(saveAuctionReport);
  const summarize = useServerFn(generateAuctionSummary);
  const reportsQuery = useQuery({
    queryKey: ["auction_reports"],
    queryFn: () => listReports(),
  });
  const reports = reportsQuery.data?.reports ?? [];
  const [reportId, setReportId] = useState("");
  const [notes, setNotes] = useState("");
  const [summary, setSummary] = useState("");
  const [savedNotes, setSavedNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const selected = reports.find((report) => report.id === reportId) ?? reports[0] ?? null;
  const notesDirty = notes !== savedNotes;

  useEffect(() => {
    if (!selected) return;
    if (reportId !== selected.id) setReportId(selected.id);
    setNotes(selected.notes);
    setSavedNotes(selected.notes);
    setSummary(selected.summary);
  }, [selected?.id]);

  async function save(options?: { includeSummary?: boolean; silent?: boolean }) {
    if (!selected) return false;
    setSaving(true);
    try {
      await saveReport({
        data: {
          reportId: selected.id,
          notes,
          ...(options?.includeSummary ? { summary } : {}),
        },
      });
      setSavedNotes(notes);
      await reportsQuery.refetch();
      if (!options?.silent) toast.success(options?.includeSummary ? "Report saved" : "Auction notes saved");
      return true;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save report");
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function makeSummary() {
    if (!selected || notesDirty) return;
    setLoading(true);
    try {
      const r = await summarize({ data: { reportId: selected.id } });
      setSummary(r.summary);
      await reportsQuery.refetch();
      toast.success("AI summary generated and saved");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Summary failed");
    } finally {
      setLoading(false);
    }
  }

  async function pdf() {
    if (!selected) return;
    setPdfBusy(true);
    try {
      if (summary !== selected.summary) {
        const saved = await save({ includeSummary: true, silent: true });
        if (!saved) return;
      }
      const snapshot = (selected.report_data ?? {}) as unknown as {
        state?: AuctionState;
        teams?: Team[];
        players?: Player[];
        results?: Result[];
        bids?: Bid[];
      };
      await downloadAuctionPdf({
        state: snapshot.state ?? live.state,
        teams: snapshot.teams ?? live.teams,
        players: snapshot.players ?? live.players,
        results: snapshot.results ?? live.results,
        bids: snapshot.bids ?? live.bids,
        summary,
        notes,
        completedAt: selected.completed_at,
      });
      toast.success("PDF report downloaded");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "PDF failed");
    } finally {
      setPdfBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="glass flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 flex-1">
          <Label className="mb-2 block text-xs tracking-[0.2em] text-muted-foreground">COMPLETED AUCTION</Label>
          <Select value={selected?.id ?? ""} onValueChange={setReportId} disabled={!reports.length}>
            <SelectTrigger className="h-11">
              <SelectValue placeholder={reportsQuery.isLoading ? "Loading reports…" : "No completed auctions yet"} />
            </SelectTrigger>
            <SelectContent>
              {reports.map((report) => (
                <SelectItem key={report.id} value={report.id}>
                  {report.tournament_name} · {new Date(report.completed_at).toLocaleString("en-IN")}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {selected ? (
          <p className="shrink-0 text-xs text-muted-foreground">
            Saved {new Date(selected.updated_at).toLocaleString("en-IN")}
          </p>
        ) : null}
      </div>

      {!selected && !reportsQuery.isLoading ? (
        <div className="glass p-8 text-center">
          <FileText className="mx-auto mb-3 size-8 text-primary" />
          <p className="font-semibold">No completed auction report yet</p>
          <p className="mt-1 text-sm text-muted-foreground">End an auction to create its permanent report and notes.</p>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="glass space-y-3 rounded-2xl p-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs tracking-[0.2em] text-muted-foreground">AUCTIONEER NOTES</p>
              <span className={notesDirty ? "text-xs text-primary" : "text-xs text-muted-foreground"}>
                {notesDirty ? "Unsaved changes" : "Saved"}
              </span>
            </div>
        <Textarea
          rows={9}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Key moments, bidding wars, surprises…"
        />
            <div className="grid gap-2 sm:grid-cols-2">
              <Button className="h-11 w-full" variant="secondary" onClick={() => save()} disabled={saving || !notesDirty}>
                <Save className="size-4" /> {saving ? "Saving…" : "Save notes"}
              </Button>
              <Button className="h-11 w-full" onClick={makeSummary} disabled={loading || notesDirty}>
                <Sparkles className="size-4" /> {loading ? "Writing…" : "Generate summary"}
              </Button>
            </div>
            {notesDirty ? <p className="text-xs text-muted-foreground">Save notes before generating the summary.</p> : null}
          </div>
          <div className="glass space-y-3 rounded-2xl p-4">
            <p className="text-xs tracking-[0.2em] text-muted-foreground">POST-AUCTION SUMMARY</p>
            <Textarea
              rows={10}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Generate a summary, then edit it before downloading."
            />
            <div className="sticky bottom-3 rounded-lg bg-background/95 p-2 backdrop-blur">
              <Button className="h-12 w-full text-base" onClick={pdf} disabled={pdfBusy || saving || notesDirty}>
                <Download className="size-5" /> {pdfBusy ? "Preparing branded PDF…" : "Download branded PDF"}
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Includes the cover, team logos, notes, rosters, final purses, player prices and full transaction history.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
