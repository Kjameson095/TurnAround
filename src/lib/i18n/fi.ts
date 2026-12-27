import type { Catalog } from './en';

export const fi: Catalog = {
  // Common labels
  'common.appTagline': 'Lentoura-apuri',
  'common.closeDialog': 'Sulje ikkuna',
  'common.dismissNotification': 'Hylkää ilmoitus',
  'common.landingGrade': 'Laskeutumisarvosana {grade}, {overall} / 100',
  'common.retry': 'Yritä uudelleen',
  'common.loading': 'Ladataan…',
  'common.save': 'Tallenna',
  'common.cancel': 'Peruuta',
  'common.close': 'Sulje',
  'common.remove': 'Poista',
  'common.show': 'Näytä',
  'common.hide': 'Piilota',
  'common.live': 'LIVE',

  // Main navigation and shell
  'nav.sidebar': 'Sivupalkki',
  'nav.mainNavigation': 'Päävalikko',
  'nav.openNavigation': 'Avaa valikko',
  'nav.closeNavigation': 'Sulje valikko',
  'nav.group.flightOps': 'Lentotoiminnot',
  'nav.group.career': 'Pilotin ura',
  'nav.overview': 'Yleiskuva',
  'nav.flights': 'Lentotaulu',
  'nav.freeflight': 'Vapaa lento',
  'nav.active': 'Aktiivinen vuoro',
  'nav.logbook': 'Lentopäiväkirja',
  'nav.career': 'Lentoyhtiön toimisto',
  'nav.training': 'Akatemia',
  'nav.finances': 'Talous',
  'nav.integrations': 'Integraatiot',
  'nav.debrief': 'Jälkikeskustelu',
  'nav.openAirlineOffice': 'Avaa lentoyhtiön toimisto',
  'nav.employedBy': 'Työnantaja',
  'nav.status': 'Tila',
  'nav.freeAgent': 'Vapaa agentti',
  'nav.baseLabel': 'Tukikohta {code}',
  'nav.trackCargo': 'Rahtipolku',
  'nav.trackPassenger': 'Matkustajapolku',
  'nav.offerBadgeOne': '1 tarjous allekirjoitettavissa',
  'nav.offerBadgeMany': '{count} tarjousta allekirjoitettavissa',
  'nav.localFile': 'Paikallinen tiedosto',
  'nav.localFileTitle': 'Ura, lentopäiväkirja ja kirjanpito tallennetaan paikalliseen tiedostoon tälle tietokoneelle.',
  'nav.utcClockLabel': 'Nykyaika UTC-ajassa',
  'nav.returnToActive': 'Palaa aktiiviseen vuoroon',
  'nav.activeChip': 'Aktiivinen: {origin} → {destination}',
  'nav.msfsStatus': 'MSFS-tila: {status}',
  'nav.chip.simbriefSyncing': 'SimBrief synkronoidaan',
  'nav.chip.simbriefLinked': 'SimBrief yhdistetty',
  'nav.chip.simbriefIssue': 'SimBrief-virhe',
  'nav.chip.simbriefConnect': 'Yhdistä SimBrief',
  'nav.chip.msfsChecking': 'Tarkistetaan MSFS:ää',
  'nav.chip.msfsConnected': 'MSFS yhdistetty',
  'nav.chip.msfsConnectedSim': 'MSFS yhdistetty · {sim}',
  'nav.chip.msfsNotConnected': 'MSFS ei yhdistetty',
  'nav.chip.msfsConnecting': 'MSFS yhdistetään',
  'nav.msfsTitleConnected': 'Yhdistetty: {sim}. Avaa Integraatiot.',
  'nav.msfsTitleConnectedAircraft': 'Yhdistetty: {sim} · {aircraft}. Avaa Integraatiot.',
  'nav.msfsTitleUnsupported': 'MSFS-telemetria on saatavilla vain Windowsissa, jossa Microsoft Flight Simulator toimii.',
  'nav.msfsTitleStart': 'Käynnistä MSFS 2024 yhdistääksesi telemetrian. Avaa Integraatiot.',
  'nav.simbriefChipTitle': 'SimBrief yhdistetty · uusin OFP {origin} → {destination}',
  'nav.openIntegrations': 'Avaa Integraatiot',
  'nav.reminderKicker': 'Lentomuistutus · {date}',
  'nav.reminderDeparts': '{flightNo} · {origin} → {destination} lähtee {minutes} min päästä',
  'nav.reminderDetail': 'Lähtee klo {time} paikallista aikaa ({city}). Tämä on vain suunnitelma; aloita milloin haluat.',
  'nav.startSector': 'Aloita vuoro',
  'nav.openBriefing': 'Avaa briiffaus',
  'nav.dismissReminder': 'Hylkää lentomuistutus',
  'nav.loadingCareer': 'Ladataan uratiedostoa…',
  'nav.crumbAgent': 'Vapaa agentti · TurnAround',

  // Settings page: header and preferences
  'settings.kicker': 'Integraatiot · Yhteydet',
  'settings.title': 'Integraatiot',
  'settings.subtitle':
    'Yhdistä SimBrief, valitse miten live-sää haetaan briiffauksiin ja yhdistä SayIntentions, BeyondATC, VATSIM tai IVAO. Kaikki toimii tällä tietokoneella.',
  'settings.prefs.eyebrow': 'Asetukset',
  'settings.prefs.title': 'Valuutta ja kieli',
  'settings.prefs.subtitle':
    'Valitse, miten TurnAround näyttää rahan, numerot ja päivämäärät, ja mitä kieltä sovellus käyttää. Urasi tallennetaan aina Yhdysvaltain dollareina, joten muut valuutat näytetään muunnettuina summina.',
  'settings.prefs.currency': 'Valuutta',
  'settings.prefs.currencyHint': 'Likimääräinen muunnos USD:stä. Saldo, palkka, kulut ja arvosäännöt eivät muutu.',
  'settings.prefs.locale': 'Kieli ja alue',
  'settings.prefs.localeHint': 'Asettaa sovelluksen kielen, rahan, numerot ja päivämäärät.',
  'settings.prefs.currencySet': 'Valuutaksi asetettu {label}.',
  'settings.prefs.localeSet': 'Kieleksi ja alueeksi asetettu {label}.',

  // Settings page: default weather source
  'settings.weather.title': 'Lentobriiffausten oletussäälähde',
  'settings.weather.desc':
    'Jokaisessa briiffauksessa voit vaihtaa lähdettä. Tämä asetus valitsee lähteen, joka on valittuna, kun avaat vuoron.',
  'settings.weather.currently': 'Nyt: {label}. {hint}',
  'settings.weather.selectLabel': 'Oletussäälähde',
  'settings.weather.set': 'Oletussäälähteeksi asetettu {label}.',
  'settings.weather.recommendedSuffix': ' (suositus)',
  'weather.source.auto': 'Automaattinen',
  'weather.source.auto.hint':
    'Kokeilee ensin BeyondATC:tä, sitten SayIntentionsia, VATSIMia, IVAOta ja lopuksi Aviation Weather Centeriä.',
  'weather.source.sayintentions.hint':
    'Käyttää SayIntentions-pilotti-API-avaintasi ja SAPI-kehittäjäavainta tai paikallista SayIntentions-lentosyötettä.',
  'weather.source.beyondatc.hint':
    'Lukee METAR- ja ATIS-tiedot tällä tietokoneella toimivasta BeyondATC ACARS -palvelusta (portti 57698).',
  'weather.source.vatsim.hint': 'Julkinen VATSIM METAR -syöte sekä live VATSIM ATIS ja lennonjohtajien sijainnit.',
  'weather.source.ivao.hint':
    'IVAO:n julkinen verkkosyöte ja online-ATIS. Lisää IVAO API-avain Integraatioissa saadaksesi suoran METAR- ja TAF-tiedon kaikille kentille.',

  // Settings page: SimBrief
  'settings.simbrief.eyebrow': 'Lentosuunnittelu',
  'settings.simbrief.desc':
    'Anna SimBrief Pilot ID. TurnAround hakee uusimman OFP:n ja liittää sen vuoroon, kun lähtö- ja määräkentät täsmäävät.',
  'settings.simbrief.syncing': 'Synkronoidaan',
  'settings.simbrief.connected': 'Yhdistetty',
  'settings.simbrief.notSynced': 'Ei synkronoitu',
  'settings.simbrief.notLinked': 'Ei yhdistetty',
  'settings.simbrief.fieldLabel': 'SimBrief Pilot ID',
  'settings.simbrief.numbersOnly': 'Vain numeroita',
  'settings.simbrief.placeholder': 'esim. 123456',
  'settings.simbrief.saveTest': 'Tallenna ja testaa',
  'settings.simbrief.unlink': 'Poista yhteys',
  'settings.simbrief.connect': 'Yhdistä',
  'settings.simbrief.hintLead': 'Löydät Pilot ID:n',
  'settings.simbrief.accountSettings': 'SimBrief-tiliasetuksista',
  'settings.simbrief.hintAfter':
    '. TurnAround lukee OFP:n julkisen SimBrief API:n kautta asiakasnimellä TurnAround. Voit toimittaa vuoron valitsemalla sen Lentotaulusta ja käyttämällä Toimita tämä vuoro SimBriefissä -toimintoa.',
  'settings.simbrief.linkFailed': 'SimBrief-yhteys epäonnistui.',
  'settings.simbrief.ofpFailed': 'OFP:n päivitys epäonnistui.',
  'settings.simbrief.latestOfp': 'Uusin OFP',
  'settings.simbrief.refreshOfp': 'Päivitä SimBrief OFP',
  'settings.simbrief.flight': 'Lento',
  'settings.simbrief.aircraft': 'Ilma-alus',
  'settings.simbrief.blockTime': 'Lohkoaika',
  'settings.simbrief.generated': 'Luotu',
  'settings.simbrief.route': 'Reitti',
  'settings.simbrief.noRoute': 'Tässä OFP:ssä ei ole reittimerkkijonoa.',
  'settings.simbrief.fetched': 'Haettu {ago}',
  'settings.simbrief.ofpPdf': 'OFP PDF',
  'settings.simbrief.openSimbrief': 'Avaa SimBrief',
  'settings.simbrief.loadingOfp': 'Ladataan SimBrief OFP:tä',
  'settings.simbrief.emptyTitle': 'SimBrief-suunnitelmaa ei ole yhdistetty',
  'settings.simbrief.emptyText':
    'Luo lentosuunnitelma SimBriefissä tällä Pilot ID:llä tai toimita valittu vuoro Lentotaulusta. Uusin OFP näkyy Yleiskuvassa, Lentotaulussa ja aktiivisessa vuorossasi.',
  'settings.simbrief.invalidId': 'SimBrief Pilot ID on 1–7 numeroa.',
  'settings.simbrief.toastRefreshed': 'SimBrief päivitetty.',
  'settings.simbrief.toastConnected': 'SimBrief yhdistetty. Uusin OFP ladattu.',
  'settings.simbrief.toastRemoved': 'SimBrief-yhteys poistettu.',
  'settings.simbrief.loadFailed': 'SimBrief-lentosuunnitelman lataus epäonnistui.',

  // Settings page: MSFS telemetry
  'settings.msfs.title': 'MSFS-telemetria',
  'settings.msfs.sub': 'Automaattinen PIREP-tuonti Microsoft Flight Simulator 2024 -ohjelmasta',
  'settings.msfs.tagConnected': 'Yhdistetty',
  'settings.msfs.tagWindowsOnly': 'Vain Windows',
  'settings.msfs.tagWaiting': 'Odotetaan MSFS:ää',
  'settings.msfs.desc':
    'TurnAround yhdistyy MSFS:ään SimConnectin kautta tällä tietokoneella. Aloita vuoro, lennä se lähtökentältäsi, ja TurnAround lukee laskeutumisesi suoraan ilma-aluksesta, arvostelee sen ja toimittaa PIREP:n, kun hidastat rullausnopeuteen. SDK:ta, lisäosia tai manuaalista syöttöä ei tarvita.',
  'settings.msfs.status': 'Tila',
  'settings.msfs.connectedTo': 'Yhdistetty: {sim}',
  'settings.msfs.waitingFor': 'Odotetaan MSFS:ää',
  'settings.msfs.notSupported': 'Ei tuettu tällä tietokoneella',
  'settings.msfs.unreachable': 'Telemetriapalvelin ei vastaa',
  'settings.msfs.tracking': 'Seuranta',
  'settings.msfs.noSector': 'Vuoroa ei ole valmisteltu',
  'settings.msfs.lastSample': 'Viimeisin näyte',
  'settings.msfs.sessionWaiting': 'odottaa lentoonlähtöä',
  'settings.msfs.sessionAirborne': 'lennossa',
  'settings.msfs.sessionRollout': 'rullausvaihe',
  'settings.msfs.sessionComplete': 'PIREP valmis',
  'settings.msfs.sessionFailed': 'vahvistus epäonnistui',
  'settings.msfs.feature1':
    'Lukee jokaisen simulaattorin ruudun SimConnectin kautta, mukaan lukien G-voima, kallistus, kurssi ja maakosketus',
  'settings.msfs.feature2':
    'Vahvistaa lentoonlähdön lähtökentältä, kosketuksen määräkentän kiitotielle, seuratun matkan ja sijaintihypyt',
  'settings.msfs.feature3':
    'Mittaa jokaisen laskeutumiskosketuksen, arvostelee pahimman kosketusnopeuden ja toimittaa PIREP:n automaattisesti',
  'settings.msfs.feature4': 'Vaatii MSFS-telemetrian jokaiselle PIREP:lle; manuaalisia laskeutumisraportteja ei hyväksytä',

  // Settings page: shared connection test labels
  'settings.test.testing': 'Testataan yhteyttä…',
  'settings.test.failed': 'Yhteystesti epäonnistui.',
  'settings.keyInput.showLabel': 'Näytä {label}',
  'settings.keyInput.hideLabel': 'Piilota {label}',
  'settings.testConnection': 'Testaa yhteys',

  // Settings page: VATSIM
  'settings.vatsim.sub': 'Live METAR, ATIS ja lennonjohtajien sijainnit',
  'settings.vatsim.tag': 'Julkinen · ei avainta',
  'settings.vatsim.desc':
    'VATSIMin julkiset sää- ja verkkosyötteet eivät vaadi tiliä. TurnAround lukee live-METARit, online-ATISin ja jokaisen lennonjohtajan sijainnin lähtö- ja saapumiskentilläsi.',
  'settings.vatsim.feature1': 'METAR-raportit kaikille kentille',
  'settings.vatsim.feature2': 'Online-ATISin teksti ja tiedotuskoodi',
  'settings.vatsim.feature3': 'Live VATSIM -lennonjohtajat taajuuksineen',
  'settings.vatsim.testOffline': 'VATSIM-verkkosyöte ei vastannut. Yritä hetken kuluttua uudelleen.',
  'settings.vatsim.testOk':
    'VATSIM yhdistetty. EGLL METAR ladattu. {pilots} lentäjää ja {controllers} lennonjohtajaa on nyt linjoilla.',
  'settings.vatsim.testWarn':
    'VATSIM-verkko on tavoitettavissa ({pilots} lentäjää linjoilla), mutta METAR-syöte ei palauttanut EGLL:ää. {note}',

  // Settings page: IVAO
  'settings.ivao.sub': 'Verkon ATC, online-ATIS ja suora METAR/TAF',
  'settings.ivao.tag': 'Valinnainen API-avain',
  'settings.ivao.desc':
    'IVAO:n julkinen syöte antaa live-lennonjohtajat, lentäjät ja online-ATISin ilman avainta, ja TurnAround voi hakea METARin online-ATISista. Suoraan IVAO METAR- ja TAF-tietoon kaikille kentille lisää ilmainen IVAO API-avaimesi.',
  'settings.ivao.keyLabel': 'IVAO API-avain',
  'settings.ivao.placeholder': 'Liitä IVAO API-avaimesi',
  'settings.ivao.keyHint': 'Tallennetaan vain tähän selaimeen. Paikallinen palvelimesi käyttää sitä IVAO-sääpyyntöihin.',
  'settings.ivao.saveTest': 'Tallenna avain ja testaa',
  'settings.ivao.removeKey': 'Poista avain',
  'settings.ivao.getKey': 'Hae ilmainen avain',
  'settings.ivao.keyRemoved': 'IVAO API-avain poistettu.',
  'settings.ivao.testOffline': 'IVAO:n julkinen syöte ei vastannut. Yritä hetken kuluttua uudelleen.',
  'settings.ivao.testOkKey': 'IVAO yhdistetty. EGLL-sää ladattu API-avaimellasi. {pilots} lentäjää on linjoilla.',
  'settings.ivao.testOkAtis': 'IVAO yhdistetty. EGLL-sää ladattu live online-ATISista. {pilots} lentäjää on linjoilla.',
  'settings.ivao.testWarnDirect': 'IVAO:n julkinen syöte on linjoilla ({pilots} lentäjää), mutta suora sääpyyntö epäonnistui. {note}',
  'settings.ivao.testWarnNoAtis':
    'IVAO:n julkinen syöte on linjoilla ({pilots} lentäjää). EGLL:llä ei ole nyt online-ATISia, joten METARia ei saatu. Tallenna IVAO API-avain saadaksesi suoran METAR- ja TAF-kattavuuden.',

  // Settings page: SayIntentions
  'settings.si.sub': 'SAPI-sää, ATIS ja aktiivinen kiitotie',
  'settings.si.tag': 'API-avain + kehittäjäavain',
  'settings.si.desc':
    'SayIntentions-sää tulee SAPI-palvelusta ja vaatii kaksi avainta: SayIntentions-pilotti-API-avain ja SAPI-kehittäjäavain. Jos SayIntentions-sovellus toimii tällä tietokoneella, TurnAround voi lukea API-avaimen myös sen paikallisesta lentosyötteestä.',
  'settings.si.apiKey': 'SayIntentions API-avain',
  'settings.si.apiPlaceholder': 'Pilotti-API-avain',
  'settings.si.devKey': 'SAPI-kehittäjäavain',
  'settings.si.helpSummary': 'Mistä löydän nämä avaimet?',
  'settings.si.helpBefore':
    'Pilotti-API-avaimesi on SayIntentions-tililläsi tai portaalissasi. SAPI-kehittäjäavaimen myöntää SayIntentions API-käyttöön, ja se lähetetään',
  'settings.si.helpAfter':
    'otsikossa. Molemmat avaimet pysyvät tässä selaimessa, ja ne lähetetään vain paikalliselle TurnAround-palvelimellesi, kun pyydät säätä.',
  'settings.si.saveKeys': 'Tallenna avaimet ja testaa',
  'settings.si.removeKeys': 'Poista avaimet',
  'settings.si.docs': 'SayIntentions API-dokumentaatio',
  'settings.si.keysRemoved': 'SayIntentions-avaimet poistettu.',
  'settings.si.testOk': 'SayIntentions yhdistetty. EGLL-sää ladattu SAPI-sääpalvelun kautta.',
  'settings.si.testFail': 'SayIntentions ei palauttanut EGLL:n säätä.',

  // Settings page: BeyondATC
  'settings.batc.sub': 'Paikallinen ACARS-sää ja ATIS tältä tietokoneelta',
  'settings.batc.tag': 'Paikallinen · ei avaimia',
  'settings.batc.desc':
    'BeyondATC tarjoaa paikallisen sääpalvelun, kun se on käynnissä. TurnAround kutsuu sitä omalla tietokoneellasi — ilman avaimia ja pilvitiliä. Kun BeyondATC suljetaan, Automaattinen siirtyy seuraavaan saatavilla olevaan lähteeseen.',
  'settings.batc.endpoints': 'Paikalliset osoitteet',
  'settings.batc.feature1': 'Käynnistä BeyondATC samalla tietokoneella kuin TurnAround',
  'settings.batc.feature2': 'Ota sen paikallinen ACARS / CPDLC -sääpalvelu käyttöön',
  'settings.batc.feature3': 'Valitse BeyondATC briiffauksessa tai jätä sää Automaattiseksi',
  'settings.batc.testLocal': 'Testaa paikallinen yhteys',
  'settings.batc.testOkNoAtis': 'BeyondATC paikallinen ACARS yhdistetty. EGLL-sää ladattu tältä tietokoneelta.',
  'settings.batc.testOkAtis': 'BeyondATC paikallinen ACARS yhdistetty. EGLL-sää ja ATIS ladattu tältä tietokoneelta.',
  'settings.batc.testWarn':
    'BeyondATC ei vastannut paikallisessa sääportissaan. Käynnistä BeyondATC ja ota paikallinen ACARS/CPDLC-palvelu käyttöön tällä tietokoneella, ja testaa sitten uudelleen.',

  // Settings page: data and privacy
  'settings.data.eyebrow': 'Tiedot ja yksityisyys',
  'settings.data.title': 'Urasi pysyy tällä tietokoneella',
  'settings.data.desc':
    'TurnAroundissa ei ole tilitoimintoa eikä pilvitietokantaa. Urasi, lentopäiväkirjasi ja kirjanpitosi tallennetaan paikalliseen tiedostoon tälle tietokoneelle, ja selainkopio pidetään välimuistina. Voit siirtyä uuteen tietokoneeseen lataamalla uravarmuuskopion ja palauttamalla sen siellä. Varmuuskopio sisältää urasi ja paikallisen telemetrian allekirjoitusavaimen, joten vahvistetut PIREP:t kelpaavat myös tuonnin jälkeen. Pidä varmuuskopio yksityisenä äläkä jaa sitä. API-avaimet pysyvät tässä selaimessa eikä niitä koskaan sisällytetä.',
  'settings.data.item1': 'Ura, lentopäiväkirja, kirjanpito ja aktiivinen vuoro: tallennettu paikalliseen tiedostoon tälle tietokoneelle',
  'settings.data.item2': 'Uravarmuuskopio: JSON-tiedosto, jossa on edistyksesi ja telemetrian allekirjoitusavain',
  'settings.data.item3': 'SimBrief-, sää- ja verkko-API-avaimet: pidetään tässä selaimessa, ei koskaan varmuuskopiossa',
  'settings.data.item4': 'Uran nollaus säilyttää Integraatiot ja API-avaimet',
  'settings.data.download': 'Lataa uravarmuuskopio',
  'settings.data.preparing': 'Valmistellaan varmuuskopiota…',
  'settings.data.restoreFrom': 'Palauta varmuuskopiosta',
  'settings.data.reset': 'Nollaa ura',
  'settings.data.chooseFile': 'Valitse uravarmuuskopiotiedosto',
  'settings.data.note': 'Varmuuskopiotiedosto: JSON · telemetria-avain mukana · API-avaimet poissa',
  'settings.data.tooLarge': 'Tämä tiedosto on liian suuri TurnAround-varmuuskopioksi.',
  'settings.data.readFailed': 'Varmuuskopiotiedoston lukeminen epäonnistui.',
  'settings.data.backupDownloaded': 'Varmuuskopio ladattu: {filename}',
  'settings.data.exportFailed': 'Uran vienti epäonnistui.',
  'settings.data.restored': 'Ura palautettu tiedostosta {filename}.',
  'settings.data.restoreFailed': 'Varmuuskopion palautus epäonnistui.',
  'settings.data.resetToast': 'Ura nollattu. Integraatiot ja API-avaimet säilyvät.',

  // Settings page: restore backup modal
  'settings.import.kicker': 'Palauta varmuuskopio',
  'settings.import.title': 'Korvaa urasi tällä varmuuskopiolla?',
  'settings.import.keep': 'Säilytä nykyinen ura',
  'settings.import.restore': 'Palauta ura',
  'settings.import.restoring': 'Palautetaan…',
  'settings.import.summary': '{name} · {hours} h · {sectors} vuoroa · {pireps} PIREP:tä',
  'settings.import.exported': 'Viety {date} · {filename}',
  'settings.import.dateUnknown': 'päivämäärä tuntematon',
  'settings.import.infoReplace':
    'Tämä korvaa nykyisen urasi tällä tietokoneella, mukaan lukien paikallisen uratiedoston. API-avaimesi säilyvät.',
  'settings.import.infoKeyPresent':
    'Varmuuskopio sisältää telemetrian allekirjoitusavaimensa, joten vahvistetut PIREP:t toimivat edelleen tällä tietokoneella.',
  'settings.import.infoKeyMissing':
    'Tässä varmuuskopiossa ei ole telemetrian allekirjoitusavainta. Sen vahvistettuja PIREP:itä ei voi tarkistaa, ellei nykyisellä tietokoneella ole jo omaa avainta.',

  // Settings page: reset career modal
  'settings.reset.kicker': 'Vaara-alue',
  'settings.reset.title': 'Nollataanko ura?',
  'settings.reset.keep': 'Säilytä urani',
  'settings.reset.body':
    'Tämä poistaa pysyvästi pilottiprofiilisi, {sectors} uravuoroa, {pireps} PIREP:tä, kirjanpidon ja {tail} tältä tietokoneelta, mukaan lukien paikallisen uratiedoston. Palaat asetusnäyttöön.',
  'settings.reset.activeSector': 'aktiivisen vuoron',
  'settings.reset.savedProgress': 'tallennetun edistyksen',
  'settings.reset.info': 'Integraatiot säilyvät: SimBrief Pilot ID, sään oletusarvo ja API-avaimet pidetään.',
};
