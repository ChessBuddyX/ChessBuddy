This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

### ChessBuddy sign-in

Keep server credentials in the ignored `.env.local` file for development and in the deployment environment for production.

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI`, `JWT_SECRET` | Existing ChessBuddy account database and session signing secret |
| `RESEND_API_KEY`, `RESEND_FROM` | Resend sending key and permitted sender address |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Upstash REST endpoint and write token for signup codes |
| `GOOGLE_ID`, `GOOGLE_SECRET` | Google OAuth web client ID and secret for sign-in and signup |
| `APP_URL` | Origin for Google sign-in. Use the public HTTPS origin in production and `http://localhost:3000` locally. |

Register `http://localhost:3000/api/auth/callback/google` on the Google web client for local development. For a deployment, register its exact HTTPS origin followed by `/api/auth/callback/google`. The Google flow uses the same MongoDB user and ChessBuddy session as password sign-in. The first sign-in links a matching account or creates a player with a unique username. Google accounts using an external mailbox outside Gmail or Google Workspace must confirm that address by email on the first sign-in. Run `node --test tests/googleAuth.cjs` with `mongod` installed to test this flow with local test identities.

Email and password signup requires a six-digit code within two minutes. Each code allows five attempts, and resends have a one-minute cooldown. If Redis cannot store a new code, MongoDB stores its digest with the same limits. Existing users can sign in as before.

New Google accounts use the verified email and a username derived from the Google profile, falling back to the email handle. They have no password until the player uses **Forgot password** to set one. Linking Google to an existing account preserves its username and password.

**Forgot password** sends a six-digit code only to registered addresses. The same confirmation appears for any valid address. Codes expire after ten minutes, allow five attempts and can be resent after one minute. A successful reset ends previous sessions and keeps Google sign-in available. Run `node --test tests/accessMongo.cjs tests/googleAuth.cjs` with `mongod` on the path to test these flows using temporary data and mocked external services.

New accounts default to User. User and Member both have full player access without a trial or daily limits, including accounts with previous trial activity. Dev and Admin retain their existing staff permissions.

### Custom chess bots

Open **Play Chess → Play with custom bots** at `/play/custom`. Any signed-in player can save multiple private opponents, edit their settings and play with any of the existing clocks or no timer. Guests can play a local two-player game. Both Play Computer and custom bots require sign-in.

The custom rating slider runs from 500 to 3000. Both modes use estimated ratings. Lower-rated bots search fewer positions and consider a wider range of moves. Higher ratings give Stockfish more time and a tighter limit on how much evaluation a move may lose. Search stops at the first applicable limit on positions, time or depth. Style controls favor king attacks, piece safety, risk or trades within that range. Opening preferences choose the first move as White and a reply to 1.e4 or 1.d4 as Black.

Choose Momi, Kiri, Suzu, Orin or Renga for the bot’s portrait and greeting. Both Play Computer and custom bots base their in-game commentary on the player’s move and the resulting position. Each browser rotates the wording for each bot and situation across rematches.

Pair any character with one of ten voices or choose **Text only** to keep the expressions and dialogue without speech. Previews stream public ElevenLabs samples. For move commentary the speech endpoint replays the move from the supplied position and checks the text against the matching lines. Match dialogue uses the existing voice cache and requires `ELEVENLABS_API_KEY` for uncached lines.

After a game against a custom or standard bot, choose **Save Game** to add it to My Games. Saving or dismissing a custom result returns to Custom bots. Saved custom games remain available after removing the bot. Only saved games against standard opponents count toward mastery medals.

Run `node --test tests/customBots.cjs tests/bots.cjs tests/botVoices.cjs tests/botMastery.cjs` for the offline checks. The MongoDB suite above also tests access across roles and account isolation.

### Development server

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## Developer Console

Use Node.js 22 or newer. The console requires a signed-in account with the existing
`dev` or `admin` role in MongoDB. Signup and passkey enrollment cannot assign either
role. Both roles display the same Dev badge on the dashboard.

1. For first enrollment, run `npm run dev:enroll -- <username>` from a trusted
   terminal in the project directory with the matching `MONGODB_URI`. The code
   expires in ten minutes. Keep it private. A new code invalidates the previous one.
2. Enter the setup code and account password, then register a passkey. Confirm
   the password and use that passkey to open the console.

Local development defaults to `http://localhost:3000` (or the dev server's port).
For deployment, set `DEV_CONSOLE_ORIGIN` to the exact public HTTPS origin, e.g.
`https://chess.example.org`, with no path or trailing slash. Use separate databases
for local and deployed environments. A passkey is scoped to its registered domain.

Each grant lasts 15 minutes, belongs to one login, and replaces any earlier grant for
the account. **Lock & exit to settings** and normal sign-out revoke it. Five attempts
are allowed per five-minute window. Developer Utilities shows the last 20 access events
from a history of 100. For a lost device, a trusted database operator must verify
the owner's identity, revoke the grant and remove the existing credential, challenge
and enrollment before issuing a new code. Preserve the access history.

### Using the console

Open `/dev` after verification. **My account** edits your own persisted developer
settings. **Simulation** edits a separate practice player. Check the destination
above the panel before applying changes. The local design preview at `/test/dev`
still uses sample data. In production that URL redirects to `/dev`.

Open **Users** at `/dev/users` after verification. Exit any active simulation first.
Dev has read-only access. The server excludes Admin accounts from Dev searches,
profiles, activity and totals. Only Admin sees email addresses, can export all
matching directory rows to CSV or can change another account's role.

To change a role, open a profile, select a role and confirm **Change role**.
The change ends that account's developer grant and simulation. Leaving the staff
roles removes its passkey. New staff need to enroll through the usual setup.
Role changes and CSV exports appear in the acting admin's access history.
Role changes use MongoDB transactions and require a replica set or sharded cluster.
The first Admin must already be assigned in MongoDB.

Each visible signed-in tab reports its current app section every 30 seconds. Only the
latest section and time are stored. The directory refreshes every 15 seconds and
shows an account as online for 90 seconds after the latest update. Last seen is
unknown until the first update. Simulations and preview pages do not send updates.

The development preview at `/test/dev/users` uses sample data only. Switch **View as**
between Admin and Dev to compare the two views. Reloading resets the preview.
In production the preview URL redirects to the verified directory.

- Choose **Unlock Manager** or **Achievements**. Lock and Unlock override normal
  access. Auto removes the override. Use checkboxes to select specific rewards.
  With no selection, bulk actions apply to every item matching the current filter.
- Choose **Send notification** on an unlocked reward to replay it without a grant.
  Use **Notification Center** for scheduled deliveries, read status, history and
  resends. Unlocking a batch sends one message for newly available rewards.
  Red badges lead to Dashboard > Achievements for cards and badges, Settings >
  Buddies for companions, and Settings > Appearance for themes, chess pieces and
  chessboards. Open the collection to acknowledge its items. New labels last
  until you leave. Only Achievements shows the inbox and celebration popups.
  **Mark all as read** acknowledges delivered rewards in the selected workspace.
  **Clear all read** preserves unread and scheduled messages. Undo the latest
  deletion within five seconds. Read history expires seven days after being
  read and is removed on the next notification refresh. Cleanup keeps earned
  rewards, progress and developer audit entries intact.
  Scheduling uses local time, up to 30 days ahead. Sound can require a browser
  gesture. Each workspace holds up to 100 notifications.
- **Progression** changes the effective values. Village levels are sequential.
  An overridden level uses a separate library practice queue. Restoring earned
  progression returns to the original queue, rating, streak and bot mastery.
  The profile streak override leaves activity reports intact.
- **Save state** stores a named snapshot of the selected workspace's developer
  settings and progress. Keep up to 20 per workspace. Use **Developer Utilities**
  for a JSON export, reset or one-step undo. Snapshots do not copy game records,
  credentials or delivery history. Original achievement dates appear when
  recorded. Older village saves have no per-level dates.
- In **Account Simulation**, select the simulation workspace, choose a role and
  start. All tabs in this browser switch to a separate player ID. Use **Simulation
  tools** to make more changes, then **Exit simulation** to return to the console.
  Guest previews signed-out access. User and Member both have full player access.
  Dev previews use the same verified owner for console access.
  The simulation never changes the owner's role. On grant expiry, exit the
  simulation before re-verifying. The simulated player's records persist between
  sessions. Local preferences are separate for each simulation session.

Developer state is private on the user document. All console mutations check the
current grant and workspace revision on the write. **Refresh** the workspace if a
different tab has changed it. No migration is needed for existing accounts.

Run `node tests/developerWorkspace.cjs` for the offline workspace tests.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
