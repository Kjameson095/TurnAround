import type { Catalog } from './en';

export const da: Catalog = {
  // Common labels
  'common.appTagline': 'Følgesvend for flykarrieren',
  'common.closeDialog': 'Luk dialog',
  'common.dismissNotification': 'Luk meddelelse',
  'common.landingGrade': 'Landingskarakter {grade}, {overall} ud af 100',
  'common.retry': 'Prøv igen',
  'common.loading': 'Indlæser…',
  'common.save': 'Gem',
  'common.cancel': 'Annuller',
  'common.close': 'Luk',
  'common.remove': 'Fjern',
  'common.show': 'Vis',
  'common.hide': 'Skjul',
  'common.live': 'LIVE',

  // Main navigation and shell
  'nav.sidebar': 'Sidepanel',
  'nav.mainNavigation': 'Hovednavigation',
  'nav.openNavigation': 'Åbn navigation',
  'nav.closeNavigation': 'Luk navigation',
  'nav.group.flightOps': 'Flyvedrift',
  'nav.group.career': 'Pilotkarriere',
  'nav.overview': 'Overblik',
  'nav.flights': 'Flyvetavle',
  'nav.freeflight': 'Friflyvning',
  'nav.active': 'Aktiv strækning',
  'nav.logbook': 'Logbog',
  'nav.career': 'Flyselskabskontor',
  'nav.training': 'Akademi',
  'nav.finances': 'Økonomi',
  'nav.integrations': 'Integrationer',
  'nav.debrief': 'Evaluering',
  'nav.openAirlineOffice': 'Åbn flyselskabskontoret',
  'nav.employedBy': 'Ansat af',
  'nav.status': 'Status',
  'nav.freeAgent': 'Fri agent',
  'nav.baseLabel': 'Base {code}',
  'nav.trackCargo': 'Godsspor',
  'nav.trackPassenger': 'Passagerspor',
  'nav.offerBadgeOne': '1 tilbud klar til underskrift',
  'nav.offerBadgeMany': '{count} tilbud klar til underskrift',
  'nav.localFile': 'Lokal fil',
  'nav.localFileTitle': 'Karriere, logbog og regnskab gemmes i en lokal fil på denne PC.',
  'nav.utcClockLabel': 'Aktuel tid i UTC',
  'nav.returnToActive': 'Gå tilbage til din aktive strækning',
  'nav.activeChip': 'Aktiv: {origin} → {destination}',
  'nav.msfsStatus': 'MSFS-status: {status}',
  'nav.chip.simbriefSyncing': 'SimBrief synkroniserer',
  'nav.chip.simbriefLinked': 'SimBrief tilknyttet',
  'nav.chip.simbriefIssue': 'Problem med SimBrief',
  'nav.chip.simbriefConnect': 'Tilslut SimBrief',
  'nav.chip.msfsChecking': 'MSFS kontrollerer',
  'nav.chip.msfsConnected': 'MSFS forbundet',
  'nav.chip.msfsConnectedSim': 'MSFS forbundet · {sim}',
  'nav.chip.msfsNotConnected': 'MSFS ikke forbundet',
  'nav.chip.msfsConnecting': 'MSFS forbinder',
  'nav.msfsTitleConnected': 'Forbundet til {sim}. Åbn Integrationer.',
  'nav.msfsTitleConnectedAircraft': 'Forbundet til {sim} · {aircraft}. Åbn Integrationer.',
  'nav.msfsTitleUnsupported': 'MSFS-telemetri er kun tilgængelig på Windows, hvor Microsoft Flight Simulator kører.',
  'nav.msfsTitleStart': 'Start MSFS 2024 for at forbinde telemetri. Åbn Integrationer.',
  'nav.simbriefChipTitle': 'SimBrief tilknyttet · seneste OFP {origin} → {destination}',
  'nav.openIntegrations': 'Åbn Integrationer',
  'nav.reminderKicker': 'Flyvepåmindelse · {date}',
  'nav.reminderDeparts': '{flightNo} · {origin} → {destination} afgår om {minutes} min',
  'nav.reminderDetail': 'Afgår {time} lokal tid ({city}). Dette er kun en plan; start når du vil.',
  'nav.startSector': 'Start strækning',
  'nav.openBriefing': 'Åbn briefing',
  'nav.dismissReminder': 'Luk flyvepåmindelse',
  'nav.loadingCareer': 'Indlæser din karrierefil…',
  'nav.crumbAgent': 'Fri agent · TurnAround',

  // Settings page: header and preferences
  'settings.kicker': 'Integrationer · Forbindelser',
  'settings.title': 'Integrationer',
  'settings.subtitle':
    'Tilslut SimBrief, vælg hvordan livevejr hentes til briefinger, og forbind SayIntentions, BeyondATC, VATSIM eller IVAO. Alt kører på denne PC.',
  'settings.prefs.eyebrow': 'Præferencer',
  'settings.prefs.title': 'Valuta og sprog',
  'settings.prefs.subtitle':
    'Vælg hvordan TurnAround viser penge, tal og datoer, og hvilket sprog appen bruger. Din karriere gemmes altid i amerikanske dollars, så andre valutaer viser et omregnet beløb.',
  'settings.prefs.currency': 'Valuta',
  'settings.prefs.currencyHint': 'Omtrentlig omregning fra USD. Saldo, løn, omkostninger og rangregler ændres ikke.',
  'settings.prefs.locale': 'Sprog og region',
  'settings.prefs.localeHint': 'Angiver appens sprog, penge, tal og datoer.',
  'settings.prefs.currencySet': 'Valuta sat til {label}.',
  'settings.prefs.localeSet': 'Sprog og region sat til {label}.',

  // Settings page: default weather source
  'settings.weather.title': 'Standardvejrkilde til flyvebriefinger',
  'settings.weather.desc':
    'Hver briefing lader dig skifte kilde. Denne indstilling vælger den kilde, der er valgt, når du åbner en strækning.',
  'settings.weather.currently': 'Nu: {label}. {hint}',
  'settings.weather.selectLabel': 'Standardvejrkilde',
  'settings.weather.set': 'Standardvejrkilde sat til {label}.',
  'settings.weather.recommendedSuffix': ' (anbefalet)',
  'weather.source.auto': 'Auto',
  'weather.source.auto.hint':
    'Prøver BeyondATC, derefter SayIntentions, VATSIM, IVAO og til sidst Aviation Weather Center.',
  'weather.source.sayintentions.hint':
    'Bruger din SayIntentions-pilot-API-nøgle og SAPI-udviklernøgle, eller det lokale SayIntentions-flyvefeed.',
  'weather.source.beyondatc.hint':
    'Læser METAR og ATIS fra BeyondATC ACARS-tjenesten, der kører på denne PC (port 57698).',
  'weather.source.vatsim.hint': 'Åbent VATSIM METAR-feed plus live VATSIM ATIS og kontrolpositionsdata.',
  'weather.source.ivao.hint':
    'IVAO’s åbne netværksfeed og online ATIS. Tilføj en IVAO API-nøgle i Integrationer for direkte METAR og TAF på alle lufthavne.',

  // Settings page: SimBrief
  'settings.simbrief.eyebrow': 'Flyveplanlægning',
  'settings.simbrief.desc':
    'Indtast dit SimBrief Pilot ID. TurnAround henter din seneste OFP og knytter den til en strækning, når afgang og destination passer sammen.',
  'settings.simbrief.syncing': 'Synkroniserer',
  'settings.simbrief.connected': 'Forbundet',
  'settings.simbrief.notSynced': 'Ikke synkroniseret',
  'settings.simbrief.notLinked': 'Ikke tilknyttet',
  'settings.simbrief.fieldLabel': 'SimBrief Pilot ID',
  'settings.simbrief.numbersOnly': 'Kun tal',
  'settings.simbrief.placeholder': 'f.eks. 123456',
  'settings.simbrief.saveTest': 'Gem og test',
  'settings.simbrief.unlink': 'Fjern tilknytning',
  'settings.simbrief.connect': 'Tilslut',
  'settings.simbrief.hintLead': 'Find dit Pilot ID i dine',
  'settings.simbrief.accountSettings': 'SimBrief-kontoindstillinger',
  'settings.simbrief.hintAfter':
    '. TurnAround læser din OFP via det offentlige SimBrief API med klientnavnet TurnAround. For at indsende en strækning, vælg den på Flyvetavlen og brug File this sector in SimBrief.',
  'settings.simbrief.linkFailed': 'SimBrief-tilknytning mislykkedes.',
  'settings.simbrief.ofpFailed': 'Kunne ikke opdatere din OFP.',
  'settings.simbrief.latestOfp': 'Seneste OFP',
  'settings.simbrief.refreshOfp': 'Opdater SimBrief OFP',
  'settings.simbrief.flight': 'Fly',
  'settings.simbrief.aircraft': 'Fly',
  'settings.simbrief.blockTime': 'Bloktid',
  'settings.simbrief.generated': 'Oprettet',
  'settings.simbrief.route': 'Rute',
  'settings.simbrief.noRoute': 'Ingen rutetekst i denne OFP.',
  'settings.simbrief.fetched': 'Hentet {ago}',
  'settings.simbrief.ofpPdf': 'OFP PDF',
  'settings.simbrief.openSimbrief': 'Åbn SimBrief',
  'settings.simbrief.loadingOfp': 'Indlæser SimBrief OFP',
  'settings.simbrief.emptyTitle': 'Ingen SimBrief-plan tilknyttet',
  'settings.simbrief.emptyText':
    'Opret en flyveplan i SimBrief med dette Pilot ID, eller indsend en valgt strækning fra Flyvetavlen. Din seneste OFP vises på Overblikket, på Flyvetavlen og i din aktive strækning.',
  'settings.simbrief.invalidId': 'Et SimBrief Pilot ID er et tal med 1 til 7 cifre.',
  'settings.simbrief.toastRefreshed': 'SimBrief opdateret.',
  'settings.simbrief.toastConnected': 'SimBrief tilknyttet. Seneste OFP indlæst.',
  'settings.simbrief.toastRemoved': 'SimBrief-tilknytning fjernet.',
  'settings.simbrief.loadFailed': 'Kunne ikke indlæse din SimBrief-flyveplan.',

  // Settings page: MSFS telemetry
  'settings.msfs.title': 'MSFS-telemetri',
  'settings.msfs.sub': 'Automatisk PIREP-import fra Microsoft Flight Simulator 2024',
  'settings.msfs.tagConnected': 'Forbundet',
  'settings.msfs.tagWindowsOnly': 'Kun Windows',
  'settings.msfs.tagWaiting': 'Venter på MSFS',
  'settings.msfs.desc':
    'TurnAround forbinder til MSFS via SimConnect på denne PC. Start en strækning, flyv den fra din afgangslufthavn, og TurnAround læser din landing direkte fra flyet, bedømmer den og indsender PIREP, når du sænker farten til taxihastighed. Intet SDK, tilføjelsesprogram eller manuel indtastning er nødvendig.',
  'settings.msfs.status': 'Status',
  'settings.msfs.connectedTo': 'Forbundet til {sim}',
  'settings.msfs.waitingFor': 'Venter på MSFS',
  'settings.msfs.notSupported': 'Ikke understøttet på denne PC',
  'settings.msfs.unreachable': 'Telemetriserveren kan ikke nås',
  'settings.msfs.tracking': 'Sporing',
  'settings.msfs.noSector': 'Ingen strækning klar',
  'settings.msfs.lastSample': 'Seneste prøve',
  'settings.msfs.sessionWaiting': 'venter på start',
  'settings.msfs.sessionAirborne': 'i luften',
  'settings.msfs.sessionRollout': 'rulning',
  'settings.msfs.sessionComplete': 'PIREP klar',
  'settings.msfs.sessionFailed': 'verificering mislykkedes',
  'settings.msfs.feature1':
    'Læser hvert simuleringsbillede via SimConnect, inklusive G-belastning, næsevinkel, kurs og jordkontakt',
  'settings.msfs.feature2':
    'Kontrollerer start i afgangslufthavnen, landing på en landingsbane i destinationslufthavnen, sporet distance og positionsspring',
  'settings.msfs.feature3':
    'Måler hver landingskontakt, bedømmer den hårdeste sænkehastighed og indsender PIREP automatisk',
  'settings.msfs.feature4': 'Kræver MSFS-telemetri for hver PIREP; manuelle landingsrapporter accepteres ikke',

  // Settings page: shared connection test labels
  'settings.test.testing': 'Tester forbindelse…',
  'settings.test.failed': 'Forbindelsestest mislykkedes.',
  'settings.keyInput.showLabel': 'Vis {label}',
  'settings.keyInput.hideLabel': 'Skjul {label}',
  'settings.testConnection': 'Test forbindelse',

  // Settings page: VATSIM
  'settings.vatsim.sub': 'Live METAR, ATIS og kontrolpositioner',
  'settings.vatsim.tag': 'Offentlig · ingen nøgle',
  'settings.vatsim.desc':
    'VATSIM’s offentlige vejr- og netværksfeeds kræver ingen konto. TurnAround læser live METAR, online ATIS og hver kontrolposition i dine afgangs- og ankomstlufthavne.',
  'settings.vatsim.feature1': 'METAR-rapporter for alle lufthavne',
  'settings.vatsim.feature2': 'Online ATIS-tekst og informationskode',
  'settings.vatsim.feature3': 'Aktive VATSIM-kontrollører med frekvenser',
  'settings.vatsim.testOffline': 'VATSIM’s netværksfeed svarede ikke. Prøv igen om lidt.',
  'settings.vatsim.testOk':
    'VATSIM forbundet. EGLL METAR indlæst. {pilots} piloter og {controllers} kontrollører er online lige nu.',
  'settings.vatsim.testWarn':
    'VATSIM-netværket kan nås ({pilots} piloter online), men METAR-feedet returnerede ikke EGLL. {note}',

  // Settings page: IVAO
  'settings.ivao.sub': 'Netværks-ATC, online ATIS og direkte METAR/TAF',
  'settings.ivao.tag': 'Valgfri API-nøgle',
  'settings.ivao.desc':
    'IVAO’s offentlige feed giver aktive kontrollører, piloter og online ATIS uden nøgle, og TurnAround kan hente en METAR fra en online ATIS. For direkte IVAO METAR og TAF i alle lufthavne, tilføj din gratis IVAO API-nøgle.',
  'settings.ivao.keyLabel': 'IVAO API-nøgle',
  'settings.ivao.placeholder': 'Indsæt din IVAO API-nøgle',
  'settings.ivao.keyHint': 'Kun gemt i denne browser. Bruges af din lokale server til IVAO-vejrforespørgsler.',
  'settings.ivao.saveTest': 'Gem nøgle og test',
  'settings.ivao.removeKey': 'Fjern nøgle',
  'settings.ivao.getKey': 'Få en gratis nøgle',
  'settings.ivao.keyRemoved': 'IVAO API-nøgle fjernet.',
  'settings.ivao.testOffline': 'IVAO’s offentlige feed svarede ikke. Prøv igen om lidt.',
  'settings.ivao.testOkKey': 'IVAO forbundet. EGLL-vejr indlæst med din API-nøgle. {pilots} piloter er online.',
  'settings.ivao.testOkAtis': 'IVAO forbundet. EGLL-vejr indlæst fra live online ATIS. {pilots} piloter er online.',
  'settings.ivao.testWarnDirect': 'IVAO’s offentlige feed er online ({pilots} piloter), men direkte vejr mislykkedes. {note}',
  'settings.ivao.testWarnNoAtis':
    'IVAO’s offentlige feed er online ({pilots} piloter). EGLL har ingen online ATIS lige nu, så ingen METAR kom tilbage. Gem en IVAO API-nøgle for direkte METAR- og TAF-dækning i lufthavne.',

  // Settings page: SayIntentions
  'settings.si.sub': 'SAPI-vejr, ATIS og aktiv landingsbane',
  'settings.si.tag': 'API-nøgle + udviklernøgle',
  'settings.si.desc':
    'SayIntentions-vejr kommer fra SAPI-tjenesten og kræver to nøgler: din SayIntentions-pilot-API-nøgle og en SAPI-udviklernøgle. Hvis SayIntentions-klienten kører på denne PC, kan TurnAround også læse API-nøglen fra dens lokale flyvefeed.',
  'settings.si.apiKey': 'SayIntentions API-nøgle',
  'settings.si.apiPlaceholder': 'Pilot-API-nøgle',
  'settings.si.devKey': 'SAPI-udviklernøgle',
  'settings.si.helpSummary': 'Hvor finder jeg disse nøgler?',
  'settings.si.helpBefore':
    'Din pilot-API-nøgle findes i din SayIntentions-konto eller portal. SAPI-udviklernøglen udstedes af SayIntentions til API-adgang og sendes i',
  'settings.si.helpAfter':
    'headeren. Begge nøgler bliver i denne browser og sendes kun til din lokale TurnAround-server, når du anmoder om vejr.',
  'settings.si.saveKeys': 'Gem nøgler og test',
  'settings.si.removeKeys': 'Fjern nøgler',
  'settings.si.docs': 'SayIntentions API-dokumentation',
  'settings.si.keysRemoved': 'SayIntentions-nøgler fjernet.',
  'settings.si.testOk': 'SayIntentions forbundet. EGLL-vejr indlæst via SAPI-vejrtjenesten.',
  'settings.si.testFail': 'SayIntentions returnerede ikke vejr for EGLL.',

  // Settings page: BeyondATC
  'settings.batc.sub': 'Lokalt ACARS-vejr og ATIS fra denne PC',
  'settings.batc.tag': 'Lokalt · ingen nøgler',
  'settings.batc.desc':
    'BeyondATC tilbyder en lokal vejrtjeneste, mens det kører. TurnAround kalder den på din egen computer – ingen nøgler og ingen cloudkonto. Når BeyondATC er lukket, går Auto videre til næste tilgængelige kilde.',
  'settings.batc.endpoints': 'Lokale endepunkter',
  'settings.batc.feature1': 'Start BeyondATC på samme PC som TurnAround',
  'settings.batc.feature2': 'Aktivér dens lokale ACARS/CPDLC-vejrtjeneste',
  'settings.batc.feature3': 'Vælg BeyondATC i en briefing, eller lad vejret stå på Auto',
  'settings.batc.testLocal': 'Test lokal forbindelse',
  'settings.batc.testOkNoAtis': 'BeyondATC lokale ACARS forbundet. EGLL-vejr indlæst fra denne PC.',
  'settings.batc.testOkAtis': 'BeyondATC lokale ACARS forbundet. EGLL-vejr og ATIS indlæst fra denne PC.',
  'settings.batc.testWarn':
    'BeyondATC svarede ikke på sin lokale vejrport. Start BeyondATC med den lokale ACARS/CPDLC-tjeneste aktiveret på denne PC, og test igen.',

  // Settings page: data and privacy
  'settings.data.eyebrow': 'Data og privatliv',
  'settings.data.title': 'Din karriere bliver på denne PC',
  'settings.data.desc':
    'TurnAround har intet kontosystem og ingen clouddatabase. Din karriere, logbog og regnskab gemmes i en lokal fil på denne PC, med en browserkopi som cache. For at flytte til en ny PC, download en karrierebackup og gendan den der. Backuppen indeholder din karriere og den lokale signeringsnøgle til telemetri, så verificerede PIREP stadig valideres efter import. Hold backuppen privat, og del den ikke. API-nøgler bliver i denne browser og inkluderes aldrig.',
  'settings.data.item1': 'Karriere, logbog, regnskab og aktiv strækning: gemt i en lokal fil på denne PC',
  'settings.data.item2': 'Karrierebackup: JSON-fil med dine fremskridt og signeringsnøglen til telemetri',
  'settings.data.item3': 'API-nøgler til SimBrief, vejr og netværk: gemt i denne browser, aldrig i en backup',
  'settings.data.item4': 'Nulstilling af din karriere beholder Integrationer og API-nøgler',
  'settings.data.download': 'Download karrierebackup',
  'settings.data.preparing': 'Forbereder backup…',
  'settings.data.restoreFrom': 'Gendan fra backup',
  'settings.data.reset': 'Nulstil karriere',
  'settings.data.chooseFile': 'Vælg en karrierebackupfil',
  'settings.data.note': 'Backupfil: JSON · telemetrinøgle inkluderet · API-nøgler udeladt',
  'settings.data.tooLarge': 'Den fil er for stor til at være en TurnAround-backup.',
  'settings.data.readFailed': 'Kunne ikke læse den backupfil.',
  'settings.data.backupDownloaded': 'Backup downloadet: {filename}',
  'settings.data.exportFailed': 'Kunne ikke eksportere din karriere.',
  'settings.data.restored': 'Karriere gendannet fra {filename}.',
  'settings.data.restoreFailed': 'Kunne ikke gendanne backuppen.',
  'settings.data.resetToast': 'Karriere nulstillet. Dine integrationer og API-nøgler gemmes.',

  // Settings page: restore backup modal
  'settings.import.kicker': 'Gendan backup',
  'settings.import.title': 'Erstat din karriere med denne backup?',
  'settings.import.keep': 'Behold nuværende karriere',
  'settings.import.restore': 'Gendan karriere',
  'settings.import.restoring': 'Gendanner…',
  'settings.import.summary': '{name} · {hours} h · {sectors} strækninger · {pireps} PIREP',
  'settings.import.exported': 'Eksporteret {date} · {filename}',
  'settings.import.dateUnknown': 'dato ukendt',
  'settings.import.infoReplace':
    'Dette erstatter din nuværende karriere på denne PC, inklusive den lokale karrierefil. Dine API-nøgler gemmes.',
  'settings.import.infoKeyPresent':
    'Backuppen indeholder sin signeringsnøgle til telemetri, så verificerede PIREP fortsat virker på denne PC.',
  'settings.import.infoKeyMissing':
    'Denne backup har ingen signeringsnøgle til telemetri. Verificerede PIREP i den kan ikke kontrolleres, medmindre den nuværende PC allerede har nøglen.',

  // Settings page: reset career modal
  'settings.reset.kicker': 'Farezone',
  'settings.reset.title': 'Nulstil din karriere?',
  'settings.reset.keep': 'Behold min karriere',
  'settings.reset.body':
    'Dette sletter permanent din pilotprofil, {sectors} karrierestrækninger, {pireps} PIREP, regnskabet og {tail} fra denne PC, inklusive den lokale karrierefil. Du vender tilbage til opsætningsskærmen.',
  'settings.reset.activeSector': 'aktiv strækning',
  'settings.reset.savedProgress': 'gemte fremskridt',
  'settings.reset.info': 'Integrationer gemmes: dit SimBrief Pilot ID, standardvejr og API-nøgler bevares.',
};
