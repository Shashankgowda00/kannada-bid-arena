import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { getMyAccess } from "@/lib/auction.functions";

export function useSession() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  return { session, ready };
}

export function useAccess() {
  const { session, ready } = useSession();
  const fetchAccess = useServerFn(getMyAccess);
  const access = useQuery({
    queryKey: ["my-access", session?.user.id ?? null],
    queryFn: () => fetchAccess(),
    enabled: !!session,
  });

  return {
    ready: ready && (!session || !access.isLoading),
    session,
    email: session?.user.email ?? null,
    roles: access.data?.roles ?? [],
    isAdmin: (access.data?.roles ?? []).includes("admin"),
    team: (access.data?.team ?? null) as
      | (Record<string, unknown> & { id: string; name: string })
      | null,
    refetch: access.refetch,
  };
}
