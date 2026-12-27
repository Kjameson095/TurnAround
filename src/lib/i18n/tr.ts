import type { Catalog } from './en';

export const tr: Catalog = {
  // Common labels
  'common.appTagline': 'Havayolu kariyeri arkadaşı',
  'common.closeDialog': 'Pencereyi kapat',
  'common.dismissNotification': 'Bildirimi kapat',
  'common.landingGrade': 'İniş notu {grade}, 100 üzerinden {overall}',
  'common.retry': 'Tekrar dene',
  'common.loading': 'Yükleniyor…',
  'common.save': 'Kaydet',
  'common.cancel': 'İptal',
  'common.close': 'Kapat',
  'common.remove': 'Kaldır',
  'common.show': 'Göster',
  'common.hide': 'Gizle',
  'common.live': 'CANLI',

  // Main navigation and shell
  'nav.sidebar': 'Kenar çubuğu',
  'nav.mainNavigation': 'Ana gezinme',
  'nav.openNavigation': 'Gezinmeyi aç',
  'nav.closeNavigation': 'Gezinmeyi kapat',
  'nav.group.flightOps': 'Uçuş operasyonları',
  'nav.group.career': 'Pilot kariyeri',
  'nav.overview': 'Genel bakış',
  'nav.flights': 'Uçuş panosu',
  'nav.freeflight': 'Serbest uçuş',
  'nav.active': 'Etkin sefer',
  'nav.logbook': 'Uçuş defteri',
  'nav.career': 'Havayolu ofisi',
  'nav.training': 'Akademi',
  'nav.finances': 'Finans',
  'nav.integrations': 'Entegrasyonlar',
  'nav.debrief': 'Değerlendirme',
  'nav.openAirlineOffice': 'Havayolu ofisini aç',
  'nav.employedBy': 'İşveren',
  'nav.status': 'Durum',
  'nav.freeAgent': 'Serbest pilot',
  'nav.baseLabel': 'Üs {code}',
  'nav.trackCargo': 'Kargo hattı',
  'nav.trackPassenger': 'Yolcu hattı',
  'nav.offerBadgeOne': 'İmzalanacak 1 teklif hazır',
  'nav.offerBadgeMany': 'İmzalanacak {count} teklif hazır',
  'nav.localFile': 'Yerel dosya',
  'nav.localFileTitle': 'Kariyer, uçuş defteri ve hesap defteri bu bilgisayarda yerel bir dosyaya kaydedilir.',
  'nav.utcClockLabel': 'UTC cinsinden geçerli saat',
  'nav.returnToActive': 'Etkin seferinize dönün',
  'nav.activeChip': 'Etkin: {origin} → {destination}',
  'nav.msfsStatus': 'MSFS durumu: {status}',
  'nav.chip.simbriefSyncing': 'SimBrief eşitleniyor',
  'nav.chip.simbriefLinked': 'SimBrief bağlı',
  'nav.chip.simbriefIssue': 'SimBrief sorunu',
  'nav.chip.simbriefConnect': 'SimBrief bağla',
  'nav.chip.msfsChecking': 'MSFS denetleniyor',
  'nav.chip.msfsConnected': 'MSFS bağlı',
  'nav.chip.msfsConnectedSim': 'MSFS bağlı · {sim}',
  'nav.chip.msfsNotConnected': 'MSFS bağlı değil',
  'nav.chip.msfsConnecting': 'MSFS bağlanıyor',
  'nav.msfsTitleConnected': '{sim} bağlı. Entegrasyonları açın.',
  'nav.msfsTitleConnectedAircraft': '{sim} bağlı · {aircraft}. Entegrasyonları açın.',
  'nav.msfsTitleUnsupported': "MSFS telemetrisi yalnızca Microsoft Flight Simulator'ın çalıştığı Windows'ta kullanılabilir.",
  'nav.msfsTitleStart': "Telemetriyi bağlamak için MSFS 2024'ü başlatın. Entegrasyonları açın.",
  'nav.simbriefChipTitle': 'SimBrief bağlı · en son OFP {origin} → {destination}',
  'nav.openIntegrations': 'Entegrasyonları aç',
  'nav.reminderKicker': 'Uçuş hatırlatması · {date}',
  'nav.reminderDeparts': '{flightNo} · {origin} → {destination} kalkışa {minutes} dk',
  'nav.reminderDetail': 'Yerel saatle {time} kalkış ({city}). Bu yalnızca bir plandır; istediğiniz zaman başlayın.',
  'nav.startSector': 'Seferi başlat',
  'nav.openBriefing': 'Brifingi aç',
  'nav.dismissReminder': 'Uçuş hatırlatmasını kapat',
  'nav.loadingCareer': 'Kariyer dosyanız yükleniyor…',
  'nav.crumbAgent': 'Serbest pilot · TurnAround',

  // Settings page: header and preferences
  'settings.kicker': 'Entegrasyonlar · Bağlantılar',
  'settings.title': 'Entegrasyonlar',
  'settings.subtitle':
    "SimBrief'i bağlayın, canlı havanın brifingler için nasıl alınacağını seçin ve SayIntentions, BeyondATC, VATSIM veya IVAO'yu bağlayın. Her şey bu bilgisayarda çalışır.",
  'settings.prefs.eyebrow': 'Tercihler',
  'settings.prefs.title': 'Para birimi ve dil',
  'settings.prefs.subtitle':
    "TurnAround'un parayı, sayıları ve tarihleri nasıl göstereceğini ve uygulamanın hangi dili kullanacağını seçin. Kariyeriniz her zaman ABD doları olarak kaydedilir; bu yüzden diğer para birimleri dönüştürülmüş tutar olarak gösterilir.",
  'settings.prefs.currency': 'Para birimi',
  'settings.prefs.currencyHint': "USD'den yaklaşık dönüşüm. Bakiye, ödeme, maliyetler ve rütbe kuralları değişmez.",
  'settings.prefs.locale': 'Dil ve bölge',
  'settings.prefs.localeHint': 'Uygulama dilini, parayı, sayıları ve tarihleri ayarlar.',
  'settings.prefs.currencySet': 'Para birimi {label} olarak ayarlandı.',
  'settings.prefs.localeSet': 'Dil ve bölge {label} olarak ayarlandı.',

  // Settings page: default weather source
  'settings.weather.title': 'Uçuş brifingleri için varsayılan hava kaynağı',
  'settings.weather.desc':
    'Her brifingde kaynakları değiştirebilirsiniz. Bu ayar, bir sefer açtığınızda seçili olan kaynağı belirler.',
  'settings.weather.currently': 'Şu an: {label}. {hint}',
  'settings.weather.selectLabel': 'Varsayılan hava kaynağı',
  'settings.weather.set': 'Varsayılan hava kaynağı {label} olarak ayarlandı.',
  'settings.weather.recommendedSuffix': ' (önerilir)',
  'weather.source.auto': 'Otomatik',
  'weather.source.auto.hint':
    "Önce BeyondATC'yi, sonra SayIntentions, VATSIM, IVAO ve son olarak Aviation Weather Center'ı dener.",
  'weather.source.sayintentions.hint':
    'SayIntentions pilot API anahtarınızı ve SAPI geliştirici anahtarınızı veya yerel SayIntentions uçuş akışını kullanır.',
  'weather.source.beyondatc.hint':
    'Bu bilgisayarda çalışan BeyondATC ACARS hizmetinden METAR ve ATIS okur (bağlantı noktası 57698).',
  'weather.source.vatsim.hint': 'Herkese açık VATSIM METAR akışı, ayrıca canlı VATSIM ATIS ve kontrolör konumları.',
  'weather.source.ivao.hint':
    'IVAO genel ağ akışı ve çevrimiçi ATIS. Her havalimanında doğrudan METAR ve TAF için Entegrasyonlar bölümüne bir IVAO API anahtarı ekleyin.',

  // Settings page: SimBrief
  'settings.simbrief.eyebrow': 'Uçuş planlama',
  'settings.simbrief.desc':
    "SimBrief Pilot ID'nizi girin. TurnAround en son OFP'nizi alır ve kalkış ile varış noktaları eşleştiğinde bunu bir sefere ekler.",
  'settings.simbrief.syncing': 'Eşitleniyor',
  'settings.simbrief.connected': 'Bağlı',
  'settings.simbrief.notSynced': 'Eşitlenmedi',
  'settings.simbrief.notLinked': 'Bağlı değil',
  'settings.simbrief.fieldLabel': 'SimBrief Pilot ID',
  'settings.simbrief.numbersOnly': 'Yalnızca sayı',
  'settings.simbrief.placeholder': 'örn. 123456',
  'settings.simbrief.saveTest': 'Kaydet ve dene',
  'settings.simbrief.unlink': 'Bağlantıyı kes',
  'settings.simbrief.connect': 'Bağla',
  'settings.simbrief.hintLead': "Pilot ID'nizi şurada bulabilirsiniz:",
  'settings.simbrief.accountSettings': 'SimBrief hesap ayarları',
  'settings.simbrief.hintAfter':
    ". TurnAround, OFP'nizi TurnAround istemci adıyla herkese açık SimBrief API üzerinden okur. Bir sefer göndermek için Uçuş panosunda seçin ve SimBrief'te bu seferi gönder seçeneğini kullanın.",
  'settings.simbrief.linkFailed': 'SimBrief bağlantısı başarısız.',
  'settings.simbrief.ofpFailed': 'OFP yenilenemedi.',
  'settings.simbrief.latestOfp': 'En son OFP',
  'settings.simbrief.refreshOfp': "SimBrief OFP'yi yenile",
  'settings.simbrief.flight': 'Uçuş',
  'settings.simbrief.aircraft': 'Uçak',
  'settings.simbrief.blockTime': 'Blok süresi',
  'settings.simbrief.generated': 'Oluşturulma',
  'settings.simbrief.route': 'Rota',
  'settings.simbrief.noRoute': "Bu OFP'de rota metni yok.",
  'settings.simbrief.fetched': 'Alındı: {ago}',
  'settings.simbrief.ofpPdf': 'OFP PDF',
  'settings.simbrief.openSimbrief': "SimBrief'i aç",
  'settings.simbrief.loadingOfp': 'SimBrief OFP yükleniyor',
  'settings.simbrief.emptyTitle': 'Bağlı SimBrief planı yok',
  'settings.simbrief.emptyText':
    "Bu Pilot ID ile SimBrief'te bir uçuş planı oluşturun veya Uçuş panosundan seçili bir seferi gönderin. En son OFP'niz Genel bakışta, Uçuş panosunda ve etkin seferinizde görünür.",
  'settings.simbrief.invalidId': 'SimBrief Pilot ID, 1 ile 7 basamaklı bir sayıdır.',
  'settings.simbrief.toastRefreshed': 'SimBrief yenilendi.',
  'settings.simbrief.toastConnected': 'SimBrief bağlandı. En son OFP yüklendi.',
  'settings.simbrief.toastRemoved': 'SimBrief bağlantısı kaldırıldı.',
  'settings.simbrief.loadFailed': 'SimBrief uçuş planınız yüklenemedi.',

  // Settings page: MSFS telemetry
  'settings.msfs.title': 'MSFS telemetrisi',
  'settings.msfs.sub': "Microsoft Flight Simulator 2024'ten otomatik PIREP içe aktarma",
  'settings.msfs.tagConnected': 'Bağlı',
  'settings.msfs.tagWindowsOnly': 'Yalnızca Windows',
  'settings.msfs.tagWaiting': 'MSFS bekleniyor',
  'settings.msfs.desc':
    "TurnAround, bu bilgisayarda SimConnect üzerinden MSFS'e bağlanır. Bir sefer başlatın, kalkış havalimanınızdan uçun; TurnAround inişinizi doğrudan uçaktan okur, notlandırır ve taksi hızına indiğinizde PIREP'i gönderir. SDK, eklenti veya el ile giriş gerekmez.",
  'settings.msfs.status': 'Durum',
  'settings.msfs.connectedTo': 'Bağlı: {sim}',
  'settings.msfs.waitingFor': 'MSFS bekleniyor',
  'settings.msfs.notSupported': 'Bu bilgisayarda desteklenmiyor',
  'settings.msfs.unreachable': 'Telemetri sunucusuna ulaşılamıyor',
  'settings.msfs.tracking': 'İzleme',
  'settings.msfs.noSector': 'Hazırlanmış sefer yok',
  'settings.msfs.lastSample': 'Son örnek',
  'settings.msfs.sessionWaiting': 'kalkış bekleniyor',
  'settings.msfs.sessionAirborne': 'uçuşta',
  'settings.msfs.sessionRollout': 'iniş rulosu',
  'settings.msfs.sessionComplete': 'PIREP hazır',
  'settings.msfs.sessionFailed': 'doğrulama başarısız',
  'settings.msfs.feature1':
    'SimConnect üzerinden her simülatör karesini okur; G kuvveti, eğim, rota ve yer teması dahil',
  'settings.msfs.feature2':
    'Kalkış havalimanında kalkışı, varış pistinde tekerlek temasını, izlenen mesafeyi ve konum sıçramalarını doğrular',
  'settings.msfs.feature3':
    "Her iniş temasını ölçer, en kötü temas hızını puanlar ve PIREP'i otomatik olarak gönderir",
  'settings.msfs.feature4': 'Her PIREP için MSFS telemetrisi gerekir; el ile iniş raporları kabul edilmez',

  // Settings page: shared connection test labels
  'settings.test.testing': 'Bağlantı test ediliyor…',
  'settings.test.failed': 'Bağlantı testi başarısız.',
  'settings.keyInput.showLabel': '{label} öğesini göster',
  'settings.keyInput.hideLabel': '{label} öğesini gizle',
  'settings.testConnection': 'Bağlantıyı test et',

  // Settings page: VATSIM
  'settings.vatsim.sub': 'Canlı METAR, ATIS ve kontrolör konumları',
  'settings.vatsim.tag': 'Herkese açık · anahtar yok',
  'settings.vatsim.desc':
    "VATSIM'in herkese açık hava ve ağ akışları hesap gerektirmez. TurnAround kalkış ve varış havalimanlarınızda canlı METAR'ları, çevrimiçi ATIS'i ve her kontrolör konumunu okur.",
  'settings.vatsim.feature1': 'Her havalimanı için METAR raporları',
  'settings.vatsim.feature2': 'Çevrimiçi ATIS metni ve bilgi kodu',
  'settings.vatsim.feature3': 'Frekanslarıyla canlı VATSIM kontrolörleri',
  'settings.vatsim.testOffline': 'VATSIM ağ akışı yanıt vermedi. Biraz sonra tekrar deneyin.',
  'settings.vatsim.testOk':
    'VATSIM bağlandı. EGLL METAR yüklendi. Şu an {pilots} pilot ve {controllers} kontrolör çevrimiçi.',
  'settings.vatsim.testWarn':
    'VATSIM ağına ulaşılabiliyor ({pilots} pilot çevrimiçi), ancak METAR akışı EGLL döndürmedi. {note}',

  // Settings page: IVAO
  'settings.ivao.sub': 'Ağ ATC, çevrimiçi ATIS ve doğrudan METAR/TAF',
  'settings.ivao.tag': 'İsteğe bağlı API anahtarı',
  'settings.ivao.desc':
    "IVAO genel akışı anahtar olmadan canlı kontrolörleri, pilotları ve çevrimiçi ATIS'i verir; TurnAround çevrimiçi bir ATIS'ten METAR alabilir. Her havalimanında doğrudan IVAO METAR ve TAF için ücretsiz IVAO API anahtarınızı ekleyin.",
  'settings.ivao.keyLabel': 'IVAO API anahtarı',
  'settings.ivao.placeholder': 'IVAO API anahtarınızı yapıştırın',
  'settings.ivao.keyHint': 'Yalnızca bu tarayıcıda saklanır. IVAO hava istekleri için yerel sunucunuz tarafından kullanılır.',
  'settings.ivao.saveTest': 'Anahtarı kaydet ve dene',
  'settings.ivao.removeKey': 'Anahtarı kaldır',
  'settings.ivao.getKey': 'Ücretsiz anahtar al',
  'settings.ivao.keyRemoved': 'IVAO API anahtarı kaldırıldı.',
  'settings.ivao.testOffline': 'IVAO genel akışı yanıt vermedi. Biraz sonra tekrar deneyin.',
  'settings.ivao.testOkKey': 'IVAO bağlandı. EGLL havası API anahtarınızla yüklendi. {pilots} pilot çevrimiçi.',
  'settings.ivao.testOkAtis': "IVAO bağlandı. EGLL havası canlı çevrimiçi ATIS'ten yüklendi. {pilots} pilot çevrimiçi.",
  'settings.ivao.testWarnDirect': 'IVAO genel akışı çevrimiçi ({pilots} pilot), ancak doğrudan hava isteği başarısız. {note}',
  'settings.ivao.testWarnNoAtis':
    "IVAO genel akışı çevrimiçi ({pilots} pilot). EGLL'de şu an çevrimiçi ATIS yok, bu yüzden METAR gelmedi. Doğrudan havalimanı METAR ve TAF kapsamı için bir IVAO API anahtarı kaydedin.",

  // Settings page: SayIntentions
  'settings.si.sub': 'SAPI havası, ATIS ve etkin pist',
  'settings.si.tag': 'API anahtarı + geliştirici anahtarı',
  'settings.si.desc':
    'SayIntentions havası SAPI hizmetinden gelir ve iki anahtar gerektirir: SayIntentions pilot API anahtarınız ve SAPI geliştirici anahtarı. SayIntentions istemcisi bu bilgisayarda çalışıyorsa TurnAround API anahtarını yerel uçuş akışından da okuyabilir.',
  'settings.si.apiKey': 'SayIntentions API anahtarı',
  'settings.si.apiPlaceholder': 'Pilot API anahtarı',
  'settings.si.devKey': 'SAPI geliştirici anahtarı',
  'settings.si.helpSummary': 'Bu anahtarları nerede bulurum?',
  'settings.si.helpBefore':
    'Pilot API anahtarınız SayIntentions hesabınızda veya portalınızdadır. SAPI geliştirici anahtarı API erişimi için SayIntentions tarafından verilir ve isteklerde',
  'settings.si.helpAfter':
    'başlığı kullanılır. İki anahtar da bu tarayıcıda kalır ve yalnızca hava istediğinizde yerel TurnAround sunucunuza gönderilir.',
  'settings.si.saveKeys': 'Anahtarları kaydet ve dene',
  'settings.si.removeKeys': 'Anahtarları kaldır',
  'settings.si.docs': 'SayIntentions API belgeleri',
  'settings.si.keysRemoved': 'SayIntentions anahtarları kaldırıldı.',
  'settings.si.testOk': 'SayIntentions bağlandı. EGLL havası SAPI hava hizmeti üzerinden yüklendi.',
  'settings.si.testFail': 'SayIntentions EGLL için hava döndürmedi.',

  // Settings page: BeyondATC
  'settings.batc.sub': 'Bu bilgisayardan yerel ACARS havası ve ATIS',
  'settings.batc.tag': 'Yerel · anahtar yok',
  'settings.batc.desc':
    'BeyondATC çalışırken yerel bir hava hizmeti sunar. TurnAround bunu kendi bilgisayarınızda çağırır — anahtar ve bulut hesabı yok. BeyondATC kapandığında Otomatik, sıradaki kullanılabilir kaynağa geçer.',
  'settings.batc.endpoints': 'Yerel uç noktalar',
  'settings.batc.feature1': "BeyondATC'yi TurnAround ile aynı bilgisayarda başlatın",
  'settings.batc.feature2': 'Yerel ACARS / CPDLC hava hizmetini etkinleştirin',
  'settings.batc.feature3': "Brifingde BeyondATC'yi seçin veya havayı Otomatik bırakın",
  'settings.batc.testLocal': 'Yerel bağlantıyı test et',
  'settings.batc.testOkNoAtis': 'BeyondATC yerel ACARS bağlandı. EGLL havası bu bilgisayardan yüklendi.',
  'settings.batc.testOkAtis': 'BeyondATC yerel ACARS bağlandı. EGLL havası ve ATIS bu bilgisayardan yüklendi.',
  'settings.batc.testWarn':
    "BeyondATC yerel hava bağlantı noktasında yanıt vermedi. BeyondATC'yi bu bilgisayarda yerel ACARS/CPDLC hizmeti etkin olarak başlatın, sonra tekrar test edin.",

  // Settings page: data and privacy
  'settings.data.eyebrow': 'Veri ve gizlilik',
  'settings.data.title': 'Kariyeriniz bu bilgisayarda kalır',
  'settings.data.desc':
    "TurnAround'da hesap sistemi veya bulut veritabanı yoktur. Kariyeriniz, uçuş defteriniz ve hesap defteriniz bu bilgisayarda yerel bir dosyaya kaydedilir; tarayıcı kopyası önbellek olarak tutulur. Yeni bir bilgisayara geçmek için kariyer yedeğini indirin ve orada geri yükleyin. Yedek, kariyerinizi ve yerel telemetri imzalama anahtarını içerir; bu yüzden doğrulanmış PIREP'ler içe aktarmadan sonra da geçerli olur. Yedeği gizli tutun ve paylaşmayın. API anahtarları bu tarayıcıda kalır ve asla yedeğe eklenmez.",
  'settings.data.item1':
    'Kariyer, uçuş defteri, hesap defteri ve etkin sefer: bu bilgisayarda yerel bir dosyaya kaydedilir',
  'settings.data.item2': 'Kariyer yedeği: ilerlemenizi ve telemetri imzalama anahtarını içeren JSON dosyası',
  'settings.data.item3': 'SimBrief, hava ve ağ API anahtarları: bu tarayıcıda tutulur, asla bir yedekte olmaz',
  'settings.data.item4': 'Kariyeri sıfırlamak Entegrasyonları ve API anahtarlarını korur',
  'settings.data.download': 'Kariyer yedeğini indir',
  'settings.data.preparing': 'Yedek hazırlanıyor…',
  'settings.data.restoreFrom': 'Yedekten geri yükle',
  'settings.data.reset': 'Kariyeri sıfırla',
  'settings.data.chooseFile': 'Bir kariyer yedeği dosyası seçin',
  'settings.data.note': 'Yedek dosyası: JSON · telemetri anahtarı dahil · API anahtarları hariç',
  'settings.data.tooLarge': 'Bu dosya bir TurnAround yedeği için çok büyük.',
  'settings.data.readFailed': 'Bu yedek dosyası okunamadı.',
  'settings.data.backupDownloaded': 'Yedek indirildi: {filename}',
  'settings.data.exportFailed': 'Kariyeriniz dışa aktarılamadı.',
  'settings.data.restored': 'Kariyer {filename} dosyasından geri yüklendi.',
  'settings.data.restoreFailed': 'Yedek geri yüklenemedi.',
  'settings.data.resetToast': 'Kariyer sıfırlandı. Entegrasyonlarınız ve API anahtarlarınız kayıtlı kalır.',

  // Settings page: restore backup modal
  'settings.import.kicker': 'Yedeği geri yükle',
  'settings.import.title': 'Kariyeriniz bu yedekle değiştirilsin mi?',
  'settings.import.keep': 'Mevcut kariyeri koru',
  'settings.import.restore': 'Kariyeri geri yükle',
  'settings.import.restoring': 'Geri yükleniyor…',
  'settings.import.summary': '{name} · {hours} sa · {sectors} sefer · {pireps} PIREP',
  'settings.import.exported': 'Dışa aktarıldı {date} · {filename}',
  'settings.import.dateUnknown': 'tarih bilinmiyor',
  'settings.import.infoReplace':
    'Bu işlem, yerel kariyer dosyası dahil olmak üzere bu bilgisayardaki mevcut kariyerinizi değiştirir. API anahtarlarınız kayıtlı kalır.',
  'settings.import.infoKeyPresent':
    "Yedek, telemetri imzalama anahtarını içerir; bu yüzden doğrulanmış PIREP'ler bu bilgisayarda çalışmaya devam eder.",
  'settings.import.infoKeyMissing':
    "Bu yedekte telemetri imzalama anahtarı yok. İçindeki doğrulanmış PIREP'ler, bu bilgisayarda zaten anahtar yoksa denetlenemez.",

  // Settings page: reset career modal
  'settings.reset.kicker': 'Tehlikeli alan',
  'settings.reset.title': 'Kariyeriniz sıfırlansın mı?',
  'settings.reset.keep': 'Kariyerimi koru',
  'settings.reset.body':
    "Bu işlem pilot profilinizi, {sectors} kariyer seferini, {pireps} PIREP'i, hesap defterini ve {tail} bu bilgisayardan kalıcı olarak siler; yerel kariyer dosyası dahil. Kurulum ekranına dönersiniz.",
  'settings.reset.activeSector': 'etkin seferi',
  'settings.reset.savedProgress': 'kayıtlı ilerlemeyi',
  'settings.reset.info':
    'Entegrasyonlar kayıtlı kalır: SimBrief Pilot ID, varsayılan hava kaynağı ve API anahtarları korunur.',
};
