import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type Team = {
  id: string;
  name: string;
  short_name: string | null;
  logo_url: string | null;
  owner_name: string | null;
  owner_email: string | null;
  owner_user_id: string | null;
  approval_status: string;
  color: string;
  initial_purse: number;
  remaining_purse: number;
  max_squad: number;
  min_squad: number;
  bidding_enabled: boolean;
  active: boolean;
};

export type Player = {
  id: string;
  player_code: string | null;
  name: string;
  photo_url: string | null;
  category: string;
  base_price: number;
  role: string | null;
  batting_style: string | null;
  bowling_style: string | null;
  stats: Record<string, unknown> | null;
  status: string;
  sold_team_id: string | null;
  sold_price: number | null;
  auction_order: number;
};

export type AuctionState = {
  id: number;
  tournament_name: string;
  status: string;
  current_player_id: string | null;
  current_bid: number | null;
  current_bid_team_id: string | null;
  bid_increment: number;
  timer_seconds: number;
  timer_ends_at: string | null;
  bidding_open: boolean;
  auto_extend: boolean;
  last_event: string | null;
  auction_round: number;
  updated_at: string;
};

export type Bid = {
  id: string;
  player_id: string;
  team_id: string;
  amount: number;
  created_at: string;
};

export type Result = {
  id: string;
  player_id: string;
  team_id: string | null;
  result: string;
  base_price: number;
  final_price: number | null;
  created_at: string;
};

const TEAM_COLUMNS =
  "id, name, short_name, logo_url, owner_name, owner_user_id, color, initial_purse, remaining_purse, max_squad, min_squad, bidding_enabled, active, created_at, approval_status";

const table = <T,>(name: string, order?: { column: string; asc?: boolean }) => ({
  queryKey: [name],
  queryFn: async (): Promise<T[]> => {
    let q = supabase.from(name as never).select(name === "teams" ? TEAM_COLUMNS : "*");
    if (order) q = q.order(order.column, { ascending: order.asc ?? true });
    const { data, error } = await q;
    if (error) throw error;
    return (data ?? []) as T[];
  },
});

export function useAuctionLive() {
  const qc = useQueryClient();

  const state = useQuery({
    queryKey: ["auction_state"],
    queryFn: async (): Promise<AuctionState | null> => {
      const { data, error } = await supabase
        .from("auction_state")
        .select("*")
        .eq("id", 1)
        .maybeSingle();
      if (error) throw error;
      return data as AuctionState | null;
    },
  });
  const teams = useQuery(table<Team>("teams", { column: "name" }));
  const players = useQuery(table<Player>("players", { column: "auction_order" }));
  const results = useQuery(table<Result>("auction_results", { column: "created_at", asc: false }));
  const bids = useQuery(table<Bid>("bids", { column: "created_at", asc: false }));
  const categories = useQuery(table<{ id: string; name: string; max_per_team: number | null }>("categories", { column: "name" }));

  useEffect(() => {
    const channel = supabase
      .channel("kgpl-auction")
      .on("postgres_changes", { event: "*", schema: "public", table: "auction_state" }, () =>
        qc.invalidateQueries({ queryKey: ["auction_state"] }),
      )
      .on("postgres_changes", { event: "*", schema: "public", table: "teams" }, () =>
        qc.invalidateQueries({ queryKey: ["teams"] }),
      )
      .on("postgres_changes", { event: "*", schema: "public", table: "players" }, () =>
        qc.invalidateQueries({ queryKey: ["players"] }),
      )
      .on("postgres_changes", { event: "*", schema: "public", table: "bids" }, () =>
        qc.invalidateQueries({ queryKey: ["bids"] }),
      )
      .on("postgres_changes", { event: "*", schema: "public", table: "auction_results" }, () => {
        qc.invalidateQueries({ queryKey: ["auction_results"] });
        qc.invalidateQueries({ queryKey: ["players"] });
        qc.invalidateQueries({ queryKey: ["teams"] });
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [qc]);

  const list = <T,>(q: { data?: T[] | undefined }) => q.data ?? [];
  const allPlayers = list<Player>(players);
  const currentPlayer =
    allPlayers.find((p) => p.id === state.data?.current_player_id) ?? null;
  const everyTeam = list<Team>(teams);
  const allTeams = everyTeam.filter((t) => t.approval_status === "APPROVED");

  return {
    loading: state.isLoading || teams.isLoading || players.isLoading,
    state: state.data ?? null,
    teams: allTeams,
    allTeams: everyTeam,
    pendingTeams: everyTeam.filter((t) => t.approval_status === "PENDING"),
    players: allPlayers,
    results: list<Result>(results),
    bids: list<Bid>(bids),
    categories: list<{ id: string; name: string; max_per_team: number | null }>(categories),
    currentPlayer,
    leadingTeam: allTeams.find((t) => t.id === state.data?.current_bid_team_id) ?? null,
    teamById: (id: string | null | undefined) => allTeams.find((t) => t.id === id) ?? null,
    playerById: (id: string | null | undefined) => allPlayers.find((p) => p.id === id) ?? null,
    squadCount: (teamId: string) => allPlayers.filter((p) => p.sold_team_id === teamId).length,
    spent: (teamId: string) =>
      allPlayers
        .filter((p) => p.sold_team_id === teamId)
        .reduce((s, p) => s + Number(p.sold_price ?? 0), 0),
  };
}

/** Seconds left on the auctioneer's clock, refreshed 4x per second. */
export function useCountdown(endsAt: string | null | undefined, active: boolean) {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (!endsAt || !active) {
      setLeft(0);
      return;
    }
    const tick = () => {
      const ms = new Date(endsAt).getTime() - Date.now();
      setLeft(Math.max(0, Math.ceil(ms / 1000)));
    };
    tick();
    const i = setInterval(tick, 250);
    return () => clearInterval(i);
  }, [endsAt, active]);
  return left;
}
