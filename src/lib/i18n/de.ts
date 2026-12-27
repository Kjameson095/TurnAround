import type { Catalog } from './en';

export const de: Catalog = {
  // Common labels
  'common.appTagline': 'Begleiter für die Airline-Karriere',
  'common.closeDialog': 'Dialog schließen',
  'common.dismissNotification': 'Benachrichtigung schließen',
  'common.landingGrade': 'Landenote {grade}, {overall} von 100',
  'common.retry': 'Erneut versuchen',
  'common.loading': 'Wird geladen…',
  'common.save': 'Speichern',
  'common.cancel': 'Abbrechen',
  'common.close': 'Schließen',
  'common.remove': 'Entfernen',
  'common.show': 'Anzeigen',
  'common.hide': 'Ausblenden',
  'common.live': 'LIVE',

  // Main navigation and shell
  'nav.sidebar': 'Seitenleiste',
  'nav.mainNavigation': 'Hauptnavigation',
  'nav.openNavigation': 'Navigation öffnen',
  'nav.closeNavigation': 'Navigation schließen',
  'nav.group.flightOps': 'Flugbetrieb',
  'nav.group.career': 'Pilotenkarriere',
  'nav.overview': 'Übersicht',
  'nav.flights': 'Flugtafel',
  'nav.freeflight': 'Freiflug',
  'nav.active': 'Aktiver Umlauf',
  'nav.logbook': 'Flugbuch',
  'nav.career': 'Airline-Büro',
  'nav.training': 'Akademie',
  'nav.finances': 'Finanzen',
  'nav.integrations': 'Integrationen',
  'nav.debrief': 'Nachbesprechung',
  'nav.openAirlineOffice': 'Airline-Büro öffnen',
  'nav.employedBy': 'Angestellt bei',
  'nav.status': 'Status',
  'nav.freeAgent': 'Freier Pilot',
  'nav.baseLabel': 'Basis {code}',
  'nav.trackCargo': 'Frachtsparte',
  'nav.trackPassenger': 'Passagiersparte',
  'nav.offerBadgeOne': '1 Angebot zur Unterschrift bereit',
  'nav.offerBadgeMany': '{count} Angebote zur Unterschrift bereit',
  'nav.localFile': 'Lokale Datei',
  'nav.localFileTitle': 'Karriere, Flugbuch und Kassenbuch werden in einer lokalen Datei auf diesem PC gespeichert.',
  'nav.utcClockLabel': 'Aktuelle Uhrzeit in UTC',
  'nav.returnToActive': 'Zurück zu deinem aktiven Umlauf',
  'nav.activeChip': 'Aktiv: {origin} → {destination}',
  'nav.msfsStatus': 'MSFS-Status: {status}',
  'nav.chip.simbriefSyncing': 'SimBrief wird abgeglichen',
  'nav.chip.simbriefLinked': 'SimBrief verbunden',
  'nav.chip.simbriefIssue': 'Problem mit SimBrief',
  'nav.chip.simbriefConnect': 'SimBrief verbinden',
  'nav.chip.msfsChecking': 'MSFS wird geprüft',
  'nav.chip.msfsConnected': 'MSFS verbunden',
  'nav.chip.msfsConnectedSim': 'MSFS verbunden · {sim}',
  'nav.chip.msfsNotConnected': 'MSFS nicht verbunden',
  'nav.chip.msfsConnecting': 'MSFS verbindet',
  'nav.msfsTitleConnected': 'Mit {sim} verbunden. Integrationen öffnen.',
  'nav.msfsTitleConnectedAircraft': 'Mit {sim} verbunden · {aircraft}. Integrationen öffnen.',
  'nav.msfsTitleUnsupported': 'MSFS-Telemetrie ist nur unter Windows verfügbar, wo Microsoft Flight Simulator läuft.',
  'nav.msfsTitleStart': 'Starte MSFS 2024, um die Telemetrie zu verbinden. Integrationen öffnen.',
  'nav.simbriefChipTitle': 'SimBrief verbunden · neuester OFP {origin} → {destination}',
  'nav.openIntegrations': 'Integrationen öffnen',
  'nav.reminderKicker': 'Flugerinnerung · {date}',
  'nav.reminderDeparts': '{flightNo} · {origin} → {destination} startet in {minutes} Min.',
  'nav.reminderDetail': 'Start um {time} Ortszeit ({city}). Dies ist nur ein Plan; starte, wann du möchtest.',
  'nav.startSector': 'Umlauf starten',
  'nav.openBriefing': 'Briefing öffnen',
  'nav.dismissReminder': 'Flugerinnerung schließen',
  'nav.loadingCareer': 'Deine Karrieredatei wird geladen…',
  'nav.crumbAgent': 'Freier Pilot · TurnAround',

  // Settings page: header and preferences
  'settings.kicker': 'Integrationen · Verbindungen',
  'settings.title': 'Integrationen',
  'settings.subtitle':
    'Verbinde SimBrief, wähle, wie Live-Wetter für Briefings geladen wird, und verbinde SayIntentions, BeyondATC, VATSIM oder IVAO. Alles läuft auf diesem PC.',
  'settings.prefs.eyebrow': 'Einstellungen',
  'settings.prefs.title': 'Währung und Sprache',
  'settings.prefs.subtitle':
    'Wähle, wie TurnAround Geldbeträge, Zahlen und Datum anzeigt und welche Sprache die App nutzt. Deine Karriere wird immer in US-Dollar gespeichert, daher zeigen andere Währungen einen umgerechneten Betrag.',
  'settings.prefs.currency': 'Währung',
  'settings.prefs.currencyHint': 'Ungefähre Umrechnung von USD. Guthaben, Gehalt, Kosten und Rangregeln ändern sich nicht.',
  'settings.prefs.locale': 'Sprache und Region',
  'settings.prefs.localeHint': 'Legt App-Sprache, Geldbeträge, Zahlen und Datum fest.',
  'settings.prefs.currencySet': 'Währung auf {label} gesetzt.',
  'settings.prefs.localeSet': 'Sprache und Region auf {label} gesetzt.',

  // Settings page: default weather source
  'settings.weather.title': 'Standard-Wetterquelle für Flugbriefings',
  'settings.weather.desc':
    'In jedem Briefing kannst du die Quelle wechseln. Diese Einstellung wählt die Quelle, die beim Öffnen eines Umlaufs ausgewählt ist.',
  'settings.weather.currently': 'Aktuell: {label}. {hint}',
  'settings.weather.selectLabel': 'Standard-Wetterquelle',
  'settings.weather.set': 'Standard-Wetterquelle auf {label} gesetzt.',
  'settings.weather.recommendedSuffix': ' (empfohlen)',
  'weather.source.auto': 'Automatisch',
  'weather.source.auto.hint':
    'Versucht BeyondATC, dann SayIntentions, VATSIM, IVAO und zuletzt das Aviation Weather Center.',
  'weather.source.sayintentions.hint':
    'Nutzt deinen SayIntentions-Piloten-API-Schlüssel und den SAPI-Entwicklerschlüssel oder den lokalen SayIntentions-Flugdatenstrom.',
  'weather.source.beyondatc.hint':
    'Liest METAR und ATIS vom BeyondATC-ACARS-Dienst, der auf diesem PC läuft (Port 57698).',
  'weather.source.vatsim.hint': 'Öffentlicher VATSIM-METAR-Feed sowie Live-VATSIM-ATIS und Controller-Positionen.',
  'weather.source.ivao.hint':
    'Öffentlicher IVAO-Netzwerk-Feed und Online-ATIS. Füge unter Integrationen einen IVAO-API-Schlüssel für direktes METAR und TAF an jedem Flughafen hinzu.',

  // Settings page: SimBrief
  'settings.simbrief.eyebrow': 'Flugplanung',
  'settings.simbrief.desc':
    'Gib deine SimBrief-Piloten-ID ein. TurnAround lädt deinen neuesten OFP und hängt ihn an einen Umlauf, wenn Abflug- und Zielflughafen passen.',
  'settings.simbrief.syncing': 'Wird abgeglichen',
  'settings.simbrief.connected': 'Verbunden',
  'settings.simbrief.notSynced': 'Nicht abgeglichen',
  'settings.simbrief.notLinked': 'Nicht verknüpft',
  'settings.simbrief.fieldLabel': 'SimBrief-Piloten-ID',
  'settings.simbrief.numbersOnly': 'Nur Zahlen',
  'settings.simbrief.placeholder': 'z. B. 123456',
  'settings.simbrief.saveTest': 'Speichern & testen',
  'settings.simbrief.unlink': 'Trennen',
  'settings.simbrief.connect': 'Verbinden',
  'settings.simbrief.hintLead': 'Du findest deine Piloten-ID in deinen',
  'settings.simbrief.accountSettings': 'SimBrief-Kontoeinstellungen',
  'settings.simbrief.hintAfter':
    '. TurnAround liest deinen OFP über die öffentliche SimBrief-API mit dem Clientnamen TurnAround. Um einen Umlauf einzureichen, wähle ihn auf der Flugtafel und nutze „Diesen Umlauf in SimBrief einreichen“.',
  'settings.simbrief.linkFailed': 'SimBrief-Verknüpfung fehlgeschlagen.',
  'settings.simbrief.ofpFailed': 'Dein OFP konnte nicht aktualisiert werden.',
  'settings.simbrief.latestOfp': 'Neuester OFP',
  'settings.simbrief.refreshOfp': 'SimBrief-OFP aktualisieren',
  'settings.simbrief.flight': 'Flug',
  'settings.simbrief.aircraft': 'Flugzeug',
  'settings.simbrief.blockTime': 'Blockzeit',
  'settings.simbrief.generated': 'Erstellt',
  'settings.simbrief.route': 'Route',
  'settings.simbrief.noRoute': 'Keine Routenzeichenkette in diesem OFP.',
  'settings.simbrief.fetched': 'Abgerufen {ago}',
  'settings.simbrief.ofpPdf': 'OFP-PDF',
  'settings.simbrief.openSimbrief': 'SimBrief öffnen',
  'settings.simbrief.loadingOfp': 'SimBrief-OFP wird geladen',
  'settings.simbrief.emptyTitle': 'Kein SimBrief-Flugplan verknüpft',
  'settings.simbrief.emptyText':
    'Erstelle in SimBrief einen Flugplan mit dieser Piloten-ID oder reiche einen ausgewählten Umlauf von der Flugtafel ein. Dein neuester OFP erscheint in der Übersicht, auf der Flugtafel und in deinem aktiven Umlauf.',
  'settings.simbrief.invalidId': 'Eine SimBrief-Piloten-ID ist eine Zahl mit 1 bis 7 Ziffern.',
  'settings.simbrief.toastRefreshed': 'SimBrief aktualisiert.',
  'settings.simbrief.toastConnected': 'SimBrief verbunden. Neuester OFP geladen.',
  'settings.simbrief.toastRemoved': 'SimBrief-Verknüpfung entfernt.',
  'settings.simbrief.loadFailed': 'Dein SimBrief-Flugplan konnte nicht geladen werden.',

  // Settings page: MSFS telemetry
  'settings.msfs.title': 'MSFS-Telemetrie',
  'settings.msfs.sub': 'Automatischer PIREP-Import aus Microsoft Flight Simulator 2024',
  'settings.msfs.tagConnected': 'Verbunden',
  'settings.msfs.tagWindowsOnly': 'Nur Windows',
  'settings.msfs.tagWaiting': 'Warte auf MSFS',
  'settings.msfs.desc':
    'TurnAround verbindet sich über SimConnect auf diesem PC mit MSFS. Starte einen Umlauf, fliege ihn von deinem Abflughafen, und TurnAround liest deine Landung direkt aus dem Flugzeug, bewertet sie und reicht den PIREP ein, sobald du auf Rollgeschwindigkeit abbremst. Kein SDK, kein Add-on und keine manuelle Eingabe nötig.',
  'settings.msfs.status': 'Status',
  'settings.msfs.connectedTo': 'Mit {sim} verbunden',
  'settings.msfs.waitingFor': 'Warte auf MSFS',
  'settings.msfs.notSupported': 'Auf diesem PC nicht unterstützt',
  'settings.msfs.unreachable': 'Telemetrieserver nicht erreichbar',
  'settings.msfs.tracking': 'Verfolgung',
  'settings.msfs.noSector': 'Kein Umlauf aktiviert',
  'settings.msfs.lastSample': 'Letzte Probe',
  'settings.msfs.sessionWaiting': 'wartet auf Start',
  'settings.msfs.sessionAirborne': 'im Flug',
  'settings.msfs.sessionRollout': 'Ausrollen',
  'settings.msfs.sessionComplete': 'PIREP bereit',
  'settings.msfs.sessionFailed': 'Prüfung fehlgeschlagen',
  'settings.msfs.feature1':
    'Liest jeden Simulator-Frame über SimConnect, einschließlich G-Last, Nickwinkel, Kurs und Bodenkontakt',
  'settings.msfs.feature2':
    'Prüft den Start am Abflughafen, die Landung auf einer Ziellandebahn, die verfolgte Entfernung und Positionssprünge',
  'settings.msfs.feature3':
    'Misst jeden Landekontakt, bewertet die schlechteste Sinkrate beim Aufsetzen und reicht den PIREP automatisch ein',
  'settings.msfs.feature4': 'Erfordert MSFS-Telemetrie für jeden PIREP; manuelle Landemeldungen werden nicht akzeptiert',

  // Settings page: shared connection test labels
  'settings.test.testing': 'Verbindung wird getestet…',
  'settings.test.failed': 'Verbindungstest fehlgeschlagen.',
  'settings.keyInput.showLabel': '{label} anzeigen',
  'settings.keyInput.hideLabel': '{label} ausblenden',
  'settings.testConnection': 'Verbindung testen',

  // Settings page: VATSIM
  'settings.vatsim.sub': 'Live-METAR, ATIS und Controller-Positionen',
  'settings.vatsim.tag': 'Öffentlich · kein Schlüssel',
  'settings.vatsim.desc':
    'Die öffentlichen Wetter- und Netzwerk-Feeds von VATSIM brauchen kein Konto. TurnAround liest Live-METARs, Online-ATIS und jede Controller-Position an deinem Abflug- und Zielflughafen.',
  'settings.vatsim.feature1': 'METAR-Berichte für jeden Flughafen',
  'settings.vatsim.feature2': 'Online-ATIS-Text und Informationscode',
  'settings.vatsim.feature3': 'Live-VATSIM-Controller mit Frequenzen',
  'settings.vatsim.testOffline': 'Der VATSIM-Netzwerk-Feed hat nicht geantwortet. Versuche es gleich noch einmal.',
  'settings.vatsim.testOk':
    'VATSIM verbunden. EGLL-METAR geladen. {pilots} Piloten und {controllers} Controller sind gerade online.',
  'settings.vatsim.testWarn':
    'Das VATSIM-Netzwerk ist erreichbar ({pilots} Piloten online), aber der METAR-Feed hat kein EGLL zurückgegeben. {note}',

  // Settings page: IVAO
  'settings.ivao.sub': 'Netzwerk-ATC, Online-ATIS und direktes METAR/TAF',
  'settings.ivao.tag': 'Optionaler API-Schlüssel',
  'settings.ivao.desc':
    'Der öffentliche IVAO-Feed liefert Live-Controller, Piloten und Online-ATIS ohne Schlüssel, und TurnAround kann ein METAR aus einem Online-ATIS holen. Für direktes IVAO-METAR und TAF an jedem Flughafen füge deinen kostenlosen IVAO-API-Schlüssel hinzu.',
  'settings.ivao.keyLabel': 'IVAO-API-Schlüssel',
  'settings.ivao.placeholder': 'IVAO-API-Schlüssel einfügen',
  'settings.ivao.keyHint': 'Nur in diesem Browser gespeichert. Wird von deinem lokalen Server für IVAO-Wetterabfragen genutzt.',
  'settings.ivao.saveTest': 'Schlüssel speichern & testen',
  'settings.ivao.removeKey': 'Schlüssel entfernen',
  'settings.ivao.getKey': 'Kostenlosen Schlüssel holen',
  'settings.ivao.keyRemoved': 'IVAO-API-Schlüssel entfernt.',
  'settings.ivao.testOffline': 'Der öffentliche IVAO-Feed hat nicht geantwortet. Versuche es gleich noch einmal.',
  'settings.ivao.testOkKey': 'IVAO verbunden. EGLL-Wetter mit deinem API-Schlüssel geladen. {pilots} Piloten sind online.',
  'settings.ivao.testOkAtis': 'IVAO verbunden. EGLL-Wetter aus Live-Online-ATIS geladen. {pilots} Piloten sind online.',
  'settings.ivao.testWarnDirect': 'Der öffentliche IVAO-Feed ist online ({pilots} Piloten), aber das direkte Wetter ist fehlgeschlagen. {note}',
  'settings.ivao.testWarnNoAtis':
    'Der öffentliche IVAO-Feed ist online ({pilots} Piloten). EGLL hat gerade kein Online-ATIS, daher kam kein METAR zurück. Speichere einen IVAO-API-Schlüssel für direktes METAR und TAF an Flughäfen.',

  // Settings page: SayIntentions
  'settings.si.sub': 'SAPI-Wetter, ATIS und aktive Landebahn',
  'settings.si.tag': 'API-Schlüssel + Entwicklerschlüssel',
  'settings.si.desc':
    'Das SayIntentions-Wetter stammt aus dem SAPI-Dienst und braucht zwei Schlüssel: deinen SayIntentions-Piloten-API-Schlüssel und einen SAPI-Entwicklerschlüssel. Wenn der SayIntentions-Client auf diesem PC läuft, kann TurnAround den API-Schlüssel auch aus seinem lokalen Flugdatenstrom lesen.',
  'settings.si.apiKey': 'SayIntentions-API-Schlüssel',
  'settings.si.apiPlaceholder': 'Piloten-API-Schlüssel',
  'settings.si.devKey': 'SAPI-Entwicklerschlüssel',
  'settings.si.helpSummary': 'Wo finde ich diese Schlüssel?',
  'settings.si.helpBefore':
    'Dein Piloten-API-Schlüssel steht in deinem SayIntentions-Konto oder -Portal. Der SAPI-Entwicklerschlüssel wird von SayIntentions für den API-Zugriff ausgegeben und im',
  'settings.si.helpAfter':
    'Header gesendet. Beide Schlüssel bleiben in diesem Browser und werden nur an deinen lokalen TurnAround-Server gesendet, wenn du Wetter abfragst.',
  'settings.si.saveKeys': 'Schlüssel speichern & testen',
  'settings.si.removeKeys': 'Schlüssel entfernen',
  'settings.si.docs': 'SayIntentions-API-Dokumentation',
  'settings.si.keysRemoved': 'SayIntentions-Schlüssel entfernt.',
  'settings.si.testOk': 'SayIntentions verbunden. EGLL-Wetter über den SAPI-Wetterdienst geladen.',
  'settings.si.testFail': 'SayIntentions hat kein Wetter für EGLL zurückgegeben.',

  // Settings page: BeyondATC
  'settings.batc.sub': 'Lokales ACARS-Wetter und ATIS von diesem PC',
  'settings.batc.tag': 'Lokal · keine Schlüssel',
  'settings.batc.desc':
    'BeyondATC stellt während der Laufzeit einen lokalen Wetterdienst bereit. TurnAround ruft ihn auf deinem eigenen Computer auf — keine Schlüssel und kein Cloud-Konto. Wenn BeyondATC geschlossen ist, geht „Automatisch“ zur nächsten verfügbaren Quelle über.',
  'settings.batc.endpoints': 'Lokale Endpunkte',
  'settings.batc.feature1': 'Starte BeyondATC auf demselben PC wie TurnAround',
  'settings.batc.feature2': 'Aktiviere den lokalen ACARS-/CPDLC-Wetterdienst',
  'settings.batc.feature3': 'Wähle BeyondATC in einem Briefing oder lasse das Wetter auf „Automatisch“',
  'settings.batc.testLocal': 'Lokale Verbindung testen',
  'settings.batc.testOkNoAtis': 'Lokales BeyondATC-ACARS verbunden. EGLL-Wetter von diesem PC geladen.',
  'settings.batc.testOkAtis': 'Lokales BeyondATC-ACARS verbunden. EGLL-Wetter und ATIS von diesem PC geladen.',
  'settings.batc.testWarn':
    'BeyondATC hat auf seinem lokalen Wetterport nicht geantwortet. Starte BeyondATC mit aktiviertem lokalem ACARS-/CPDLC-Dienst auf diesem PC und teste dann erneut.',

  // Settings page: data and privacy
  'settings.data.eyebrow': 'Daten & Datenschutz',
  'settings.data.title': 'Deine Karriere bleibt auf diesem PC',
  'settings.data.desc':
    'TurnAround hat kein Kontosystem und keine Cloud-Datenbank. Deine Karriere, dein Flugbuch und dein Kassenbuch werden in einer lokalen Datei auf diesem PC gespeichert, mit einer Browser-Kopie als Cache. Um auf einen neuen PC umzuziehen, lade ein Karriere-Backup herunter und stelle es dort wieder her. Das Backup enthält deine Karriere und den lokalen Telemetrie-Signaturschlüssel, damit verifizierte PIREPs nach dem Import weiter gültig sind. Halte das Backup privat und teile es nicht. API-Schlüssel bleiben in diesem Browser und sind nie enthalten.',
  'settings.data.item1': 'Karriere, Flugbuch, Kassenbuch und aktiver Umlauf: in einer lokalen Datei auf diesem PC gespeichert',
  'settings.data.item2': 'Karriere-Backup: JSON-Datei mit deinem Fortschritt und dem Telemetrie-Signaturschlüssel',
  'settings.data.item3': 'SimBrief-, Wetter- und Netzwerk-API-Schlüssel: in diesem Browser gespeichert, nie in einem Backup',
  'settings.data.item4': 'Beim Zurücksetzen deiner Karriere bleiben Integrationen und API-Schlüssel erhalten',
  'settings.data.download': 'Karriere-Backup herunterladen',
  'settings.data.preparing': 'Backup wird vorbereitet…',
  'settings.data.restoreFrom': 'Aus Backup wiederherstellen',
  'settings.data.reset': 'Karriere zurücksetzen',
  'settings.data.chooseFile': 'Karriere-Backup-Datei auswählen',
  'settings.data.note': 'Backup-Datei: JSON · Telemetrieschlüssel enthalten · API-Schlüssel ausgeschlossen',
  'settings.data.tooLarge': 'Diese Datei ist zu groß für ein TurnAround-Backup.',
  'settings.data.readFailed': 'Diese Backup-Datei konnte nicht gelesen werden.',
  'settings.data.backupDownloaded': 'Backup heruntergeladen: {filename}',
  'settings.data.exportFailed': 'Deine Karriere konnte nicht exportiert werden.',
  'settings.data.restored': 'Karriere aus {filename} wiederhergestellt.',
  'settings.data.restoreFailed': 'Das Backup konnte nicht wiederhergestellt werden.',
  'settings.data.resetToast': 'Karriere zurückgesetzt. Deine Integrationen und API-Schlüssel bleiben gespeichert.',

  // Settings page: restore backup modal
  'settings.import.kicker': 'Backup wiederherstellen',
  'settings.import.title': 'Deine Karriere durch dieses Backup ersetzen?',
  'settings.import.keep': 'Aktuelle Karriere behalten',
  'settings.import.restore': 'Karriere wiederherstellen',
  'settings.import.restoring': 'Wird wiederhergestellt…',
  'settings.import.summary': '{name} · {hours} h · {sectors} Umläufe · {pireps} PIREPs',
  'settings.import.exported': 'Exportiert {date} · {filename}',
  'settings.import.dateUnknown': 'Datum unbekannt',
  'settings.import.infoReplace':
    'Dies ersetzt deine aktuelle Karriere auf diesem PC, einschließlich der lokalen Karrieredatei. Deine API-Schlüssel bleiben gespeichert.',
  'settings.import.infoKeyPresent':
    'Das Backup enthält seinen Telemetrie-Signaturschlüssel, daher funktionieren verifizierte PIREPs auf diesem PC weiter.',
  'settings.import.infoKeyMissing':
    'Dieses Backup hat keinen Telemetrie-Signaturschlüssel. Verifizierte PIREPs darin können nicht geprüft werden, es sei denn, der aktuelle PC hat seinen Schlüssel bereits.',

  // Settings page: reset career modal
  'settings.reset.kicker': 'Gefahrenbereich',
  'settings.reset.title': 'Deine Karriere zurücksetzen?',
  'settings.reset.keep': 'Meine Karriere behalten',
  'settings.reset.body':
    'Dies löscht dein Pilotenprofil, {sectors} Karriere-Umläufe, {pireps} PIREPs, das Kassenbuch und {tail} dauerhaft von diesem PC, einschließlich der lokalen Karrieredatei. Du kehrst zum Einrichtungsbildschirm zurück.',
  'settings.reset.activeSector': 'aktiven Umlauf',
  'settings.reset.savedProgress': 'gespeicherten Fortschritt',
  'settings.reset.info': 'Integrationen bleiben gespeichert: Deine SimBrief-Piloten-ID, die Standard-Wetterquelle und API-Schlüssel werden behalten.',
};
