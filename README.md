<p align="center"><img src="public/logo.svg" alt="TurnAround logo" width="120" /></p>

# TurnAround

TurnAround is a local-first airline career companion for Microsoft Flight Simulator 2024. It gives a single pilot the full airline experience on one PC: a career from Cadet to widebody Captain, real airlines and route networks, type ratings, landing grades, an economy with pay and bonuses, live weather and ATC briefings, and SimBrief flight plans.

## Download for Windows

**[Download TurnAround-Setup.exe](https://github.com/Kjameson095/TurnAround/releases/latest/download/TurnAround-Setup.exe)** · [All releases](https://github.com/Kjameson095/TurnAround/releases)

1. Download `TurnAround-Setup.exe` from the latest release and run it. The installer sets up TurnAround for your user account, so you do not need Node.js, a browser or administrator rights.
2. Start TurnAround from the new Desktop or Start Menu shortcut. The app opens in its own window. No browser tab and no command prompt window are used.
3. Your career stays in `%LOCALAPPDATA%\TurnAround\data`, so you keep it when you install a new version. To remove the app, use **Settings → Apps** in Windows. Your career file is kept unless you delete it yourself.

The download links need a public GitHub repository.

### Automatic updates

- TurnAround checks GitHub Releases shortly after it starts and every 10 minutes while it is open.
- When a newer release is published, TurnAround downloads the installer in the background.
- When the download is ready, TurnAround asks you to restart. On restart, it installs the new version and keeps your career file.
- If a download fails or the new version cannot start, TurnAround stays on the current version.
- Release assets: `TurnAround-Setup.exe` (installer), `latest.yml` and `TurnAround-Setup.exe.blockmap` (update files) and `SHA256SUMS.txt`.

`TurnAround-Setup.exe` is not code-signed yet. Windows SmartScreen can show a warning on first run. Select **More info**, then **Run anyway**.

## What you can do

- **Start from zero or fast-track.** Begin as a Cadet with a $42,000 training fund and earn your ratings, or take a regional fast-start: choose a flying region and up to three regional or low-cost airlines as your top choices. You apply with your first type rating already issued. Airlines are marked with a high, medium or low acceptance rate. The first airline that accepts you hires you as a First Officer; if all decline, you keep the $7,500 joining advance and start as a free agent.
- **Choose a track.** Fly passengers or fly cargo. Cargo has its own regional and major carriers, freighter ratings and sector pay.
- **Earn type ratings.** 26 ratings cover 63 aircraft variants, from Caravan and Beechcraft feeders and the ATR 42/72, A220 and 737 to the A350-1000, 777F, 747-8F and A380. Each rating card lists the MSFS add-ons recognised for it, including PMDG, iniBuilds, BlueBird Simulations, TFDi Design, Just Flight, FlightSim Studio, Aerosoft, Carenado, BlackBox Simulations and Majestic Software, included aircraft and freeware such as the FlyByWire A32NX and A380X, Headwind A330-900, Horizon 787-9, Kuro 787-8 and Salty 747-8. Entry ratings are open to Cadets; heavier types need rank and experience.
- **Work for real airlines.** 220 airlines (58 passenger regional, 39 cargo regional, 43 low-cost, 64 passenger major and 16 cargo major) with 6,163 routes across 618 airports in North America, the Caribbean, South America, Europe, Africa, the Middle East, Asia and Oceania. Each airline has its own hubs, fleet, pay factor and real-world schedule. Airline codes use published IATA and ICAO designators where they exist. The A220 flies with JetBlue, Breeze, Delta, Air Canada, Air France and QantasLink. Cargo includes express feeder carriers such as Empire, Ameriflight, West Air, Mountain Air Cargo, CSA Air, Martinaire, Baron Aviation, Wiggins, Alpine Air Express, Key Lime Air, Air Cargo Carriers, Freight Runners Express, ASL Airlines Belgium, Everts Air Cargo and Bridges Air Cargo, flying Caravans, SkyCouriers, Beech 99/1900s, Metroliners, Shorts 360s, Saab 340Fs, E190Fs, BAe 146Fs and DC-6Fs.
- **Fly free when you do not know where to go.** The Free flight board lists all routes. Filter by airline, aircraft type and flight length, then start any route without an airline job or type rating. Free flights count toward total flight time and the logbook, with the same landing grade, debrief and MSFS telemetry checks. They do not count toward airline seniority, rank requirements, landing average, pay, XP, or offers from other airlines.
- **Choose and transfer your home base.** When you sign with an airline you rank up to three of its bases. The airline awards the highest choice your company seniority can hold. Popular bases such as JFK, LAX, LHR and CDG need more seniority; if none of your choices are open yet, the airline assigns the least popular choice as a junior base. A single-base airline always assigns its only base without a junior assignment. Company seniority grows with time at the airline, career flight hours and rank; free-flight hours do not count. You can request a base transfer later when you hold enough seniority for the target base.
- **Apply to airlines and choose a region.** Pick a flying region to limit your applications and later offers to that area. Free agents apply to up to three regional or low-cost airlines per round; declined airlines stay closed and every other open airline stays available for the next round. If you run out of airlines in your preferred region, you can include other regions and relocate. Offers and target airlines only include carriers that fly a type rating on your licence. You can change your flying region at any time in the Airline office.
- **Earn offers on performance and partner fast-track.** While you work at a regional, your performance score uses your landing average, type ratings, career flight hours and rank. High performers get better offers and legacy carrier offers sooner: a normal fast-track offer can come at Senior First Officer with 110 or 150 hours and two ratings. Strong or elite performers at a partner regional get a legacy fast-track at First Officer with 90 hours (66 for elite) and two ratings, one rank earlier than the normal path. Partners include SkyWest to Delta, United and American; Republic to American, Delta and United; Jazz to Air Canada; Loganair and Airlink to British Airways; Empire to FedEx and UPS; SwiftAir to FedEx, UPS and Atlas Air. Poor performance brings more offers from other regional carriers and smaller low-cost carriers, and top low-cost carriers screen for a minimum performance score.
- **Climb the ranks.** 8 ranks from Cadet to Senior Captain, each with flight-hour, sector, landing-average and rating requirements, plus a pay multiplier.
- **Automatic PIREP import from MSFS.** With MSFS 2024 running on Windows, TurnAround reads your aircraft over SimConnect, measures the landing and files the PIREP when you slow to taxi speed. The active sector shows the current flight status (preflight, taxi, takeoff, climb, cruise, descent, approach, rollout, taxi in or parked), distance and ETE to the destination, route progress and realism checks for landing lights, taxi lights, strobes, beacon, nav lights, taxi speed and landing gear. TurnAround tracks these checks through the whole flight and saves a realism score and per-check summary on the PIREP, shown in the debrief and logbook. It verifies the takeoff, destination runway, tracked distance and position jumps so a sector cannot be faked. Manual landing reports are not accepted. Aircraft titles are matched by word tokens, so livery text, word order and punctuation do not block a known add-on. The active-flight view has a link to report an unrecognized aircraft title.
- **Grade the landing.** TurnAround scores touchdown rate, landing speed, centerline offset, landing roll, touchdown zone and bounces into a weighted grade (A+ to F), then shows the full breakdown.
- **Earn and spend.** Sector pay depends on distance, aircraft, airline, rank and cargo bonus. Landing bonuses, signing bonuses, promotion bonuses, training costs and review fees are tracked in a ledger with running balance.
- **Brief with live weather.** Live METAR, decoded conditions, TAF, ATIS and online ATC at your departure, arrival and alternate airports, using BeyondATC, SayIntentions, VATSIM, IVAO or an automatic fallback.
- **Link SimBrief and file sectors.** Save your SimBrief Pilot ID to pull your latest OFP. On the Flight board, **File this sector in SimBrief** opens SimBrief with the sector prefilled, and the OFP is attached to the sector automatically when the origin and destination match.
- **Fly realistic arrivals.** The landing grade uses the runway used, arrival wind, headwind, crosswind and gusts. Verified flights use the touchdown wind signed in the telemetry receipt; manual flights use the briefing wind. Telemetry also checks a stable approach below 1,000 ft (gear, flaps, landing lights, bank and g-load), and every PIREP reports cabin comfort from the landing and the approach.
- **Work a roster and duty clock.** Each week offers three bid lines with flying days, one reserve day and days off. Duty and rest times come from your logbook: sectors are limited to 12 h of duty and 6 sectors per duty period, with 10 h of rest between duty periods.
- **Fly on your own timetable.** Each route has a daily timetable of four departures in local time at the origin, with arrival times and a daylight label. Pick a scheduled time or any time you like, save your preferred departure time, and reserve a flight as a reminder. You can start a reserved flight with one click from Overview, or open its briefing with the date, time and route already filled in. TurnAround shows an optional reminder before a reserved departure, in the app and, if you allow it, as a browser notification. Reservations and the roster never block a flight, so you can fly whenever it suits you. When MSFS telemetry is connected, starting a sector sets MSFS local time to your chosen departure time at the origin airport automatically, and applies it again when you load into the flight.
- **Stay current.** Keep at least 3 telemetry-verified landings in 90 days. If currency lapses, complete a recurrent line check in the Academy to fly again.
- **Cope with delays.** Sectors can start with an ATC, weather or holding delay. Legacy saved diversion PIREPs from older versions stay readable with 80% pay.
- **Earn like an airline pilot.** Sector pay adds trip per diem by airline tier, a payload bonus from your SimBrief load, and a monthly salary you can claim every 30 days while employed. Each sector gets a tail number from the company fleet, and the logbook tracks PIC, day and night time, crosswind landings and instrument approaches.

## Run from source

Requires Node.js 20.19+ or 22.12+ (tested on Node 24).

```bash
npm install
npm run dev
```

Open <http://localhost:3000>. The dev server uses Vite middleware with hot reload and serves the API on the same port.

For the production build:

```bash
npm run build
npm start
```

`npm start` serves the built `dist/` folder and the API at <http://localhost:3000>.

To open the app in its own desktop window from source (no browser):

```bash
npm run desktop
```

This builds the app, starts the local server inside Electron and opens the TurnAround window. To build the Windows installer `release/TurnAround-Setup.exe`:

```bash
npm run build:installer
```

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the local Express + Vite server on port 3000 |
| `npm run build` | Type-check and build the app into `dist/` |
| `npm start` | Serve the production build and API (`node server.mjs --prod`) |
| `npm run desktop` | Build the app and open it in the desktop window with Electron |
| `npm run build:installer` | Build the Windows installer `release/TurnAround-Setup.exe` |
| `npm run typecheck` | Run the TypeScript compiler without emitting files |
| `npm run build:payload` | (Legacy) Package the app for the old launcher |
| `npm run build:launcher` | (Legacy) Build the old single-file launcher executable |
| `npm run check:launcher` | (Legacy) Run the old launcher and auto-update checks |
| `npm run check:telemetry` | Check the runway data, flight tracker, anti-cheat rejections, one-time tokens and SimConnect manager (with simulated samples) |
| `npm run check:career-store` | Check the local career file, backups, data folder resolution and rejection of forged or edited PIREPs, totals and ledger entries |
| `npm run build:career-data` | Rebuild `server/career-data.json`, the route, fleet, airline and rank snapshot used by server career checks |
| `node scripts/build-telemetry-data.mjs [runways.csv]` | Rebuild `server/telemetry-data.json` from `src/data/airports.ts` and the OurAirports runways CSV |
| `npx tsx scripts/validate-data.ts` | Check airports, airlines, fleets, routes, ratings and telemetry runway coverage |
| `npx tsx scripts/check-engine.ts` | Exercise the career engine: offers, signing, flights, pay, grading, ledger and telemetry-verified PIREPs |

Set `PORT` or `HOST` to change the server bind address. The default is `0.0.0.0:3000`. The desktop app binds its local server to `127.0.0.1` and uses port 3000 by default. If port 3000 is busy, it uses the next free port.

## Releases and auto-updates

Pushing or merging to `main` starts [`.github/workflows/release.yml`](.github/workflows/release.yml). The workflow runs on Windows and:

1. Installs dependencies, sets the version from the release tag, builds the app and runs the data, telemetry, career engine and career file checks.
2. Builds the Windows installer with electron-builder and writes `latest.yml` for automatic updates.
3. Writes `SHA256SUMS.txt` for the installer and update files.
4. Creates a draft release tagged `v1.0.<workflow run number>`, uploads `TurnAround-Setup.exe`, `latest.yml`, `TurnAround-Setup.exe.blockmap` and `SHA256SUMS.txt`, then publishes it as the latest release.

A release only becomes latest after all assets are uploaded. Manual runs from other branches are skipped, so only `main` can publish. No manual version bump is needed for each push; the release tag, installer version and app version come from the workflow run number. If the workflow fails, the previous release stays latest.

To ship a fix or feature, push to `main`. Installed copies download and install the new release from inside the app.

## Automatic PIREP import (MSFS telemetry)

TurnAround connects to a local Microsoft Flight Simulator 2020 or 2024 over SimConnect with `node-simconnect`. No SDK, add-on or extra app is needed.

1. Start MSFS on Windows and load a flight on the ground at your departure airport.
2. Start a sector in TurnAround. The local server arms a tracking session for that sector automatically. If you chose a departure date and time, TurnAround converts it from local time at the origin airport to UTC and sets the MSFS simulator time when the sector starts (or as soon as SimConnect connects). TurnAround reads the simulator UTC clock back to confirm the new time, and shows the result in the active-flight view. Changing the time in MSFS later is allowed; TurnAround only sets it once at sector start and on tracking restart.
3. Fly the route. TurnAround reads position, altitude, airspeed, ground speed, vertical speed, heading, ground contact, ambient wind, pitch, track, G-load, weight, flap handle, slew state, simulation rate and the aircraft title every simulator frame. The top bar shows when MSFS is connected or not connected. When the aircraft title matches a known add-on, the active-flight view names the recognised type rating and marks it as freeware, payware or included.
4. After touchdown, slow to taxi speed (30 kt or less). TurnAround measures the landing and files the PIREP and grade by itself. The Debrief opens with an **MSFS telemetry verified** badge.

What is checked before a PIREP is imported:

- Takeoff from the sector origin. The aircraft must be on the ground near the departure airport after arming, then lift off.
- Touchdown on a runway at the sector destination. The touchdown point is matched to the runway threshold, centerline and true heading; the landing is scored from the runway end used for landing.
- Tracked path distance against the direct origin-to-destination distance. Teleports and position jumps are rejected.
- A landing rollout is measured from touchdown until taxi speed. Short bounces are counted as bounces; a real go-around discards that landing attempt and keeps tracking.

The landing detector is adapted from the MIT-licensed Butter landing monitor (abaza738/butter). A landing arms after 5 seconds continuously airborne and at least 50 ft AGL. Each contact gets its own touchdown rate, peak G and body vertical acceleration over a 1.0 s window, attitude, speed, wind components and runway position. Touchdown rate comes from `PLANE TOUCHDOWN NORMAL VELOCITY` only when the latched value is fresh against a 0.5 s lookback; otherwise the steepest sink in that lookback is used and the source is recorded as `vs`. Bounces are re-contacts after 0.4–10 s airborne (up to 8 contacts), and the scored touchdown rate is the worst contact. Touch-and-go or a go-around discards the landing attempt. Rollout ends below `min(30 kt, half the first contact ground speed)`. Centreline offset and touchdown zone use the runway end and its displaced threshold from the runway data. Ambient wind is signed at the touchdown contact, not at the end of rollout. Slew mode and position jumps fail verification. A simulator clock change in flight resets the landing detector and re-arms it from the current frame; a clock change during landing rollout fails that landing. Below 1,000 ft AGL the tracker also checks gear, flaps, landing lights, bank angle, g-load and spoilers to mark the approach stable or unstable. A dropped SimConnect link resumes tracking without a false jump failure (recorded as `linkLosses` on the verification).

Manual landing reports are not accepted. Every new PIREP, for a career sector or a free flight, needs verified MSFS telemetry. A failed verification shows the reason and a **Restart tracking** button. Saved unverified or legacy manual PIREPs from older versions stay readable and keep their old rules. Free flights use the same verified telemetry and still add total flight time only. In free flight, you pick any airline route and an aircraft from that airline's fleet that matches the route cargo type and range. The scheduled block time and cruise altitude follow the chosen aircraft. Time acceleration is allowed: the tracker records the highest simulator rate in flight, signs it in the receipt, and cuts up to 5 landing points. The flight stays verified and still counts toward your landing average and hours. The logbook shows hours flown beside scheduled block hours for each flight and in the totals.

Telemetry verification is enforced by the local TurnAround server on your PC. When a tracked flight finishes, the server issues a one-time filing token that expires after 30 minutes. The browser exchanges that token, the tracked flight ID, route and measured landing metrics for a signed verification receipt. The server rejects any verified PIREP without a valid receipt, and any verified PIREP with edited metrics, route or log ID, or with a reused receipt. It also recomputes landing grade, pay, XP, pilot totals and ledger entries from the landing metrics, route data, rank history and ledger, and rejects edits to those fields even when several linked values are changed together. This covers verified PIREPs and legacy saved PIREPs (including old unverified manual PIREPs with base sector pay only and capped XP, and legacy pre-telemetry PIREPs with full pay and XP). New manual PIREPs are blocked in the app, for career sectors and free flights. For a verified PIREP, the server takes the arrival wind from the signed telemetry receipt and grades with that wind. It rejects a verified PIREP if the landing wind does not match the receipt, if the wind is not signed, or if the landing context was removed to avoid the wind penalty. For a manual PIREP, the wind is not verified: the server recomputes the wind penalty from the saved runway and wind. The server also recomputes approach-stability penalties from the signed telemetry approach data, cabin comfort, tail numbers, per diem, payload bonuses, diversion pay (80%), monthly salary entries and recurrent training entries. It checks the shape of reservations, saved roster bids and planned local departure times. Planned departure times are planning data only: they set the logbook day/night split, but they never affect pay or block a flight. Diversions exist only as legacy saved PIREPs now; new flights must land at the sector destination with verified telemetry. Unverified manual flights never earn landing bonuses or count toward landing average and rank landing requirements. This makes verified PIREPs tamper-resistant against editing browser saves; it is not a cloud anti-cheat for a determined user who controls the PC and its signing key.

Runway threshold geometry in `server/telemetry-data.json` comes from OurAirports runway data (public domain) matched to TurnAround airports. Five airports with legacy or incomplete OurAirports runway records are handled: SPJC uses SPIM, FLKK uses FLLS, and runways without coordinates at FALE, SBRF and SBSV are placed using the airport reference point, published heading and length.

## Integrations

Open **Integrations** in the app to choose the default weather source, link SimBrief, check MSFS telemetry and test each connection. Keys are stored in this browser and sent only to your local TurnAround server. They are never written to the career file, backup or repository.

### Weather sources

| Source | What it provides | Setup |
| --- | --- | --- |
| Auto | Tries BeyondATC, then SayIntentions, VATSIM, IVAO and finally the Aviation Weather Center | Default |
| BeyondATC | Local ACARS METAR and ATIS | Run BeyondATC on this PC with CPDLC/ACARS enabled. Default local endpoint: `127.0.0.1:57698` |
| SayIntentions | SAPI weather, ATIS and active runway | Add your SayIntentions pilot API key and SAPI developer key in Integrations. If the SayIntentions client is running locally on `127.0.0.1:43117`, the server can also read its key from the local flight feed |
| VATSIM | Public METAR feed, online ATIS and controller positions | No key needed |
| IVAO | Public network feed and online ATIS, plus direct METAR/TAF with a key | No key needed for the network feed. Add a free IVAO API key in Integrations for direct airport METAR and TAF |
| Aviation Weather Center | Public METAR/TAF fallback used by Auto | No key needed |

Each sector briefing lets you switch source tabs. The briefing chooses the arrival weather snapshot and conditions from the selected source and stores them on the PIREP.

### SimBrief

1. Find your Pilot ID in your SimBrief account settings.
2. Open **Integrations → SimBrief**, enter the numeric Pilot ID and select **Save & test**.
3. TurnAround fetches your latest OFP through the public SimBrief API with the client name `TurnAround`.
4. On the Flight board, select a sector and choose **File this sector in SimBrief**. SimBrief opens in your browser with the airline, flight number, aircraft type, airports, UTC departure date and time, block time, alternate and cruise altitude filled in.
5. Sign in to SimBrief if asked and select **Generate Flight**. TurnAround refreshes the OFP when you return to the app; if the new plan is not shown yet, use the refresh icon in the SimBrief card.
6. When a route on the Flight board matches the OFP origin and destination, the briefing marks the OFP as matched and saves it with the sector.

## Data and privacy

- TurnAround has no accounts, analytics telemetry or cloud database. The MSFS telemetry connection is local to your PC.
- Your career, logbook, ledger and active sector are saved in a local file, `career.json`, in the TurnAround data folder. The previous save is kept as `career.backup.json`. The app window keeps a copy in `localStorage` under `turnaround.career.v1` as a cache; the local file is the source of truth.
- **Download career backup** in Integrations exports a portable JSON file with your career, saved preferences and the local telemetry signing key. The key lets verified PIREPs still validate after you restore the backup on a new PC. Keep the backup private and do not share it. **Restore from backup** on the new PC validates the file on the local server, installs its signing key and replaces the current career after you confirm. API keys are not included in backups.
- The data folder is `%LOCALAPPDATA%\TurnAround\data` on Windows (or `TURNAROUND_HOME\data` when the install folder is changed), `~/Library/Application Support/TurnAround/data` on macOS and `~/.local/share/TurnAround/data` on Linux. Set `TURNAROUND_DATA_DIR` to use a different folder.
- The local server writes `career.json`, its backup and the telemetry signing key `telemetry-secret.key` in the data folder. It also proxies weather, network and SimBrief requests and holds the current MSFS telemetry tracking session in memory. API keys stay in the browser and are never written to the career file or backup.
- Settings and keys use `localStorage` in the app window under `turnaround.settings.v1`.
- The Windows installer puts the app in `%LOCALAPPDATA%\Programs\TurnAround` and adds Desktop and Start Menu shortcuts. The app writes its log to `%APPDATA%\TurnAround\main.log` and keeps career data in `%LOCALAPPDATA%\TurnAround\data`. It contacts GitHub to check for and download updates. It does not collect or send career data.
- A PIREP form that is not filed yet is kept in browser `sessionStorage` under `turnaround.pirepDraft.<sector start time>`. It survives an automatic reload after an update and is removed when the PIREP is filed or the sector is aborted.
- **Reset career** removes the local career file, its backup, the browser cache, logbook and ledger, but keeps your integrations and API keys.

## Project layout

```
.github/workflows/
  release.yml           Build, test and publish GitHub Releases on push to main
desktop/
  main.cjs              Desktop window, local server host and auto-update
launcher/
  main.mjs              Legacy launcher, installer and auto-updater (no longer released)
  version.mjs           Legacy launcher version (no longer used for releases)
server.mjs              Express server, API routes and static/Vite serving
server/
  weather.mjs           Weather source adapters, Auto order and network data
  metar.mjs             METAR/TAF parsing helpers
  networks.mjs          VATSIM and IVAO network feeds
  simbrief.mjs          SimBrief OFP fetch and normalisation
  telemetry.mjs         SimConnect connection manager, periodic aircraft data polling, simulator time setting and one-time token claims
  flight-tracker.mjs    Flight tracking state machine, runway matching and verification
  receipts.mjs          Server-signed verification receipts and the persisted telemetry signing key
  career-store.mjs      Local career file, backup, validation and data folder resolution
  career-rules.mjs      Server pay, XP, landing grade, totals and ledger checks
  career-data.json      Fleet, airline, rank and route snapshot for server career checks (generated)
  telemetry-data.json   Runway threshold geometry for all 618 airports (generated)
src/
  App.tsx               App shell, routing, local career file sync, SimBrief and update reload state
  views/                Onboarding, Overview, FlightBoard, ActiveFlightView,
                        CareerView, TrainingView, LogbookView, FinancesView,
                        IntegrationsView
  components/           Shared UI and WeatherPanel
  lib/                  Career engine, aviation maths, roster builder, storage, API client, weather helpers
  data/                 Fleet, ranks, airports, airlines and route networks
  styles/               Base, shell, operations, active flight and module styles
scripts/
  build-launcher.mjs    (Legacy) Bundle the old single-file launcher executable
  package-payload.mjs   (Legacy) Package the server, web build and production dependencies for the old launcher
  check-launcher.mjs    (Legacy) End-to-end checks for the old launcher
  check-telemetry.mjs   Runway geometry, flight tracker, one-time token, receipt and anti-cheat checks with simulated samples
  check-career-store.mjs  Career file, backup, data folder and forged or edited PIREP checks
  build-career-data.ts   Build server/career-data.json from the app fleet, airline, rank and route data
  build-telemetry-data.mjs  Build server/telemetry-data.json from OurAirports runways
  write-checksums.mjs   Write SHA256SUMS.txt for release assets
  write-launcher-manifest.mjs  (Legacy) Write launcher.json for the old launcher
  validate-data.ts      Data checks
  check-engine.ts       Career engine checks
public/
  logo.svg              TurnAround logo (vector source for the app and icons)
  favicon.svg           Copy of logo.svg for old direct favicon links
  turnaround.ico        App, installer and window icon (16, 24, 32, 48, 64, 128 and 256 px PNG frames)
  apple-touch-icon.png  180 px home-screen icon on a white background
  airlines/             Airline logos named by ICAO code (for example dal.png, baw.png);
                        cargo arms with the same ICAO code share the parent logo
```

To regenerate the raster icons after a logo change, render `public/logo.svg` on a transparent background at 16, 24, 32, 48, 64, 128 and 256 px and pack those PNGs into `public/turnaround.ico`. Render it at 180 px on white for `public/apple-touch-icon.png`.

Airline logos in `public/airlines` for the original carriers come from the FlightAware logo set supplied for this project. The added regional carriers use simple generated placeholder marks. All marks remain trademarks of their respective airlines and are used only to identify the carriers in the app.

## Notes and limits

- TurnAround is a career simulation, not a navigation or dispatch tool. Airline, airport and route data is based on real-world operations but is simplified for gameplay.
- Automatic PIREP import needs MSFS 2020/2024 on the same Windows PC as TurnAround. On other systems, or when MSFS is closed, a PIREP cannot be filed; manual landing reports are not accepted.
- The SimConnect integration is tested here with simulated samples and a mocked SimConnect handle only; it has not been run against a live MSFS installation in this environment. The bank, g-load, flaps, spoilers, gear and landing-light reads use the same simulated tests.
- Roster lines, duty limits, delays, currency and salaries are career simulation rules. Delays and rosters do not block a flight except through the duty and currency checks.
- BeyondATC, SayIntentions and the direct IVAO METAR/TAF API need their local apps or keys to return live data. Without them, the briefing shows a clear message and Auto falls back to the next available source.
- Demo career data is generated in the browser and uses the same engine as a normal career.
- Your career is saved in the local TurnAround data folder, not in the browser address. It stays available if port 3000 is busy and the app uses another port.
- The Windows installer and app are unsigned, so SmartScreen can warn on first run. Automatic updates only install releases published by the Release workflow.
- App updates keep your career. The installer does not remove your career file when you uninstall the app; delete `%LOCALAPPDATA%\TurnAround` yourself if you want a full reset.
