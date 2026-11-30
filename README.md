# Kannada Auction Hub

PROJECT: KANNADA GAMERS PREMIER LEAGUE – IPL-STYLE LIVE AUCTION WEBSITE

Build a professional, modern, fully functional cricket player auction website inspired by the IPL auction experience. The platform will allow an administrator to conduct a live auction, team owners to bid on players, and viewers to watch the auction in real time.

The website should look like a professional sports auction platform, with a premium dark theme, live bidding animations, player cards, team budgets, and complete admin control.

1. USER ROLES

Create three different user roles:

ADMIN / AUCTIONEER

The admin has complete control over the auction.

- Secure admin login.

- Create and manage tournaments.

- Add, edit, and delete teams.

- Add and manage player profiles.

- Set player base prices.

- Start, pause, resume, and end the auction.

- Select the next player for auction.

- Open bidding for a player.

- Accept bids from team owners.

- Mark a player as SOLD.

- Mark a player as UNSOLD.

- Re-auction unsold players.

- Undo the last auction result with confirmation.

- Change the current player manually.

- Control the bidding timer.

- Increase or decrease the bid increment.

- Add or remove team owners.

- Enable or disable individual team bidding.

- View all transactions and auction history.

- Export auction results to CSV or Excel.

- Reset the auction only after a confirmation prompt.

TEAM OWNER

Each owner should have a private team dashboard.

- Secure login.

- View team name, logo, and owner profile.

- View available purse/budget.

- View total players purchased.

- View remaining squad slots.

- View purchased players.

- View current live player on auction.

- Place bids in real time.

- See the highest current bid.

- See all competing teams' bids.

- Receive a notification when their bid is accepted or outbid.

- Prevent bidding if the team does not have sufficient budget.

- Prevent bidding if squad limits or player-category limits are reached.

- View complete purchase history.

PUBLIC VIEWER

Create a public live auction page that anyone can watch.

- No login required.

- Display the current player.

- Show player photo, name, category, statistics, and base price.

- Display the current highest bid and bidding team.

- Display the live bidding timer.

- Show all participating teams and their remaining purse.

- Display SOLD and UNSOLD animations.

- Show recent auction activity.

- Include a responsive layout for mobile, tablet, and desktop.

- Add a shareable public auction URL.

2. ADMIN AUCTION CONTROL PANEL

Create a powerful auctioneer dashboard with the following controls:

Current Player Panel

- Player photo.

- Player name.

- Player ID.

- Player category.

- Base price.

- Current highest bid.

- Highest bidding team.

- Bid increment.

- Countdown timer.

Auction Controls

- START AUCTION.

- OPEN BIDDING.

- PAUSE BIDDING.

- RESUME BIDDING.

- SOLD.

- UNSOLD.

- RE-AUCTION.

- NEXT PLAYER.

- PREVIOUS PLAYER.

- UNDO LAST RESULT.

When the admin clicks SOLD:

1. Stop the bidding timer.

2. Confirm the winning team.

3. Deduct the final bid amount from the team's purse.

4. Add the player to the team's squad.

5. Save the auction transaction.

6. Broadcast the SOLD status to every connected user.

7. Automatically prepare the next player.

When the admin clicks UNSOLD:

1. Stop the bidding timer.

2. Mark the player as UNSOLD.

3. Save the result.

4. Broadcast the result to all viewers.

5. Allow the admin to re-auction the player later.

Important: Only the admin can finalize SOLD or UNSOLD. Team owners must never be able to finalize an auction result.

3. LIVE BIDDING SYSTEM

Implement a real-time bidding system.

- Multiple owners can bid simultaneously.

- Every bid must be validated on the server.

- The highest valid bid becomes the current bid.

- Bid increments should be configurable.

- Display the bidding team name and logo.

- Use a countdown timer that the admin can control.

- Automatically extend the timer when a valid bid is placed near the end, if enabled by the admin.

- Reject bids from teams with insufficient purse.

- Reject bids below the minimum required amount.

- Prevent duplicate or invalid bids.

- Prevent bidding after the admin pauses or closes bidding.

- Show live bid updates without page refresh.

- Maintain a complete, immutable bid history.

- Handle simultaneous bids safely using server-side validation and transactions.

Use WebSockets, Socket.IO, Supabase Realtime, or another reliable real-time technology.

4. TEAM AND PURSE MANAGEMENT

Create a team management system.

Each team must have:

- Team name.

- Team logo.

- Owner name.

- Team color.

- Initial purse.

- Remaining purse.

- Maximum squad size.

- Minimum squad size.

- Players purchased.

- Total amount spent.

- Number of players remaining to purchase.

Example teams:

- Karunadu Army

- Karunadu Challengers

- Mysuru Warriors

- Hampi Titans

- Vijayanagara Kings

- Kannada Strikers

Allow the admin to add, edit, remove, or disable teams.

The system must calculate the remaining purse automatically after every confirmed SOLD transaction.

5. PLAYER MANAGEMENT

Create a player database with:

- Player ID.

- Full name.

- Profile photo.

- Player category.

- Base price.

- Role.

- Batting style.

- Bowling style.

- Previous performance statistics.

- Player status: AVAILABLE, IN AUCTION, SOLD, or UNSOLD.

- Auction order.

Player categories may include:

- Rusher

- Sniper

- Assaulter

- Support

- IGL

- All-rounder

Make the player categories configurable so the admin can change them according to the tournament.

Provide CSV import and export for players.

6. WEBSITE DESIGN

Use a premium, professional sports-auction interface.

Visual style

- Dark navy and black background.

- Gold, white, and red accent colors.

- Modern glassmorphism cards.

- Smooth transitions and professional animations.

- Large player profile cards.

- Live bidding effects.

- Premium sports typography.

- Clear SOLD and UNSOLD indicators.

- Team logos and player images.

- Responsive design for mobile and desktop.

Main live auction layout

Left section: Current player profile and statistics.

Center section: Live bidding panel, current bid, highest bidder, and countdown timer.

Right section: All teams, remaining purse, and live squad count.

Bottom section: Recent sold players, unsold players, and auction activity.

Create a professional homepage with:

- Tournament logo.

- Tournament name.

- LIVE AUCTION button.

- Upcoming auction information.

- Participating teams.

- Auction statistics.

- Login buttons for Admin and Team Owners.

7. AUCTION RESULTS AND HISTORY

Create an auction results page with:

- All sold players.

- All unsold players.

- Winning team.

- Final bid amount.

- Player base price.

- Auction timestamp.

- Total players sold.

- Total amount spent.

- Highest-priced player.

- Team-wise purchase summary.

- Search, filter, and sorting options.

Add a downloadable auction report.

8. AUTHENTICATION AND SECURITY

- Secure login for admin and team owners.

- Role-based access control.

- Password hashing.

- Protected admin routes.

- Server-side bid validation.

- Prevent unauthorized price changes.

- Prevent client-side manipulation of team purses.

- Audit logs for admin actions.

- Secure database rules.

- Validate every transaction on the server.

9. DATABASE STRUCTURE

Use a reliable backend such as Supabase, Firebase, or Node.js with PostgreSQL.

Create tables or collections for:

- Users.

- Admins.

- Teams.

- Players.

- Tournaments.

- Bids.

- Auction sessions.

- Auction results.

- Team squads.

- Notifications.

- Audit logs.

Ensure all users see synchronized auction data in real time.

10. EXTRA FEATURES

Add the following professional features:

- Full-screen auction mode.

- Optional auctioneer microphone and live commentary area.

- Team owner bidding sound effects.

- SOLD hammer animation.

- UNSOLD animation.

- Player search.

- Team search.

- Auction pause overlay.

- Live auction statistics.

- Automatic player queue.

- Admin dashboard with charts.

- Dark/light mode.

- Mobile-friendly owner dashboard.

- Public display mode for YouTube livestreams.

- OBS-friendly browser source layout.

- Shareable tournament link.

- Export complete auction data.

11. IMPORTANT FUNCTIONAL REQUIREMENTS

- This must be a real working application, not a static design or prototype.

- All buttons and controls must function correctly.

- Use real database persistence.

- Use real-time synchronization for bids and auction status.

- The admin must have absolute control over SOLD, UNSOLD, and RE-AUCTION.

- Team owners must only be able to place bids.

- Never deduct money when a bid is placed; deduct the amount only when the admin confirms SOLD.

- Ensure the purse cannot become negative.

- Ensure a player cannot be sold to multiple teams.

- Handle multiple simultaneous bids safely.

- Include proper error messages, loading states, and confirmation dialogs.

- Add sample teams and players for testing.

- Provide clear instructions for setting up the database, admin account, and deployment.

FINAL GOAL

Deliver a complete, professional, IPL-style live cricket auction platform that can be used to conduct a real tournament auction. The admin should control the entire auction from one dashboard, team owners should bid from their own devices, and viewers should watch the auction live with synchronized updates.

Build the frontend, backend, database, authentication, real-time bidding system, and deployment-ready application. Ensure the platform is reliable, responsive, secure, and visually impressive.
make sure this website can be used by both mobile and windows

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://kannada-bid-arena.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/a39beab2-9092-4590-b906-2984363357f8).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
