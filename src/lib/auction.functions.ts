import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/* eslint-disable @typescript-eslint/no-explicit-any */

async function getAdmin(): Promise<any> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

async function assertAdmin(context: any) {
  const { data, error } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (error) throw new Error("Could not verify permissions");
  if (!data) throw new Error("Only the auctioneer can perform this action");
}

async function log(admin: any, actorId: string, action: string, details: unknown = {}) {
  await admin.from("audit_logs").insert({ actor_id: actorId, action, details: details as any });
}

async function loadState(admin: any) {
  const { data, error } = await admin.from("auction_state").select("*").eq("id", 1).single();
  if (error || !data) throw new Error("Auction state unavailable");
  return data;
}

async function squadCount(admin: any, teamId: string) {
  const { count } = await admin
    .from("players")
    .select("id", { count: "exact", head: true })
    .eq("sold_team_id", teamId);
  return count ?? 0;
}

/* ------------------------------------------------------------------ */
/* ROLE / SESSION                                                      */
/* ------------------------------------------------------------------ */

export const getMyAccess = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const admin = await getAdmin();
    const { data: roles } = await admin
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId);
    const { data: team } = await admin
      .from("teams")
      .select("*")
      .eq("owner_user_id", context.userId)
      .maybeSingle();
    const { data: profile } = await admin
      .from("profiles")
      .select("*")
      .eq("id", context.userId)
      .maybeSingle();
    return {
      userId: context.userId as string,
      roles: (roles ?? []).map((r: any) => r.role as string),
      team: team ?? null,
      profile: profile ?? null,
    };
  });

/* ------------------------------------------------------------------ */
/* BIDDING (team owners)                                               */
/* ------------------------------------------------------------------ */

/* Single device login for team owners: the latest sign-in wins. */
function sessionIdOf(claims: unknown): string {
  return String((claims as { session_id?: string })?.session_id ?? "");
}

export const claimDeviceSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const admin = await getAdmin();
    const sid = sessionIdOf(context.claims);
    await admin
      .from("active_sessions")
      .upsert({ user_id: context.userId, session_id: sid, updated_at: new Date().toISOString() });
    return { ok: true };
  });

export const checkDeviceSession = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const admin = await getAdmin();
    const sid = sessionIdOf(context.claims);
    const { data } = await admin
      .from("active_sessions")
      .select("session_id")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (!data) {
      await admin.from("active_sessions").insert({ user_id: context.userId, session_id: sid });
      return { active: true };
    }
    return { active: data.session_id === sid };
  });

export const placeBid = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { amount?: number }) => input ?? {})
  .handler(async ({ data, context }) => {
    const admin = await getAdmin();
    {
      const { data: act } = await admin
        .from("active_sessions")
        .select("session_id")
        .eq("user_id", context.userId)
        .maybeSingle();
      if (act && act.session_id !== sessionIdOf(context.claims)) {
        throw new Error("Your team is signed in on another device. Sign in again to bid here.");
      }
    }
    const { data: team } = await admin
      .from("teams")
      .select("*")
      .eq("owner_user_id", context.userId)
      .maybeSingle();
    if (!team) throw new Error("You are not assigned to a team");
    if (team.approval_status !== "APPROVED")
      throw new Error("Your team is waiting for auctioneer approval");
    if (!team.active) throw new Error("Your team is disabled");
    if (!team.bidding_enabled) throw new Error("Bidding is disabled for your team");

    const state = await loadState(admin);
    if (state.status !== "LIVE") throw new Error("The auction is not live");
    if (!state.bidding_open) throw new Error("Bidding is closed right now");
    if (!state.current_player_id) throw new Error("No player is on the block");
    if (state.timer_ends_at && new Date(state.timer_ends_at).getTime() < Date.now())
      throw new Error("Bidding time is over for this player");
    if (state.current_bid_team_id === team.id) throw new Error("You already hold the highest bid");

    const { data: player } = await admin
      .from("players")
      .select("*")
      .eq("id", state.current_player_id)
      .single();
    if (!player) throw new Error("Player not found");
    if (player.status === "SOLD") throw new Error("Player already sold");

    const nextAmount =
      state.current_bid == null
        ? Number(player.base_price)
        : Number(state.current_bid) + Number(state.bid_increment);
    const amount = data.amount != null ? Number(data.amount) : nextAmount;
    if (!Number.isFinite(amount) || amount < nextAmount)
      throw new Error(`Minimum bid is ${nextAmount}`);
    if (amount > Number(team.remaining_purse)) throw new Error("Insufficient purse");

    const squad = await squadCount(admin, team.id);
    if (squad >= Number(team.max_squad)) throw new Error("Squad is full");
    const slotsLeft = Number(team.max_squad) - squad;
    const reserveNeeded = (slotsLeft - 1) * 0; // no forced reserve, purse check is authoritative
    if (amount + reserveNeeded > Number(team.remaining_purse))
      throw new Error("Insufficient purse for remaining slots");

    // category cap
    const { data: cat } = await admin
      .from("categories")
      .select("max_per_team")
      .eq("name", player.category)
      .maybeSingle();
    if (cat?.max_per_team) {
      const { count } = await admin
        .from("players")
        .select("id", { count: "exact", head: true })
        .eq("sold_team_id", team.id)
        .eq("category", player.category);
      if ((count ?? 0) >= Number(cat.max_per_team))
        throw new Error(`Category limit reached for ${player.category}`);
    }

    // Guarded update — only succeeds if the state has not moved since we read it
    const guard = admin
      .from("auction_state")
      .update({
        current_bid: amount,
        current_bid_team_id: team.id,
        last_event: `BID:${team.name}:${amount}`,
        timer_ends_at:
          state.auto_extend &&
          state.timer_ends_at &&
          new Date(state.timer_ends_at).getTime() - Date.now() < 8000
            ? new Date(Date.now() + 10000).toISOString()
            : state.timer_ends_at,
        updated_at: new Date().toISOString(),
      })
      .eq("id", 1)
      .eq("current_player_id", state.current_player_id)
      .eq("bidding_open", true);

    const { data: updated, error: updErr } =
      state.current_bid == null
        ? await guard.is("current_bid", null).select().maybeSingle()
        : await guard.lt("current_bid", amount).select().maybeSingle();

    if (updErr) throw new Error(updErr.message);
    if (!updated) throw new Error("Another team bid first — try again");

    await admin.from("bids").insert({ player_id: player.id, team_id: team.id, amount });
    return { ok: true, amount };
  });

/* ------------------------------------------------------------------ */
/* AUCTIONEER CONTROLS                                                 */
/* ------------------------------------------------------------------ */

type AdminAction =
  | "START"
  | "OPEN_BIDDING"
  | "PAUSE"
  | "RESUME"
  | "SOLD"
  | "UNSOLD"
  | "NEXT"
  | "PREV"
  | "SET_PLAYER"
  | "RE_AUCTION"
  | "UNDO"
  | "SET_INCREMENT"
  | "SET_TIMER"
  | "RESET_TIMER"
  | "TOGGLE_AUTO_EXTEND"
  | "END"
  | "RESET_AUCTION";

async function pickPlayer(admin: any, currentOrder: number | null, dir: 1 | -1) {
  const q = admin
    .from("players")
    .select("*")
    .in("status", ["AVAILABLE", "UNSOLD", "IN_AUCTION"])
    .order("auction_order", { ascending: dir === 1 })
    .limit(1);
  if (currentOrder != null) {
    if (dir === 1) q.gt("auction_order", currentOrder);
    else q.lt("auction_order", currentOrder);
  }
  const { data } = await q;
  return data?.[0] ?? null;
}

/**
 * Auto-advance after a SOLD/UNSOLD call.
 * 1. next AVAILABLE player after the current auction order
 * 2. otherwise the first AVAILABLE player from the top (wrap around)
 * 3. otherwise start a fresh round: every UNSOLD player becomes AVAILABLE again
 */
async function advanceQueue(admin: any, state: any, currentOrder: number | null) {
  const firstAvailable = async (afterOrder: number | null) => {
    const q = admin
      .from("players")
      .select("id")
      .eq("status", "AVAILABLE")
      .order("auction_order", { ascending: true })
      .limit(1);
    if (afterOrder != null) q.gt("auction_order", afterOrder);
    const { data } = await q;
    return data?.[0]?.id ?? null;
  };

  let nextId: string | null = await firstAvailable(currentOrder);
  if (!nextId) nextId = await firstAvailable(null);

  if (!nextId) {
    const { data: unsold } = await admin
      .from("players")
      .select("id")
      .eq("status", "UNSOLD")
      .order("auction_order", { ascending: true });
    if (unsold?.length) {
      await admin.from("players").update({ status: "AVAILABLE" }).eq("status", "UNSOLD");
      nextId = unsold[0].id as string;
      await admin
        .from("auction_state")
        .update({
          last_event: "UNSOLD_ROUND",
          auction_round: Number(state?.auction_round ?? 1) + 1,
          updated_at: new Date().toISOString(),
        })
        .eq("id", 1);
    }
  }

  await setCurrentPlayer(admin, nextId, state);
  return nextId;
}

async function setCurrentPlayer(admin: any, playerId: string | null, state: any) {
  if (state.current_player_id && state.current_player_id !== playerId) {
    await admin
      .from("players")
      .update({ status: "AVAILABLE" })
      .eq("id", state.current_player_id)
      .eq("status", "IN_AUCTION");
  }
  if (playerId) await admin.from("players").update({ status: "IN_AUCTION" }).eq("id", playerId);
  await admin
    .from("auction_state")
    .update({
      current_player_id: playerId,
      current_bid: null,
      current_bid_team_id: null,
      bidding_open: false,
      timer_ends_at: null,
      last_event: playerId ? "PLAYER_UP" : "QUEUE_EMPTY",
      updated_at: new Date().toISOString(),
    })
    .eq("id", 1);
}

export const adminAction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { action: AdminAction; playerId?: string; value?: number }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const admin = await getAdmin();
    const state = await loadState(admin);
    const now = new Date();

    const patch = (p: Record<string, unknown>) =>
      admin
        .from("auction_state")
        .update({ ...p, updated_at: now.toISOString() })
        .eq("id", 1);

    switch (data.action) {
      case "START": {
        const first =
          state.current_player_id ??
          (
            await admin
              .from("players")
              .select("id")
              .in("status", ["AVAILABLE", "UNSOLD"])
              .order("auction_order")
              .limit(1)
          ).data?.[0]?.id ??
          null;
        await patch({ status: "LIVE", last_event: "AUCTION_STARTED" });
        if (first && first !== state.current_player_id)
          await setCurrentPlayer(admin, first, state);
        else if (first) await admin.from("players").update({ status: "IN_AUCTION" }).eq("id", first);
        await patch({ status: "LIVE" });
        break;
      }
      case "OPEN_BIDDING": {
        if (!state.current_player_id) throw new Error("Select a player first");
        await patch({
          status: "LIVE",
          bidding_open: true,
          timer_ends_at: new Date(Date.now() + Number(state.timer_seconds) * 1000).toISOString(),
          last_event: "BIDDING_OPEN",
        });
        break;
      }
      case "PAUSE":
        await patch({ status: "PAUSED", bidding_open: false, last_event: "PAUSED" });
        break;
      case "RESUME":
        await patch({
          status: "LIVE",
          bidding_open: true,
          timer_ends_at: new Date(Date.now() + Number(state.timer_seconds) * 1000).toISOString(),
          last_event: "RESUMED",
        });
        break;
      case "SOLD": {
        if (!state.current_player_id || !state.current_bid_team_id || state.current_bid == null)
          throw new Error("No valid winning bid to confirm");
        const { data: player } = await admin
          .from("players")
          .select("*")
          .eq("id", state.current_player_id)
          .single();
        if (!player) throw new Error("Player not found");
        if (player.status === "SOLD") throw new Error("Player is already sold");
        const { data: team } = await admin
          .from("teams")
          .select("*")
          .eq("id", state.current_bid_team_id)
          .single();
        if (!team) throw new Error("Team not found");
        const price = Number(state.current_bid);
        if (price > Number(team.remaining_purse)) throw new Error("Team purse is insufficient");

        await admin
          .from("teams")
          .update({ remaining_purse: Number(team.remaining_purse) - price })
          .eq("id", team.id);
        await admin
          .from("players")
          .update({ status: "SOLD", sold_team_id: team.id, sold_price: price })
          .eq("id", player.id)
          .neq("status", "SOLD");
        await admin.from("auction_results").insert({
          player_id: player.id,
          team_id: team.id,
          result: "SOLD",
          base_price: player.base_price,
          final_price: price,
        });
        await patch({ bidding_open: false, timer_ends_at: null, last_event: "SOLD" });
        await log(admin, context.userId, "SOLD", { player: player.name, team: team.name, price });
        await advanceQueue(admin, { ...state, current_player_id: player.id }, player.auction_order);
        break;
      }
      case "UNSOLD": {
        if (!state.current_player_id) throw new Error("No player on the block");
        const { data: player } = await admin
          .from("players")
          .select("*")
          .eq("id", state.current_player_id)
          .single();
        if (!player) throw new Error("Player not found");
        await admin.from("players").update({ status: "UNSOLD" }).eq("id", player.id);
        await admin.from("auction_results").insert({
          player_id: player.id,
          team_id: null,
          result: "UNSOLD",
          base_price: player.base_price,
          final_price: null,
        });
        await patch({ bidding_open: false, timer_ends_at: null, last_event: "UNSOLD" });
        await log(admin, context.userId, "UNSOLD", { player: player.name });
        await advanceQueue(admin, { ...state, current_player_id: player.id }, player.auction_order);
        break;
      }
      case "NEXT":
      case "PREV": {
        let order: number | null = null;
        if (state.current_player_id) {
          const { data: cur } = await admin
            .from("players")
            .select("auction_order")
            .eq("id", state.current_player_id)
            .maybeSingle();
          order = cur?.auction_order ?? null;
        }
        const next = await pickPlayer(admin, order, data.action === "NEXT" ? 1 : -1);
        await setCurrentPlayer(admin, next?.id ?? null, state);
        if (!next) throw new Error("No more players in that direction");
        break;
      }
      case "SET_PLAYER": {
        if (!data.playerId) throw new Error("No player selected");
        await setCurrentPlayer(admin, data.playerId, state);
        break;
      }
      case "RE_AUCTION": {
        if (!data.playerId) throw new Error("No player selected");
        await admin
          .from("players")
          .update({ status: "AVAILABLE", sold_team_id: null, sold_price: null })
          .eq("id", data.playerId);
        await setCurrentPlayer(admin, data.playerId, state);
        await log(admin, context.userId, "RE_AUCTION", { playerId: data.playerId });
        break;
      }
      case "UNDO": {
        const { data: last } = await admin
          .from("auction_results")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (!last) throw new Error("Nothing to undo");
        if (last.result === "SOLD" && last.team_id && last.final_price) {
          const { data: team } = await admin
            .from("teams")
            .select("remaining_purse")
            .eq("id", last.team_id)
            .single();
          if (team)
            await admin
              .from("teams")
              .update({ remaining_purse: Number(team.remaining_purse) + Number(last.final_price) })
              .eq("id", last.team_id);
        }
        await admin
          .from("players")
          .update({ status: "AVAILABLE", sold_team_id: null, sold_price: null })
          .eq("id", last.player_id);
        await admin.from("auction_results").delete().eq("id", last.id);
        await setCurrentPlayer(admin, last.player_id, state);
        await log(admin, context.userId, "UNDO", { resultId: last.id });
        break;
      }
      case "SET_INCREMENT":
        if (!data.value || data.value <= 0) throw new Error("Invalid increment");
        await patch({ bid_increment: data.value });
        break;
      case "SET_TIMER":
        if (!data.value || data.value < 5) throw new Error("Timer must be at least 5 seconds");
        await patch({ timer_seconds: data.value });
        break;
      case "RESET_TIMER":
        await patch({
          timer_ends_at: new Date(Date.now() + Number(state.timer_seconds) * 1000).toISOString(),
        });
        break;
      case "TOGGLE_AUTO_EXTEND":
        await patch({ auto_extend: !state.auto_extend });
        break;
      case "END":
        await patch({ status: "ENDED", bidding_open: false, last_event: "AUCTION_ENDED" });
        {
          const completedAt = new Date().toISOString();
          const [teams, players, results, bids] = await Promise.all([
            admin.from("teams").select("*").eq("approval_status", "APPROVED").order("name"),
            admin.from("players").select("*").order("auction_order"),
            admin.from("auction_results").select("*").order("created_at"),
            admin.from("bids").select("*").order("created_at"),
          ]);
          const completionKey = `${state.tournament_name}:${completedAt}`;
          const { error } = await admin.from("auction_reports").insert({
            completion_key: completionKey,
            tournament_name: state.tournament_name,
            completed_at: completedAt,
            created_by: context.userId,
            report_data: {
              state: { ...state, status: "ENDED", bidding_open: false, updated_at: completedAt },
              teams: teams.data ?? [],
              players: players.data ?? [],
              results: results.data ?? [],
              bids: bids.data ?? [],
            },
          });
          if (error) throw new Error(`Auction ended, but the report could not be saved: ${error.message}`);
          await log(admin, context.userId, "AUCTION_REPORT_CREATED", { completionKey });
        }
        break;
      case "RESET_AUCTION": {
        await admin
          .from("players")
          .update({ status: "AVAILABLE", sold_team_id: null, sold_price: null })
          .neq("id", "00000000-0000-0000-0000-000000000000");
        const { data: teams } = await admin.from("teams").select("id, initial_purse");
        for (const t of (teams ?? []) as any[])
          await admin
            .from("teams")
            .update({ remaining_purse: t.initial_purse })
            .eq("id", t.id);
        await admin.from("bids").delete().neq("id", "00000000-0000-0000-0000-000000000000");
        await admin
          .from("auction_results")
          .delete()
          .neq("id", "00000000-0000-0000-0000-000000000000");
        await patch({
          status: "IDLE",
          auction_round: 1,
          current_player_id: null,
          current_bid: null,
          current_bid_team_id: null,
          bidding_open: false,
          timer_ends_at: null,
          last_event: "RESET",
        });
        await log(admin, context.userId, "RESET_AUCTION");
        break;
      }
    }
    return { ok: true };
  });

/* ------------------------------------------------------------------ */
/* TEAM + PLAYER MANAGEMENT                                            */
/* ------------------------------------------------------------------ */

export const saveTeam = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: Record<string, any>) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const admin = await getAdmin();
    const { id, ...rest } = data;
    if (rest["initial_purse"] != null && rest["remaining_purse"] == null && !id)
      rest["remaining_purse"] = rest["initial_purse"];
    if (id) {
      const { error } = await admin.from("teams").update(rest).eq("id", id);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await admin.from("teams").insert(rest);
      if (error) throw new Error(error.message);
    }
    await log(admin, context.userId, id ? "TEAM_UPDATED" : "TEAM_CREATED", data);
    return { ok: true };
  });

export const deleteTeam = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const admin = await getAdmin();
    const { error } = await admin.from("teams").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    await log(admin, context.userId, "TEAM_DELETED", data);
    return { ok: true };
  });

export const savePlayer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: Record<string, any>) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const admin = await getAdmin();
    const { id, phone, ...rest } = data;
    let playerId = id as string | undefined;
    if (id) {
      const { error } = await admin.from("players").update(rest).eq("id", id);
      if (error) throw new Error(error.message);
    } else {
      const { data: row, error } = await admin.from("players").insert(rest).select("id").single();
      if (error) throw new Error(error.message);
      playerId = row.id;
    }
    if (playerId) {
      const { error } = await admin
        .from("player_contacts")
        .upsert({ player_id: playerId, phone: phone ? String(phone) : null, updated_at: new Date().toISOString() });
      if (error) throw new Error(error.message);
    }
    await log(admin, context.userId, id ? "PLAYER_UPDATED" : "PLAYER_CREATED", rest);
    return { ok: true };
  });

export const deletePlayer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const admin = await getAdmin();
    const { error } = await admin.from("players").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    await log(admin, context.userId, "PLAYER_DELETED", data);
    return { ok: true };
  });

export const importPlayers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { rows: Record<string, any>[] }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const admin = await getAdmin();
    const input = (data.rows ?? []).filter((r) => r["name"]);
    if (!input.length) throw new Error("No valid rows found");
    const phones = input.map((r) => (r["phone"] ? String(r["phone"]) : null));
    const rows = input.map(({ phone: _p, ...r }) => r);
    const { data: inserted, error } = await admin.from("players").insert(rows as never).select("id");
    if (error) throw new Error(error.message);
    const contacts = (inserted ?? [])
      .map((r: { id: string }, i: number) => ({ player_id: r.id, phone: phones[i] }))
      .filter((c: { phone: string | null }) => c.phone);
    if (contacts.length) await admin.from("player_contacts").upsert(contacts);
    await log(admin, context.userId, "PLAYERS_IMPORTED", { count: rows.length });
    return { ok: true, count: rows.length };
  });

export const listAccounts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const admin = await getAdmin();
    const { data: profiles } = await admin
      .from("profiles")
      .select("*")
      .order("created_at", { ascending: false });
    const { data: roles } = await admin.from("user_roles").select("user_id, role");
    return {
      profiles: profiles ?? [],
      roles: (roles ?? []) as { user_id: string; role: string }[],
    };
  });

export const setRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string; role: "admin" | "owner" | "viewer"; grant: boolean }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const admin = await getAdmin();
    if (data.grant) {
      await admin
        .from("user_roles")
        .upsert({ user_id: data.userId, role: data.role }, { onConflict: "user_id,role" });
    } else {
      await admin
        .from("user_roles")
        .delete()
        .eq("user_id", data.userId)
        .eq("role", data.role);
    }
    await log(admin, context.userId, "ROLE_CHANGED", data);
    return { ok: true };
  });

export const assignTeamOwner = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { teamId: string; userId: string | null }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const admin = await getAdmin();
    if (data.userId) {
      await admin.from("teams").update({ owner_user_id: null }).eq("owner_user_id", data.userId);
      await admin
        .from("user_roles")
        .upsert({ user_id: data.userId, role: "owner" }, { onConflict: "user_id,role" });
    }
    const { error } = await admin
      .from("teams")
      .update({ owner_user_id: data.userId })
      .eq("id", data.teamId);
    if (error) throw new Error(error.message);
    await log(admin, context.userId, "OWNER_ASSIGNED", data);
    return { ok: true };
  });

export const listAuditLogs = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const admin = await getAdmin();
    const { data } = await admin
      .from("audit_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);
    return data ?? [];
  });

/* First admin bootstrap: the very first signed-in user can claim the
   auctioneer role while no admin exists yet. */
export const claimFirstAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const admin = await getAdmin();
    const { count } = await admin
      .from("user_roles")
      .select("id", { count: "exact", head: true })
      .eq("role", "admin");
    if ((count ?? 0) > 0) throw new Error("An auctioneer account already exists");
    await admin
      .from("user_roles")
      .upsert({ user_id: context.userId, role: "admin" }, { onConflict: "user_id,role" });
    await log(admin, context.userId, "FIRST_ADMIN_CLAIMED");
    return { ok: true };
  });

export const adminExists = createServerFn({ method: "GET" }).handler(async () => {
  const admin = await getAdmin();
  const { count } = await admin
    .from("user_roles")
    .select("id", { count: "exact", head: true })
    .eq("role", "admin");
  return { exists: (count ?? 0) > 0 };
});

/* ------------------------------------------------------------------ */
/* TEAM SELF-REGISTRATION (owners) + APPROVAL (auctioneer)             */
/* ------------------------------------------------------------------ */

const DEFAULT_PURSE = 10000000;

export const registerMyTeam = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      name: string;
      short_name?: string;
      owner_name: string;
      owner_email: string;
      logo_url?: string;
      color?: string;
    }) => input,
  )
  .handler(async ({ data, context }) => {
    const admin = await getAdmin();
    const name = (data.name ?? "").trim();
    const ownerName = (data.owner_name ?? "").trim();
    const ownerEmail = (data.owner_email ?? "").trim().toLowerCase();
    if (!name) throw new Error("Team name is required");
    if (!ownerName) throw new Error("Your name is required");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(ownerEmail)) throw new Error("Enter a valid email address");
    if (data.logo_url && data.logo_url.length > 900000)
      throw new Error("Logo image is too large — please use a smaller photo");

    const { data: existing } = await admin
      .from("teams")
      .select("id")
      .eq("owner_user_id", context.userId)
      .maybeSingle();
    if (existing) throw new Error("You have already registered a team");

    const { data: sameName } = await admin
      .from("teams")
      .select("id")
      .ilike("name", name)
      .maybeSingle();
    if (sameName) throw new Error("A team with that name already exists");

    const { error } = await admin.from("teams").insert({
      name,
      short_name: (data.short_name ?? name.slice(0, 3)).toUpperCase().slice(0, 4),
      owner_name: ownerName,
      owner_email: ownerEmail,
      owner_user_id: context.userId,
      logo_url: data.logo_url ?? null,
      color: data.color ?? "#c9a227",
      initial_purse: DEFAULT_PURSE,
      remaining_purse: DEFAULT_PURSE,
      approval_status: "PENDING",
      active: false,
      bidding_enabled: false,
    });
    if (error) throw new Error(error.message);

    await admin
      .from("user_roles")
      .upsert({ user_id: context.userId, role: "owner" }, { onConflict: "user_id,role" });
    await log(admin, context.userId, "TEAM_REGISTERED", { name, ownerEmail });
    return { ok: true };
  });

export const reviewTeam = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { teamId: string; approve: boolean; initial_purse?: number }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const admin = await getAdmin();
    const purse =
      data.initial_purse != null && Number(data.initial_purse) > 0
        ? Number(data.initial_purse)
        : null;
    const patch = data.approve
      ? {
          approval_status: "APPROVED",
          active: true,
          bidding_enabled: true,
          ...(purse ? { initial_purse: purse, remaining_purse: purse } : {}),
        }
      : { approval_status: "REJECTED", active: false, bidding_enabled: false };
    const { error } = await admin.from("teams").update(patch).eq("id", data.teamId);
    if (error) throw new Error(error.message);
    await log(admin, context.userId, data.approve ? "TEAM_APPROVED" : "TEAM_REJECTED", data);
    return { ok: true };
  });

/* ------------------------------------------------------------------ */
/* AUCTIONEER CREDENTIALS ISSUED BY THE SITE                           */
/* ------------------------------------------------------------------ */

function randomPassword() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const bytes = new Uint8Array(14);
  crypto.getRandomValues(bytes);
  return "Kgpl-" + Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

/** Creates the one dedicated auctioneer account and returns its credentials once. */
export const provisionAuctioneer = createServerFn({ method: "POST" }).handler(async () => {
  const admin = await getAdmin();
  const { count } = await admin
    .from("user_roles")
    .select("id", { count: "exact", head: true })
    .eq("role", "admin");
  if ((count ?? 0) > 0) throw new Error("The auctioneer account has already been created");

  const email = `auctioneer@kgpl.auction`;
  const password = randomPassword();

  const { data: created, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { display_name: "KGPL Auctioneer" },
  });
  let userId: string | undefined = created?.user?.id;
  if (error || !userId) {
    // account already exists from an earlier attempt — reset its password instead
    const { data: listed } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
    const found = (listed?.users ?? []).find((u: any) => u.email === email);
    if (!found) throw new Error(error?.message ?? "Could not create the auctioneer account");
    userId = found.id;
    await admin.auth.admin.updateUserById(userId!, { password, email_confirm: true });
  }

  await admin
    .from("user_roles")
    .upsert({ user_id: userId, role: "admin" }, { onConflict: "user_id,role" });
  await admin
    .from("profiles")
    .upsert({ id: userId, email, display_name: "KGPL Auctioneer" }, { onConflict: "id" });
  await log(admin, userId!, "AUCTIONEER_PROVISIONED", { email });
  return { email, password };
});

/** Auctioneer creates (or resets) the email + password login for one team's owner. */
export const createTeamOwnerAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { teamId: string; email: string; password: string }) => input)
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const admin = await getAdmin();
    const email = String(data.email ?? "").trim().toLowerCase();
    const password = String(data.password ?? "");
    if (!email.includes("@")) throw new Error("Enter a valid email address");
    if (password.length < 6) throw new Error("Password must be at least 6 characters");

    const { data: team } = await admin
      .from("teams")
      .select("*")
      .eq("id", data.teamId)
      .maybeSingle();
    if (!team) throw new Error("Team not found");

    const { data: created, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { display_name: team.owner_name ?? `${team.name} owner` },
    });
    let userId: string | undefined = created?.user?.id;
    if (error || !userId) {
      const { data: listed } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
      const found = (listed?.users ?? []).find((u: any) => u.email === email);
      if (!found) throw new Error(error?.message ?? "Could not create that owner login");
      userId = found.id;
      await admin.auth.admin.updateUserById(userId!, { password, email_confirm: true });
    }

    await admin
      .from("profiles")
      .upsert(
        { id: userId, email, display_name: team.owner_name ?? `${team.name} owner` },
        { onConflict: "id" },
      );
    await admin
      .from("user_roles")
      .upsert({ user_id: userId, role: "owner" }, { onConflict: "user_id,role" });
    // one owner account per team
    await admin.from("teams").update({ owner_user_id: null }).eq("owner_user_id", userId);
    const { error: teamErr } = await admin
      .from("teams")
      .update({
        owner_user_id: userId,
        owner_email: email,
        approval_status: "APPROVED",
        active: true,
        bidding_enabled: true,
      })
      .eq("id", data.teamId);
    if (teamErr) throw new Error(teamErr.message);
    await log(admin, context.userId, "TEAM_OWNER_ACCOUNT_CREATED", { teamId: data.teamId, email });
    return { email, password };
  });

export const listPlayerPhones = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const admin = await getAdmin();
    const { data, error } = await admin.from("player_contacts").select("player_id, phone");
    if (error) throw new Error(error.message);
    return { phones: Object.fromEntries((data ?? []).map((r: { player_id: string; phone: string | null }) => [r.player_id, r.phone ?? ""])) as Record<string, string> };
  });

export const listTeamEmails = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const admin = await getAdmin();
    const { data, error } = await admin.from("teams").select("id, owner_email");
    if (error) throw new Error(error.message);
    return { emails: Object.fromEntries((data ?? []).map((r: { id: string; owner_email: string | null }) => [r.id, r.owner_email ?? ""])) as Record<string, string> };
  });
