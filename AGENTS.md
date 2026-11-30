# Architecture decisions

- Completed-auction notes, summaries, and report snapshots live in `auction_reports`, so later auction resets cannot change historical PDFs.
- Lovable AI Responses calls use server-only helpers with request-local run-ID propagation, keeping credentials and prompt context off the client.
- Auctioneer, owner, and OBS live data flows through `useAuctionLive`, which patches authoritative auction events into the shared query cache and reconciles again after reconnects.

<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->
