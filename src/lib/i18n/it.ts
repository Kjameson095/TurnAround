import type { Catalog } from './en';

export const it: Catalog = {
  // Common labels
  'common.appTagline': 'Compagno di carriera in compagnia aerea',
  'common.closeDialog': 'Chiudi finestra di dialogo',
  'common.dismissNotification': 'Chiudi notifica',
  'common.landingGrade': 'Voto atterraggio {grade}, {overall} su 100',
  'common.retry': 'Riprova',
  'common.loading': 'Caricamento…',
  'common.save': 'Salva',
  'common.cancel': 'Annulla',
  'common.close': 'Chiudi',
  'common.remove': 'Rimuovi',
  'common.show': 'Mostra',
  'common.hide': 'Nascondi',
  'common.live': 'LIVE',

  // Main navigation and shell
  'nav.sidebar': 'Barra laterale',
  'nav.mainNavigation': 'Navigazione principale',
  'nav.openNavigation': 'Apri la navigazione',
  'nav.closeNavigation': 'Chiudi la navigazione',
  'nav.group.flightOps': 'Operazioni di volo',
  'nav.group.career': 'Carriera di pilota',
  'nav.overview': 'Panoramica',
  'nav.flights': 'Tabellone voli',
  'nav.freeflight': 'Volo libero',
  'nav.active': 'Settore attivo',
  'nav.logbook': 'Registro di volo',
  'nav.career': 'Ufficio compagnia',
  'nav.training': 'Accademia',
  'nav.finances': 'Finanze',
  'nav.integrations': 'Integrazioni',
  'nav.debrief': 'Debriefing',
  'nav.openAirlineOffice': 'Apri l\'ufficio compagnia',
  'nav.employedBy': 'Assunto da',
  'nav.status': 'Stato',
  'nav.freeAgent': 'Pilota libero',
  'nav.baseLabel': 'Base {code}',
  'nav.trackCargo': 'Ramo cargo',
  'nav.trackPassenger': 'Ramo passeggeri',
  'nav.offerBadgeOne': '1 offerta pronta da firmare',
  'nav.offerBadgeMany': '{count} offerte pronte da firmare',
  'nav.localFile': 'File locale',
  'nav.localFileTitle': 'Carriera, registro di volo e registro contabile sono salvati in un file locale su questo PC.',
  'nav.utcClockLabel': 'Ora attuale in UTC',
  'nav.returnToActive': 'Torna al tuo settore attivo',
  'nav.activeChip': 'Attivo: {origin} → {destination}',
  'nav.msfsStatus': 'Stato MSFS: {status}',
  'nav.chip.simbriefSyncing': 'Sincronizzazione SimBrief',
  'nav.chip.simbriefLinked': 'SimBrief collegato',
  'nav.chip.simbriefIssue': 'Problema con SimBrief',
  'nav.chip.simbriefConnect': 'Collega SimBrief',
  'nav.chip.msfsChecking': 'Controllo MSFS',
  'nav.chip.msfsConnected': 'MSFS collegato',
  'nav.chip.msfsConnectedSim': 'MSFS collegato · {sim}',
  'nav.chip.msfsNotConnected': 'MSFS non collegato',
  'nav.chip.msfsConnecting': 'Connessione a MSFS',
  'nav.msfsTitleConnected': 'Collegato a {sim}. Apri Integrazioni.',
  'nav.msfsTitleConnectedAircraft': 'Collegato a {sim} · {aircraft}. Apri Integrazioni.',
  'nav.msfsTitleUnsupported': 'La telemetria MSFS è disponibile solo su Windows, dove gira Microsoft Flight Simulator.',
  'nav.msfsTitleStart': 'Avvia MSFS 2024 per collegare la telemetria. Apri Integrazioni.',
  'nav.simbriefChipTitle': 'SimBrief collegato · ultimo OFP {origin} → {destination}',
  'nav.openIntegrations': 'Apri Integrazioni',
  'nav.reminderKicker': 'Promemoria volo · {date}',
  'nav.reminderDeparts': '{flightNo} · {origin} → {destination} parte tra {minutes} min',
  'nav.reminderDetail': 'Parte alle {time} locali ({city}). Questo è solo un piano; inizia quando vuoi.',
  'nav.startSector': 'Inizia settore',
  'nav.openBriefing': 'Apri briefing',
  'nav.dismissReminder': 'Chiudi il promemoria volo',
  'nav.loadingCareer': 'Caricamento del file di carriera…',
  'nav.crumbAgent': 'Pilota libero · TurnAround',

  // Settings page: header and preferences
  'settings.kicker': 'Integrazioni · Connessioni',
  'settings.title': 'Integrazioni',
  'settings.subtitle':
    'Collega SimBrief, scegli come scaricare il meteo in tempo reale per i briefing e collega SayIntentions, BeyondATC, VATSIM o IVAO. Tutto gira su questo PC.',
  'settings.prefs.eyebrow': 'Preferenze',
  'settings.prefs.title': 'Valuta e lingua',
  'settings.prefs.subtitle':
    'Scegli come TurnAround mostra denaro, numeri e date e quale lingua usa l\'app. La tua carriera è sempre salvata in dollari USA, quindi le altre valute mostrano un importo convertito.',
  'settings.prefs.currency': 'Valuta',
  'settings.prefs.currencyHint': 'Conversione approssimativa da USD. Saldo, paghe, costi e regole di grado non cambiano.',
  'settings.prefs.locale': 'Lingua e area',
  'settings.prefs.localeHint': 'Imposta la lingua dell\'app, il denaro, i numeri e le date.',
  'settings.prefs.currencySet': 'Valuta impostata su {label}.',
  'settings.prefs.localeSet': 'Lingua e area impostate su {label}.',

  // Settings page: default weather source
  'settings.weather.title': 'Fonte meteo predefinita per i briefing di volo',
  'settings.weather.desc':
    'Ogni briefing permette di cambiare fonte. Questa impostazione sceglie la fonte selezionata quando apri un settore.',
  'settings.weather.currently': 'Attuale: {label}. {hint}',
  'settings.weather.selectLabel': 'Fonte meteo predefinita',
  'settings.weather.set': 'Fonte meteo predefinita impostata su {label}.',
  'settings.weather.recommendedSuffix': ' (consigliata)',
  'weather.source.auto': 'Automatica',
  'weather.source.auto.hint':
    'Prova BeyondATC, poi SayIntentions, VATSIM, IVAO e infine l\'Aviation Weather Center.',
  'weather.source.sayintentions.hint':
    'Usa la tua chiave API pilota di SayIntentions e la chiave sviluppatore SAPI, oppure il feed di volo locale di SayIntentions.',
  'weather.source.beyondatc.hint':
    'Legge METAR e ATIS dal servizio ACARS di BeyondATC in esecuzione su questo PC (porta 57698).',
  'weather.source.vatsim.hint': 'Feed METAR pubblico VATSIM, più ATIS VATSIM in tempo reale e posizioni dei controllori.',
  'weather.source.ivao.hint':
    'Feed di rete pubblico IVAO e ATIS online. Aggiungi una chiave API IVAO in Integrazioni per METAR e TAF diretti in qualsiasi aeroporto.',

  // Settings page: SimBrief
  'settings.simbrief.eyebrow': 'Pianificazione volo',
  'settings.simbrief.desc':
    'Inserisci il tuo ID pilota SimBrief. TurnAround scarica l\'ultimo OFP e lo allega a un settore quando partenza e destinazione corrispondono.',
  'settings.simbrief.syncing': 'Sincronizzazione',
  'settings.simbrief.connected': 'Collegato',
  'settings.simbrief.notSynced': 'Non sincronizzato',
  'settings.simbrief.notLinked': 'Non collegato',
  'settings.simbrief.fieldLabel': 'ID pilota SimBrief',
  'settings.simbrief.numbersOnly': 'Solo numeri',
  'settings.simbrief.placeholder': 'es. 123456',
  'settings.simbrief.saveTest': 'Salva e prova',
  'settings.simbrief.unlink': 'Scollega',
  'settings.simbrief.connect': 'Collega',
  'settings.simbrief.hintLead': 'Trovi il tuo ID pilota nelle',
  'settings.simbrief.accountSettings': 'impostazioni dell\'account SimBrief',
  'settings.simbrief.hintAfter':
    '. TurnAround legge il tuo OFP tramite l\'API pubblica di SimBrief con il nome client TurnAround. Per inviare un settore, selezionalo sul tabellone voli e usa «Invia questo settore in SimBrief».',
  'settings.simbrief.linkFailed': 'Collegamento SimBrief non riuscito.',
  'settings.simbrief.ofpFailed': 'Impossibile aggiornare il tuo OFP.',
  'settings.simbrief.latestOfp': 'Ultimo OFP',
  'settings.simbrief.refreshOfp': 'Aggiorna OFP SimBrief',
  'settings.simbrief.flight': 'Volo',
  'settings.simbrief.aircraft': 'Aeromobile',
  'settings.simbrief.blockTime': 'Tempo di blocco',
  'settings.simbrief.generated': 'Generato',
  'settings.simbrief.route': 'Rotta',
  'settings.simbrief.noRoute': 'Nessuna stringa di rotta in questo OFP.',
  'settings.simbrief.fetched': 'Scaricato {ago}',
  'settings.simbrief.ofpPdf': 'PDF OFP',
  'settings.simbrief.openSimbrief': 'Apri SimBrief',
  'settings.simbrief.loadingOfp': 'Caricamento OFP SimBrief',
  'settings.simbrief.emptyTitle': 'Nessun piano SimBrief collegato',
  'settings.simbrief.emptyText':
    'Genera un piano di volo in SimBrief con questo ID pilota o invia un settore selezionato dal tabellone voli. Il tuo ultimo OFP apparirà nella Panoramica, sul tabellone voli e nel tuo settore attivo.',
  'settings.simbrief.invalidId': 'Un ID pilota SimBrief è un numero da 1 a 7 cifre.',
  'settings.simbrief.toastRefreshed': 'SimBrief aggiornato.',
  'settings.simbrief.toastConnected': 'SimBrief collegato. Ultimo OFP caricato.',
  'settings.simbrief.toastRemoved': 'Collegamento SimBrief rimosso.',
  'settings.simbrief.loadFailed': 'Impossibile caricare il tuo piano di volo SimBrief.',

  // Settings page: MSFS telemetry
  'settings.msfs.title': 'Telemetria MSFS',
  'settings.msfs.sub': 'Importazione automatica dei PIREP da Microsoft Flight Simulator 2024',
  'settings.msfs.tagConnected': 'Collegato',
  'settings.msfs.tagWindowsOnly': 'Solo Windows',
  'settings.msfs.tagWaiting': 'In attesa di MSFS',
  'settings.msfs.desc':
    'TurnAround si collega a MSFS tramite SimConnect su questo PC. Inizia un settore, volalo dal tuo aeroporto di partenza e TurnAround legge l\'atterraggio direttamente dall\'aeromobile, lo valuta e invia il PIREP quando rallenti a velocità di rullaggio. Nessun SDK, add-on o inserimento manuale necessario.',
  'settings.msfs.status': 'Stato',
  'settings.msfs.connectedTo': 'Collegato a {sim}',
  'settings.msfs.waitingFor': 'In attesa di MSFS',
  'settings.msfs.notSupported': 'Non supportato su questo PC',
  'settings.msfs.unreachable': 'Server di telemetria non raggiungibile',
  'settings.msfs.tracking': 'Tracciamento',
  'settings.msfs.noSector': 'Nessun settore attivato',
  'settings.msfs.lastSample': 'Ultimo campione',
  'settings.msfs.sessionWaiting': 'in attesa del decollo',
  'settings.msfs.sessionAirborne': 'in volo',
  'settings.msfs.sessionRollout': 'rullaggio di atterraggio',
  'settings.msfs.sessionComplete': 'PIREP pronto',
  'settings.msfs.sessionFailed': 'verifica non riuscita',
  'settings.msfs.feature1':
    'Legge ogni frame del simulatore tramite SimConnect, tra cui carico G, beccheggio, traiettoria e contatto con il suolo',
  'settings.msfs.feature2':
    'Verifica il decollo all\'aeroporto di partenza, l\'atterraggio su una pista di destinazione, la distanza tracciata e i salti di posizione',
  'settings.msfs.feature3':
    'Misura ogni contatto di atterraggio, valuta il peggior rateo di discesa e invia il PIREP automaticamente',
  'settings.msfs.feature4': 'Richiede la telemetria MSFS per ogni PIREP; i rapporti di atterraggio manuali non sono accettati',

  // Settings page: shared connection test labels
  'settings.test.testing': 'Prova della connessione…',
  'settings.test.failed': 'Prova di connessione non riuscita.',
  'settings.keyInput.showLabel': 'Mostra {label}',
  'settings.keyInput.hideLabel': 'Nascondi {label}',
  'settings.testConnection': 'Prova connessione',

  // Settings page: VATSIM
  'settings.vatsim.sub': 'METAR, ATIS e posizioni dei controllori in tempo reale',
  'settings.vatsim.tag': 'Pubblico · nessuna chiave',
  'settings.vatsim.desc':
    'I feed pubblici meteo e di rete di VATSIM non richiedono un account. TurnAround legge METAR in tempo reale, ATIS online e ogni posizione dei controllori nel tuo aeroporto di partenza e arrivo.',
  'settings.vatsim.feature1': 'Bollettini METAR per qualsiasi aeroporto',
  'settings.vatsim.feature2': 'Testo ATIS online e codice di informazione',
  'settings.vatsim.feature3': 'Controllori VATSIM in tempo reale con frequenze',
  'settings.vatsim.testOffline': 'Il feed di rete VATSIM non ha risposto. Riprova tra poco.',
  'settings.vatsim.testOk':
    'VATSIM collegato. METAR di EGLL caricato. {pilots} piloti e {controllers} controllori sono online ora.',
  'settings.vatsim.testWarn':
    'La rete VATSIM è raggiungibile ({pilots} piloti online), ma il feed METAR non ha restituito EGLL. {note}',

  // Settings page: IVAO
  'settings.ivao.sub': 'ATC di rete, ATIS online e METAR/TAF diretti',
  'settings.ivao.tag': 'Chiave API opzionale',
  'settings.ivao.desc':
    'Il feed pubblico IVAO fornisce controllori, piloti e ATIS online in tempo reale senza chiave, e TurnAround può ricavare un METAR da un ATIS online. Per METAR e TAF IVAO diretti in qualsiasi aeroporto, aggiungi la tua chiave API IVAO gratuita.',
  'settings.ivao.keyLabel': 'Chiave API IVAO',
  'settings.ivao.placeholder': 'Incolla la tua chiave API IVAO',
  'settings.ivao.keyHint': 'Salvata solo in questo browser. Usata dal tuo server locale per le richieste meteo IVAO.',
  'settings.ivao.saveTest': 'Salva chiave e prova',
  'settings.ivao.removeKey': 'Rimuovi chiave',
  'settings.ivao.getKey': 'Ottieni una chiave gratuita',
  'settings.ivao.keyRemoved': 'Chiave API IVAO rimossa.',
  'settings.ivao.testOffline': 'Il feed pubblico IVAO non ha risposto. Riprova tra poco.',
  'settings.ivao.testOkKey': 'IVAO collegato. Meteo EGLL caricato con la tua chiave API. {pilots} piloti sono online.',
  'settings.ivao.testOkAtis': 'IVAO collegato. Meteo EGLL caricato da ATIS online in tempo reale. {pilots} piloti sono online.',
  'settings.ivao.testWarnDirect': 'Il feed pubblico IVAO è online ({pilots} piloti), ma il meteo diretto non è riuscito. {note}',
  'settings.ivao.testWarnNoAtis':
    'Il feed pubblico IVAO è online ({pilots} piloti). EGLL non ha ATIS online ora, quindi non è arrivato alcun METAR. Salva una chiave API IVAO per METAR e TAF diretti in aeroporto.',

  // Settings page: SayIntentions
  'settings.si.sub': 'Meteo SAPI, ATIS e pista attiva',
  'settings.si.tag': 'Chiave API + chiave sviluppatore',
  'settings.si.desc':
    'Il meteo di SayIntentions arriva dal suo servizio SAPI e richiede due chiavi: la tua chiave API pilota di SayIntentions e una chiave sviluppatore SAPI. Se il client SayIntentions è in esecuzione su questo PC, TurnAround può leggere la chiave API anche dal suo feed di volo locale.',
  'settings.si.apiKey': 'Chiave API SayIntentions',
  'settings.si.apiPlaceholder': 'Chiave API pilota',
  'settings.si.devKey': 'Chiave sviluppatore SAPI',
  'settings.si.helpSummary': 'Dove trovo queste chiavi?',
  'settings.si.helpBefore':
    'La tua chiave API pilota si trova nel tuo account o portale SayIntentions. La chiave sviluppatore SAPI è emessa da SayIntentions per l\'accesso API e viene inviata nell\'',
  'settings.si.helpAfter':
    'header. Entrambe le chiavi restano in questo browser e vengono inviate solo al tuo server TurnAround locale quando richiedi il meteo.',
  'settings.si.saveKeys': 'Salva chiavi e prova',
  'settings.si.removeKeys': 'Rimuovi chiavi',
  'settings.si.docs': 'Documentazione API SayIntentions',
  'settings.si.keysRemoved': 'Chiavi SayIntentions rimosse.',
  'settings.si.testOk': 'SayIntentions collegato. Meteo EGLL caricato tramite il servizio meteo SAPI.',
  'settings.si.testFail': 'SayIntentions non ha restituito il meteo per EGLL.',

  // Settings page: BeyondATC
  'settings.batc.sub': 'Meteo ACARS e ATIS locali da questo PC',
  'settings.batc.tag': 'Locale · nessuna chiave',
  'settings.batc.desc':
    'BeyondATC espone un servizio meteo locale mentre è in esecuzione. TurnAround lo chiama sul tuo computer — nessuna chiave e nessun account cloud. Quando BeyondATC è chiuso, Automatica passa alla fonte successiva disponibile.',
  'settings.batc.endpoints': 'Endpoint locali',
  'settings.batc.feature1': 'Avvia BeyondATC sullo stesso PC di TurnAround',
  'settings.batc.feature2': 'Attiva il suo servizio meteo locale ACARS / CPDLC',
  'settings.batc.feature3': 'Seleziona BeyondATC in un briefing o lascia il meteo su Automatica',
  'settings.batc.testLocal': 'Prova connessione locale',
  'settings.batc.testOkNoAtis': 'ACARS locale BeyondATC collegato. Meteo EGLL caricato da questo PC.',
  'settings.batc.testOkAtis': 'ACARS locale BeyondATC collegato. Meteo e ATIS EGLL caricati da questo PC.',
  'settings.batc.testWarn':
    'BeyondATC non ha risposto sulla sua porta meteo locale. Avvia BeyondATC con il servizio locale ACARS/CPDLC attivato su questo PC, poi prova di nuovo.',

  // Settings page: data and privacy
  'settings.data.eyebrow': 'Dati e privacy',
  'settings.data.title': 'La tua carriera resta su questo PC',
  'settings.data.desc':
    'TurnAround non ha un sistema di account né un database cloud. La tua carriera, il registro di volo e il registro contabile sono salvati in un file locale su questo PC, con una copia nel browser usata come cache. Per passare a un nuovo PC, scarica un backup della carriera e ripristinalo lì. Il backup include la tua carriera e la chiave di firma locale della telemetria, quindi i PIREP verificati restano validi dopo l\'importazione. Tieni il backup privato e non condividerlo. Le chiavi API restano in questo browser e non sono mai incluse.',
  'settings.data.item1': 'Carriera, registro di volo, registro contabile e settore attivo: salvati in un file locale su questo PC',
  'settings.data.item2': 'Backup della carriera: file JSON con i tuoi progressi e la chiave di firma della telemetria',
  'settings.data.item3': 'Chiavi API di SimBrief, meteo e rete: tenute in questo browser, mai in un backup',
  'settings.data.item4': 'Reimpostare la carriera conserva Integrazioni e chiavi API',
  'settings.data.download': 'Scarica backup carriera',
  'settings.data.preparing': 'Preparazione del backup…',
  'settings.data.restoreFrom': 'Ripristina da backup',
  'settings.data.reset': 'Reimposta carriera',
  'settings.data.chooseFile': 'Scegli un file di backup della carriera',
  'settings.data.note': 'File di backup: JSON · chiave di telemetria inclusa · chiavi API escluse',
  'settings.data.tooLarge': 'Questo file è troppo grande per essere un backup di TurnAround.',
  'settings.data.readFailed': 'Impossibile leggere quel file di backup.',
  'settings.data.backupDownloaded': 'Backup scaricato: {filename}',
  'settings.data.exportFailed': 'Impossibile esportare la tua carriera.',
  'settings.data.restored': 'Carriera ripristinata da {filename}.',
  'settings.data.restoreFailed': 'Impossibile ripristinare il backup.',
  'settings.data.resetToast': 'Carriera reimpostata. Le tue integrazioni e chiavi API restano salvate.',

  // Settings page: restore backup modal
  'settings.import.kicker': 'Ripristina backup',
  'settings.import.title': 'Sostituire la tua carriera con questo backup?',
  'settings.import.keep': 'Mantieni carriera attuale',
  'settings.import.restore': 'Ripristina carriera',
  'settings.import.restoring': 'Ripristino…',
  'settings.import.summary': '{name} · {hours} h · {sectors} settori · {pireps} PIREP',
  'settings.import.exported': 'Esportato {date} · {filename}',
  'settings.import.dateUnknown': 'data sconosciuta',
  'settings.import.infoReplace':
    'Questo sostituisce la tua carriera attuale su questo PC, incluso il file di carriera locale. Le tue chiavi API restano salvate.',
  'settings.import.infoKeyPresent':
    'Il backup include la sua chiave di firma della telemetria, quindi i PIREP verificati continuano a funzionare su questo PC.',
  'settings.import.infoKeyMissing':
    'Questo backup non ha una chiave di firma della telemetria. I PIREP verificati al suo interno non possono essere controllati a meno che il PC attuale abbia già la sua chiave.',

  // Settings page: reset career modal
  'settings.reset.kicker': 'Zona di pericolo',
  'settings.reset.title': 'Reimpostare la tua carriera?',
  'settings.reset.keep': 'Mantieni la mia carriera',
  'settings.reset.body':
    'Questo elimina in modo permanente il tuo profilo pilota, {sectors} settori di carriera, {pireps} PIREP, il registro contabile e {tail} da questo PC, incluso il file di carriera locale. Tornerai alla schermata di configurazione.',
  'settings.reset.activeSector': 'settore attivo',
  'settings.reset.savedProgress': 'progressi salvati',
  'settings.reset.info': 'Le integrazioni restano salvate: il tuo ID pilota SimBrief, la fonte meteo predefinita e le chiavi API vengono mantenuti.',
};
