import type { Catalog } from './en';

export const fr: Catalog = {
  // Common labels
  'common.appTagline': 'Compagnon de carrière aérienne',
  'common.closeDialog': 'Fermer la boîte de dialogue',
  'common.dismissNotification': 'Ignorer la notification',
  'common.landingGrade': "Note d'atterrissage {grade}, {overall} sur 100",
  'common.retry': 'Réessayer',
  'common.loading': 'Chargement…',
  'common.save': 'Enregistrer',
  'common.cancel': 'Annuler',
  'common.close': 'Fermer',
  'common.remove': 'Retirer',
  'common.show': 'Afficher',
  'common.hide': 'Masquer',
  'common.live': 'EN DIRECT',

  // Main navigation and shell
  'nav.sidebar': 'Barre latérale',
  'nav.mainNavigation': 'Navigation principale',
  'nav.openNavigation': 'Ouvrir la navigation',
  'nav.closeNavigation': 'Fermer la navigation',
  'nav.group.flightOps': 'Opérations de vol',
  'nav.group.career': 'Carrière du pilote',
  'nav.overview': "Vue d'ensemble",
  'nav.flights': 'Tableau des vols',
  'nav.freeflight': 'Vol libre',
  'nav.active': 'Secteur actif',
  'nav.logbook': 'Carnet de vol',
  'nav.career': 'Bureau de la compagnie',
  'nav.training': 'Académie',
  'nav.finances': 'Finances',
  'nav.integrations': 'Intégrations',
  'nav.debrief': 'Débriefing',
  'nav.openAirlineOffice': 'Ouvrir le bureau de la compagnie',
  'nav.employedBy': 'Employé par',
  'nav.status': 'Statut',
  'nav.freeAgent': 'Agent libre',
  'nav.baseLabel': 'Base {code}',
  'nav.trackCargo': 'Filière cargo',
  'nav.trackPassenger': 'Filière passagers',
  'nav.offerBadgeOne': '1 offre prête à signer',
  'nav.offerBadgeMany': '{count} offres prêtes à signer',
  'nav.localFile': 'Fichier local',
  'nav.localFileTitle': 'La carrière, le carnet de vol et le grand livre sont enregistrés dans un fichier local sur ce PC.',
  'nav.utcClockLabel': 'Heure actuelle en UTC',
  'nav.returnToActive': 'Revenir à votre secteur actif',
  'nav.activeChip': 'Actif : {origin} → {destination}',
  'nav.msfsStatus': 'Statut MSFS : {status}',
  'nav.chip.simbriefSyncing': 'Synchronisation SimBrief',
  'nav.chip.simbriefLinked': 'SimBrief lié',
  'nav.chip.simbriefIssue': 'Problème SimBrief',
  'nav.chip.simbriefConnect': 'Connecter SimBrief',
  'nav.chip.msfsChecking': 'Vérification de MSFS',
  'nav.chip.msfsConnected': 'MSFS connecté',
  'nav.chip.msfsConnectedSim': 'MSFS connecté · {sim}',
  'nav.chip.msfsNotConnected': 'MSFS non connecté',
  'nav.chip.msfsConnecting': 'Connexion à MSFS',
  'nav.msfsTitleConnected': 'Connecté à {sim}. Ouvrez Intégrations.',
  'nav.msfsTitleConnectedAircraft': 'Connecté à {sim} · {aircraft}. Ouvrez Intégrations.',
  'nav.msfsTitleUnsupported':
    "La télémétrie MSFS n'est disponible que sous Windows, où s'exécute Microsoft Flight Simulator.",
  'nav.msfsTitleStart': 'Lancez MSFS 2024 pour connecter la télémétrie. Ouvrez Intégrations.',
  'nav.simbriefChipTitle': 'SimBrief lié · dernier OFP {origin} → {destination}',
  'nav.openIntegrations': 'Ouvrir Intégrations',
  'nav.reminderKicker': 'Rappel de vol · {date}',
  'nav.reminderDeparts': '{flightNo} · {origin} → {destination} décolle dans {minutes} min',
  'nav.reminderDetail': "Départ à {time} heure locale ({city}). Ce n'est qu'un plan ; commencez quand vous voulez.",
  'nav.startSector': 'Commencer le secteur',
  'nav.openBriefing': 'Ouvrir le briefing',
  'nav.dismissReminder': 'Ignorer le rappel de vol',
  'nav.loadingCareer': 'Chargement de votre fichier de carrière…',
  'nav.crumbAgent': 'Agent libre · TurnAround',

  // Settings page: header and preferences
  'settings.kicker': 'Intégrations · Connexions',
  'settings.title': 'Intégrations',
  'settings.subtitle':
    'Connectez SimBrief, choisissez comment la météo en direct est récupérée pour les briefings et connectez SayIntentions, BeyondATC, VATSIM ou IVAO. Tout fonctionne sur ce PC.',
  'settings.prefs.eyebrow': 'Préférences',
  'settings.prefs.title': 'Devise et langue',
  'settings.prefs.subtitle':
    "Choisissez comment TurnAround affiche l'argent, les nombres et les dates, et la langue de l'application. Votre carrière est toujours enregistrée en dollars américains ; les autres devises affichent donc un montant converti.",
  'settings.prefs.currency': 'Devise',
  'settings.prefs.currencyHint': "Conversion approximative depuis l'USD. Solde, salaire, coûts et règles de rang ne changent pas.",
  'settings.prefs.locale': 'Langue et région',
  'settings.prefs.localeHint': "Définit la langue de l'application, l'argent, les nombres et les dates.",
  'settings.prefs.currencySet': 'Devise réglée sur {label}.',
  'settings.prefs.localeSet': 'Langue et région réglées sur {label}.',

  // Settings page: default weather source
  'settings.weather.title': 'Source météo par défaut pour les briefings de vol',
  'settings.weather.desc':
    "Chaque briefing permet de changer de source. Ce réglage choisit la source sélectionnée à l'ouverture d'un secteur.",
  'settings.weather.currently': 'Actuellement : {label}. {hint}',
  'settings.weather.selectLabel': 'Source météo par défaut',
  'settings.weather.set': 'Source météo par défaut réglée sur {label}.',
  'settings.weather.recommendedSuffix': ' (recommandé)',
  'weather.source.auto': 'Automatique',
  'weather.source.auto.hint':
    "Utilise BeyondATC, puis SayIntentions, VATSIM, IVAO et enfin l'Aviation Weather Center.",
  'weather.source.sayintentions.hint':
    'Utilise votre clé API pilote SayIntentions et la clé développeur SAPI, ou le flux de vol local SayIntentions.',
  'weather.source.beyondatc.hint':
    "Lit le METAR et l'ATIS du service ACARS BeyondATC exécuté sur ce PC (port 57698).",
  'weather.source.vatsim.hint':
    "Flux public METAR VATSIM, plus l'ATIS en direct et les positions des contrôleurs VATSIM.",
  'weather.source.ivao.hint':
    "Réseau public IVAO et ATIS en ligne. Ajoutez une clé API IVAO dans Intégrations pour un METAR et un TAF directs sur tout aéroport.",

  // Settings page: SimBrief
  'settings.simbrief.eyebrow': 'Préparation du vol',
  'settings.simbrief.desc':
    "Saisissez votre ID pilote SimBrief. TurnAround récupère votre dernier OFP et l'attache à un secteur quand son origine et sa destination correspondent.",
  'settings.simbrief.syncing': 'Synchronisation',
  'settings.simbrief.connected': 'Connecté',
  'settings.simbrief.notSynced': 'Non synchronisé',
  'settings.simbrief.notLinked': 'Non lié',
  'settings.simbrief.fieldLabel': 'ID pilote SimBrief',
  'settings.simbrief.numbersOnly': 'Chiffres uniquement',
  'settings.simbrief.placeholder': 'ex. 123456',
  'settings.simbrief.saveTest': 'Enregistrer et tester',
  'settings.simbrief.unlink': 'Délier',
  'settings.simbrief.connect': 'Connecter',
  'settings.simbrief.hintLead': 'Trouvez votre ID pilote dans',
  'settings.simbrief.accountSettings': 'les paramètres de votre compte SimBrief',
  'settings.simbrief.hintAfter':
    ". TurnAround lit votre OFP via l'API publique SimBrief avec le nom client TurnAround. Pour déposer un secteur, sélectionnez-le dans le Tableau des vols et utilisez File this sector in SimBrief.",
  'settings.simbrief.linkFailed': 'Échec de la liaison SimBrief.',
  'settings.simbrief.ofpFailed': "Impossible d'actualiser votre OFP.",
  'settings.simbrief.latestOfp': 'Dernier OFP',
  'settings.simbrief.refreshOfp': "Actualiser l'OFP SimBrief",
  'settings.simbrief.flight': 'Vol',
  'settings.simbrief.aircraft': 'Appareil',
  'settings.simbrief.blockTime': 'Temps de bloc',
  'settings.simbrief.generated': 'Généré',
  'settings.simbrief.route': 'Route',
  'settings.simbrief.noRoute': "Aucune chaîne d'itinéraire dans cet OFP.",
  'settings.simbrief.fetched': 'Récupéré {ago}',
  'settings.simbrief.ofpPdf': 'OFP PDF',
  'settings.simbrief.openSimbrief': 'Ouvrir SimBrief',
  'settings.simbrief.loadingOfp': "Chargement de l'OFP SimBrief",
  'settings.simbrief.emptyTitle': 'Aucun plan SimBrief lié',
  'settings.simbrief.emptyText':
    'Générez un plan de vol dans SimBrief avec cet ID pilote, ou déposez un secteur sélectionné depuis le Tableau des vols. Votre dernier OFP apparaîtra dans la Vue d’ensemble, dans le Tableau des vols et dans votre secteur actif.',
  'settings.simbrief.invalidId': "L'ID pilote SimBrief est un nombre de 1 à 7 chiffres.",
  'settings.simbrief.toastRefreshed': 'SimBrief actualisé.',
  'settings.simbrief.toastConnected': 'SimBrief connecté. Dernier OFP chargé.',
  'settings.simbrief.toastRemoved': 'Lien SimBrief supprimé.',
  'settings.simbrief.loadFailed': 'Impossible de charger votre plan de vol SimBrief.',

  // Settings page: MSFS telemetry
  'settings.msfs.title': 'Télémétrie MSFS',
  'settings.msfs.sub': 'Import automatique des PIREP depuis Microsoft Flight Simulator 2024',
  'settings.msfs.tagConnected': 'Connecté',
  'settings.msfs.tagWindowsOnly': 'Windows uniquement',
  'settings.msfs.tagWaiting': 'En attente de MSFS',
  'settings.msfs.desc':
    "TurnAround se connecte à MSFS via SimConnect sur ce PC. Commencez un secteur, volez depuis votre aéroport de départ, et TurnAround lit votre atterrissage directement depuis l'appareil, le note et dépose le PIREP quand vous ralentissez pour rouler. Aucun SDK, module complémentaire ou saisie manuelle n'est nécessaire.",
  'settings.msfs.status': 'Statut',
  'settings.msfs.connectedTo': 'Connecté à {sim}',
  'settings.msfs.waitingFor': 'En attente de MSFS',
  'settings.msfs.notSupported': 'Non pris en charge sur ce PC',
  'settings.msfs.unreachable': 'Serveur de télémétrie inaccessible',
  'settings.msfs.tracking': 'Suivi',
  'settings.msfs.noSector': 'Aucun secteur armé',
  'settings.msfs.lastSample': 'Dernier échantillon',
  'settings.msfs.sessionWaiting': 'en attente de décollage',
  'settings.msfs.sessionAirborne': 'en vol',
  'settings.msfs.sessionRollout': 'roulement',
  'settings.msfs.sessionComplete': 'PIREP prêt',
  'settings.msfs.sessionFailed': 'vérification échouée',
  'settings.msfs.feature1':
    "Lit chaque image du simulateur via SimConnect, dont la charge G, le tangage, la trajectoire et le contact au sol",
  'settings.msfs.feature2':
    "Vérifie le décollage à l'aéroport de départ, l'atterrissage sur une piste de destination, la distance suivie et les sauts de position",
  'settings.msfs.feature3':
    'Mesure chaque contact d’atterrissage, note le pire taux de contact et dépose le PIREP automatiquement',
  'settings.msfs.feature4':
    'Exige la télémétrie MSFS pour chaque PIREP ; les rapports d’atterrissage manuels ne sont pas acceptés',

  // Settings page: shared connection test labels
  'settings.test.testing': 'Test de connexion…',
  'settings.test.failed': 'Échec du test de connexion.',
  'settings.keyInput.showLabel': 'Afficher {label}',
  'settings.keyInput.hideLabel': 'Masquer {label}',
  'settings.testConnection': 'Tester la connexion',

  // Settings page: VATSIM
  'settings.vatsim.sub': 'METAR, ATIS et positions des contrôleurs en direct',
  'settings.vatsim.tag': 'Public · sans clé',
  'settings.vatsim.desc':
    'Les flux publics météo et réseau de VATSIM ne demandent aucun compte. TurnAround lit les METAR en direct, l’ATIS en ligne et chaque position de contrôleur sur vos aéroports de départ et d’arrivée.',
  'settings.vatsim.feature1': 'Rapports METAR pour tout aéroport',
  'settings.vatsim.feature2': 'Texte ATIS en ligne et code d’information',
  'settings.vatsim.feature3': 'Contrôleurs VATSIM en direct avec fréquences',
  'settings.vatsim.testOffline': "Le flux réseau VATSIM n'a pas répondu. Réessayez dans un instant.",
  'settings.vatsim.testOk':
    "VATSIM connecté. METAR d'EGLL chargé. {pilots} pilotes et {controllers} contrôleurs sont en ligne en ce moment.",
  'settings.vatsim.testWarn':
    "Le réseau VATSIM est joignable ({pilots} pilotes en ligne), mais le flux METAR n'a pas renvoyé EGLL. {note}",

  // Settings page: IVAO
  'settings.ivao.sub': 'ATC réseau, ATIS en ligne et METAR/TAF directs',
  'settings.ivao.tag': 'Clé API facultative',
  'settings.ivao.desc':
    "Le flux public IVAO donne les contrôleurs, les pilotes et l'ATIS en ligne sans clé, et TurnAround peut lire un METAR depuis un ATIS en ligne. Pour un METAR et un TAF IVAO directs sur tout aéroport, ajoutez votre clé API IVAO gratuite.",
  'settings.ivao.keyLabel': 'Clé API IVAO',
  'settings.ivao.placeholder': 'Collez votre clé API IVAO',
  'settings.ivao.keyHint':
    "Stockée uniquement dans ce navigateur. Votre serveur local l'utilise pour les demandes météo IVAO.",
  'settings.ivao.saveTest': 'Enregistrer la clé et tester',
  'settings.ivao.removeKey': 'Retirer la clé',
  'settings.ivao.getKey': 'Obtenir une clé gratuite',
  'settings.ivao.keyRemoved': 'Clé API IVAO supprimée.',
  'settings.ivao.testOffline': "Le flux public IVAO n'a pas répondu. Réessayez dans un instant.",
  'settings.ivao.testOkKey': "IVAO connecté. Météo d'EGLL chargée avec votre clé API. {pilots} pilotes en ligne.",
  'settings.ivao.testOkAtis': "IVAO connecté. Météo d'EGLL chargée depuis l'ATIS en ligne. {pilots} pilotes en ligne.",
  'settings.ivao.testWarnDirect':
    'Le flux public IVAO est en ligne ({pilots} pilotes), mais la météo directe a échoué. {note}',
  'settings.ivao.testWarnNoAtis':
    "Le flux public IVAO est en ligne ({pilots} pilotes). EGLL n'a pas d'ATIS en ligne en ce moment, donc aucun METAR n'est revenu. Enregistrez une clé API IVAO pour une couverture directe METAR et TAF par aéroport.",

  // Settings page: SayIntentions
  'settings.si.sub': 'Météo SAPI, ATIS et piste active',
  'settings.si.tag': 'Clé API + clé développeur',
  'settings.si.desc':
    "La météo SayIntentions vient de son service SAPI et demande deux clés : votre clé API pilote SayIntentions et une clé développeur SAPI. Si le client SayIntentions fonctionne sur ce PC, TurnAround peut aussi lire la clé API depuis son flux de vol local.",
  'settings.si.apiKey': 'Clé API SayIntentions',
  'settings.si.apiPlaceholder': 'Clé API pilote',
  'settings.si.devKey': 'Clé développeur SAPI',
  'settings.si.helpSummary': 'Où trouver ces clés ?',
  'settings.si.helpBefore':
    "Votre clé API pilote se trouve dans votre compte ou portail SayIntentions. La clé développeur SAPI est émise par SayIntentions pour l'accès à l'API et est envoyée dans l'en-tête",
  'settings.si.helpAfter':
    '. Les deux clés restent dans ce navigateur et ne sont envoyées qu’à votre serveur TurnAround local quand vous demandez la météo.',
  'settings.si.saveKeys': 'Enregistrer les clés et tester',
  'settings.si.removeKeys': 'Retirer les clés',
  'settings.si.docs': 'Docs API SayIntentions',
  'settings.si.keysRemoved': 'Clés SayIntentions supprimées.',
  'settings.si.testOk': "SayIntentions connecté. Météo d'EGLL chargée via le service SAPI.",
  'settings.si.testFail': "SayIntentions n'a pas renvoyé de météo pour EGLL.",

  // Settings page: BeyondATC
  'settings.batc.sub': 'Météo et ATIS ACARS locaux depuis ce PC',
  'settings.batc.tag': 'Local · sans clés',
  'settings.batc.desc':
    "BeyondATC expose un service météo local pendant son exécution. TurnAround l'appelle sur votre propre ordinateur — sans clé et sans compte cloud. Quand BeyondATC est fermé, Automatique passe à la source disponible suivante.",
  'settings.batc.endpoints': 'Points de terminaison locaux',
  'settings.batc.feature1': 'Lancez BeyondATC sur le même PC que TurnAround',
  'settings.batc.feature2': 'Activez son service météo local ACARS / CPDLC',
  'settings.batc.feature3': 'Sélectionnez BeyondATC dans un briefing, ou laissez la météo sur Automatique',
  'settings.batc.testLocal': 'Tester la connexion locale',
  'settings.batc.testOkNoAtis': "ACARS local BeyondATC connecté. Météo d'EGLL chargée depuis ce PC.",
  'settings.batc.testOkAtis': "ACARS local BeyondATC connecté. Météo et ATIS d'EGLL chargés depuis ce PC.",
  'settings.batc.testWarn':
    "BeyondATC n'a pas répondu sur son port météo local. Lancez BeyondATC avec le service local ACARS/CPDLC activé sur ce PC, puis testez à nouveau.",

  // Settings page: data and privacy
  'settings.data.eyebrow': 'Données et confidentialité',
  'settings.data.title': 'Votre carrière reste sur ce PC',
  'settings.data.desc':
    "TurnAround n'a ni comptes ni base de données cloud. Votre carrière, votre carnet de vol et votre grand livre sont enregistrés dans un fichier local sur ce PC, avec une copie dans le navigateur comme cache. Pour passer à un nouveau PC, téléchargez une sauvegarde de carrière et restaurez-la là-bas. La sauvegarde inclut votre carrière et la clé de signature de télémétrie locale, pour que les PIREP vérifiés restent valides après import. Gardez la sauvegarde privée et ne la partagez pas. Les clés API restent dans ce navigateur et n'y sont jamais incluses.",
  'settings.data.item1':
    'Carrière, carnet de vol, grand livre et secteur actif : enregistrés dans un fichier local sur ce PC',
  'settings.data.item2':
    'Sauvegarde de carrière : fichier JSON avec votre progression et la clé de signature de télémétrie',
  'settings.data.item3':
    'Clés API SimBrief, météo et réseau : conservées dans ce navigateur, jamais dans une sauvegarde',
  'settings.data.item4': 'Réinitialiser la carrière conserve Intégrations et les clés API',
  'settings.data.download': 'Télécharger la sauvegarde de carrière',
  'settings.data.preparing': 'Préparation de la sauvegarde…',
  'settings.data.restoreFrom': 'Restaurer depuis une sauvegarde',
  'settings.data.reset': 'Réinitialiser la carrière',
  'settings.data.chooseFile': 'Choisir un fichier de sauvegarde de carrière',
  'settings.data.note': 'Fichier de sauvegarde : JSON · clé de télémétrie incluse · clés API exclues',
  'settings.data.tooLarge': 'Ce fichier est trop volumineux pour une sauvegarde TurnAround.',
  'settings.data.readFailed': 'Impossible de lire ce fichier de sauvegarde.',
  'settings.data.backupDownloaded': 'Sauvegarde téléchargée : {filename}',
  'settings.data.exportFailed': "Impossible d'exporter votre carrière.",
  'settings.data.restored': 'Carrière restaurée depuis {filename}.',
  'settings.data.restoreFailed': 'Impossible de restaurer la sauvegarde.',
  'settings.data.resetToast': 'Carrière réinitialisée. Vos intégrations et clés API restent enregistrées.',

  // Settings page: restore backup modal
  'settings.import.kicker': 'Restaurer une sauvegarde',
  'settings.import.title': 'Remplacer votre carrière par cette sauvegarde ?',
  'settings.import.keep': 'Garder la carrière actuelle',
  'settings.import.restore': 'Restaurer la carrière',
  'settings.import.restoring': 'Restauration…',
  'settings.import.summary': '{name} · {hours} h · {sectors} secteurs · {pireps} PIREP',
  'settings.import.exported': 'Exportée {date} · {filename}',
  'settings.import.dateUnknown': 'date inconnue',
  'settings.import.infoReplace':
    'Cela remplace votre carrière actuelle sur ce PC, y compris le fichier de carrière local. Vos clés API restent enregistrées.',
  'settings.import.infoKeyPresent':
    'La sauvegarde inclut sa clé de signature de télémétrie, pour que les PIREP vérifiés continuent de fonctionner sur ce PC.',
  'settings.import.infoKeyMissing':
    "Cette sauvegarde n'a pas de clé de signature de télémétrie. Les PIREP vérifiés qu'elle contient ne peuvent pas être contrôlés, sauf si le PC actuel a déjà sa clé.",

  // Settings page: reset career modal
  'settings.reset.kicker': 'Zone sensible',
  'settings.reset.title': 'Réinitialiser votre carrière ?',
  'settings.reset.keep': 'Garder ma carrière',
  'settings.reset.body':
    'Cela supprime définitivement votre profil pilote, {sectors} secteurs de carrière, {pireps} PIREP, le grand livre et {tail} de ce PC, y compris le fichier de carrière local. Vous reviendrez à l’écran de configuration.',
  'settings.reset.activeSector': 'le secteur actif',
  'settings.reset.savedProgress': 'la progression enregistrée',
  'settings.reset.info':
    'Les intégrations restent enregistrées : votre ID pilote SimBrief, la source météo par défaut et les clés API sont conservés.',
};
