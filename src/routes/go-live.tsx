import { createFileRoute, Link } from "@tanstack/react-router";
import { createContext, useContext, useEffect, useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  Eye,
  Info,
  KeyRound,
  Mic,
  MonitorPlay,
  Radio,
  SlidersHorizontal,
  Volume2,
} from "lucide-react";
import { toast } from "sonner";
import { SiteHeader } from "@/components/auction/SiteHeader";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

export const Route = createFileRoute("/go-live")({
  head: () => ({
    meta: [
      { title: "Go Live on YouTube — KGPL Auction Broadcast Guide" },
      {
        name: "description",
        content:
          "Step-by-step guide to putting the KGPL auction overlay into OBS and streaming it live to YouTube: stream key, browser source, sound cues and resolutions.",
      },
      { property: "og:title", content: "KGPL Auction — Go Live on YouTube" },
      {
        property: "og:description",
        content:
          "Set up OBS, add the KGPL auction overlay as a browser source, and go live on YouTube.",
      },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: GoLivePage,
});

const RESOLUTIONS = [
  { label: "1920 × 1080 (1080p)", use: "Recommended for YouTube. Card sits on the right, game fills the rest.", upload: "6,000 Kbps" },
  { label: "1280 × 720 (720p)", use: "Smoother on slow internet. Card still readable on phones.", upload: "4,500 Kbps" },
  { label: "2560 × 1440 (1440p)", use: "Sharp desktop streams. The card scales up automatically.", upload: "9,000 Kbps" },
  { label: "1080 × 1920 (vertical)", use: "Shorts / phone viewers. The card fills the width.", upload: "6,000 Kbps" },
];

function GoLivePage() {
  const [origin, setOrigin] = useState("");
  const checklist = useChecklist();

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const overlayUrl = `${origin}/overlay`;
  const soundUrl = `${origin}/overlay?sound=on`;

  function copy(text: string, label: string) {
    if (!text) return;
    const done = () => toast.success(`${label} copied`);
    const fallback = () => {
      const ta = window.document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.top = "-1000px";
      window.document.body.appendChild(ta);
      ta.select();
      try {
        window.document.execCommand("copy");
        done();
      } catch {
        toast.error("Copy failed — select the link and copy it manually.");
      }
      window.document.body.removeChild(ta);
    };
    navigator.clipboard
      ?.writeText(text)
      .then(done)
      .catch(fallback)
      ?? fallback();
  }

  return (
    <div className="stadium-bg min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-4xl px-4 py-8">
        <header className="mb-8">
          <p className="text-xs tracking-[0.3em] text-primary">BROADCAST GUIDE</p>
          <h1 className="mt-2 text-4xl sm:text-5xl">Go live on YouTube</h1>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            Six steps to put the auction on your YouTube channel: the players, bids, team
            logos, countdown and SOLD calls all appear on stream and update themselves —
            you never touch them while bidding runs.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button asChild>
              <a href="https://www.youtube.com/studio" target="_blank" rel="noreferrer">
                <KeyRound className="size-4" /> Open YouTube Studio
              </a>
            </Button>
            <Button variant="secondary" asChild>
              <a href="https://obsproject.com/download" target="_blank" rel="noreferrer">
                <MonitorPlay className="size-4" /> Download OBS
              </a>
            </Button>
            <Button variant="secondary" asChild>
              <Link to="/overlay">
                <Eye className="size-4" /> Preview overlay
              </Link>
            </Button>
          </div>
        </header>

        {/* ---------- Overlay links ---------- */}
        <section className="glass rounded-2xl p-5">
          <h2 className="display text-2xl">Your two overlay links</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            These are what OBS loads. Copy the one you want — the second one adds sound cues.
          </p>
          <div className="mt-4 space-y-3">
            <LinkRow
              label="Clean overlay (no sound)"
              value={overlayUrl}
              onCopy={() => copy(overlayUrl, "Overlay link")}
            />
            <LinkRow
              label="Overlay with bid / SOLD / UNSOLD sounds"
              value={soundUrl}
              onCopy={() => copy(soundUrl, "Overlay link with sound")}
            />
          </div>
          <p className="mt-4 flex items-start gap-2 text-xs text-muted-foreground">
            <Info className="mt-0.5 size-4 shrink-0 text-primary" />
            Use the published site address (the one your viewers already know). The editor
            preview address needs a login, so OBS would only show a sign-in page.
          </p>
        </section>

        {/* ---------- Steps ---------- */}
        <div className="mt-8 space-y-5">
          <Step
            n={1}
            title="Get your YouTube stream key"
            icon={<KeyRound className="size-5" />}
          >
            <ol className="list-decimal space-y-2 pl-5">
              <li>
                Go to{" "}
                <a
                  className="text-primary underline underline-offset-4"
                  href="https://www.youtube.com/studio"
                  target="_blank"
                  rel="noreferrer"
                >
                  youtube.com/studio
                </a>{" "}
                and click <b>Create → Go live</b> (or <b>Go live</b> in the left menu).
              </li>
              <li>Type the stream title, e.g. “KGPL Player Auction — Live”, and pick your audience.</li>
              <li>
                In the <b>Stream</b> tab you'll see <b>Stream key</b>. Click it to reveal, then
                copy it.
              </li>
              <li>
                Keep that key secret — anyone holding it can broadcast to your channel.
              </li>
            </ol>
            <Note>
              New channels can take up to 24 hours before YouTube allows live streaming. If
              “Go live” is greyed out, that's YouTube's waiting period, not this site.
            </Note>
          </Step>

          <Step
            n={2}
            title="Tell OBS where to send the video"
            icon={<Radio className="size-5" />}
          >
            <ol className="list-decimal space-y-2 pl-5">
              <li>Open OBS → <b>Settings → Stream</b>.</li>
              <li>
                Set <b>Service</b> to <b>YouTube</b> (or YouTube - Custom RTMP if you use a
                separate streaming service).
              </li>
              <li>
                Paste the stream key, press <b>Apply</b> then <b>OK</b>.
              </li>
            </ol>
          </Step>

          <Step
            n={3}
            title="Set the picture size"
            icon={<SlidersHorizontal className="size-5" />}
          >
            <ol className="list-decimal space-y-2 pl-5">
              <li>
                <b>Settings → Video</b>: Base (Canvas) Resolution and Output (Scaled)
                Resolution both <b>1920×1080</b>, Common FPS Values <b>60</b> (30 is fine if
                your PC struggles).
              </li>
              <li>
                <b>Settings → Output → Streaming</b>: keep the encoder on hardware if
                available, video bitrate around <b>6000 Kbps</b> for 1080p.
              </li>
              <li>Press <b>Apply</b>.</li>
            </ol>
          </Step>

          <Step
            n={4}
            title="Add the game or camera first"
            icon={<MonitorPlay className="size-5" />}
          >
            <ol className="list-decimal space-y-2 pl-5">
              <li>
                Under <b>Sources</b>, click <b>+</b> and add <b>Game Capture</b> (for the
                match), <b>Display Capture</b> (whole screen) or <b>Video Capture Device</b>{" "}
                (your camera).
              </li>
              <li>Drag the corners to fill the canvas — this is your background layer.</li>
            </ol>
            <Note>
              Add the auction overlay <b>after</b> this so it sits on top. Source order in the
              list = what viewers see: top of the list is front-most.
            </Note>
          </Step>

          <Step n={5} title="Add the KGPL overlay" icon={<Eye className="size-5" />}>
            <ol className="list-decimal space-y-2 pl-5">
              <li>
                In <b>Sources</b> click <b>+</b> → <b>Browser</b> → <b>New creation</b>, name
                it <b>KGPL Overlay</b>, press OK.
              </li>
              <li>
                In the <b>URL</b> box paste the overlay link you copied above (clean, or with{" "}
                <code className="rounded bg-secondary px-1">?sound=on</code>).
              </li>
              <li>
                Set <b>Width 1920</b> and <b>Height 1080</b>. Leave <b>Custom CSS</b> empty.
              </li>
              <li>
                Tick <b>Control audio via OBS</b> if you chose the sound link, so the bid and
                SOLD chimes reach your stream.
              </li>
              <li>
                <b>Untick</b> <b>Shutdown source when not visible</b> — that keeps the auction
                data fresh when you switch scenes.
              </li>
              <li>Press <b>OK</b>, then drag the card into place (hold <b>Alt</b> while
                dragging an edge to crop the empty transparent space around it).
              </li>
            </ol>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" onClick={() => copy(overlayUrl, "Overlay link")}>
                <Copy className="size-4" /> Copy overlay link
              </Button>
              <Button size="sm" variant="secondary" onClick={() => copy(soundUrl, "Overlay link with sound")}>
                <Volume2 className="size-4" /> Copy link with sound
              </Button>
              <Button size="sm" variant="secondary" asChild>
                <a href={soundUrl || "/overlay?sound=on"} target="_blank" rel="noreferrer">
                  <ExternalLink className="size-4" /> Open it in a tab
                </a>
              </Button>
            </div>
          </Step>

          <Step n={6} title="Test, then go live" icon={<Radio className="size-5" />}>
            <ol className="list-decimal space-y-2 pl-5">
              <li>
                Press <b>Start Recording</b> in OBS and run a few test bids from the
                auctioneer panel. Watch the recording back: the bid amount should pop, the
                leading team logo should swap in, the timer should flash red under 5 seconds.
              </li>
              <li>
                Happy? Press <b>Start Streaming</b>. In YouTube Studio the preview appears —
                click <b>Go live</b>.
              </li>
              <li>
                When the auction ends press <b>Stop Streaming</b>, then <b>End stream</b> in
                YouTube Studio so the recording is saved to your channel.
              </li>
            </ol>
            <Note>
              Easiest rehearsal: set the stream visibility to <b>Private</b> or{" "}
              <b>Unlisted</b> first, run a full mock auction, then switch to Public for the
              real one.
            </Note>
          </Step>
        </div>

        {/* ---------- What viewers see ---------- */}
        <section className="glass mt-8 rounded-2xl p-5">
          <h2 className="display text-2xl">What the overlay shows on its own</h2>
          <ul className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
            <Bullet>Player photo, name, role, category and base price</Bullet>
            <Bullet>Current bid in gold, popping on every new bid</Bullet>
            <Bullet>Leading team's logo and name, sliding in on a take-over</Bullet>
            <Bullet>Countdown seconds, flashing red for the last five</Bullet>
            <Bullet>“Bidding open”, “Sold · team · price”, “Unsold” or “Bidding closed”</Bullet>
            <Bullet>Round badge — Round 1 or the re-auction round number</Bullet>
            <Bullet>Full-screen SOLD hammer and UNSOLD animations</Bullet>
            <Bullet>“AUCTION PAUSED” banner while you hold the room</Bullet>
          </ul>
          <p className="mt-4 text-sm text-muted-foreground">
            Nothing needs clicking in OBS during the auction — it reads live data and redraws
            itself the moment you call a bid, a SOLD or an UNSOLD.
          </p>
        </section>

        {/* ---------- Resolutions ---------- */}
        <section className="glass mt-6 rounded-2xl p-5">
          <h2 className="display text-2xl">Resolutions that work</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-muted-foreground">
                <tr className="border-b border-border">
                  <th className="py-2 pr-4">Canvas</th>
                  <th className="py-2 pr-4">Best for</th>
                  <th className="py-2">Upload speed</th>
                </tr>
              </thead>
              <tbody>
                {RESOLUTIONS.map((r) => (
                  <tr key={r.label} className="border-b border-border/60">
                    <td className="py-2 pr-4 font-semibold text-primary">{r.label}</td>
                    <td className="py-2 pr-4 text-muted-foreground">{r.use}</td>
                    <td className="py-2">{r.upload}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            The card scales itself — you don't need separate links for phone and desktop
            viewers.
          </p>
        </section>

        {/* ---------- Sound ---------- */}
        <section className="glass mt-6 rounded-2xl p-5">
          <h2 className="display text-2xl flex items-center gap-2">
            <Mic className="size-5 text-primary" /> Sound cues
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Sounds only play on the <code className="rounded bg-secondary px-1">?sound=on</code>{" "}
            link. On that link a <b>Sound settings</b> button sits in the bottom-right corner
            of the overlay: switch New bid, SOLD and UNSOLD on or off individually, press{" "}
            <b>Test</b> to hear each one, and drag the volume slider. Those choices are saved
            on the computer running OBS.
          </p>
          <Note>
            In OBS, right-click the overlay source in the list → <b>Advanced Audio Properties</b>{" "}
            → set it to <b>Monitor and Output</b> so you hear the chimes in your headphones too.
          </Note>
        </section>

        {/* ---------- Troubleshooting ---------- */}
        <section className="mt-8">
          <h2 className="display mb-3 text-2xl">If something looks wrong</h2>
          <Accordion type="single" collapsible className="space-y-2">
            <Faq
              id="black"
              q="The overlay shows a black or grey box behind the card"
            >
              Open the browser source's properties and press <b>Refresh cache of current
              page</b>, then OK. If it stays, the page is fine but your canvas is showing
              nothing behind it — add a background source under the overlay.
            </Faq>
            <Faq id="nodata" q="The card says “Waiting for player” or never updates">
              Check the URL has no stray spaces, and that <b>Shutdown source when not
              visible</b> is unticked. Then confirm the auctioneer has actually started the
              auction and opened bidding — the overlay only mirrors what the panel does.
            </Faq>
            <Faq id="silent" q="No bid / SOLD / UNSOLD sounds">
              Three things must line up: the URL ends in <code className="rounded bg-secondary px-1">?sound=on</code>,
              the browser source has <b>Control audio via OBS</b> ticked, and the volume in
              the overlay's own Sound settings isn't at zero. Browsers also block sound until
              the page is interacted with — open the link in a normal browser tab once and
              press a <b>Test</b> button there.
            </Faq>
            <Faq id="small" q="The card is too big, too small or cut off">
              Select the overlay source, hold <b>Alt</b> and drag an edge to crop the
              transparent margin, then drag the corners to size the card. At 1440p and 4K it
              grows automatically.
            </Faq>
            <Faq id="scenes" q="I use several scenes — does the overlay follow me?">
              Add the browser source once, then in each scene click <b>Sources → + → Add</b>{" "}
              <b>Existing → KGPL Overlay</b>. That reuses the same source, so it stays in sync
              instead of loading a second copy.
            </Faq>
            <Faq id="key" q="YouTube says the stream key is wrong">
              Paste it again from YouTube Studio (keys change when you regenerate), and make
              sure the Service is <b>YouTube</b>, not “Custom”.
            </Faq>
            <Faq id="health" q="How do I check my YouTube stream health while live?">
              In YouTube Studio open your live stream and look at the <b>Stream health</b>{" "}
              indicator near the preview. Green means YouTube is receiving a steady signal;
              yellow or red means data is arriving too slowly or unevenly. Click it for
              details — YouTube tells you if your bitrate is too low, too high, or unstable.
              Also watch the <b>Stream status</b> bar at the bottom of OBS: it shows your
              live bitrate, CPU usage and dropped frames in real time.
            </Faq>
            <Faq id="bitrate" q="The bitrate keeps dropping or YouTube says it's too low">
              Your upload speed is the limit — run a speed test and keep the OBS bitrate
              under about 70% of your measured upload. For 1080p use 6,000 Kbps, for 720p
              use 4,500 Kbps (Settings → Output → Streaming). If your internet is shared or
              unstable, drop to 720p rather than fighting for 1080p. In YouTube Studio's
              stream health panel, “Excellent” connection means the bitrate is holding
              steady.
            </Faq>
            <Faq id="dropped" q="OBS shows dropped frames">
              Dropped frames mean your internet can't keep up, not your PC. The counter sits
              in the OBS status bar (bottom right). Fixes in order: lower the bitrate by
              1,000–2,000 Kbps, switch from Wi-Fi to a wired cable, close other uploads
              (cloud backups, other streams), and if it continues, drop the output
              resolution to 720p. A few dropped frames at stream start is normal — worry
              only if the number keeps climbing.
            </Faq>
            <Faq id="lag" q="The stream lags or stutters but no frames are dropped">
              That's your PC struggling to encode, not the network. Check the CPU number in
              the OBS status bar — if it's near max, lower the FPS from 60 to 30 (Settings →
              Video), switch the encoder to hardware (NVENC/AMF/QuickSync) in Settings →
              Output, and close heavy apps like extra browser tabs.
            </Faq>
          </Accordion>
        </section>

        {/* ---------- Checklist ---------- */}
        <ChecklistContext.Provider value={checklist}>
        <section className="glass mt-8 rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="display text-2xl">Before you press Go live</h2>
            <ChecklistProgress />
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Tick each item as you finish it — your progress is saved on this device.
          </p>
          <ul className="mt-3 space-y-2 text-sm">
            <Checkline id="overlay-pasted">Overlay link pasted into a Browser source at 1920 × 1080</Checkline>
            <Checkline id="shutdown-unticked">“Shutdown source when not visible” unticked</Checkline>
            <Checkline id="background-source">Game or camera source sitting under the overlay in the list</Checkline>
            <Checkline id="test-recording">Test recording watched back — bid, logo, timer and SOLD all moved</Checkline>
            <Checkline id="sound-checked">Sound link used (if you want cues) and volume checked</Checkline>
            <Checkline id="panel-open">Auctioneer panel open in a second monitor or laptop</Checkline>
            <Checkline id="visibility-set">Stream visibility set — Public, Unlisted or Private</Checkline>
          </ul>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button asChild>
              <Link to="/admin">
                <Radio className="size-4" /> Open auctioneer panel
              </Link>
            </Button>
            <Button variant="secondary" asChild>
              <Link to="/live">
                <Eye className="size-4" /> Public live page
              </Link>
            </Button>
          </div>
        </section>
        </ChecklistContext.Provider>
      </main>
    </div>
  );
}

function LinkRow({
  label,
  value,
  onCopy,
}: {
  label: string;
  value: string;
  onCopy: () => void;
}) {
  const [done, setDone] = useState(false);
  return (
    <div className="rounded-xl border border-border bg-secondary/40 p-3">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <div className="mt-1 flex items-center gap-2">
        <code className="min-w-0 flex-1 truncate text-sm text-foreground">{value || "…"}</code>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            onCopy();
            setDone(true);
            setTimeout(() => setDone(false), 1500);
          }}
        >
          {done ? <Check className="size-4 text-sold" /> : <Copy className="size-4" />}
          Copy
        </Button>
      </div>
    </div>
  );
}

function Step({
  n,
  title,
  icon,
  children,
}: {
  n: number;
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <article className="glass rounded-2xl p-5">
      <div className="flex items-center gap-3">
        <span className="display flex size-9 shrink-0 items-center justify-center rounded-full border border-primary/60 bg-primary/15 text-lg text-primary">
          {n}
        </span>
        <h2 className="display flex items-center gap-2 text-2xl">
          <span className="text-primary">{icon}</span>
          {title}
        </h2>
      </div>
      <div className="mt-3 text-sm leading-relaxed">{children}</div>
    </article>
  );
}

function Note({ children }: { children: React.ReactNode }) {
  return (
    <p className="mt-3 flex items-start gap-2 rounded-lg border border-primary/35 bg-primary/10 p-3 text-xs text-muted-foreground">
      <Info className="mt-0.5 size-4 shrink-0 text-primary" />
      {children}
    </p>
  );
}

function Bullet({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2">
      <Check className="mt-0.5 size-4 shrink-0 text-primary" />
      {children}
    </li>
  );
}

const CHECKLIST_KEY = "kgpl-golive-checklist";

function useChecklist() {
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  useEffect(() => {
    try {
      setChecked(JSON.parse(window.localStorage.getItem(CHECKLIST_KEY) ?? "{}"));
    } catch {
      /* ignore */
    }
  }, []);
  const toggle = (id: string) =>
    setChecked((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        window.localStorage.setItem(CHECKLIST_KEY, JSON.stringify(next));
      } catch {
        /* private mode */
      }
      return next;
    });
  return { checked, toggle };
}

const CHECKLIST_IDS = [
  "overlay-pasted",
  "shutdown-unticked",
  "background-source",
  "test-recording",
  "sound-checked",
  "panel-open",
  "visibility-set",
];

const ChecklistContext = createContext<ReturnType<typeof useChecklist> | null>(null);

function ChecklistProgress() {
  const ctx = useContext(ChecklistContext);
  if (!ctx) return null;
  const done = CHECKLIST_IDS.filter((id) => ctx.checked[id]).length;
  return (
    <span className="rounded-full border border-primary/50 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
      {done} / {CHECKLIST_IDS.length} done
    </span>
  );
}

function Checkline({ id, children }: { id: string; children: React.ReactNode }) {
  const ctx = useContext(ChecklistContext);
  const done = !!ctx?.checked[id];
  return (
    <li>
      <button
        type="button"
        onClick={() => ctx?.toggle(id)}
        aria-pressed={done}
        className="flex w-full items-start gap-2 rounded-lg p-1.5 text-left transition-colors hover:bg-secondary/60"
      >
        <span
          className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded border transition-colors ${
            done ? "border-sold bg-sold/20" : "border-primary/50 bg-primary/10"
          }`}
        >
          {done && <Check className="size-3.5 text-sold" />}
        </span>
        <span className={done ? "text-muted-foreground line-through" : ""}>{children}</span>
      </button>
    </li>
  );
}

function Faq({ id, q, children }: { id: string; q: string; children: React.ReactNode }) {
  return (
    <AccordionItem
      value={id}
      className="glass rounded-xl border-border px-4 data-[state=open]:border-primary/50"
    >
      <AccordionTrigger className="text-left text-base hover:text-primary">{q}</AccordionTrigger>
      <AccordionContent className="text-sm text-muted-foreground">{children}</AccordionContent>
    </AccordionItem>
  );
}
