import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/* eslint-disable @typescript-eslint/no-explicit-any */

export const generateAuctionSummary = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ notes: z.string().max(5000) }).parse(d))
  .handler(async ({ data, context }) => {
    const ctx = context as any;
    const { data: isAdmin } = await ctx.supabase.rpc("has_role", {
      _user_id: ctx.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Only the auctioneer can perform this action");

    const sb = ctx.supabase;
    const [teams, players, results, state] = await Promise.all([
      sb.from("teams").select("id,name,initial_purse,remaining_purse").eq("approval_status", "APPROVED"),
      sb.from("players").select("id,name,category,base_price,status,sold_team_id,sold_price"),
      sb.from("auction_results").select("player_id,team_id,result,final_price,created_at").order("created_at"),
      sb.from("auction_state").select("tournament_name,auction_round").eq("id", 1).maybeSingle(),
    ]);
    const teamName = new Map((teams.data ?? []).map((t: any) => [t.id, t.name]));
    const facts = {
      tournament: state.data?.tournament_name,
      rounds: state.data?.auction_round,
      teams: (teams.data ?? []).map((t: any) => ({
        name: t.name,
        purse_start: t.initial_purse,
        purse_left: t.remaining_purse,
        players: (players.data ?? [])
          .filter((p: any) => p.sold_team_id === t.id)
          .map((p: any) => `${p.name} (${p.category}) ₹${p.sold_price}`),
      })),
      unsold: (players.data ?? []).filter((p: any) => p.status !== "SOLD").map((p: any) => p.name),
      results_count: (results.data ?? []).length,
      top_buys: (players.data ?? [])
        .filter((p: any) => p.status === "SOLD")
        .sort((a: any, b: any) => Number(b.sold_price) - Number(a.sold_price))
        .slice(0, 5)
        .map((p: any) => `${p.name} → ${teamName.get(p.sold_team_id)} ₹${p.sold_price}`),
    };

    const apiKey = process.env['LOVABLE_API_KEY'];
    if (!apiKey) throw new Error("AI is not configured");
    const res = await fetch("https://ai.gateway.lovable.dev/v1/responses", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Lovable-API-Key": apiKey,
        "X-Lovable-AIG-SDK": "fetch",
      },
      body: JSON.stringify({
        model: "openai/gpt-6-astra",
        stream: true,
        store: false,
        reasoning: { effort: "low", summary: "auto" },
        include: ["reasoning.encrypted_content"],
        instructions:
          "You write concise post-auction summaries for a gaming cricket-style player auction (KGPL). Use Indian rupee formatting (Lakh/Crore). Write 150-250 words: a headline, 3-5 bullet highlights (big buys, team strategies, purse usage), and a short closing line. Use plain text with '-' bullets, no markdown headers.",
        input: `Auction data (JSON):\n${JSON.stringify(facts)}\n\nAuctioneer notes:\n${data.notes || "(none)"}`,
      }),
    });
    if (!res.ok || !res.body) {
      const msg = await res.text().catch(() => "");
      if (res.status === 429) throw new Error("AI is busy right now — please try again in a minute.");
      if (res.status === 402) throw new Error("AI credits are used up — add credits to continue.");
      throw new Error(`AI summary failed (${res.status}) ${msg.slice(0, 200)}`);
    }
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = "";
    let text = "";
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      const lines = buf.split("\n");
      buf = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.startsWith("data:")) continue;
        const payload = line.slice(5).trim();
        if (!payload || payload === "[DONE]") continue;
        try {
          const ev = JSON.parse(payload);
          if (ev.type === "response.output_text.delta") text += ev.delta ?? "";
          if (ev.type === "error" || ev.type === "response.failed")
            throw new Error(ev.error?.message ?? "AI summary failed");
        } catch (e) {
          if (e instanceof Error && e.message.includes("AI")) throw e;
        }
      }
    }
    if (!text.trim()) throw new Error("The AI returned no summary.");
    return { summary: text.trim() };
  });
