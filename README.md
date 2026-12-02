<div align="center">

<img src="assets/banner.svg" alt="OrbForge — Track · Complete · Earn" width="100%">

<br>
<br>

**Track · Complete · Earn**

A desktop quest runner for Discord.<br>
It reads the session Discord already keeps on your machine, works through the quests<br>
that can be automated, and claims the rewards — with a real board, a local ledger,<br>
and nothing leaving your disk.

<br>

[![Platform](https://img.shields.io/badge/platform-Windows%2010%20%7C%2011-782CFF?style=flat-square&logo=windows11&logoColor=white)](#install)
[![Tauri](https://img.shields.io/badge/shell-Tauri%202-24C8DB?style=flat-square&logo=tauri&logoColor=white)](#stack)
[![React](https://img.shields.io/badge/UI-React%2018%20%C2%B7%20TypeScript-61DAFB?style=flat-square&logo=react&logoColor=black)](#stack)
[![Rust](https://img.shields.io/badge/backend-Rust%20%C2%B7%20Tokio-000000?style=flat-square&logo=rust&logoColor=white)](#stack)
[![SQLite](https://img.shields.io/badge/storage-SQLite-003B57?style=flat-square&logo=sqlite&logoColor=white)](#the-database)
[![License](https://img.shields.io/badge/license-MIT-34D399?style=flat-square&logo=opensourceinitiative&logoColor=white)](LICENSE)

<br>

<sub><a href="#what-it-is">Overview</a> &nbsp;·&nbsp; <a href="#interface">Interface</a> &nbsp;·&nbsp; <a href="#install">Install</a> &nbsp;·&nbsp; <a href="#features">Features</a> &nbsp;·&nbsp; <a href="#quest-types">Quest types</a> &nbsp;·&nbsp; <a href="#the-token">The token</a> &nbsp;·&nbsp; <a href="#privacy">Privacy</a> &nbsp;·&nbsp; <a href="#build-from-source">Build</a></sub>

</div>

---

> [!WARNING]
> **OrbForge is in beta.** It is used daily, but it is not finished software.
> Discord moves endpoints without warning, quest types appear and disappear, and
> a runner can stall on something it has never seen before. Keep an eye on the
> activity log the first few times, and open an issue when something breaks.

---

## What it is

OrbForge is a desktop quest runner for Discord. It reads the quest board off the
account already logged in on your machine, enrolls the quests you are eligible
for, drives progress for the ones that can be automated, and claims the rewards.

Every request it makes is recorded with its HTTP status, so the board tells you
what Discord accepted and what it refused instead of failing silently.

No sign-up. No license server. No telemetry. No account of its own.

---

## Interface

<p align="center"><sub><b>ORBFORGE IN ACTION</b></sub></p>

<p align="center">
  <a href="assets/showcase.webp">
    <img src="assets/showcase.webp" width="100%" alt="The OrbForge overview: orb total, active quests and session time above a live quest board with per-quest progress, beside the statistics panel and recent activity.">
  </a>
</p>

<p align="center">
  <sub>The Overview. Live orb total, active quests and session time across the top;<br>
  the board with per-quest progress below it; a week of activity to the right.<br>
  Every figure on this screen comes from the local ledger.</sub>
</p>

---

## Requirements

| | |
|---|---|
| **Operating system** | Windows 10 or 11, 64-bit |
| **Runtime** | WebView2. Preinstalled on Windows 11 and on current Windows 10; the installer pulls it in if it is missing. |
| **Discord** | The desktop client, installed and signed in at least once. That is what leaves a session on disk. |
| **Disk** | About 10 MB for the program, plus the local database, which grows slowly. |
| **Network** | Outbound HTTPS to `discord.com` and `cdn.discordapp.com`. |
| **Permissions** | None. Per-user install, no administrator rights, no service, no driver. |

There is no API key, no token to paste and no `.env` file. Nothing has to be
configured before the first launch.

---

## Install

1. Open **[Releases](https://github.com/AxthonyV/OrbForge/releases/latest)**.
2. Download the installer.
3. Run it.

> [!NOTE]
> The installer is not code signed, so Windows SmartScreen shows "Windows
> protected your PC" the first time. Choose **More info**, then **Run anyway**.

---

## First run

The app opens with the board empty for a moment while it scans the Discord
installations on disk, links the session it finds, and fills the board. If more
than one session is present it asks which one to use instead of guessing.

1. Let the scan finish. The status pill in the sidebar turns green and names the
   account it linked.
2. Anything the board marks as runnable can be started with **Run**, or all of it
   at once with **Run all**.
3. **Claim** collects a finished reward. With auto-claim on, that happens on its
   own as quests complete.
4. Activity and stream quests are marked **Manual**. They cannot be scripted and
   have to be completed in the Discord client.

### A worked example

Watching the clock on a video quest, start to finish:

1. The board shows the quest under **Available** with its reward and expiry.
2. Press **Run**. The card switches to **In Progress** and the runner appears in
   the sidebar with a percentage that climbs as Discord reports progress.
3. Leave it alone or switch to another page - the runner keeps going in the
   background and the tray icon carries the count.
4. At 100% the card flips to **Completed**. **Claim** sends the claim, and the
   reward lands in your Discord balance.
5. The orbs appear under **Progress** in the daily chart, and the claim is
   written to the activity log with the HTTP status Discord returned.

If the card stalls with a `429`, that is Discord rate limiting. The runner backs
off and retries on its own; the activity log records each attempt.

---

## Configuration

There is no config file and no environment variables. Settings live in the app;
the state lives in one local file:

- **Database:** `%LOCALAPPDATA%\OrbForge\orbforge.db` - quest cache, orb ledger,
  session history, activity log and your toggles. See
  [The database](#the-database).
- **Reset:** close OrbForge and delete that file. It is rebuilt on the next
  launch and the board repopulates from Discord.
- **Secrets:** none to set. The session token is read into memory and never
  written here. See [The token](#the-token).

Building it yourself instead is covered in [Build from source](#build-from-source).

---

## Features

**Board and accounts**

- Live quest board with All / In Progress / Available / Completed filters, search,
  category rails, and reward plus expiry on every card.
- Session detection on launch. The stored Discord session is scanned and linked
  automatically, so the board fills without a click.
- Account chooser. When more than one session is present the app asks which one
  to use instead of guessing; re-open it any time from `switch` in the sidebar or
  from the session panel in Settings.
- Auto-enroll. Eligible quests are enrolled as the board loads.

**Running quests**

- Two runner strategies. Video quests tick `video-progress` against the target
  second count; play quests tick `heartbeat` with the application id. Both are
  cancellable mid-flight.
- Auto-claim, per quest or in bulk, with a captcha challenge surfaced as a plain
  message rather than a raw error body.
- Human pacing. Randomised gaps between calls, a global gate so parallel runners
  never burst, and `429` honoured with the server's own `retry_after`.
- Stable device identity. One fingerprint per token, so Discord sees the same
  client every run rather than a new device each launch.
- Gateway session over WebSocket with `op 2` identify and a live heartbeat.
  Best-effort: if it will not stay up the app drops to REST and the runners keep
  working.

**History**

- Orbs, completed quests and session time land in SQLite.
- Statistics chart what was actually recorded across a 7 / 14 / 30 day window,
  bucketed at local midnight.
- Rewards claimed in the Discord client are backfilled from `claimed_at` on every
  board refresh, and the cached board seeds the ledger at startup, so the total
  covers every claim — not only the ones OrbForge made.
- Claims are idempotent. A unique index on `quest_id` means a re-claim or a
  refresh cannot double count a reward.
- Activity log with info / warning / error levels, timestamps and expandable
  detail, in its own page and its own table.

**Desktop integration**

- Tray icon, close-to-tray, a per-user startup entry under
  `HKCU\Software\Microsoft\Windows\CurrentVersion\Run`, and native completion
  toasts — all wired to real system calls rather than decorative toggles.
- 24 hand-drawn 64×64 glyphs in a single component. Every icon inherits hover,
  active and disabled states from its parent. No image requests, no icon fonts.

---

## Quest types

Discord's quest board carries four kinds. Two can be driven from outside the
client; two cannot, and OrbForge says so instead of pretending.

| Kind | How it completes | OrbForge |
|---|---|---|
| **Video** | Watching a video for a target number of seconds, reported through `video-progress`. | Automatic. Ticks until the target is met, then claims. |
| **Play** | Playing a linked application for a target number of seconds, reported through `heartbeat` with the app id. | Automatic, as long as the application is installed and launchable. |
| **Activity** | Completing an in-game task that Discord verifies through the game itself. | **Manual.** The runner reports the requirement and stops. |
| **Stream** | Streaming to a voice channel from the desktop client. | **Manual.** Only a real desktop stream counts. |

<p align="center"><sub>Quest cards for the manual kinds carry a badge and a disabled runner button, and the detail view says what the quest needs.</sub></p>

The distinction is deliberate: a quest that cannot be automated should not look
like one that can.

---

## The token

Discord's desktop client stores a session token on disk so you do not have to log
in every launch. OrbForge reads that token — it does not ask for a password, does
not open a login form, and does not run an OAuth flow.

**How it is read**

1. Locate `%APPDATA%\discord`, `\discordcanary` or `\discordptb`.
2. Read `Local State`, base64-decode `os_crypt.encrypted_key`, strip the `DPAPI`
   prefix, and unwrap it with `CryptUnprotectData`.
3. Walk `Local Storage\leveldb\*.ldb` and `*.log`, newest first, and pull the
   token out two ways: plaintext matches for older clients, and the
   `dQw4w9WgXcQ:` marker whose blob is AES-GCM decrypted with that key.
4. Verify it against `GET /users/@me` so the UI can mark a dead session before
   you pick it.

**Why it only works on your own account**

Step 2 is the whole reason. DPAPI decrypts under the Windows user that wrote the
blob, so another person's token stays unreadable even if you copy their files
onto your disk. There is no key to enter, no config file to paste into, and no
way to point the app at an account you are not already signed in to.

**How it is handled**

- The token lives in memory for the lifetime of the process.
- It is never written to the database, to a config file, or to a log. The
  activity log records the masked form only.
- It is never sent anywhere except Discord, as the `Authorization` header on the
  requests the app makes.
- Unlinking an account drops it from memory and stops any running quests first,
  so nothing keeps ticking against a session you walked away from.

---

## How it works

```
React UI  ──invoke──▶  Tauri commands  ──▶  runner tasks  ──▶  Discord REST
    ▲                        │                    │
    └──── events ────────────┴──── SQLite ◀──────┘
```

- **Frontend.** One reducer holds the whole view state. Commands are invoked
  through a thin IPC bridge; results come back as events rather than polling.
- **Command layer.** Each command is async and returns a typed result. Anything
  that can fail returns an error string the UI renders verbatim — there is no
  optimistic success path.
- **Runners.** A quest starts as its own Tokio task with a stop flag. It reports
  progress through events, honours the pacing gate, and on completion either
  claims the reward or records why it could not.
- **Storage.** SQLite behind a mutex. Every method is short and synchronous, so
  the guard never crosses an `await`.
- **Identity.** Each token gets a stable client fingerprint — user agent, build
  numbers, launch signature — generated once and reused, so the session does not
  look like a new device on every launch.

---

## The database

```
%LOCALAPPDATA%\OrbForge\orbforge.db
```

One SQLite file. It holds:

| Table | Contents |
|---|---|
| `quests` | A cache of the board: id, name, app, kind, reward, target, progress, state, expiry, enrollment instant. |
| `orbs` | One row per claimed reward. `quest_id` is uniquely indexed, which is what makes a claim idempotent. |
| `sessions` | Start, end and duration of each run of the app, used for the session-time card. |
| `events` | The activity log — level, kind, title, detail, quest id. |
| `settings` | Your toggles and tick intervals. |

What it does **not** contain: your token, your password, your email, your
messages, your guild list or your friend list.

Delete the file to reset the app to a clean state. It is recreated on next
launch and the board repopulates from Discord.

---

## Privacy

This section describes what the code actually does.

**What is read from your machine**

- The Discord session token, from the client's own Local Storage. Masked in the
  UI; never persisted.
  persisted.
- The account profile attached to that token: id, username, display name, avatar
  hash. Fetched from Discord, not scraped locally.
- The quest board for that account.
- Whether Discord is installed, and under which branch (stable / PTB / Canary).

That is the complete list. OrbForge does not read your messages, channels,
guilds, friends, billing, or any other file on disk.

**What is stored**

Only the five tables above, in one file under `%LOCALAPPDATA%\OrbForge\`. The
token is excluded by design.

**What leaves the machine**

Requests to `discord.com` carrying your own token, and image fetches from
`cdn.discordapp.com` for the account avatar. Nothing else. There is no analytics
endpoint, no crash reporter, no update check, no license validation, and no
third-party service of any kind. You can confirm this by searching the Rust
sources for `https://` — there are exactly two hosts, both Discord's.

**What is not done**

- No telemetry, anonymous or otherwise.
- No remote config, no feature flags fetched at runtime.
- No auto-updater.
- No data sold, shared, or aggregated.
- No server operated by this project. There is no backend to send anything to.

The app is a local client. Your account, your machine, your data.

---

## Settings

| Setting | What it does |
|---|---|
| Auto-enroll | Enrolls eligible quests as the board loads. |
| Auto-claim | Claims a reward as soon as its target is met. |
| Auto-run | Starts runners for eligible video and play quests on refresh. Same flag the bottom bar toggles. |
| Desktop notifications | Native toast on reward claimed and on runner failure. A blocked toast never fails the operation that triggered it. |
| Video tick interval | 3–30 s, clamped in the command layer. |
| Play tick interval | 10–120 s, clamped in the command layer. |
| Launch on startup | Writes or deletes the per-user `Run` entry. The toggle re-reads the registry on open, so it shows what Windows will really do. |
| Minimize to tray | Intercepts `CloseRequested` and hides the window. Tray menu (Show / Quit) or a left click brings it back. |

---

## Build from source

Requirements: Node 20+, a stable Rust toolchain with the MSVC target, and the
WebView2 runtime that ships with Windows 10 and 11.

```powershell
npm install
npm run tauri build
```

The installer is written to `src-tauri/target/release/bundle/nsis/`, and the
standalone executable to `src-tauri/target/release/`.

> [!NOTE]
> Build through the Tauri CLI. A bare `cargo build --release` skips the step
> that embeds the frontend into the executable, and the resulting binary has no
> interface to show.

---

## Stack

| Layer | Technology |
|---|---|
| Desktop shell | Tauri 2 |
| Interface | React 18 · TypeScript |
| Styling | Tailwind CSS |
| Icons | Custom SVG pack · Lucide |
| Backend | Rust · Tokio |
| HTTP | reqwest (rustls) |
| Gateway | tokio-tungstenite |
| Crypto | aes-gcm · Windows DPAPI |
| Storage | SQLite (rusqlite, bundled) |
| Charts | Recharts |
| Packaging | Tauri Bundler (NSIS) |

---

## Layout

```
src/                     React frontend
  components/
    brand/               the OrbForge mark
    shell/               titlebar, sidebar, hero, summary, bottom bar, account picker
    quests/              board, card, detail modal
    panels/              statistics and activity
    ui/                  button, badge, progress, segmented, switch, tooltip, notice
  pages/                 overview, quests, progress, activity, settings, about
  lib/                   ipc bridge, types, formatting
  state/                 single reducer and event subscriptions
src-tauri/
  src/
    commands.rs          Tauri command surface
    db.rs                SQLite schema and queries
    model.rs             wire types shared with the frontend
    state.rs             shared application state
    platform.rs          startup registry entry
    discord/
      token.rs           DPAPI and AES-GCM token discovery
      fingerprint.rs     client identity and headers
      api.rs             paced REST client
      quest.rs           quest object mapping
      runner.rs          video and play runners
      gateway.rs         WebSocket client
  icons/                 application icon set
assets/                  banner and showcase
```

---

## Limits, stated plainly

- **Activity quests** need the game client. The runner reports the requirement
  instead of pretending to work.
- **Stream quests** only count a real desktop stream.
- **Play quests** credit at whatever rate Discord decides. If the server stops
  crediting, the runner says so and stops rather than spinning.
- **Endpoints change.** Discord moves them; when that happens the constants in
  `fingerprint.rs` and the paths in `api.rs` need updating.
- **Orb totals are reconstructed, not fetched.** Discord exposes no verified
  orb-balance endpoint, so the ledger is built from the claims on the board. A
  reward Discord never marks `claimed` will not appear.
- **Third-party clients are not read.** Clients that keep their own session
  store — Phoenix, Sunbird — are skipped. Link the official client instead.

> [!WARNING]
> This drives your own Discord account through the desktop client's own
> endpoints. That is your call and your risk.

---

## Reporting bugs and suggestions

Issues are the right place for both:

- **[Open an issue](https://github.com/AxthonyV/OrbForge/issues/new/choose)** —
  the templates ask for what is needed to reproduce.
- **[Bug report](https://github.com/AxthonyV/OrbForge/issues/new?template=bug_report.yml)**
  — what happened, what you expected, and the activity log lines around it.
- **[Feature request](https://github.com/AxthonyV/OrbForge/issues/new?template=feature_request.yml)**
  — what you want to do and why the current build cannot.

When reporting a runner problem, the activity log entry for that quest is worth
more than a description of the symptom: it carries the HTTP status and the
server's own message. Expand the entry and paste it. Strip anything you consider
private first — the log holds quest names and status codes, not messages.

> [!CAUTION]
> Never paste a token into an issue. Nothing here needs one to debug a report,
> and a posted token is a compromised account.

---

## License

MIT. Free, open source, no paid tier, no locked features. The full text is in
[LICENSE](LICENSE).

Built and maintained by **[AxthonyV](https://github.com/AxthonyV)**.

<div align="center">
<br>
<sub>Track · Complete · Earn</sub>
</div>
