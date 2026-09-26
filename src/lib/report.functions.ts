import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/* eslint-disable @typescript-eslint/no-explicit-any */

async function assertAdmin(context: any) {
  const { data: isAdmin, error } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (error || !isAdmin) throw new Error("Only the auctioneer can perform this action");
}

export const listAuctionReports = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { data, error } = await context.supabase
      .from("auction_reports")
      .select("id,tournament_name,completed_at,notes,summary,updated_at,report_data")
      .order("completed_at", { ascending: false });
    if (error) throw new Error(error.message);
    return { reports: data ?? [] };
  });

export const saveAuctionReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        reportId: z.string().uuid(),
        notes: z.string().max(5000),
        summary: z.string().max(10000).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const values: { notes: string; summary?: string; updated_at: string } = {
      notes: data.notes,
      updated_at: new Date().toISOString(),
    };
    if (data.summary !== undefined) values.summary = data.summary;
    const { error } = await context.supabase
      .from("auction_reports")
      .update(values)
      .eq("id", data.reportId);
    if (error) throw new Error(error.message);
    return { ok: true, updatedAt: values.updated_at };
  });

export const generateAuctionSummary = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ reportId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const ctx = context as any;
    await assertAdmin(ctx);
    const { data: report, error } = await ctx.supabase
      .from("auction_reports")
      .select("notes,report_data")
      .eq("id", data.reportId)
      .single();
    if (error || !report) throw new Error("Completed auction report not found");
    const snapshot = (report.report_data ?? {}) as any;
    const teams = Array.isArray(snapshot.teams) ? snapshot.teams : [];
    const players = Array.isArray(snapshot.players) ? snapshot.players : [];
    const results = Array.isArray(snapshot.results) ? snapshot.results : [];
    const state = snapshot.state ?? {};
    const teamName = new Map(teams.map((t: any) => [t.id, t.name]));
    const facts = {
      tournament: state.tournament_name,
      rounds: state.auction_round,
      teams: teams.map((t: any) => ({
        name: t.name,
        purse_start: t.initial_purse,
        purse_left: t.remaining_purse,
        players: players
          .filter((p: any) => p.sold_team_id === t.id)
          .map((p: any) => `${p.name} (${p.category}) ₹${p.sold_price}`),
      })),
      unsold: players.filter((p: any) => p.status !== "SOLD").map((p: any) => p.name),
      results_count: results.length,
      top_buys: players
        .filter((p: any) => p.status === "SOLD")
        .sort((a: any, b: any) => Number(b.sold_price) - Number(a.sold_price))
        .slice(0, 5)
        .map((p: any) => `${p.name} → ${teamName.get(p.sold_team_id)} ₹${p.sold_price}`),
    };

    const apiKey = process.env['LOVABLE_API_KEY'];
    if (!apiKey) throw new Error("AI is not configured");
    try {
      const { writeAuctionSummary } = await import("./auction-summary.server.ts");
      const generated = await writeAuctionSummary({ apiKey, notes: report.notes, facts });
      const updatedAt = new Date().toISOString();
      const { error: saveError } = await ctx.supabase
        .from("auction_reports")
        .update({ summary: generated.text, updated_at: updatedAt })
        .eq("id", data.reportId);
      if (saveError) throw new Error(saveError.message);
      return { summary: generated.text, updatedAt };
    } catch (e) {
      const message = e instanceof Error ? e.message : "AI summary failed";
      throw new Error(message);
    }
  });
