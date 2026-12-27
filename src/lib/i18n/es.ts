import type { Catalog } from './en';

export const es: Catalog = {
  // Common labels
  'common.appTagline': 'Compañero de carrera aeronáutica',
  'common.closeDialog': 'Cerrar diálogo',
  'common.dismissNotification': 'Descartar notificación',
  'common.landingGrade': 'Nota de aterrizaje {grade}, {overall} de 100',
  'common.retry': 'Reintentar',
  'common.loading': 'Cargando…',
  'common.save': 'Guardar',
  'common.cancel': 'Cancelar',
  'common.close': 'Cerrar',
  'common.remove': 'Quitar',
  'common.show': 'Mostrar',
  'common.hide': 'Ocultar',
  'common.live': 'EN VIVO',

  // Main navigation and shell
  'nav.sidebar': 'Barra lateral',
  'nav.mainNavigation': 'Navegación principal',
  'nav.openNavigation': 'Abrir navegación',
  'nav.closeNavigation': 'Cerrar navegación',
  'nav.group.flightOps': 'Operaciones de vuelo',
  'nav.group.career': 'Carrera del piloto',
  'nav.overview': 'Resumen',
  'nav.flights': 'Tablón de vuelos',
  'nav.freeflight': 'Vuelo libre',
  'nav.active': 'Sector activo',
  'nav.logbook': 'Libro de vuelo',
  'nav.career': 'Oficina de aerolínea',
  'nav.training': 'Academia',
  'nav.finances': 'Finanzas',
  'nav.integrations': 'Integraciones',
  'nav.debrief': 'Informe de vuelo',
  'nav.openAirlineOffice': 'Abrir la oficina de aerolínea',
  'nav.employedBy': 'Empleado en',
  'nav.status': 'Estado',
  'nav.freeAgent': 'Agente libre',
  'nav.baseLabel': 'Base {code}',
  'nav.trackCargo': 'Especialidad de carga',
  'nav.trackPassenger': 'Especialidad de pasajeros',
  'nav.offerBadgeOne': '1 oferta lista para firmar',
  'nav.offerBadgeMany': '{count} ofertas listas para firmar',
  'nav.localFile': 'Archivo local',
  'nav.localFileTitle': 'La carrera, el libro de vuelo y el libro contable se guardan en un archivo local en este PC.',
  'nav.utcClockLabel': 'Hora actual en UTC',
  'nav.returnToActive': 'Volver a tu sector activo',
  'nav.activeChip': 'Activo: {origin} → {destination}',
  'nav.msfsStatus': 'Estado de MSFS: {status}',
  'nav.chip.simbriefSyncing': 'Sincronizando SimBrief',
  'nav.chip.simbriefLinked': 'SimBrief vinculado',
  'nav.chip.simbriefIssue': 'Problema con SimBrief',
  'nav.chip.simbriefConnect': 'Conectar SimBrief',
  'nav.chip.msfsChecking': 'Comprobando MSFS',
  'nav.chip.msfsConnected': 'MSFS conectado',
  'nav.chip.msfsConnectedSim': 'MSFS conectado · {sim}',
  'nav.chip.msfsNotConnected': 'MSFS sin conexión',
  'nav.chip.msfsConnecting': 'Conectando MSFS',
  'nav.msfsTitleConnected': 'Conectado a {sim}. Abre Integraciones.',
  'nav.msfsTitleConnectedAircraft': 'Conectado a {sim} · {aircraft}. Abre Integraciones.',
  'nav.msfsTitleUnsupported': 'La telemetría de MSFS solo está disponible en Windows, donde se ejecuta Microsoft Flight Simulator.',
  'nav.msfsTitleStart': 'Inicia MSFS 2024 para conectar la telemetría. Abre Integraciones.',
  'nav.simbriefChipTitle': 'SimBrief vinculado · último OFP {origin} → {destination}',
  'nav.openIntegrations': 'Abrir Integraciones',
  'nav.reminderKicker': 'Recordatorio de vuelo · {date}',
  'nav.reminderDeparts': '{flightNo} · {origin} → {destination} sale en {minutes} min',
  'nav.reminderDetail': 'Sale a las {time} local ({city}). Solo es un plan; empieza cuando quieras.',
  'nav.startSector': 'Iniciar sector',
  'nav.openBriefing': 'Abrir briefing',
  'nav.dismissReminder': 'Descartar recordatorio de vuelo',
  'nav.loadingCareer': 'Cargando tu archivo de carrera…',
  'nav.crumbAgent': 'Agente libre · TurnAround',

  // Settings page: header and preferences
  'settings.kicker': 'Integraciones · Conexiones',
  'settings.title': 'Integraciones',
  'settings.subtitle':
    'Conecta SimBrief, elige cómo se obtiene el tiempo en vivo para los briefings y conecta SayIntentions, BeyondATC, VATSIM o IVAO. Todo se ejecuta en este PC.',
  'settings.prefs.eyebrow': 'Preferencias',
  'settings.prefs.title': 'Moneda e idioma',
  'settings.prefs.subtitle':
    'Elige cómo muestra TurnAround el dinero, los números y las fechas, y en qué idioma aparece la app. Tu carrera siempre se guarda en dólares estadounidenses, así que otras monedas muestran un importe convertido.',
  'settings.prefs.currency': 'Moneda',
  'settings.prefs.currencyHint': 'Conversión aproximada desde USD. El saldo, el sueldo, los costes y las reglas de rango no cambian.',
  'settings.prefs.locale': 'Idioma y región',
  'settings.prefs.localeHint': 'Define el idioma de la app, el dinero, los números y las fechas.',
  'settings.prefs.currencySet': 'Moneda establecida en {label}.',
  'settings.prefs.localeSet': 'Idioma y región establecidos en {label}.',

  // Settings page: default weather source
  'settings.weather.title': 'Fuente de tiempo predeterminada para los briefings de vuelo',
  'settings.weather.desc':
    'Cada briefing permite cambiar de fuente. Este ajuste elige la fuente seleccionada al abrir un sector.',
  'settings.weather.currently': 'Ahora: {label}. {hint}',
  'settings.weather.selectLabel': 'Fuente de tiempo predeterminada',
  'settings.weather.set': 'Fuente de tiempo predeterminada establecida en {label}.',
  'settings.weather.recommendedSuffix': ' (recomendado)',
  'weather.source.auto': 'Automático',
  'weather.source.auto.hint':
    'Prueba BeyondATC, luego SayIntentions, VATSIM, IVAO y por último el Aviation Weather Center.',
  'weather.source.sayintentions.hint':
    'Usa tu clave API de piloto de SayIntentions y la clave de desarrollador SAPI, o la fuente de vuelo local de SayIntentions.',
  'weather.source.beyondatc.hint':
    'Lee el METAR y el ATIS del servicio ACARS de BeyondATC que se ejecuta en este PC (puerto 57698).',
  'weather.source.vatsim.hint': 'Fuente pública de METAR de VATSIM, más el ATIS en vivo y las posiciones de controladores de VATSIM.',
  'weather.source.ivao.hint':
    'Red pública de IVAO y ATIS en línea. Añade una clave API de IVAO en Integraciones para METAR y TAF directos en cualquier aeropuerto.',

  // Settings page: SimBrief
  'settings.simbrief.eyebrow': 'Planificación de vuelo',
  'settings.simbrief.desc':
    'Introduce tu ID de piloto de SimBrief. TurnAround obtiene tu último OFP y lo adjunta a un sector cuando su origen y destino coinciden.',
  'settings.simbrief.syncing': 'Sincronizando',
  'settings.simbrief.connected': 'Conectado',
  'settings.simbrief.notSynced': 'Sin sincronizar',
  'settings.simbrief.notLinked': 'Sin vincular',
  'settings.simbrief.fieldLabel': 'ID de piloto de SimBrief',
  'settings.simbrief.numbersOnly': 'Solo números',
  'settings.simbrief.placeholder': 'p. ej. 123456',
  'settings.simbrief.saveTest': 'Guardar y probar',
  'settings.simbrief.unlink': 'Desvincular',
  'settings.simbrief.connect': 'Conectar',
  'settings.simbrief.hintLead': 'Encuentra tu ID de piloto en',
  'settings.simbrief.accountSettings': 'los ajustes de tu cuenta de SimBrief',
  'settings.simbrief.hintAfter':
    '. TurnAround lee tu OFP a través de la API pública de SimBrief con el nombre de cliente TurnAround. Para enviar un sector, selecciónalo en el Tablón de vuelos y usa File this sector in SimBrief.',
  'settings.simbrief.linkFailed': 'Error al vincular SimBrief.',
  'settings.simbrief.ofpFailed': 'No se pudo actualizar tu OFP.',
  'settings.simbrief.latestOfp': 'Último OFP',
  'settings.simbrief.refreshOfp': 'Actualizar OFP de SimBrief',
  'settings.simbrief.flight': 'Vuelo',
  'settings.simbrief.aircraft': 'Aeronave',
  'settings.simbrief.blockTime': 'Tiempo de bloque',
  'settings.simbrief.generated': 'Generado',
  'settings.simbrief.route': 'Ruta',
  'settings.simbrief.noRoute': 'Este OFP no tiene cadena de ruta.',
  'settings.simbrief.fetched': 'Obtenido {ago}',
  'settings.simbrief.ofpPdf': 'OFP en PDF',
  'settings.simbrief.openSimbrief': 'Abrir SimBrief',
  'settings.simbrief.loadingOfp': 'Cargando OFP de SimBrief',
  'settings.simbrief.emptyTitle': 'No hay ningún plan de SimBrief vinculado',
  'settings.simbrief.emptyText':
    'Genera un plan de vuelo en SimBrief con este ID de piloto o envía un sector seleccionado desde el Tablón de vuelos. Tu último OFP aparecerá en el Resumen, en el Tablón de vuelos y dentro de tu sector activo.',
  'settings.simbrief.invalidId': 'El ID de piloto de SimBrief es un número de 1 a 7 dígitos.',
  'settings.simbrief.toastRefreshed': 'SimBrief actualizado.',
  'settings.simbrief.toastConnected': 'SimBrief conectado. Último OFP cargado.',
  'settings.simbrief.toastRemoved': 'Vínculo con SimBrief eliminado.',
  'settings.simbrief.loadFailed': 'No se pudo cargar tu plan de vuelo de SimBrief.',

  // Settings page: MSFS telemetry
  'settings.msfs.title': 'Telemetría de MSFS',
  'settings.msfs.sub': 'Importación automática de PIREP desde Microsoft Flight Simulator 2024',
  'settings.msfs.tagConnected': 'Conectado',
  'settings.msfs.tagWindowsOnly': 'Solo Windows',
  'settings.msfs.tagWaiting': 'Esperando a MSFS',
  'settings.msfs.desc':
    'TurnAround se conecta a MSFS por SimConnect en este PC. Inicia un sector, vuela desde tu aeropuerto de salida y TurnAround lee tu aterrizaje directamente del avión, lo puntúa y envía el PIREP cuando reduces la velocidad para rodar. No hace falta SDK, complemento ni entrada manual.',
  'settings.msfs.status': 'Estado',
  'settings.msfs.connectedTo': 'Conectado a {sim}',
  'settings.msfs.waitingFor': 'Esperando a MSFS',
  'settings.msfs.notSupported': 'No compatible con este PC',
  'settings.msfs.unreachable': 'Servidor de telemetría inaccesible',
  'settings.msfs.tracking': 'Seguimiento',
  'settings.msfs.noSector': 'Ningún sector armado',
  'settings.msfs.lastSample': 'Última muestra',
  'settings.msfs.sessionWaiting': 'esperando despegue',
  'settings.msfs.sessionAirborne': 'en vuelo',
  'settings.msfs.sessionRollout': 'rodaje tras aterrizaje',
  'settings.msfs.sessionComplete': 'PIREP listo',
  'settings.msfs.sessionFailed': 'verificación fallida',
  'settings.msfs.feature1':
    'Lee cada fotograma del simulador por SimConnect, incluida la carga G, el cabeceo, la trayectoria y el contacto con el suelo',
  'settings.msfs.feature2':
    'Verifica el despegue en el aeropuerto de salida, el aterrizaje en una pista de destino, la distancia seguida y los saltos de posición',
  'settings.msfs.feature3':
    'Mide cada contacto de aterrizaje, puntúa la peor tasa de contacto y envía el PIREP automáticamente',
  'settings.msfs.feature4': 'Requiere telemetría de MSFS para cada PIREP; no se aceptan informes de aterrizaje manuales',

  // Settings page: shared connection test labels
  'settings.test.testing': 'Probando conexión…',
  'settings.test.failed': 'La prueba de conexión falló.',
  'settings.keyInput.showLabel': 'Mostrar {label}',
  'settings.keyInput.hideLabel': 'Ocultar {label}',
  'settings.testConnection': 'Probar conexión',

  // Settings page: VATSIM
  'settings.vatsim.sub': 'METAR, ATIS y posiciones de controladores en vivo',
  'settings.vatsim.tag': 'Público · sin clave',
  'settings.vatsim.desc':
    'Las fuentes públicas de tiempo y red de VATSIM no necesitan cuenta. TurnAround lee METAR en vivo, ATIS en línea y cada posición de controlador en tus aeropuertos de salida y llegada.',
  'settings.vatsim.feature1': 'Informes METAR de cualquier aeropuerto',
  'settings.vatsim.feature2': 'Texto ATIS en línea y código de información',
  'settings.vatsim.feature3': 'Controladores de VATSIM en vivo con frecuencias',
  'settings.vatsim.testOffline': 'La red de VATSIM no respondió. Inténtalo de nuevo en breve.',
  'settings.vatsim.testOk':
    'VATSIM conectado. METAR de EGLL cargado. {pilots} pilotos y {controllers} controladores están en línea ahora.',
  'settings.vatsim.testWarn':
    'La red de VATSIM responde ({pilots} pilotos en línea), pero la fuente de METAR no devolvió EGLL. {note}',

  // Settings page: IVAO
  'settings.ivao.sub': 'ATC de red, ATIS en línea y METAR/TAF directos',
  'settings.ivao.tag': 'Clave API opcional',
  'settings.ivao.desc':
    'La fuente pública de IVAO ofrece controladores, pilotos y ATIS en línea sin clave, y TurnAround puede obtener un METAR de un ATIS en línea. Para METAR y TAF directos de IVAO en cualquier aeropuerto, añade tu clave API gratuita de IVAO.',
  'settings.ivao.keyLabel': 'Clave API de IVAO',
  'settings.ivao.placeholder': 'Pega tu clave API de IVAO',
  'settings.ivao.keyHint': 'Se guarda solo en este navegador. Tu servidor local la usa para las solicitudes de tiempo de IVAO.',
  'settings.ivao.saveTest': 'Guardar clave y probar',
  'settings.ivao.removeKey': 'Quitar clave',
  'settings.ivao.getKey': 'Obtener una clave gratuita',
  'settings.ivao.keyRemoved': 'Clave API de IVAO eliminada.',
  'settings.ivao.testOffline': 'La fuente pública de IVAO no respondió. Inténtalo de nuevo en breve.',
  'settings.ivao.testOkKey': 'IVAO conectado. Tiempo de EGLL cargado con tu clave API. {pilots} pilotos en línea.',
  'settings.ivao.testOkAtis': 'IVAO conectado. Tiempo de EGLL cargado desde el ATIS en línea. {pilots} pilotos en línea.',
  'settings.ivao.testWarnDirect': 'La fuente pública de IVAO está en línea ({pilots} pilotos), pero el tiempo directo falló. {note}',
  'settings.ivao.testWarnNoAtis':
    'La fuente pública de IVAO está en línea ({pilots} pilotos). EGLL no tiene ATIS en línea ahora mismo, así que no llegó ningún METAR. Guarda una clave API de IVAO para cobertura directa de METAR y TAF por aeropuerto.',

  // Settings page: SayIntentions
  'settings.si.sub': 'Tiempo SAPI, ATIS y pista activa',
  'settings.si.tag': 'Clave API + clave de desarrollador',
  'settings.si.desc':
    'El tiempo de SayIntentions viene de su servicio SAPI y necesita dos claves: tu clave API de piloto de SayIntentions y una clave de desarrollador SAPI. Si el cliente de SayIntentions se ejecuta en este PC, TurnAround también puede leer la clave API desde su fuente de vuelo local.',
  'settings.si.apiKey': 'Clave API de SayIntentions',
  'settings.si.apiPlaceholder': 'Clave API de piloto',
  'settings.si.devKey': 'Clave de desarrollador SAPI',
  'settings.si.helpSummary': '¿Dónde encuentro estas claves?',
  'settings.si.helpBefore':
    'Tu clave API de piloto está en tu cuenta o portal de SayIntentions. La clave de desarrollador SAPI la emite SayIntentions para el acceso a la API y se envía en la cabecera',
  'settings.si.helpAfter':
    '. Ambas claves permanecen en este navegador y solo se envían a tu servidor local de TurnAround cuando solicitas tiempo.',
  'settings.si.saveKeys': 'Guardar claves y probar',
  'settings.si.removeKeys': 'Quitar claves',
  'settings.si.docs': 'Documentación de la API de SayIntentions',
  'settings.si.keysRemoved': 'Claves de SayIntentions eliminadas.',
  'settings.si.testOk': 'SayIntentions conectado. Tiempo de EGLL cargado mediante el servicio SAPI.',
  'settings.si.testFail': 'SayIntentions no devolvió tiempo para EGLL.',

  // Settings page: BeyondATC
  'settings.batc.sub': 'Tiempo y ATIS ACARS locales desde este PC',
  'settings.batc.tag': 'Local · sin claves',
  'settings.batc.desc':
    'BeyondATC ofrece un servicio de tiempo local mientras se ejecuta. TurnAround lo llama en tu propio ordenador: sin claves ni cuenta en la nube. Cuando BeyondATC está cerrado, Automático pasa a la siguiente fuente disponible.',
  'settings.batc.endpoints': 'Endpoints locales',
  'settings.batc.feature1': 'Inicia BeyondATC en el mismo PC que TurnAround',
  'settings.batc.feature2': 'Activa su servicio local de tiempo ACARS / CPDLC',
  'settings.batc.feature3': 'Selecciona BeyondATC en un briefing o deja el tiempo en Automático',
  'settings.batc.testLocal': 'Probar conexión local',
  'settings.batc.testOkNoAtis': 'ACARS local de BeyondATC conectado. Tiempo de EGLL cargado desde este PC.',
  'settings.batc.testOkAtis': 'ACARS local de BeyondATC conectado. Tiempo y ATIS de EGLL cargados desde este PC.',
  'settings.batc.testWarn':
    'BeyondATC no respondió en su puerto de tiempo local. Inicia BeyondATC con el servicio local ACARS/CPDLC activado en este PC y prueba de nuevo.',

  // Settings page: data and privacy
  'settings.data.eyebrow': 'Datos y privacidad',
  'settings.data.title': 'Tu carrera permanece en este PC',
  'settings.data.desc':
    'TurnAround no tiene sistema de cuentas ni base de datos en la nube. Tu carrera, libro de vuelo y libro contable se guardan en un archivo local en este PC, con una copia en el navegador como caché. Para pasar a un PC nuevo, descarga una copia de seguridad de la carrera y restáurala allí. La copia incluye tu carrera y la clave de firma de telemetría local, así que los PIREP verificados siguen validando tras importar. Mantén la copia en privado y no la compartas. Las claves API permanecen en este navegador y nunca se incluyen.',
  'settings.data.item1': 'Carrera, libro de vuelo, libro contable y sector activo: guardados en un archivo local en este PC',
  'settings.data.item2': 'Copia de seguridad de la carrera: archivo JSON con tu progreso y la clave de firma de telemetría',
  'settings.data.item3': 'Claves API de SimBrief, tiempo y red: guardadas en este navegador, nunca en una copia',
  'settings.data.item4': 'Restablecer la carrera conserva Integraciones y las claves API',
  'settings.data.download': 'Descargar copia de seguridad de la carrera',
  'settings.data.preparing': 'Preparando copia de seguridad…',
  'settings.data.restoreFrom': 'Restaurar desde copia de seguridad',
  'settings.data.reset': 'Restablecer carrera',
  'settings.data.chooseFile': 'Elegir un archivo de copia de seguridad de la carrera',
  'settings.data.note': 'Archivo de copia: JSON · incluye clave de telemetría · sin claves API',
  'settings.data.tooLarge': 'Ese archivo es demasiado grande para una copia de seguridad de TurnAround.',
  'settings.data.readFailed': 'No se pudo leer ese archivo de copia de seguridad.',
  'settings.data.backupDownloaded': 'Copia de seguridad descargada: {filename}',
  'settings.data.exportFailed': 'No se pudo exportar tu carrera.',
  'settings.data.restored': 'Carrera restaurada desde {filename}.',
  'settings.data.restoreFailed': 'No se pudo restaurar la copia de seguridad.',
  'settings.data.resetToast': 'Carrera restablecida. Tus integraciones y claves API siguen guardadas.',

  // Settings page: restore backup modal
  'settings.import.kicker': 'Restaurar copia de seguridad',
  'settings.import.title': '¿Reemplazar tu carrera con esta copia de seguridad?',
  'settings.import.keep': 'Conservar la carrera actual',
  'settings.import.restore': 'Restaurar carrera',
  'settings.import.restoring': 'Restaurando…',
  'settings.import.summary': '{name} · {hours} h · {sectors} sectores · {pireps} PIREP',
  'settings.import.exported': 'Exportada {date} · {filename}',
  'settings.import.dateUnknown': 'fecha desconocida',
  'settings.import.infoReplace':
    'Esto reemplaza tu carrera actual en este PC, incluido el archivo local de carrera. Tus claves API siguen guardadas.',
  'settings.import.infoKeyPresent':
    'La copia incluye su clave de firma de telemetría, así que los PIREP verificados siguen funcionando en este PC.',
  'settings.import.infoKeyMissing':
    'Esta copia no tiene clave de firma de telemetría. Los PIREP verificados que contiene no se pueden comprobar a menos que el PC actual ya tenga su clave.',

  // Settings page: reset career modal
  'settings.reset.kicker': 'Zona de peligro',
  'settings.reset.title': '¿Restablecer tu carrera?',
  'settings.reset.keep': 'Conservar mi carrera',
  'settings.reset.body':
    'Esto borra permanentemente tu perfil de piloto, {sectors} sectores de carrera, {pireps} PIREP, el libro contable y {tail} de este PC, incluido el archivo local de carrera. Volverás a la pantalla de configuración.',
  'settings.reset.activeSector': 'el sector activo',
  'settings.reset.savedProgress': 'el progreso guardado',
  'settings.reset.info':
    'Las integraciones permanecen guardadas: se conservan tu ID de piloto de SimBrief, la fuente de tiempo predeterminada y las claves API.',
};
