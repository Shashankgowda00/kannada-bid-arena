import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Gavel, LogOut, Radio } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAccess } from "@/hooks/useSession";
import { Button } from "@/components/ui/button";

export function SiteHeader() {
  const { session, isAdmin, team, email } = useAccess();
  const navigate = useNavigate();
  const qc = useQueryClient();

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur-lg">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3">
        <Link to="/" className="flex items-center gap-2">
          <Gavel className="size-6 text-primary" />
          <span className="display text-lg leading-none">
            KGPL <span className="gold-text">AUCTION</span>
          </span>
        </Link>

        <nav className="ml-auto flex flex-wrap items-center gap-1 text-sm">
          <NavLink to="/live" label="Live" icon />
          <NavLink to="/results" label="Results" />
          <NavLink to="/go-live" label="Go Live" />
          {isAdmin && <NavLink to="/admin" label="Auctioneer" />}
          {team && <NavLink to="/owner" label="My Team" />}
          {session ? (
            <div className="ml-2 flex items-center gap-2">
              <span className="hidden text-xs text-muted-foreground sm:inline">{email}</span>
              <Button size="sm" variant="secondary" onClick={signOut}>
                <LogOut className="size-4" /> Sign out
              </Button>
            </div>
          ) : (
            <Button size="sm" className="ml-2" asChild>
              <Link to="/auth">Sign in</Link>
            </Button>
          )}
        </nav>
      </div>
    </header>
  );
}

function NavLink({ to, label, icon }: { to: string; label: string; icon?: boolean }) {
  return (
    <Link
      to={to}
      className="flex items-center gap-1 rounded-md px-3 py-2 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
      activeProps={{ className: "text-primary bg-accent/60" }}
    >
      {icon && <Radio className="size-4" />}
      {label}
    </Link>
  );
}
