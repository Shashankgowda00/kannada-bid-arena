import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

const STATE_QUERY_KEY = ["auction_state"] as const;
const PLAYERS_QUERY_KEY = ["players"] as const;
const LIVE_QUERY_NAMES = ["auction_state", "teams", "players", "bids", "auction_results"] as const;
type LiveQueryName = (typeof LIVE_QUERY_NAMES)[number];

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
  queryFn: async ({ signal }: { signal: AbortSignal }): Promise<T[]> => {
    let q = supabase.from(name as never).select(name === "teams" ? TEAM_COLUMNS : "*");
    if (order) q = q.order(order.column, { ascending: order.asc ?? true });
    const { data, error } = await q.abortSignal(signal);
    if (error) throw error;
    return (data ?? []) as T[];
  },
});

export function useAuctionLive() {
  const qc = useQueryClient();
  const realtimeStateRef = useRef<AuctionState | null>(null);
  const stateEventVersionRef = useRef(0);
  const stateCommitTimeRef = useRef(0);
  const playerEventRowsRef = useRef(new Map<string, { player: Player; commitTime: number }>());

  const state = useQuery({
    queryKey: STATE_QUERY_KEY,
    queryFn: async ({ signal }): Promise<AuctionState | null> => {
      const eventVersionAtStart = stateEventVersionRef.current;
      const { data, error } = await supabase
        .from("auction_state")
        .select("*")
        .eq("id", 1)
        .abortSignal(signal)
        .maybeSingle();
      if (error) throw error;
      const fetched = data as AuctionState | null;
      if (!fetched) return null;

      const cached = qc.getQueryData<AuctionState | null>(STATE_QUERY_KEY);
      const latestRealtime = realtimeStateRef.current;
      const freshest = [cached, latestRealtime]
        .filter((candidate): candidate is AuctionState => candidate !== null && candidate !== undefined)
        .reduce<AuctionState | null>((latest, candidate) => {
          if (!latest || Date.parse(candidate.updated_at) >= Date.parse(latest.updated_at)) {
            return candidate;
          }
          return latest;
        }, null);

      if (freshest && Date.parse(freshest.updated_at) > Date.parse(fetched.updated_at)) {
        return freshest;
      }
      if (
        freshest &&
        stateEventVersionRef.current !== eventVersionAtStart &&
        Date.parse(freshest.updated_at) >= Date.parse(fetched.updated_at)
      ) {
        return freshest;
      }
      return fetched;
    },
  });
  const teams = useQuery(table<Team>("teams", { column: "name" }));
  const players = useQuery({
    queryKey: PLAYERS_QUERY_KEY,
    queryFn: async ({ signal }): Promise<Player[]> => {
      const { data, error } = await supabase
        .from("players")
        .select("*")
        .order("auction_order", { ascending: true })
        .abortSignal(signal);
      if (error) throw error;

      const rows = new Map((data ?? []).map((row) => [row.id, row as Player]));
      for (const [id, update] of playerEventRowsRef.current) rows.set(id, update.player);
      return [...rows.values()].sort((a, b) => a.auction_order - b.auction_order);
    },
  });
  const results = useQuery(table<Result>("auction_results", { column: "created_at", asc: false }));
  const bids = useQuery(table<Bid>("bids", { column: "created_at", asc: false }));
  const categories = useQuery(table<{ id: string; name: string; max_per_team: number | null }>("categories", { column: "name" }));

  useEffect(() => {
    const pendingRefreshes = new Set<LiveQueryName>();
    let refreshTimer: ReturnType<typeof setTimeout> | null = null;
    let hasSubscribed = false;

    const scheduleRefresh = (...names: LiveQueryName[]) => {
      names.forEach((name) => pendingRefreshes.add(name));
      if (refreshTimer) clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => {
        refreshTimer = null;
        const toRefresh = [...pendingRefreshes];
        pendingRefreshes.clear();
        toRefresh.forEach((name) => {
          void qc.invalidateQueries({ queryKey: [name], exact: true });
        });
      }, 120);
    };

    const patchState = (incoming: AuctionState, commitTime: number) => {
      if (incoming.id !== 1) return;
      if (commitTime > 0 && commitTime < stateCommitTimeRef.current) return;

      const cached = qc.getQueryData<AuctionState | null>(STATE_QUERY_KEY);
      const previous = cached ?? realtimeStateRef.current;
      if (previous && Date.parse(incoming.updated_at) < Date.parse(previous.updated_at)) return;
      if (
        previous &&
        incoming.updated_at === previous.updated_at &&
        incoming.current_player_id === previous.current_player_id &&
        incoming.last_event?.startsWith("BID:") &&
        incoming.current_bid !== null &&
        previous.current_bid !== null &&
        incoming.current_bid < previous.current_bid
      ) {
        return;
      }

      if (commitTime > 0) stateCommitTimeRef.current = commitTime;
      stateEventVersionRef.current += 1;
      realtimeStateRef.current = incoming;
      void qc.cancelQueries({ queryKey: STATE_QUERY_KEY, exact: true });
      qc.setQueryData<AuctionState | null>(STATE_QUERY_KEY, (current) => {
        if (current && Date.parse(current.updated_at) > Date.parse(incoming.updated_at)) return current;
        return incoming;
      });

      if (previous?.current_player_id !== incoming.current_player_id) {
        scheduleRefresh("players", "teams", "auction_results");
      }
      if (incoming.last_event === "UNDO") scheduleRefresh("auction_results");
    };

    const channel = supabase
      .channel(`kgpl-auction-${Date.now()}-${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "auction_state", filter: "id=eq.1" },
        (payload) => {
          patchState(payload.new as AuctionState, Date.parse(payload.commit_timestamp));
        },
      )
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "bids" }, (payload) => {
        const incoming = payload.new as Bid;
        const cached = qc.getQueryData<Bid[]>(["bids"]);
        if (cached) {
          void qc.cancelQueries({ queryKey: ["bids"], exact: true });
          qc.setQueryData<Bid[]>(["bids"], (current) => {
            if (!current) return current;
            return [incoming, ...current.filter((bid) => bid.id !== incoming.id)].sort(
              (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at),
            );
          });
        }
        scheduleRefresh("auction_state", "bids");
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "auction_results" }, (payload) => {
        const incoming = payload.new as Result;
        const cached = qc.getQueryData<Result[]>(["auction_results"]);
        if (cached) {
          void qc.cancelQueries({ queryKey: ["auction_results"], exact: true });
          qc.setQueryData<Result[]>(["auction_results"], (current) => {
            if (!current) return current;
            return [incoming, ...current.filter((result) => result.id !== incoming.id)].sort(
              (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at),
            );
          });
        }
        scheduleRefresh("auction_results", "players", "teams");
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "players" }, (payload) => {
        const player = payload.new as Player;
        const commitTime = Date.parse(payload.commit_timestamp);
        const previous = playerEventRowsRef.current.get(player.id);
        if (previous && commitTime > 0 && previous.commitTime > commitTime) return;
        playerEventRowsRef.current.set(player.id, { player, commitTime });
        void qc.cancelQueries({ queryKey: PLAYERS_QUERY_KEY, exact: true });
        qc.setQueryData<Player[]>(PLAYERS_QUERY_KEY, (current) => {
          if (!current) return current;
          return [...current.filter((item) => item.id !== player.id), player].sort(
            (a, b) => a.auction_order - b.auction_order,
          );
        });
        scheduleRefresh("players");
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "players" }, (payload) => {
        const player = payload.new as Player;
        const commitTime = Date.parse(payload.commit_timestamp);
        const previous = playerEventRowsRef.current.get(player.id);
        if (previous && commitTime > 0 && previous.commitTime > commitTime) return;
        playerEventRowsRef.current.set(player.id, { player, commitTime });
        void qc.cancelQueries({ queryKey: PLAYERS_QUERY_KEY, exact: true });
        qc.setQueryData<Player[]>(PLAYERS_QUERY_KEY, (current) => {
          if (!current) return current;
          return [...current.filter((item) => item.id !== player.id), player].sort(
            (a, b) => a.auction_order - b.auction_order,
          );
        });
        scheduleRefresh("players");
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "teams" }, () => {
        scheduleRefresh("teams");
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "teams" }, () => {
        scheduleRefresh("teams");
      })
      .subscribe((status) => {
        if (status !== "SUBSCRIBED") return;
        if (hasSubscribed) {
          scheduleRefresh(...LIVE_QUERY_NAMES);
          return;
        }
        hasSubscribed = true;
        const staleQueries = LIVE_QUERY_NAMES.filter((name) => {
          const queryState = qc.getQueryState([name]);
          return (
            !queryState ||
            (queryState.fetchStatus !== "fetching" && Date.now() - queryState.dataUpdatedAt > 10_000)
          );
        });
        scheduleRefresh(...staleQueries);
      });
    return () => {
      if (refreshTimer) clearTimeout(refreshTimer);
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
