# Branded auction reports and saved notes

## What will change
- Add a completed-auction report record in Lovable Cloud so auctioneer notes and generated summaries remain available after refresh.
- Update the Report tab to load the selected completed auction, save notes explicitly, generate the AI summary from saved context, and keep the edited summary.
- Add clear save status and disable summary generation until notes are saved.
- Redesign the PDF with a polished KGPL cover page, tournament details, team logo grid, branded headers and footers, then the roster, purse, player-price, and transaction sections.
- Improve mobile auctioneer use with larger, evenly sized bid-increment buttons, a sticky current-increment display, and a single full-width report download action with visible preparation status.

## Technical details
- Create an `auction_reports` table keyed to an auction completion timestamp, with admin-only read/write policies and explicit authenticated/service grants.
- Use authenticated server functions for report loading, note saving, AI generation, and summary saving.
- Keep the AI call on the server using `openai/gpt-6-astra` through the Responses API with required reasoning, storage, streaming, and run-correlation options.
- Render uploaded team logos into the PDF when available, with safe text initials when an image cannot be embedded.
- Preserve the existing live auction, bidding, owner permissions, and results behavior.

## Validation
- Verify the migration and current app build.
- Test note save/reload, AI generation, and PDF download from the auctioneer Report tab.
- Check auction controls and report flow at desktop and mobile widths.
