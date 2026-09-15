import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import { registerMyTeam } from "@/lib/auction.functions";
import { fileToSquareDataUrl } from "@/lib/image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function TeamRegistration({
  defaultEmail,
  defaultName,
  onDone,
}: {
  defaultEmail: string | null;
  defaultName?: string | null;
  onDone: () => void;
}) {
  const register = useServerFn(registerMyTeam);
  const fileRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [shortName, setShortName] = useState("");
  const [ownerName, setOwnerName] = useState(defaultName ?? "");
  const [email, setEmail] = useState(defaultEmail ?? "");
  const [color, setColor] = useState("#c9a227");
  const [logo, setLogo] = useState<string>("");
  const [busy, setBusy] = useState(false);

  async function pickLogo(file: File | undefined) {
    if (!file) return;
    try {
      setLogo(await fileToSquareDataUrl(file));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not use that photo");
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await register({
        data: {
          name,
          short_name: shortName,
          owner_name: ownerName,
          owner_email: email,
          logo_url: logo || undefined,
          color,
        },
      });
      toast.success("Team submitted — waiting for the auctioneer to approve it");
      onDone();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not register your team");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="glass mx-auto max-w-xl rounded-2xl p-6">
      <p className="text-xs tracking-[0.3em] text-primary">TEAM OWNER SIGN-UP</p>
      <h1 className="mt-1 text-2xl">Join the auction with your team</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Add your team logo, team name and your email. The auctioneer approves your team and sets
        your purse, then you can start bidding.
      </p>

      <div className="mt-5 flex items-center gap-4">
        <span
          className="display flex size-20 items-center justify-center overflow-hidden rounded-2xl text-background"
          style={{ backgroundColor: color }}
        >
          {logo ? (
            <img src={logo} alt="Team logo preview" className="size-full object-cover" />
          ) : (
            (shortName || name.slice(0, 3) || "TEAM").toUpperCase()
          )}
        </span>
        <div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => pickLogo(e.target.files?.[0])}
          />
          <Button type="button" variant="secondary" onClick={() => fileRef.current?.click()}>
            <Upload className="size-4" /> Upload team logo
          </Button>
          <p className="mt-1 text-xs text-muted-foreground">Square photo works best.</p>
        </div>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Label htmlFor="tname">Team name</Label>
          <Input id="tname" required value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="tshort">Short code</Label>
          <Input
            id="tshort"
            maxLength={4}
            placeholder="KAR"
            value={shortName}
            onChange={(e) => setShortName(e.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="tcolor">Team colour</Label>
          <Input
            id="tcolor"
            type="color"
            className="h-10 p-1"
            value={color}
            onChange={(e) => setColor(e.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="oname">Your name</Label>
          <Input id="oname" required value={ownerName} onChange={(e) => setOwnerName(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="oemail">Your email</Label>
          <Input
            id="oemail"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
      </div>

      <Button type="submit" className="mt-5 w-full" disabled={busy}>
        {busy && <Loader2 className="size-4 animate-spin" />}
        Submit team for approval
      </Button>
    </form>
  );
}
