/**
 * English source strings for the app shell, settings page and common labels.
 * Placeholders use {name} syntax and must stay unchanged in every translation.
 */
export const en = {
  // Common labels
  'common.appTagline': 'Airline career companion',
  'common.closeDialog': 'Close dialog',
  'common.dismissNotification': 'Dismiss notification',
  'common.landingGrade': 'Landing grade {grade}, {overall} out of 100',
  'common.retry': 'Retry',
  'common.loading': 'Loading…',
  'common.save': 'Save',
  'common.cancel': 'Cancel',
  'common.close': 'Close',
  'common.remove': 'Remove',
  'common.show': 'Show',
  'common.hide': 'Hide',
  'common.live': 'LIVE',

  // Main navigation and shell
  'nav.sidebar': 'Sidebar',
  'nav.mainNavigation': 'Main navigation',
  'nav.openNavigation': 'Open navigation',
  'nav.closeNavigation': 'Close navigation',
  'nav.group.flightOps': 'Flight operations',
  'nav.group.career': 'Pilot career',
  'nav.overview': 'Overview',
  'nav.flights': 'Flight board',
  'nav.freeflight': 'Free flight',
  'nav.active': 'Active sector',
  'nav.logbook': 'Logbook',
  'nav.career': 'Airline office',
  'nav.training': 'Academy',
  'nav.finances': 'Finances',
  'nav.integrations': 'Integrations',
  'nav.debrief': 'Debrief',
  'nav.openAirlineOffice': 'Open Airline office',
  'nav.employedBy': 'Employed by',
  'nav.status': 'Status',
  'nav.freeAgent': 'Free agent',
  'nav.baseLabel': 'Base {code}',
  'nav.trackCargo': 'Cargo track',
  'nav.trackPassenger': 'Passenger track',
  'nav.offerBadgeOne': '1 offer ready to sign',
  'nav.offerBadgeMany': '{count} offers ready to sign',
  'nav.localFile': 'Local file',
  'nav.localFileTitle': 'Career, logbook and ledger are saved in a local file on this PC.',
  'nav.utcClockLabel': 'Current time in UTC',
  'nav.returnToActive': 'Return to your active sector',
  'nav.activeChip': 'Active: {origin} → {destination}',
  'nav.msfsStatus': 'MSFS status: {status}',
  'nav.chip.simbriefSyncing': 'SimBrief syncing',
  'nav.chip.simbriefLinked': 'SimBrief linked',
  'nav.chip.simbriefIssue': 'SimBrief issue',
  'nav.chip.simbriefConnect': 'Connect SimBrief',
  'nav.chip.msfsChecking': 'MSFS checking',
  'nav.chip.msfsConnected': 'MSFS connected',
  'nav.chip.msfsConnectedSim': 'MSFS connected · {sim}',
  'nav.chip.msfsNotConnected': 'MSFS not connected',
  'nav.chip.msfsConnecting': 'MSFS connecting',
  'nav.msfsTitleConnected': 'Connected to {sim}. Open Integrations.',
  'nav.msfsTitleConnectedAircraft': 'Connected to {sim} · {aircraft}. Open Integrations.',
  'nav.msfsTitleUnsupported': 'MSFS telemetry is available only on Windows, where Microsoft Flight Simulator runs.',
  'nav.msfsTitleStart': 'Start MSFS 2024 to connect telemetry. Open Integrations.',
  'nav.simbriefChipTitle': 'SimBrief linked · latest OFP {origin} → {destination}',
  'nav.openIntegrations': 'Open Integrations',
  'nav.reminderKicker': 'Flight reminder · {date}',
  'nav.reminderDeparts': '{flightNo} · {origin} → {destination} departs in {minutes} min',
  'nav.reminderDetail': 'Departs {time} local ({city}). This is only a plan; start whenever you like.',
  'nav.startSector': 'Start sector',
  'nav.openBriefing': 'Open briefing',
  'nav.dismissReminder': 'Dismiss flight reminder',
  'nav.loadingCareer': 'Loading your career file…',
  'nav.crumbAgent': 'Free agent · TurnAround',

  // Settings page: header and preferences
  'settings.kicker': 'Integrations · Connections',
  'settings.title': 'Integrations',
  'settings.subtitle':
    'Plug in SimBrief, choose how live weather is fetched for briefings, and connect SayIntentions, BeyondATC, VATSIM or IVAO. Everything runs on this PC.',
  'settings.prefs.eyebrow': 'Preferences',
  'settings.prefs.title': 'Currency and language',
  'settings.prefs.subtitle':
    'Choose how TurnAround shows money, numbers and dates, and which language the app uses. Your career is always saved in US dollars, so other currencies show a converted amount.',
  'settings.prefs.currency': 'Currency',
  'settings.prefs.currencyHint': 'Approximate conversion from USD. Balance, pay, costs and rank rules do not change.',
  'settings.prefs.locale': 'Language & region',
  'settings.prefs.localeHint': 'Sets the app language, money, numbers and dates.',
  'settings.prefs.currencySet': 'Currency set to {label}.',
  'settings.prefs.localeSet': 'Language and region set to {label}.',

  // Settings page: default weather source
  'settings.weather.title': 'Default weather source for flight briefings',
  'settings.weather.desc':
    'Every briefing lets you switch sources. This setting picks the source that is selected when you open a sector.',
  'settings.weather.currently': 'Currently: {label}. {hint}',
  'settings.weather.selectLabel': 'Default weather source',
  'settings.weather.set': 'Default weather source set to {label}.',
  'settings.weather.recommendedSuffix': ' (recommended)',
  'weather.source.auto': 'Auto',
  'weather.source.auto.hint':
    'Tries BeyondATC, then SayIntentions, VATSIM, IVAO and finally the Aviation Weather Center.',
  'weather.source.sayintentions.hint':
    'Uses your SayIntentions pilot API key and SAPI developer key, or the local SayIntentions flight feed.',
  'weather.source.beyondatc.hint':
    'Reads METAR and ATIS from the BeyondATC ACARS service running on this PC (port 57698).',
  'weather.source.vatsim.hint': 'Public VATSIM METAR feed, plus live VATSIM ATIS and controller positions.',
  'weather.source.ivao.hint':
    'IVAO public network feed and online ATIS. Add an IVAO API key in Integrations for direct METAR and TAF at any airport.',

  // Settings page: SimBrief
  'settings.simbrief.eyebrow': 'Flight planning',
  'settings.simbrief.desc':
    'Enter your SimBrief Pilot ID. TurnAround fetches your latest OFP and attaches it to a sector when its origin and destination match.',
  'settings.simbrief.syncing': 'Syncing',
  'settings.simbrief.connected': 'Connected',
  'settings.simbrief.notSynced': 'Not synced',
  'settings.simbrief.notLinked': 'Not linked',
  'settings.simbrief.fieldLabel': 'SimBrief Pilot ID',
  'settings.simbrief.numbersOnly': 'Numbers only',
  'settings.simbrief.placeholder': 'e.g. 123456',
  'settings.simbrief.saveTest': 'Save & test',
  'settings.simbrief.unlink': 'Unlink',
  'settings.simbrief.connect': 'Connect',
  'settings.simbrief.hintLead': 'Find your Pilot ID in your',
  'settings.simbrief.accountSettings': 'SimBrief account settings',
  'settings.simbrief.hintAfter':
    '. TurnAround reads your OFP through the public SimBrief API with the client name TurnAround. To file a sector, select it on the Flight board and use File this sector in SimBrief.',
  'settings.simbrief.linkFailed': 'SimBrief link failed.',
  'settings.simbrief.ofpFailed': 'Could not refresh your OFP.',
  'settings.simbrief.latestOfp': 'Latest OFP',
  'settings.simbrief.refreshOfp': 'Refresh SimBrief OFP',
  'settings.simbrief.flight': 'Flight',
  'settings.simbrief.aircraft': 'Aircraft',
  'settings.simbrief.blockTime': 'Block time',
  'settings.simbrief.generated': 'Generated',
  'settings.simbrief.route': 'Route',
  'settings.simbrief.noRoute': 'No route string in this OFP.',
  'settings.simbrief.fetched': 'Fetched {ago}',
  'settings.simbrief.ofpPdf': 'OFP PDF',
  'settings.simbrief.openSimbrief': 'Open SimBrief',
  'settings.simbrief.loadingOfp': 'Loading SimBrief OFP',
  'settings.simbrief.emptyTitle': 'No SimBrief plan linked',
  'settings.simbrief.emptyText':
    'Generate a flight plan in SimBrief with this Pilot ID, or file a selected sector from the Flight board. Your latest OFP will appear on the Overview, on the Flight board and inside your active sector.',
  'settings.simbrief.invalidId': 'A SimBrief Pilot ID is a number with 1 to 7 digits.',
  'settings.simbrief.toastRefreshed': 'SimBrief refreshed.',
  'settings.simbrief.toastConnected': 'SimBrief connected. Latest OFP loaded.',
  'settings.simbrief.toastRemoved': 'SimBrief link removed.',
  'settings.simbrief.loadFailed': 'Could not load your SimBrief flight plan.',

  // Settings page: MSFS telemetry
  'settings.msfs.title': 'MSFS telemetry',
  'settings.msfs.sub': 'Automatic PIREP import from Microsoft Flight Simulator 2024',
  'settings.msfs.tagConnected': 'Connected',
  'settings.msfs.tagWindowsOnly': 'Windows only',
  'settings.msfs.tagWaiting': 'Waiting for MSFS',
  'settings.msfs.desc':
    'TurnAround connects to MSFS over SimConnect on this PC. Start a sector, fly it from your departure airport, and TurnAround reads your landing directly from the aircraft, grades it and files the PIREP when you slow to taxi speed. No SDK, add-on or manual entry is needed.',
  'settings.msfs.status': 'Status',
  'settings.msfs.connectedTo': 'Connected to {sim}',
  'settings.msfs.waitingFor': 'Waiting for MSFS',
  'settings.msfs.notSupported': 'Not supported on this PC',
  'settings.msfs.unreachable': 'Telemetry server unreachable',
  'settings.msfs.tracking': 'Tracking',
  'settings.msfs.noSector': 'No sector armed',
  'settings.msfs.lastSample': 'Last sample',
  'settings.msfs.sessionWaiting': 'waiting for takeoff',
  'settings.msfs.sessionAirborne': 'in flight',
  'settings.msfs.sessionRollout': 'rollout',
  'settings.msfs.sessionComplete': 'PIREP ready',
  'settings.msfs.sessionFailed': 'verification failed',
  'settings.msfs.feature1':
    'Reads every simulator frame over SimConnect, including G-load, pitch, track and ground contact',
  'settings.msfs.feature2':
    'Verifies takeoff at the departure airport, touchdown on a destination runway, tracked distance and position jumps',
  'settings.msfs.feature3':
    'Measures every landing contact, scores the worst touchdown rate and files the PIREP automatically',
  'settings.msfs.feature4': 'Requires MSFS telemetry for every PIREP; manual landing reports are not accepted',

  // Settings page: shared connection test labels
  'settings.test.testing': 'Testing connection…',
  'settings.test.failed': 'Connection test failed.',
  'settings.keyInput.showLabel': 'Show {label}',
  'settings.keyInput.hideLabel': 'Hide {label}',
  'settings.testConnection': 'Test connection',

  // Settings page: VATSIM
  'settings.vatsim.sub': 'Live METAR, ATIS and controller positions',
  'settings.vatsim.tag': 'Public · no key',
  'settings.vatsim.desc':
    'VATSIM’s public weather and network feeds need no account. TurnAround reads live METARs, online ATIS and every controller position at your departure and arrival airports.',
  'settings.vatsim.feature1': 'METAR reports for any airport',
  'settings.vatsim.feature2': 'Online ATIS text and information code',
  'settings.vatsim.feature3': 'Live VATSIM controllers with frequencies',
  'settings.vatsim.testOffline': 'The VATSIM network feed did not respond. Try again shortly.',
  'settings.vatsim.testOk':
    'VATSIM connected. EGLL METAR loaded. {pilots} pilots and {controllers} controllers are online right now.',
  'settings.vatsim.testWarn':
    'VATSIM network is reachable ({pilots} pilots online), but the METAR feed did not return EGLL. {note}',

  // Settings page: IVAO
  'settings.ivao.sub': 'Network ATC, online ATIS and direct METAR/TAF',
  'settings.ivao.tag': 'Optional API key',
  'settings.ivao.desc':
    'The IVAO public feed gives live controllers, pilots and online ATIS without a key, and TurnAround can pull a METAR from an online ATIS. For direct IVAO METAR and TAF at any airport, add your free IVAO API key.',
  'settings.ivao.keyLabel': 'IVAO API key',
  'settings.ivao.placeholder': 'Paste your IVAO API key',
  'settings.ivao.keyHint': 'Stored in this browser only. Used by your local server for IVAO weather requests.',
  'settings.ivao.saveTest': 'Save key & test',
  'settings.ivao.removeKey': 'Remove key',
  'settings.ivao.getKey': 'Get a free key',
  'settings.ivao.keyRemoved': 'IVAO API key removed.',
  'settings.ivao.testOffline': 'The IVAO public feed did not respond. Try again shortly.',
  'settings.ivao.testOkKey': 'IVAO connected. EGLL weather loaded with your API key. {pilots} pilots are online.',
  'settings.ivao.testOkAtis': 'IVAO connected. EGLL weather loaded from live online ATIS. {pilots} pilots are online.',
  'settings.ivao.testWarnDirect': 'IVAO public feed is online ({pilots} pilots), but direct weather failed. {note}',
  'settings.ivao.testWarnNoAtis':
    'IVAO public feed is online ({pilots} pilots). EGLL has no online ATIS right now, so no METAR came back. Save an IVAO API key for direct airport METAR and TAF coverage.',

  // Settings page: SayIntentions
  'settings.si.sub': 'SAPI weather, ATIS and active runway',
  'settings.si.tag': 'API key + developer key',
  'settings.si.desc':
    'SayIntentions weather comes from its SAPI service and needs two keys: your SayIntentions pilot API key and a SAPI developer key. If the SayIntentions client is running on this PC, TurnAround can also read the API key from its local flight feed.',
  'settings.si.apiKey': 'SayIntentions API key',
  'settings.si.apiPlaceholder': 'Pilot API key',
  'settings.si.devKey': 'SAPI developer key',
  'settings.si.helpSummary': 'Where do I find these keys?',
  'settings.si.helpBefore':
    'Your pilot API key is in your SayIntentions account or portal. The SAPI developer key is issued by SayIntentions for API access and is sent in the',
  'settings.si.helpAfter':
    'header. Both keys stay in this browser and are sent only to your local TurnAround server when you request weather.',
  'settings.si.saveKeys': 'Save keys & test',
  'settings.si.removeKeys': 'Remove keys',
  'settings.si.docs': 'SayIntentions API docs',
  'settings.si.keysRemoved': 'SayIntentions keys removed.',
  'settings.si.testOk': 'SayIntentions connected. EGLL weather loaded through the SAPI weather service.',
  'settings.si.testFail': 'SayIntentions did not return weather for EGLL.',

  // Settings page: BeyondATC
  'settings.batc.sub': 'Local ACARS weather and ATIS from this PC',
  'settings.batc.tag': 'Local · no keys',
  'settings.batc.desc':
    'BeyondATC exposes a local weather service while it runs. TurnAround calls it on your own computer — no keys and no cloud account. When BeyondATC is closed, Auto moves on to the next available source.',
  'settings.batc.endpoints': 'Local endpoints',
  'settings.batc.feature1': 'Start BeyondATC on the same PC as TurnAround',
  'settings.batc.feature2': 'Enable its local ACARS / CPDLC weather service',
  'settings.batc.feature3': 'Select BeyondATC in a briefing, or leave weather on Auto',
  'settings.batc.testLocal': 'Test local connection',
  'settings.batc.testOkNoAtis': 'BeyondATC local ACARS connected. EGLL weather loaded from this PC.',
  'settings.batc.testOkAtis': 'BeyondATC local ACARS connected. EGLL weather and ATIS loaded from this PC.',
  'settings.batc.testWarn':
    'BeyondATC did not answer on its local weather port. Start BeyondATC with the local ACARS/CPDLC service enabled on this PC, then test again.',

  // Settings page: data and privacy
  'settings.data.eyebrow': 'Data & privacy',
  'settings.data.title': 'Your career stays on this PC',
  'settings.data.desc':
    'TurnAround has no account system and no cloud database. Your career, logbook and ledger are saved in a local file on this PC, with a browser copy kept as a cache. To move to a new PC, download a career backup and restore it there. The backup includes your career and the local telemetry signing key, so verified PIREPs still validate after import. Keep the backup private and do not share it. API keys stay in this browser and are never included.',
  'settings.data.item1': 'Career, logbook, ledger and active sector: saved in a local file on this PC',
  'settings.data.item2': 'Career backup: JSON file with your progress and telemetry signing key',
  'settings.data.item3': 'SimBrief, weather and network API keys: kept in this browser, never in a backup',
  'settings.data.item4': 'Resetting your career keeps Integrations and API keys',
  'settings.data.download': 'Download career backup',
  'settings.data.preparing': 'Preparing backup…',
  'settings.data.restoreFrom': 'Restore from backup',
  'settings.data.reset': 'Reset career',
  'settings.data.chooseFile': 'Choose a career backup file',
  'settings.data.note': 'Backup file: JSON · telemetry key included · API keys excluded',
  'settings.data.tooLarge': 'That file is too large to be a TurnAround backup.',
  'settings.data.readFailed': 'Could not read that backup file.',
  'settings.data.backupDownloaded': 'Backup downloaded: {filename}',
  'settings.data.exportFailed': 'Could not export your career.',
  'settings.data.restored': 'Career restored from {filename}.',
  'settings.data.restoreFailed': 'Could not restore the backup.',
  'settings.data.resetToast': 'Career reset. Your integrations and API keys stay saved.',

  // Settings page: restore backup modal
  'settings.import.kicker': 'Restore backup',
  'settings.import.title': 'Replace your career with this backup?',
  'settings.import.keep': 'Keep current career',
  'settings.import.restore': 'Restore career',
  'settings.import.restoring': 'Restoring…',
  'settings.import.summary': '{name} · {hours} h · {sectors} sectors · {pireps} PIREPs',
  'settings.import.exported': 'Exported {date} · {filename}',
  'settings.import.dateUnknown': 'date unknown',
  'settings.import.infoReplace':
    'This replaces your current career on this PC, including the local career file. Your API keys stay saved.',
  'settings.import.infoKeyPresent':
    'The backup includes its telemetry signing key, so verified PIREPs keep working on this PC.',
  'settings.import.infoKeyMissing':
    'This backup has no telemetry signing key. Verified PIREPs in it cannot be checked unless the current PC already has its key.',

  // Settings page: reset career modal
  'settings.reset.kicker': 'Danger zone',
  'settings.reset.title': 'Reset your career?',
  'settings.reset.keep': 'Keep my career',
  'settings.reset.body':
    'This permanently deletes your pilot profile, {sectors} career sectors, {pireps} PIREPs, ledger and {tail} from this PC, including the local career file. You will return to the setup screen.',
  'settings.reset.activeSector': 'active sector',
  'settings.reset.savedProgress': 'saved progress',
  'settings.reset.info': 'Integrations stay saved: your SimBrief Pilot ID, weather default and API keys are kept.',
} as const;

export type TranslationKey = keyof typeof en;
export type Catalog = Record<TranslationKey, string>;
