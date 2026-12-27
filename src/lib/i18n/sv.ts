import type { Catalog } from './en';

export const sv: Catalog = {
  // Common labels
  'common.appTagline': 'Kompanjon för flygkarriär',
  'common.closeDialog': 'Stäng dialog',
  'common.dismissNotification': 'Stäng avisering',
  'common.landingGrade': 'Landningsbetyg {grade}, {overall} av 100',
  'common.retry': 'Försök igen',
  'common.loading': 'Läser in…',
  'common.save': 'Spara',
  'common.cancel': 'Avbryt',
  'common.close': 'Stäng',
  'common.remove': 'Ta bort',
  'common.show': 'Visa',
  'common.hide': 'Dölj',
  'common.live': 'LIVE',

  // Main navigation and shell
  'nav.sidebar': 'Sidofält',
  'nav.mainNavigation': 'Huvudnavigering',
  'nav.openNavigation': 'Öppna navigering',
  'nav.closeNavigation': 'Stäng navigering',
  'nav.group.flightOps': 'Flygdrift',
  'nav.group.career': 'Pilotkarriär',
  'nav.overview': 'Översikt',
  'nav.flights': 'Flygtavla',
  'nav.freeflight': 'Friflygning',
  'nav.active': 'Aktiv sträcka',
  'nav.logbook': 'Loggbok',
  'nav.career': 'Flygbolagskontor',
  'nav.training': 'Akademi',
  'nav.finances': 'Ekonomi',
  'nav.integrations': 'Integrationer',
  'nav.debrief': 'Utvärdering',
  'nav.openAirlineOffice': 'Öppna flygbolagskontoret',
  'nav.employedBy': 'Anställd av',
  'nav.status': 'Status',
  'nav.freeAgent': 'Fri agent',
  'nav.baseLabel': 'Bas {code}',
  'nav.trackCargo': 'Godsspår',
  'nav.trackPassenger': 'Passagerarspår',
  'nav.offerBadgeOne': '1 erbjudande klart att signera',
  'nav.offerBadgeMany': '{count} erbjudanden klara att signera',
  'nav.localFile': 'Lokal fil',
  'nav.localFileTitle': 'Karriär, loggbok och konto sparas i en lokal fil på den här datorn.',
  'nav.utcClockLabel': 'Aktuell tid i UTC',
  'nav.returnToActive': 'Tillbaka till din aktiva sträcka',
  'nav.activeChip': 'Aktiv: {origin} → {destination}',
  'nav.msfsStatus': 'MSFS-status: {status}',
  'nav.chip.simbriefSyncing': 'SimBrief synkar',
  'nav.chip.simbriefLinked': 'SimBrief kopplat',
  'nav.chip.simbriefIssue': 'Problem med SimBrief',
  'nav.chip.simbriefConnect': 'Anslut SimBrief',
  'nav.chip.msfsChecking': 'MSFS kontrollerar',
  'nav.chip.msfsConnected': 'MSFS anslutet',
  'nav.chip.msfsConnectedSim': 'MSFS anslutet · {sim}',
  'nav.chip.msfsNotConnected': 'MSFS inte anslutet',
  'nav.chip.msfsConnecting': 'MSFS ansluter',
  'nav.msfsTitleConnected': 'Anslutet till {sim}. Öppna Integrationer.',
  'nav.msfsTitleConnectedAircraft': 'Anslutet till {sim} · {aircraft}. Öppna Integrationer.',
  'nav.msfsTitleUnsupported': 'MSFS-telemetri finns bara på Windows, där Microsoft Flight Simulator körs.',
  'nav.msfsTitleStart': 'Starta MSFS 2024 för att ansluta telemetri. Öppna Integrationer.',
  'nav.simbriefChipTitle': 'SimBrief kopplat · senaste OFP {origin} → {destination}',
  'nav.openIntegrations': 'Öppna Integrationer',
  'nav.reminderKicker': 'Flygpåminnelse · {date}',
  'nav.reminderDeparts': '{flightNo} · {origin} → {destination} avgår om {minutes} min',
  'nav.reminderDetail': 'Avgår {time} lokal tid ({city}). Detta är bara en plan; starta när du vill.',
  'nav.startSector': 'Starta sträcka',
  'nav.openBriefing': 'Öppna briefing',
  'nav.dismissReminder': 'Stäng flygpåminnelse',
  'nav.loadingCareer': 'Läser in din karriärfil…',
  'nav.crumbAgent': 'Fri agent · TurnAround',

  // Settings page: header and preferences
  'settings.kicker': 'Integrationer · Anslutningar',
  'settings.title': 'Integrationer',
  'settings.subtitle':
    'Anslut SimBrief, välj hur liveväder hämtas för briefingar och anslut SayIntentions, BeyondATC, VATSIM eller IVAO. Allt körs på den här datorn.',
  'settings.prefs.eyebrow': 'Preferenser',
  'settings.prefs.title': 'Valuta och språk',
  'settings.prefs.subtitle':
    'Välj hur TurnAround visar pengar, siffror och datum, och vilket språk appen använder. Din karriär sparas alltid i amerikanska dollar, så andra valutor visar ett omräknat belopp.',
  'settings.prefs.currency': 'Valuta',
  'settings.prefs.currencyHint': 'Ungefärlig omräkning från USD. Saldo, lön, kostnader och gradregler ändras inte.',
  'settings.prefs.locale': 'Språk och region',
  'settings.prefs.localeHint': 'Ställer in appens språk, pengar, siffror och datum.',
  'settings.prefs.currencySet': 'Valuta inställd på {label}.',
  'settings.prefs.localeSet': 'Språk och region inställda på {label}.',

  // Settings page: default weather source
  'settings.weather.title': 'Standardväderkälla för flygbriefingar',
  'settings.weather.desc':
    'Varje briefing låter dig byta källa. Den här inställningen väljer källan som är vald när du öppnar en sträcka.',
  'settings.weather.currently': 'Nu: {label}. {hint}',
  'settings.weather.selectLabel': 'Standardväderkälla',
  'settings.weather.set': 'Standardväderkälla inställd på {label}.',
  'settings.weather.recommendedSuffix': ' (rekommenderad)',
  'weather.source.auto': 'Auto',
  'weather.source.auto.hint':
    'Provar BeyondATC, sedan SayIntentions, VATSIM, IVAO och sist Aviation Weather Center.',
  'weather.source.sayintentions.hint':
    'Använder din pilot-API-nyckel för SayIntentions och SAPI-utvecklarnyckeln, eller det lokala flygflödet från SayIntentions.',
  'weather.source.beyondatc.hint':
    'Läser METAR och ATIS från BeyondATC ACARS-tjänsten som körs på den här datorn (port 57698).',
  'weather.source.vatsim.hint': 'Öppen METAR-feed från VATSIM, plus live-ATIS och kontrollantpositioner från VATSIM.',
  'weather.source.ivao.hint':
    'Öppen nätverksfeed och online-ATIS från IVAO. Lägg till en IVAO API-nyckel i Integrationer för direkt METAR och TAF på alla flygplatser.',

  // Settings page: SimBrief
  'settings.simbrief.eyebrow': 'Flygplanering',
  'settings.simbrief.desc':
    'Ange ditt SimBrief Pilot ID. TurnAround hämtar din senaste OFP och kopplar den till en sträcka när start- och målflygplatsen matchar.',
  'settings.simbrief.syncing': 'Synkar',
  'settings.simbrief.connected': 'Anslutet',
  'settings.simbrief.notSynced': 'Inte synkat',
  'settings.simbrief.notLinked': 'Inte kopplat',
  'settings.simbrief.fieldLabel': 'SimBrief Pilot ID',
  'settings.simbrief.numbersOnly': 'Endast siffror',
  'settings.simbrief.placeholder': 't.ex. 123456',
  'settings.simbrief.saveTest': 'Spara och testa',
  'settings.simbrief.unlink': 'Koppla från',
  'settings.simbrief.connect': 'Anslut',
  'settings.simbrief.hintLead': 'Hitta ditt Pilot ID i dina',
  'settings.simbrief.accountSettings': 'inställningar för SimBrief-kontot',
  'settings.simbrief.hintAfter':
    '. TurnAround läser din OFP via det öppna SimBrief-API:et med klientnamnet TurnAround. För att lämna in en sträcka, välj den på Flygtavlan och använd File this sector in SimBrief.',
  'settings.simbrief.linkFailed': 'Kunde inte koppla SimBrief.',
  'settings.simbrief.ofpFailed': 'Kunde inte uppdatera din OFP.',
  'settings.simbrief.latestOfp': 'Senaste OFP',
  'settings.simbrief.refreshOfp': 'Uppdatera SimBrief OFP',
  'settings.simbrief.flight': 'Flyg',
  'settings.simbrief.aircraft': 'Flygplan',
  'settings.simbrief.blockTime': 'Blocktid',
  'settings.simbrief.generated': 'Skapad',
  'settings.simbrief.route': 'Rutt',
  'settings.simbrief.noRoute': 'Ingen ruttsträng i denna OFP.',
  'settings.simbrief.fetched': 'Hämtad {ago}',
  'settings.simbrief.ofpPdf': 'OFP PDF',
  'settings.simbrief.openSimbrief': 'Öppna SimBrief',
  'settings.simbrief.loadingOfp': 'Läser in SimBrief OFP',
  'settings.simbrief.emptyTitle': 'Ingen SimBrief-plan kopplad',
  'settings.simbrief.emptyText':
    'Skapa en färdplan i SimBrief med detta Pilot ID, eller lämna in en vald sträcka från Flygtavlan. Din senaste OFP visas på Översikten, på Flygtavlan och i din aktiva sträcka.',
  'settings.simbrief.invalidId': 'Ett SimBrief Pilot ID är ett nummer med 1 till 7 siffror.',
  'settings.simbrief.toastRefreshed': 'SimBrief uppdaterat.',
  'settings.simbrief.toastConnected': 'SimBrief anslutet. Senaste OFP har lästs in.',
  'settings.simbrief.toastRemoved': 'SimBrief-kopplingen togs bort.',
  'settings.simbrief.loadFailed': 'Kunde inte läsa in din SimBrief-flygplanering.',

  // Settings page: MSFS telemetry
  'settings.msfs.title': 'MSFS-telemetri',
  'settings.msfs.sub': 'Automatisk PIREP-import från Microsoft Flight Simulator 2024',
  'settings.msfs.tagConnected': 'Anslutet',
  'settings.msfs.tagWindowsOnly': 'Endast Windows',
  'settings.msfs.tagWaiting': 'Väntar på MSFS',
  'settings.msfs.desc':
    'TurnAround ansluter till MSFS via SimConnect på den här datorn. Starta en sträcka, flyg den från din avreseplats och TurnAround läser din landning direkt från flygplanet, ger betyg och skickar PIREP när du saktar ner till taxifart. Inget SDK, tillägg eller manuell inmatning behövs.',
  'settings.msfs.status': 'Status',
  'settings.msfs.connectedTo': 'Anslutet till {sim}',
  'settings.msfs.waitingFor': 'Väntar på MSFS',
  'settings.msfs.notSupported': 'Stöds inte på den här datorn',
  'settings.msfs.unreachable': 'Telemetriservern kan inte nås',
  'settings.msfs.tracking': 'Spårning',
  'settings.msfs.noSector': 'Ingen sträcka förberedd',
  'settings.msfs.lastSample': 'Senaste prov',
  'settings.msfs.sessionWaiting': 'väntar på start',
  'settings.msfs.sessionAirborne': 'i luften',
  'settings.msfs.sessionRollout': 'rullning',
  'settings.msfs.sessionComplete': 'PIREP klar',
  'settings.msfs.sessionFailed': 'verifiering misslyckades',
  'settings.msfs.feature1':
    'Läser varje bildruta i simulatorn via SimConnect, inklusive G-belastning, nosläge, kurs och markkontakt',
  'settings.msfs.feature2':
    'Kontrollerar start på avreseplatsen, sättning på en landningsbana på målflygplatsen, spårad distans och positionshopp',
  'settings.msfs.feature3':
    'Mäter varje landningskontakt, betygsätter den hårdaste sättningshastigheten och skickar PIREP automatiskt',
  'settings.msfs.feature4': 'Kräver MSFS-telemetri för varje PIREP; manuella landningsrapporter godtas inte',

  // Settings page: shared connection test labels
  'settings.test.testing': 'Testar anslutning…',
  'settings.test.failed': 'Anslutningstestet misslyckades.',
  'settings.keyInput.showLabel': 'Visa {label}',
  'settings.keyInput.hideLabel': 'Dölj {label}',
  'settings.testConnection': 'Testa anslutning',

  // Settings page: VATSIM
  'settings.vatsim.sub': 'Live-METAR, ATIS och kontrollantpositioner',
  'settings.vatsim.tag': 'Öppen · ingen nyckel',
  'settings.vatsim.desc':
    'VATSIM:s öppna väder- och nätverksfeeds kräver inget konto. TurnAround läser live-METAR, online-ATIS och varje kontrollantposition på dina avrese- och ankomstflygplatser.',
  'settings.vatsim.feature1': 'METAR-rapporter för alla flygplatser',
  'settings.vatsim.feature2': 'Online-ATIS-text och informationskod',
  'settings.vatsim.feature3': 'Aktiva VATSIM-kontrollanter med frekvenser',
  'settings.vatsim.testOffline': 'VATSIM:s nätverksfeed svarade inte. Försök igen om en stund.',
  'settings.vatsim.testOk':
    'VATSIM anslutet. EGLL METAR inläst. {pilots} piloter och {controllers} kontrollanter är online just nu.',
  'settings.vatsim.testWarn':
    'VATSIM-nätverket går att nå ({pilots} piloter online), men METAR-feeden returnerade inte EGLL. {note}',

  // Settings page: IVAO
  'settings.ivao.sub': 'Nätverks-ATC, online-ATIS och direkt METAR/TAF',
  'settings.ivao.tag': 'Valfri API-nyckel',
  'settings.ivao.desc':
    'IVAO:s öppna feed ger aktiva kontrollanter, piloter och online-ATIS utan nyckel, och TurnAround kan hämta en METAR från en online-ATIS. För direkt IVAO METAR och TAF på alla flygplatser, lägg till din kostnadsfria IVAO API-nyckel.',
  'settings.ivao.keyLabel': 'IVAO API-nyckel',
  'settings.ivao.placeholder': 'Klistra in din IVAO API-nyckel',
  'settings.ivao.keyHint': 'Sparas bara i den här webbläsaren. Används av din lokala server för IVAO-väderförfrågningar.',
  'settings.ivao.saveTest': 'Spara nyckel och testa',
  'settings.ivao.removeKey': 'Ta bort nyckel',
  'settings.ivao.getKey': 'Skaffa en kostnadsfri nyckel',
  'settings.ivao.keyRemoved': 'IVAO API-nyckeln togs bort.',
  'settings.ivao.testOffline': 'IVAO:s öppna feed svarade inte. Försök igen om en stund.',
  'settings.ivao.testOkKey': 'IVAO anslutet. EGLL-väder inläst med din API-nyckel. {pilots} piloter är online.',
  'settings.ivao.testOkAtis': 'IVAO anslutet. EGLL-väder inläst från live online-ATIS. {pilots} piloter är online.',
  'settings.ivao.testWarnDirect': 'IVAO:s öppna feed är online ({pilots} piloter), men direktväder misslyckades. {note}',
  'settings.ivao.testWarnNoAtis':
    'IVAO:s öppna feed är online ({pilots} piloter). EGLL har ingen online-ATIS just nu, så ingen METAR kom tillbaka. Spara en IVAO API-nyckel för direkt METAR- och TAF-täckning på flygplatser.',

  // Settings page: SayIntentions
  'settings.si.sub': 'SAPI-väder, ATIS och aktiv landningsbana',
  'settings.si.tag': 'API-nyckel + utvecklarnyckel',
  'settings.si.desc':
    'SayIntentions-väder kommer från dess SAPI-tjänst och kräver två nycklar: din SayIntentions pilot-API-nyckel och en SAPI-utvecklarnyckel. Om SayIntentions-klienten körs på den här datorn kan TurnAround också läsa API-nyckeln från dess lokala flygflöde.',
  'settings.si.apiKey': 'SayIntentions API-nyckel',
  'settings.si.apiPlaceholder': 'Pilot-API-nyckel',
  'settings.si.devKey': 'SAPI-utvecklarnyckel',
  'settings.si.helpSummary': 'Var hittar jag dessa nycklar?',
  'settings.si.helpBefore':
    'Din pilot-API-nyckel finns i ditt SayIntentions-konto eller din portal. SAPI-utvecklarnyckeln utfärdas av SayIntentions för API-åtkomst och skickas i',
  'settings.si.helpAfter':
    'headern. Båda nycklarna stannar i den här webbläsaren och skickas bara till din lokala TurnAround-server när du begär väder.',
  'settings.si.saveKeys': 'Spara nycklar och testa',
  'settings.si.removeKeys': 'Ta bort nycklar',
  'settings.si.docs': 'SayIntentions API-dokumentation',
  'settings.si.keysRemoved': 'SayIntentions-nycklarna togs bort.',
  'settings.si.testOk': 'SayIntentions anslutet. EGLL-väder inläst via SAPI-vädertjänsten.',
  'settings.si.testFail': 'SayIntentions returnerade inget väder för EGLL.',

  // Settings page: BeyondATC
  'settings.batc.sub': 'Lokalt ACARS-väder och ATIS från den här datorn',
  'settings.batc.tag': 'Lokalt · inga nycklar',
  'settings.batc.desc':
    'BeyondATC tillhandahåller en lokal vädertjänst medan det körs. TurnAround anropar den på din egen dator – inga nycklar och inget molnkonto. När BeyondATC är stängt går Auto vidare till nästa tillgängliga källa.',
  'settings.batc.endpoints': 'Lokala slutpunkter',
  'settings.batc.feature1': 'Starta BeyondATC på samma dator som TurnAround',
  'settings.batc.feature2': 'Aktivera dess lokala ACARS-/CPDLC-vädertjänst',
  'settings.batc.feature3': 'Välj BeyondATC i en briefing, eller låt vädret stå på Auto',
  'settings.batc.testLocal': 'Testa lokal anslutning',
  'settings.batc.testOkNoAtis': 'BeyondATC lokala ACARS anslutet. EGLL-väder inläst från den här datorn.',
  'settings.batc.testOkAtis': 'BeyondATC lokala ACARS anslutet. EGLL-väder och ATIS inlästa från den här datorn.',
  'settings.batc.testWarn':
    'BeyondATC svarade inte på sin lokala väderport. Starta BeyondATC med den lokala ACARS-/CPDLC-tjänsten aktiverad på den här datorn och testa igen.',

  // Settings page: data and privacy
  'settings.data.eyebrow': 'Data och integritet',
  'settings.data.title': 'Din karriär stannar på den här datorn',
  'settings.data.desc':
    'TurnAround har inget kontosystem och ingen molndatabas. Din karriär, loggbok och konto sparas i en lokal fil på den här datorn, med en kopia i webbläsaren som cache. För att flytta till en ny dator, ladda ner en karriärsäkerhetskopia och återställ den där. Säkerhetskopian innehåller din karriär och den lokala signeringsnyckeln för telemetri, så verifierade PIREP valideras fortfarande efter import. Håll säkerhetskopian privat och dela den inte. API-nycklar stannar i den här webbläsaren och ingår aldrig.',
  'settings.data.item1': 'Karriär, loggbok, konto och aktiv sträcka: sparas i en lokal fil på den här datorn',
  'settings.data.item2': 'Karriärsäkerhetskopia: JSON-fil med dina framsteg och signeringsnyckeln för telemetri',
  'settings.data.item3': 'API-nycklar för SimBrief, väder och nätverk: sparas i den här webbläsaren, aldrig i en säkerhetskopia',
  'settings.data.item4': 'Om du återställer din karriär behålls Integrationer och API-nycklar',
  'settings.data.download': 'Ladda ner karriärsäkerhetskopia',
  'settings.data.preparing': 'Förbereder säkerhetskopia…',
  'settings.data.restoreFrom': 'Återställ från säkerhetskopia',
  'settings.data.reset': 'Återställ karriär',
  'settings.data.chooseFile': 'Välj en karriärsäkerhetskopia',
  'settings.data.note': 'Säkerhetskopia: JSON · telemetrinyckel ingår · API-nycklar uteslutna',
  'settings.data.tooLarge': 'Den filen är för stor för att vara en TurnAround-säkerhetskopia.',
  'settings.data.readFailed': 'Kunde inte läsa säkerhetskopian.',
  'settings.data.backupDownloaded': 'Säkerhetskopia nedladdad: {filename}',
  'settings.data.exportFailed': 'Kunde inte exportera din karriär.',
  'settings.data.restored': 'Karriären återställd från {filename}.',
  'settings.data.restoreFailed': 'Kunde inte återställa säkerhetskopian.',
  'settings.data.resetToast': 'Karriären återställd. Dina integrationer och API-nycklar sparas.',

  // Settings page: restore backup modal
  'settings.import.kicker': 'Återställ säkerhetskopia',
  'settings.import.title': 'Ersätta din karriär med den här säkerhetskopian?',
  'settings.import.keep': 'Behåll nuvarande karriär',
  'settings.import.restore': 'Återställ karriär',
  'settings.import.restoring': 'Återställer…',
  'settings.import.summary': '{name} · {hours} h · {sectors} sträckor · {pireps} PIREP',
  'settings.import.exported': 'Exporterad {date} · {filename}',
  'settings.import.dateUnknown': 'datum okänt',
  'settings.import.infoReplace':
    'Detta ersätter din nuvarande karriär på den här datorn, inklusive den lokala karriärfilen. Dina API-nycklar sparas.',
  'settings.import.infoKeyPresent':
    'Säkerhetskopian innehåller sin signeringsnyckel för telemetri, så verifierade PIREP fortsätter att fungera på den här datorn.',
  'settings.import.infoKeyMissing':
    'Den här säkerhetskopian saknar signeringsnyckel för telemetri. Verifierade PIREP i den kan inte kontrolleras om inte den aktuella datorn redan har nyckeln.',

  // Settings page: reset career modal
  'settings.reset.kicker': 'Riskzon',
  'settings.reset.title': 'Återställa din karriär?',
  'settings.reset.keep': 'Behåll min karriär',
  'settings.reset.body':
    'Detta raderar permanent din pilotprofil, {sectors} karriärsträckor, {pireps} PIREP, kontot och {tail} från den här datorn, inklusive den lokala karriärfilen. Du kommer tillbaka till uppstartsfönstret.',
  'settings.reset.activeSector': 'aktiv sträcka',
  'settings.reset.savedProgress': 'sparade framsteg',
  'settings.reset.info': 'Integrationer sparas: ditt SimBrief Pilot ID, standardväderkälla och API-nycklar behålls.',
};
