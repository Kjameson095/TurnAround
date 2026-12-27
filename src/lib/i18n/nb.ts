import type { Catalog } from './en';

export const nb: Catalog = {
  // Common labels
  'common.appTagline': 'Følgesvenn for flykarrieren',
  'common.closeDialog': 'Lukk dialog',
  'common.dismissNotification': 'Lukk varsel',
  'common.landingGrade': 'Landingskarakter {grade}, {overall} av 100',
  'common.retry': 'Prøv igjen',
  'common.loading': 'Laster inn…',
  'common.save': 'Lagre',
  'common.cancel': 'Avbryt',
  'common.close': 'Lukk',
  'common.remove': 'Fjern',
  'common.show': 'Vis',
  'common.hide': 'Skjul',
  'common.live': 'LIVE',

  // Main navigation and shell
  'nav.sidebar': 'Sidepanel',
  'nav.mainNavigation': 'Hovednavigasjon',
  'nav.openNavigation': 'Åpne navigasjon',
  'nav.closeNavigation': 'Lukk navigasjon',
  'nav.group.flightOps': 'Flydrift',
  'nav.group.career': 'Pilotkarriere',
  'nav.overview': 'Oversikt',
  'nav.flights': 'Flytavle',
  'nav.freeflight': 'Friflyging',
  'nav.active': 'Aktiv strekning',
  'nav.logbook': 'Loggbok',
  'nav.career': 'Flyselskapskontor',
  'nav.training': 'Akademi',
  'nav.finances': 'Økonomi',
  'nav.integrations': 'Integrasjoner',
  'nav.debrief': 'Evaluering',
  'nav.openAirlineOffice': 'Åpne flyselskapskontoret',
  'nav.employedBy': 'Ansatt hos',
  'nav.status': 'Status',
  'nav.freeAgent': 'Fri agent',
  'nav.baseLabel': 'Base {code}',
  'nav.trackCargo': 'Godsspor',
  'nav.trackPassenger': 'Passasjerspor',
  'nav.offerBadgeOne': '1 tilbud klart til signering',
  'nav.offerBadgeMany': '{count} tilbud klare til signering',
  'nav.localFile': 'Lokal fil',
  'nav.localFileTitle': 'Karriere, loggbok og regnskap lagres i en lokal fil på denne PC-en.',
  'nav.utcClockLabel': 'Gjeldende tid i UTC',
  'nav.returnToActive': 'Gå tilbake til din aktive strekning',
  'nav.activeChip': 'Aktiv: {origin} → {destination}',
  'nav.msfsStatus': 'MSFS-status: {status}',
  'nav.chip.simbriefSyncing': 'SimBrief synkroniserer',
  'nav.chip.simbriefLinked': 'SimBrief tilkoblet',
  'nav.chip.simbriefIssue': 'Problem med SimBrief',
  'nav.chip.simbriefConnect': 'Koble til SimBrief',
  'nav.chip.msfsChecking': 'MSFS kontrollerer',
  'nav.chip.msfsConnected': 'MSFS tilkoblet',
  'nav.chip.msfsConnectedSim': 'MSFS tilkoblet · {sim}',
  'nav.chip.msfsNotConnected': 'MSFS ikke tilkoblet',
  'nav.chip.msfsConnecting': 'MSFS kobler til',
  'nav.msfsTitleConnected': 'Tilkoblet {sim}. Åpne Integrasjoner.',
  'nav.msfsTitleConnectedAircraft': 'Tilkoblet {sim} · {aircraft}. Åpne Integrasjoner.',
  'nav.msfsTitleUnsupported': 'MSFS-telemetri er bare tilgjengelig på Windows, der Microsoft Flight Simulator kjører.',
  'nav.msfsTitleStart': 'Start MSFS 2024 for å koble til telemetri. Åpne Integrasjoner.',
  'nav.simbriefChipTitle': 'SimBrief tilkoblet · siste OFP {origin} → {destination}',
  'nav.openIntegrations': 'Åpne Integrasjoner',
  'nav.reminderKicker': 'Flypåminnelse · {date}',
  'nav.reminderDeparts': '{flightNo} · {origin} → {destination} avgår om {minutes} min',
  'nav.reminderDetail': 'Avgår {time} lokal tid ({city}). Dette er bare en plan; start når du vil.',
  'nav.startSector': 'Start strekning',
  'nav.openBriefing': 'Åpne briefing',
  'nav.dismissReminder': 'Lukk flypåminnelse',
  'nav.loadingCareer': 'Laster inn karrierefilen din…',
  'nav.crumbAgent': 'Fri agent · TurnAround',

  // Settings page: header and preferences
  'settings.kicker': 'Integrasjoner · Tilkoblinger',
  'settings.title': 'Integrasjoner',
  'settings.subtitle':
    'Koble til SimBrief, velg hvordan livevær hentes til briefinger, og koble til SayIntentions, BeyondATC, VATSIM eller IVAO. Alt kjører på denne PC-en.',
  'settings.prefs.eyebrow': 'Preferanser',
  'settings.prefs.title': 'Valuta og språk',
  'settings.prefs.subtitle':
    'Velg hvordan TurnAround viser penger, tall og datoer, og hvilket språk appen bruker. Karrieren din lagres alltid i amerikanske dollar, så andre valutaer viser et omregnet beløp.',
  'settings.prefs.currency': 'Valuta',
  'settings.prefs.currencyHint': 'Omtrentlig omregning fra USD. Saldo, lønn, kostnader og rangregler endres ikke.',
  'settings.prefs.locale': 'Språk og region',
  'settings.prefs.localeHint': 'Angir appens språk, penger, tall og datoer.',
  'settings.prefs.currencySet': 'Valuta satt til {label}.',
  'settings.prefs.localeSet': 'Språk og region satt til {label}.',

  // Settings page: default weather source
  'settings.weather.title': 'Standardværkilde for flybriefinger',
  'settings.weather.desc':
    'Hver briefing lar deg bytte kilde. Denne innstillingen velger kilden som er valgt når du åpner en strekning.',
  'settings.weather.currently': 'Nå: {label}. {hint}',
  'settings.weather.selectLabel': 'Standardværkilde',
  'settings.weather.set': 'Standardværkilde satt til {label}.',
  'settings.weather.recommendedSuffix': ' (anbefalt)',
  'weather.source.auto': 'Auto',
  'weather.source.auto.hint':
    'Prøver BeyondATC, deretter SayIntentions, VATSIM, IVAO og til slutt Aviation Weather Center.',
  'weather.source.sayintentions.hint':
    'Bruker SayIntentions-pilot-API-nøkkelen og SAPI-utviklernøkkelen din, eller det lokale SayIntentions-flyfeedet.',
  'weather.source.beyondatc.hint':
    'Leser METAR og ATIS fra BeyondATC ACARS-tjenesten som kjører på denne PC-en (port 57698).',
  'weather.source.vatsim.hint': 'Åpent VATSIM METAR-feed, pluss live VATSIM ATIS og kontrollørposisjoner.',
  'weather.source.ivao.hint':
    'Åpent IVAO-nettverksfeed og online ATIS. Legg til en IVAO API-nøkkel i Integrasjoner for direkte METAR og TAF på alle flyplasser.',

  // Settings page: SimBrief
  'settings.simbrief.eyebrow': 'Flyplanlegging',
  'settings.simbrief.desc':
    'Skriv inn SimBrief Pilot ID. TurnAround henter siste OFP og knytter den til en strekning når avgangs- og destinasjonsflyplassen passer.',
  'settings.simbrief.syncing': 'Synkroniserer',
  'settings.simbrief.connected': 'Tilkoblet',
  'settings.simbrief.notSynced': 'Ikke synkronisert',
  'settings.simbrief.notLinked': 'Ikke tilkoblet',
  'settings.simbrief.fieldLabel': 'SimBrief Pilot ID',
  'settings.simbrief.numbersOnly': 'Bare tall',
  'settings.simbrief.placeholder': 'f.eks. 123456',
  'settings.simbrief.saveTest': 'Lagre og test',
  'settings.simbrief.unlink': 'Koble fra',
  'settings.simbrief.connect': 'Koble til',
  'settings.simbrief.hintLead': 'Finn Pilot ID-et ditt i',
  'settings.simbrief.accountSettings': 'SimBrief-kontoinnstillinger',
  'settings.simbrief.hintAfter':
    '. TurnAround leser OFP-en din via det offentlige SimBrief API-et med klientnavnet TurnAround. For å sende inn en strekning, velg den på Flytavlen og bruk File this sector in SimBrief.',
  'settings.simbrief.linkFailed': 'SimBrief-tilkoblingen mislyktes.',
  'settings.simbrief.ofpFailed': 'Kunne ikke oppdatere OFP-en din.',
  'settings.simbrief.latestOfp': 'Siste OFP',
  'settings.simbrief.refreshOfp': 'Oppdater SimBrief OFP',
  'settings.simbrief.flight': 'Fly',
  'settings.simbrief.aircraft': 'Fly',
  'settings.simbrief.blockTime': 'Blokktid',
  'settings.simbrief.generated': 'Opprettet',
  'settings.simbrief.route': 'Rute',
  'settings.simbrief.noRoute': 'Ingen rutestreng i denne OFP-en.',
  'settings.simbrief.fetched': 'Hentet {ago}',
  'settings.simbrief.ofpPdf': 'OFP PDF',
  'settings.simbrief.openSimbrief': 'Åpne SimBrief',
  'settings.simbrief.loadingOfp': 'Laster inn SimBrief OFP',
  'settings.simbrief.emptyTitle': 'Ingen SimBrief-plan tilkoblet',
  'settings.simbrief.emptyText':
    'Lag en flyplan i SimBrief med dette Pilot ID-et, eller send inn en valgt strekning fra Flytavlen. Siste OFP vises på Oversikten, på Flytavlen og i den aktive strekningen din.',
  'settings.simbrief.invalidId': 'Et SimBrief Pilot ID er et tall med 1 til 7 sifre.',
  'settings.simbrief.toastRefreshed': 'SimBrief oppdatert.',
  'settings.simbrief.toastConnected': 'SimBrief tilkoblet. Siste OFP er lastet inn.',
  'settings.simbrief.toastRemoved': 'SimBrief-tilkoblingen er fjernet.',
  'settings.simbrief.loadFailed': 'Kunne ikke laste inn SimBrief-flyplanen din.',

  // Settings page: MSFS telemetry
  'settings.msfs.title': 'MSFS-telemetri',
  'settings.msfs.sub': 'Automatisk PIREP-import fra Microsoft Flight Simulator 2024',
  'settings.msfs.tagConnected': 'Tilkoblet',
  'settings.msfs.tagWindowsOnly': 'Bare Windows',
  'settings.msfs.tagWaiting': 'Venter på MSFS',
  'settings.msfs.desc':
    'TurnAround kobler til MSFS via SimConnect på denne PC-en. Start en strekning, fly den fra avgangsflyplassen, og TurnAround leser landingen direkte fra flyet, gir karakter og sender inn PIREP når du bremser ned til taksihastighet. Ingen SDK, utvidelse eller manuell inntasting trengs.',
  'settings.msfs.status': 'Status',
  'settings.msfs.connectedTo': 'Tilkoblet {sim}',
  'settings.msfs.waitingFor': 'Venter på MSFS',
  'settings.msfs.notSupported': 'Ikke støttet på denne PC-en',
  'settings.msfs.unreachable': 'Telemetriserveren kan ikke nås',
  'settings.msfs.tracking': 'Sporing',
  'settings.msfs.noSector': 'Ingen strekning klar',
  'settings.msfs.lastSample': 'Siste prøve',
  'settings.msfs.sessionWaiting': 'venter på avgang',
  'settings.msfs.sessionAirborne': 'i luften',
  'settings.msfs.sessionRollout': 'rulling',
  'settings.msfs.sessionComplete': 'PIREP klar',
  'settings.msfs.sessionFailed': 'verifisering mislyktes',
  'settings.msfs.feature1':
    'Leser hver simulatørramme via SimConnect, inklusive G-belastning, nesevinkel, kurs og bakkekontakt',
  'settings.msfs.feature2':
    'Kontrollerer avgang på avgangsflyplassen, landing på en rullebane på destinasjonen, sporet avstand og posisjonshopp',
  'settings.msfs.feature3':
    'Måler hver landingskontakt, vurderer den hardeste setningshastigheten og sender inn PIREP automatisk',
  'settings.msfs.feature4': 'Krever MSFS-telemetri for hver PIREP; manuelle landingsrapporter godtas ikke',

  // Settings page: shared connection test labels
  'settings.test.testing': 'Tester tilkobling…',
  'settings.test.failed': 'Tilkoblingstesten mislyktes.',
  'settings.keyInput.showLabel': 'Vis {label}',
  'settings.keyInput.hideLabel': 'Skjul {label}',
  'settings.testConnection': 'Test tilkobling',

  // Settings page: VATSIM
  'settings.vatsim.sub': 'Live METAR, ATIS og kontrollørposisjoner',
  'settings.vatsim.tag': 'Offentlig · ingen nøkkel',
  'settings.vatsim.desc':
    'VATSIMs offentlige vær- og nettverksfeeder trenger ingen konto. TurnAround leser live METAR, online ATIS og hver kontrollørposisjon på avgangs- og ankomstflyplassene dine.',
  'settings.vatsim.feature1': 'METAR-rapporter for alle flyplasser',
  'settings.vatsim.feature2': 'Online ATIS-tekst og informasjonskode',
  'settings.vatsim.feature3': 'Aktive VATSIM-kontrollører med frekvenser',
  'settings.vatsim.testOffline': 'VATSIM-nettverksfeedet svarte ikke. Prøv igjen om litt.',
  'settings.vatsim.testOk':
    'VATSIM tilkoblet. EGLL METAR lastet inn. {pilots} piloter og {controllers} kontrollører er online nå.',
  'settings.vatsim.testWarn':
    'VATSIM-nettverket kan nås ({pilots} piloter online), men METAR-feedet returnerte ikke EGLL. {note}',

  // Settings page: IVAO
  'settings.ivao.sub': 'Nettverks-ATC, online ATIS og direkte METAR/TAF',
  'settings.ivao.tag': 'Valgfri API-nøkkel',
  'settings.ivao.desc':
    'Det offentlige IVAO-feedet gir aktive kontrollører, piloter og online ATIS uten nøkkel, og TurnAround kan hente en METAR fra en online ATIS. For direkte IVAO METAR og TAF på alle flyplasser, legg til din gratis IVAO API-nøkkel.',
  'settings.ivao.keyLabel': 'IVAO API-nøkkel',
  'settings.ivao.placeholder': 'Lim inn IVAO API-nøkkelen din',
  'settings.ivao.keyHint': 'Lagres bare i denne nettleseren. Brukes av din lokale server til IVAO-værforespørsler.',
  'settings.ivao.saveTest': 'Lagre nøkkel og test',
  'settings.ivao.removeKey': 'Fjern nøkkel',
  'settings.ivao.getKey': 'Få en gratis nøkkel',
  'settings.ivao.keyRemoved': 'IVAO API-nøkkel fjernet.',
  'settings.ivao.testOffline': 'Det offentlige IVAO-feedet svarte ikke. Prøv igjen om litt.',
  'settings.ivao.testOkKey': 'IVAO tilkoblet. EGLL-vær lastet inn med API-nøkkelen din. {pilots} piloter er online.',
  'settings.ivao.testOkAtis': 'IVAO tilkoblet. EGLL-vær lastet inn fra live online ATIS. {pilots} piloter er online.',
  'settings.ivao.testWarnDirect': 'Det offentlige IVAO-feedet er online ({pilots} piloter), men direkte vær mislyktes. {note}',
  'settings.ivao.testWarnNoAtis':
    'Det offentlige IVAO-feedet er online ({pilots} piloter). EGLL har ingen online ATIS nå, så ingen METAR kom tilbake. Lagre en IVAO API-nøkkel for direkte METAR- og TAF-dekning på flyplasser.',

  // Settings page: SayIntentions
  'settings.si.sub': 'SAPI-vær, ATIS og aktiv rullebane',
  'settings.si.tag': 'API-nøkkel + utviklernøkkel',
  'settings.si.desc':
    'SayIntentions-vær kommer fra SAPI-tjenesten og trenger to nøkler: SayIntentions-pilot-API-nøkkelen din og en SAPI-utviklernøkkel. Hvis SayIntentions-klienten kjører på denne PC-en, kan TurnAround også lese API-nøkkelen fra det lokale flyfeedet.',
  'settings.si.apiKey': 'SayIntentions API-nøkkel',
  'settings.si.apiPlaceholder': 'Pilot-API-nøkkel',
  'settings.si.devKey': 'SAPI-utviklernøkkel',
  'settings.si.helpSummary': 'Hvor finner jeg disse nøklene?',
  'settings.si.helpBefore':
    'Pilot-API-nøkkelen din finnes i SayIntentions-kontoen eller portalen din. SAPI-utviklernøkkelen utstedes av SayIntentions for API-tilgang og sendes i',
  'settings.si.helpAfter':
    'headeren. Begge nøklene blir i denne nettleseren og sendes bare til den lokale TurnAround-serveren din når du ber om vær.',
  'settings.si.saveKeys': 'Lagre nøkler og test',
  'settings.si.removeKeys': 'Fjern nøkler',
  'settings.si.docs': 'SayIntentions API-dokumentasjon',
  'settings.si.keysRemoved': 'SayIntentions-nøkler fjernet.',
  'settings.si.testOk': 'SayIntentions tilkoblet. EGLL-vær lastet inn via SAPI-værtjenesten.',
  'settings.si.testFail': 'SayIntentions returnerte ikke vær for EGLL.',

  // Settings page: BeyondATC
  'settings.batc.sub': 'Lokalt ACARS-vær og ATIS fra denne PC-en',
  'settings.batc.tag': 'Lokalt · ingen nøkler',
  'settings.batc.desc':
    'BeyondATC tilbyr en lokal værtjeneste mens det kjører. TurnAround kaller den på din egen datamaskin – ingen nøkler og ingen skykonto. Når BeyondATC er lukket, går Auto videre til neste tilgjengelige kilde.',
  'settings.batc.endpoints': 'Lokale endepunkter',
  'settings.batc.feature1': 'Start BeyondATC på samme PC som TurnAround',
  'settings.batc.feature2': 'Aktiver den lokale ACARS/CPDLC-værtjenesten',
  'settings.batc.feature3': 'Velg BeyondATC i en briefing, eller la været stå på Auto',
  'settings.batc.testLocal': 'Test lokal tilkobling',
  'settings.batc.testOkNoAtis': 'BeyondATC lokale ACARS tilkoblet. EGLL-vær lastet inn fra denne PC-en.',
  'settings.batc.testOkAtis': 'BeyondATC lokale ACARS tilkoblet. EGLL-vær og ATIS lastet inn fra denne PC-en.',
  'settings.batc.testWarn':
    'BeyondATC svarte ikke på den lokale værporten. Start BeyondATC med den lokale ACARS/CPDLC-tjenesten aktivert på denne PC-en, og test igjen.',

  // Settings page: data and privacy
  'settings.data.eyebrow': 'Data og personvern',
  'settings.data.title': 'Karrieren din blir på denne PC-en',
  'settings.data.desc':
    'TurnAround har ingen kontosystem og ingen skydatabase. Karriere, loggbok og regnskap lagres i en lokal fil på denne PC-en, med en nettleserkopi som hurtiglager. For å flytte til en ny PC, last ned en karrierebackup og gjenopprett den der. Backuppen inneholder karrieren din og den lokale signeringsnøkkelen for telemetri, så verifiserte PIREP-er fortsatt valideres etter import. Hold backuppen privat og ikke del den. API-nøkler blir i denne nettleseren og er aldri inkludert.',
  'settings.data.item1': 'Karriere, loggbok, regnskap og aktiv strekning: lagret i en lokal fil på denne PC-en',
  'settings.data.item2': 'Karrierebackup: JSON-fil med fremdriften din og signeringsnøkkelen for telemetri',
  'settings.data.item3': 'API-nøkler for SimBrief, vær og nettverk: lagret i denne nettleseren, aldri i en backup',
  'settings.data.item4': 'Tilbakestilling av karrieren beholder Integrasjoner og API-nøkler',
  'settings.data.download': 'Last ned karrierebackup',
  'settings.data.preparing': 'Forbereder backup…',
  'settings.data.restoreFrom': 'Gjenopprett fra backup',
  'settings.data.reset': 'Tilbakestill karriere',
  'settings.data.chooseFile': 'Velg en karrierebackupfil',
  'settings.data.note': 'Backupfil: JSON · telemetrinøkkel inkludert · API-nøkler utelatt',
  'settings.data.tooLarge': 'Den filen er for stor til å være en TurnAround-backup.',
  'settings.data.readFailed': 'Kunne ikke lese den backupfilen.',
  'settings.data.backupDownloaded': 'Backup lastet ned: {filename}',
  'settings.data.exportFailed': 'Kunne ikke eksportere karrieren din.',
  'settings.data.restored': 'Karriere gjenopprettet fra {filename}.',
  'settings.data.restoreFailed': 'Kunne ikke gjenopprette backuppen.',
  'settings.data.resetToast': 'Karrieren er tilbakestilt. Integrasjonene og API-nøklene dine lagres.',

  // Settings page: restore backup modal
  'settings.import.kicker': 'Gjenopprett backup',
  'settings.import.title': 'Erstatte karrieren din med denne backuppen?',
  'settings.import.keep': 'Behold nåværende karriere',
  'settings.import.restore': 'Gjenopprett karriere',
  'settings.import.restoring': 'Gjenoppretter…',
  'settings.import.summary': '{name} · {hours} h · {sectors} strekninger · {pireps} PIREP-er',
  'settings.import.exported': 'Eksportert {date} · {filename}',
  'settings.import.dateUnknown': 'dato ukjent',
  'settings.import.infoReplace':
    'Dette erstatter den nåværende karrieren på denne PC-en, inkludert den lokale karrierefilen. API-nøklene dine lagres.',
  'settings.import.infoKeyPresent':
    'Backuppen inneholder signeringsnøkkelen for telemetri, så verifiserte PIREP-er fortsetter å virke på denne PC-en.',
  'settings.import.infoKeyMissing':
    'Denne backuppen har ingen signeringsnøkkel for telemetri. Verifiserte PIREP-er i den kan ikke kontrolleres med mindre den nåværende PC-en allerede har nøkkelen.',

  // Settings page: reset career modal
  'settings.reset.kicker': 'Faresone',
  'settings.reset.title': 'Tilbakestille karrieren din?',
  'settings.reset.keep': 'Behold karrieren min',
  'settings.reset.body':
    'Dette sletter permanent pilotprofilen din, {sectors} karrierestrekninger, {pireps} PIREP-er, regnskapet og {tail} fra denne PC-en, inkludert den lokale karrierefilen. Du kommer tilbake til oppsettsskjermen.',
  'settings.reset.activeSector': 'aktiv strekning',
  'settings.reset.savedProgress': 'lagret fremdrift',
  'settings.reset.info': 'Integrasjoner lagres: SimBrief Pilot ID, standardvær og API-nøkler beholdes.',
};
