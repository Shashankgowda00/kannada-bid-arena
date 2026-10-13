import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Gavel, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import {
  provisionAuctioneer,
  adminExists,
  getMyAccess,
  claimDeviceSession,
} from "@/lib/auction.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — KGPL Auction" },
      {
        name: "description",
        content:
          "Sign in to the Kannada Gamers Premier League auction as the auctioneer or a team owner.",
      },
      { property: "og:title", content: "Sign in — KGPL Auction" },
      { property: "og:description", content: "Auctioneer and team owner access to the KGPL auction." },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup" | "verify">("signin");
  const [code, setCode] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [noAdmin, setNoAdmin] = useState(false);
  const [creds, setCreds] = useState<{ email: string; password: string } | null>(null);
  const checkAdmin = useServerFn(adminExists);
  const claim = useServerFn(provisionAuctioneer);
  const myAccess = useServerFn(getMyAccess);
  const claimSession = useServerFn(claimDeviceSession);

  useEffect(() => {
    checkAdmin()
      .then((r) => setNoAdmin(!r.exists))
      .catch(() => setNoAdmin(false));
  }, [checkAdmin]);

  async function routeAfterLogin() {
    try {
      const access = await myAccess();
      if (access.team && !access.roles.includes("admin")) {
        await claimSession().catch(() => {});
        await supabase.auth.signOut({ scope: "others" }).catch(() => {});
      }
      if (access.roles.includes("admin")) navigate({ to: "/admin" });
      else if (access.team) navigate({ to: "/owner" });
      else navigate({ to: "/live" });
    } catch {
      navigate({ to: "/live" });
    }
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const { error } = await supabase.auth.verifyOtp({
        email,
        token: code.trim(),
        type: "email",
      });
      if (error) throw error;
      toast.success("Email verified — you're signed in");
      await routeAfterLogin();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "That code did not work");
    } finally {
      setBusy(false);
    }
  }

  async function resendCode() {
    try {
      const { error } = await supabase.auth.resend({ type: "signup", email });
      if (error) throw error;
      toast.success("A new code is on its way");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not send a new code");
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { display_name: name || email.split("@")[0] },
          },
        });
        if (error) throw error;
        if (!data.session) {
          toast.success("Account created — enter the verification code we emailed you.");
          setCode("");
          setMode("verify");
          return;
        }
        await routeAfterLogin();
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        toast.success("Signed in");
        await routeAfterLogin();
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Sign in failed");
    } finally {
      setBusy(false);
    }
  }

  async function google() {
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin,
    });
    if (result.error) {
      toast.error("Google sign-in failed");
      return;
    }
    if (result.redirected) return;
    await routeAfterLogin();
  }

  async function becomeAuctioneer() {
    try {
      const result = await claim();
      setCreds(result);
      setEmail(result.email);
      toast.success("Auctioneer login created");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create the auctioneer login");
    }
  }

  return (
    <div className="stadium-bg flex min-h-screen items-center justify-center px-4 py-10">
      <Card className="glass w-full max-w-md border-none p-6">
        <div className="mb-6 text-center">
          <Gavel className="mx-auto size-9 text-primary" />
          <h1 className="display mt-2 text-2xl">
            KGPL <span className="gold-text">AUCTION</span>
          </h1>
          <p className="text-sm text-muted-foreground">
            {mode === "signin"
              ? "Auctioneer & team owner sign in"
              : mode === "signup"
                ? "Create your account"
                : "Verify your email"}
          </p>
        </div>

        {mode === "verify" ? (
          <form onSubmit={verify} className="space-y-4">
            <p className="text-sm text-muted-foreground">
              We emailed a verification code to <span className="text-foreground">{email}</span>.
              Enter it below to finish creating your account and sign in.
            </p>
            <div>
              <Label htmlFor="code">Verification code</Label>
              <Input
                id="code"
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                placeholder="123456"
                className="text-center text-lg tracking-[0.4em]"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </div>
            <Button type="submit" className="w-full" disabled={busy}>
              {busy && <Loader2 className="size-4 animate-spin" />}
              Verify & sign in
            </Button>
            <div className="flex justify-between text-sm">
              <button
                type="button"
                className="text-muted-foreground underline-offset-4 hover:text-primary hover:underline"
                onClick={resendCode}
              >
                Send a new code
              </button>
              <button
                type="button"
                className="text-muted-foreground underline-offset-4 hover:text-primary hover:underline"
                onClick={() => setMode("signin")}
              >
                Back to sign in
              </button>
            </div>
          </form>
        ) : (
          <>
            <form onSubmit={submit} className="space-y-4">
              {mode === "signup" && (
                <div>
                  <Label htmlFor="name">Your name</Label>
                  <Input id="name" value={name} onChange={(e) => setName(e.target.value)} />
                </div>
              )}
              <div>
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              <Button type="submit" className="w-full" disabled={busy}>
                {busy && <Loader2 className="size-4 animate-spin" />}
                {mode === "signin" ? "Sign in" : "Create account"}
              </Button>
            </form>

            <Button variant="secondary" className="mt-3 w-full" onClick={google}>
              Continue with Google
            </Button>

            <button
              type="button"
              className="mt-4 w-full text-sm text-muted-foreground underline-offset-4 hover:text-primary hover:underline"
              onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
            >
              {mode === "signin"
                ? "Need an account? Create one"
                : "Already registered? Sign in instead"}
            </button>
          </>
        )}

        {(noAdmin || creds) && (
          <div className="mt-6 rounded-xl border border-primary/40 bg-primary/10 p-4 text-sm">
            <p className="text-center font-semibold text-primary">Auctioneer account</p>
            {creds ? (
              <div className="mt-2 space-y-2">
                <p className="text-muted-foreground">
                  Save these auctioneer details now — the password is shown only once.
                </p>
                <div className="rounded-lg border border-border/60 bg-background/60 p-3 font-mono text-xs">
                  <p>Email: {creds.email}</p>
                  <p>Password: {creds.password}</p>
                </div>
                <p className="text-muted-foreground">
                  Sign in above with these details to open the auctioneer panel.
                </p>
              </div>
            ) : (
              <>
                <p className="mt-1 text-center text-muted-foreground">
                  No auctioneer exists yet. The website issues a separate auctioneer email and
                  password — team owners sign up with their own email.
                </p>
                <Button size="sm" className="mt-3 w-full" onClick={becomeAuctioneer}>
                  Create the auctioneer login
                </Button>
              </>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}
