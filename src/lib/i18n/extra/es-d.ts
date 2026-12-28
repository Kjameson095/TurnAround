/** Spanish (es-ES) translations for career rules, roster, timetable, landing grading, comfort, realism checks and flight phases. */
export const esExtraD: Record<string, string> = {
  // Regions
  'region.northAmerica': 'Norteamérica',
  'region.caribbean': 'Caribe',
  'region.southAmerica': 'Sudamérica',
  'region.europe': 'Europa',
  'region.africa': 'África',
  'region.middleEast': 'Oriente Medio',
  'region.asia': 'Asia',
  'region.oceania': 'Oceanía',
  // Rank requirements
  'liba.req.hours.label': 'Horas de vuelo de carrera',
  'liba.req.hours.detail': '{hours} / {target} h',
  'liba.req.flights.label': 'Sectores volados',
  'liba.req.flights.detail': '{count} / {target} sectores',
  'liba.req.landing.label': 'Media de aterrizaje',
  'liba.req.landing.noMinimum': 'Sin mínimo',
  'liba.req.landing.detail': '{avg} / {target} de media',
  'liba.req.landing.notLogged': 'Registra un aterrizaje verificado por telemetría para fijar tu media (hacen falta {target})',
  'liba.req.ratings.label': 'Habilitaciones de tipo',
  'liba.req.ratings.detail': '{count} / {target} en cartera',

  // Role titles
  'liba.role.captain': 'Capitán',
  'liba.role.firstOfficer': 'Primer oficial',
  'liba.role.cadetPilot': 'Piloto cadete',

  // Base demand
  'liba.demand.high': 'alta demanda',
  'liba.demand.medium': 'demanda media',
  'liba.demand.standard': 'demanda estándar',

  // Bases and seniority
  'liba.base.noBases': '{airline} no tiene bases publicadas.',
  'liba.base.notBase': '{code} no es una base de {airline}.',
  'liba.base.different': 'Elige una base distinta para cada preferencia.',
  'liba.base.maxThree': 'Elige hasta tres preferencias de base.',
  'liba.base.needContract': 'Necesitas un contrato con una aerolínea antes de pedir un traslado de base.',
  'liba.base.alreadyThere': 'Ya tienes base en {code}.',
  'liba.base.transferInsufficient':
    '{code} es una base de {demand} y necesita {required} puntos de antigüedad. Tienes {seniority}.',
  'liba.base.transferApproved': 'Traslado de base aprobado: {from} → {to}.',
  'liba.base.awardSingle': '{airline} tiene una sola base. Se te asigna {base}.',
  'liba.base.awardJunior':
    '{airline} te asignó {base} como base de ingreso (opción {choice} de {total}). Necesita {required} puntos de antigüedad; tienes {seniority}.',
  'liba.base.awardFirst': '{airline} te adjudicó {base}, tu primera opción ({seniority} puntos de antigüedad).',
  'liba.base.awardOther':
    '{airline} te adjudicó {base}, opción {choice} de {total}. La opción {previous} necesita más antigüedad (tienes {seniority} puntos).',

  // Performance bands
  'liba.perf.elite.label': 'Alto rendimiento',
  'liba.perf.elite.note':
    'Las aerolíneas tradicionales pueden acelerarte a Primer oficial sénior con 110 horas y dos habilitaciones.',
  'liba.perf.strong.label': 'Sólido',
  'liba.perf.strong.note':
    'Las aerolíneas tradicionales pueden ofrecerte como Primer oficial sénior con 150 horas y dos habilitaciones.',
  'liba.perf.steady.label': 'Estable',
  'liba.perf.steady.note': 'Las aerolíneas tradicionales piden rango de Capitán, 180 horas y dos habilitaciones.',
  'liba.perf.developing.label': 'En desarrollo',
  'liba.perf.developing.note':
    'Las aerolíneas tradicionales piden rango de Capitán, 200 horas y dos habilitaciones. Las regionales y las aerolíneas más pequeñas harán más ofertas.',

  // Airline offers
  'liba.offer.fleetRating': 'Habilitación de tipo de flota',
  'liba.offer.holdsRatings': 'Tiene {ratings}',
  'liba.offer.needsOneOf': 'Necesita una de: {ratings}',
  'liba.offer.rankLabel': 'Rango {rank}',
  'liba.offer.rankLabelPartner': 'Rango {rank} (vía rápida de socio)',
  'liba.offer.rankLabelPerformance': 'Rango {rank} (vía rápida por rendimiento)',
  'liba.offer.trackPartner': 'socio',
  'liba.offer.rankDetailMet': '{rank} · vía rápida de {track}',
  'liba.offer.rankDetailNeed': 'Alcanza {rank} (ahora {current})',
  'liba.offer.hoursLabel': '{hours}+ horas de vuelo',
  'liba.offer.hoursDetail': '{hours} / {target} h · vía rápida de {track}',
  'liba.offer.twoRatings': 'Dos habilitaciones de tipo',
  'liba.offer.ratingsHeld': '{count} habilitaciones en cartera',
  'liba.offer.ratingsOf': '{count} de {target} en cartera',
  'liba.offer.perfLabel': 'Puntuación de rendimiento 52+',
  'liba.offer.perfDetailMet': 'Puntuación {score}/100 ({label})',
  'liba.offer.perfDetailNeed':
    'Puntuación {score}/100 — necesita 52. Mejora tu media de aterrizaje, horas y habilitaciones.',
  'liba.offer.regionalLateral': 'Oferta lateral regional',
  'liba.offer.moveUp': 'Subir de categoría',
  'liba.offer.lateralPerf': '{from} → {to} · ofrecida por tu rendimiento actual ({label})',
  'liba.offer.lateralNewType': '{from} → {to} · nuevo tipo en tu licencia',
  'liba.offer.stepUp': '{from} → {to}',
  'liba.offer.alreadyTier': 'Ya vuelas en esta categoría o una superior. Termina tu capítulo actual primero.',
  'liba.offer.labelMajorCargo': 'Oferta de carga principal',
  'liba.offer.labelLegacy': 'Oferta de aerolínea tradicional',
  'liba.offer.labelLcc': 'Oferta de aerolínea de bajo coste',
  'liba.offer.labelRegional': 'Oferta regional',
  'liba.offer.labelPartnerFastTrack': 'Vía rápida de socio · {track}',
  'liba.offer.labelCargoFeeder': 'Oferta de alimentadora de carga',
  'liba.offer.labelPassengerRegional': 'Oferta regional de pasajeros',
  'liba.offer.labelCargoCarrier': 'Oferta de aerolínea de carga',
  'liba.offer.trackMajorCargo': 'Carga principal',
  'liba.offer.trackLegacy': 'Aerolínea tradicional',

  // Track offers
  'liba.track.licenceLabel': 'Licencia de {name}',
  'liba.track.licenceHeld': '{name} está en tu licencia.',
  'liba.track.licenceBuy': 'Compra la licencia de {name} en la Academia por {cost}.',
  'liba.track.rankLabel': 'Rango {rank}',
  'liba.track.higher': 'Superior',
  'liba.track.higherLower': 'superior',
  'liba.track.rankDetail': 'Necesita el rango {rank} (tú eres {current}).',

  // Rating eligibility
  'liba.elig.unknownRating': 'Habilitación de tipo desconocida.',
  'liba.elig.notOnTrack': 'No se usa en tu especialidad de carrera.',
  'liba.elig.alreadyHeld': 'Ya está en tu licencia.',
  'liba.elig.needRank': 'Requiere el rango {rank}.',
  'liba.elig.needHigherRank': 'Requiere un rango superior.',
  'liba.elig.widebodyEmployer':
    '{name} es un tipo de fuselaje ancho que tu aerolínea no vuela. Desbloquéalo en una aerolínea que lo vuele o cumple todos los demás requisitos de una oferta principal que lo necesite.',
  'liba.elig.widebodyNoEmployer':
    '{name} es un tipo de fuselaje ancho. Consigue trabajo en una aerolínea que lo vuele o cumple todos los demás requisitos de una oferta principal que lo necesite.',
  'liba.elig.insufficient': 'Fondos insuficientes: faltan {amount}.',

  // Applications and offers
  'liba.apply.alreadyEmployed': 'Ya tienes un contrato con una aerolínea.',
  'liba.apply.chooseOne': 'Elige al menos una aerolínea a la que postularte.',
  'liba.apply.maxThree': 'Elige hasta tres aerolíneas por ronda de postulación.',
  'liba.apply.noAirline': 'Esa aerolínea no existe.',
  'liba.apply.wrongTrack': 'Esa aerolínea no está en tu especialidad de carrera.',
  'liba.apply.onlyEntry':
    'Puedes postularte directamente a aerolíneas regionales y de bajo coste. Las aerolíneas tradicionales hacen ofertas cuando acumulas horas.',
  'liba.apply.noRating': '{airline} no vuela ninguna aeronave de tu licencia.',
  'liba.apply.alreadyApplied': 'Ya te postulaste a {airline}.',
  'liba.accept.alreadyFly': 'Ya vuelas para esta aerolínea.',
  'liba.accept.notEligible': 'Aún no cumples los requisitos.',
  'liba.accept.trackUnavailable': 'Esa oferta de cambio de especialidad ya no está disponible.',
  'liba.accept.finishActive': 'Termina o aborta tu sector activo antes de aceptar un nuevo contrato.',
  'liba.accept.needCurrentContract':
    'Necesitas un contrato vigente con una aerolínea para aceptar una oferta de cambio de especialidad.',
  'liba.accept.buyLicence': 'Debes comprar la licencia requerida antes de aceptar esta oferta.',

  // Duty, currency and delays
  'liba.duty.limitSectors':
    'Límite de servicio alcanzado: {sectors} de {max} sectores volados en este período de servicio. Descansa 10 horas antes del siguiente sector.',
  'liba.duty.limitHours':
    'Límite de servicio de vuelo alcanzado: este sector sumaría {hours} h de servicio, por encima del límite de {limit} h. Descansa 10 horas antes del siguiente período de servicio.',
  'liba.duty.limitReached': 'Límite de servicio alcanzado.',
  'liba.currency.grace':
    'En período de gracia inicial de vigencia hasta el {date} ({landings} de {required} aterrizajes en 90 días)',
  'liba.currency.current': '{landings} aterrizajes en los últimos 90 días',
  'liba.currency.lapsed':
    'Vigencia de aterrizajes vencida: {landings} de {required} aterrizajes en 90 días. Completa el entrenamiento recurrente en la Academia.',
  'liba.currency.blocked': '{detail} No puedes iniciar un sector hasta volver a estar vigente.',
  'liba.delay.weatherHolding': 'Espera por meteorología',
  'liba.delay.flowControlArrival': 'Control de flujo hacia la llegada',
  'liba.delay.lowVisibilitySpacing': 'Separación por baja visibilidad en llegada',
  'liba.delay.atcFlowControl': 'Control de flujo ATC',
  'liba.delay.lateInbound': 'Aeronave de llegada con retraso',
  'liba.delay.gateHold': 'Retención en puerta',
  'liba.delay.holdingSpacing': 'Patrón de espera por separación en llegada',

  // Flight lifecycle messages
  'liba.flight.noAirlineJob': 'Necesitas un empleo en una aerolínea antes de poder volar un sector de línea.',
  'liba.flight.otherAirline': 'Este sector pertenece a otra aerolínea.',
  'liba.flight.unknownAircraft': 'Tipo de aeronave desconocido.',
  'liba.flight.needsRating': 'Requiere la habilitación de tipo {rating}.',
  'liba.flight.finishActive': 'Termina o aborta tu sector activo primero.',
  'liba.flight.routeGone': 'Esa ruta ya no está en el horario.',
  'liba.flight.cannotFly': 'No puedes volar este sector.',
  'liba.flight.finishBeforeAnother': 'Termina o aborta tu sector activo antes de iniciar otro.',
  'liba.flight.routeAircraftIncomplete': 'Esa ruta o aeronave está incompleta.',
  'liba.flight.freeNotAllowed':
    '{airline} no puede volar el {aircraft} en {origin} → {destination}. Elige una aeronave de la flota de la aerolínea que encaje con el tipo de carga y el alcance de la ruta.',
  'liba.flight.noActiveToDivert': 'No hay ningún vuelo activo que desviar.',
  'liba.flight.alreadyDiverting': 'Este sector ya se está desviando.',
  'liba.flight.noAlternate': 'Este sector no tiene aeropuerto alternativo.',
  'liba.flight.invalidRosterLine': 'Elige una línea de turno válida.',
  'liba.flight.invalidReserveDate': 'Elige una fecha local válida para la reserva.',
  'liba.flight.invalidReserveTime': 'Elige una hora de salida local válida para la reserva.',
  'liba.flight.noActiveToFile': 'No hay ningún vuelo activo que enviar.',
  'liba.flight.activeIncomplete': 'Los datos del vuelo activo están incompletos.',
  'liba.flight.telemetryRequired':
    'Los sectores de carrera y los vuelos libres necesitan telemetría verificada de MSFS. No se aceptan PIREP manuales.',
  'liba.flight.telemetryUnverified': 'Solo se puede adjuntar telemetría verificada de MSFS a un PIREP.',
  'liba.flight.telemetryReceipt':
    'Un PIREP verificado necesita un recibo emitido por el servidor local de TurnAround. Reinicia el seguimiento y aterriza de nuevo.',
  'liba.flight.telemetryRouteMismatch': 'La telemetría no coincide con la ruta del sector activo.',
  'liba.flight.telemetryAircraftMissing':
    'A la telemetría verificada le falta la comprobación de aeronave de MSFS. Reinicia el seguimiento y aterriza de nuevo.',
  'liba.flight.telemetryAircraftUnknown':
    'MSFS informó de «{title}», que no es una aeronave reconocida. El PIREP verificado está bloqueado.',
  'liba.flight.telemetryTitleMismatch':
    'El título de aeronave de MSFS no coincide con su habilitación de tipo verificada. El PIREP verificado está bloqueado.',
  'liba.flight.telemetryTypeMismatch':
    'Este sector necesita el {expected}, pero MSFS informó de {reported} («{title}»). El PIREP verificado está bloqueado.',
  'liba.flight.metricsMismatch': 'Las métricas de aterrizaje de la telemetría no coinciden con el PIREP enviado.',

  // Training, salary and onboarding errors
  'liba.training.recurrentNoAirline':
    'El entrenamiento recurrente es para pilotos de línea con aerolínea. Obtén una habilitación de tipo y firma un contrato primero.',
  'liba.training.recurrentCost': 'El entrenamiento recurrente cuesta {cost}; tu saldo es {balance}.',
  'liba.salary.noAirline': 'Necesitas un contrato con una aerolínea para ganar un sueldo mensual.',
  'liba.salary.nextAvailable': 'Tu siguiente sueldo mensual está disponible el {date}.',
  'liba.onb.chooseLicence': 'Elige una licencia inicial.',
  'liba.onb.licenceUnavailable': 'Esa licencia inicial no está disponible para esta ruta de carrera.',
  'liba.onb.chooseStartAirline': 'Elige al menos una aerolínea para empezar.',
  'liba.onb.chooseAirlineFromList': 'Elige una aerolínea de la lista.',
  'liba.onb.airlineMismatch': 'Elige aerolíneas que encajen con tu licencia inicial y tu ruta de carrera.',
  'liba.onb.noStarterAircraft': 'No hay ninguna aeronave inicial disponible para la aerolínea seleccionada.',
  'liba.onb.noStarterAircraftFirst':
    'No hay ninguna aeronave inicial disponible para tu primera opción de aerolínea.',
  'liba.onb.chooseRegionalPartner': 'Elige una aerolínea regional asociada para empezar tu carrera.',
  'liba.onb.chooseRegionalFocus': 'Elige una aerolínea regional que encaje con tu enfoque de carrera.',
  'liba.onb.chooseAirlineFocus': 'Elige una aerolínea que encaje con tu enfoque de carrera.',
  'liba.onb.chooseRegionalOrLcc': 'Elige aerolíneas regionales o de bajo coste para tu inicio rápido.',

  // Ledger descriptions
  'liba.ledger.joiningAdvance': 'Adelanto de incorporación como primer oficial — {airline}',
  'liba.ledger.cadetFund': 'Fondo de formación de cadete',
  'liba.ledger.openingBalance': 'Saldo inicial de carrera',
  'liba.ledger.typeRating': 'Habilitación de tipo — {name}',
  'liba.ledger.promotionBonus': 'Prima de ascenso — {rank}',
  'liba.ledger.signingBonus': 'Prima de firma — {airline}',
  'liba.ledger.recurrentTraining': 'Entrenamiento recurrente — Revisión en línea',
  'liba.ledger.monthlySalary': 'Sueldo mensual — {airline}',
  'liba.ledger.sectorPay': '{flightNo} · {origin} → {destination} · Paga del sector',
  'liba.ledger.landingReview': 'Revisión de aterrizaje — {flightNo}',
  'liba.ledger.landingReviewUnsatisfactory':
    'Revisión de aterrizaje — {flightNo} (llegada no satisfactoria)',

  // Roster
  'liba.roster.lineA.name': 'Línea A · Semana temprana',
  'liba.roster.lineA.pattern': '4 días de vuelo, reserva el viernes, fin de semana libre',
  'liba.roster.lineB.name': 'Línea B · Semana tardía',
  'liba.roster.lineB.pattern': 'Lunes libre, vuelo de miércoles a sábado, reserva el domingo',
  'liba.roster.lineC.name': 'Línea C · Semana dividida',
  'liba.roster.lineC.pattern': 'Reserva el miércoles, vuelo de jueves a domingo',
  'liba.roster.dayOff': 'Día libre. Descansa y recupérate.',
  'liba.roster.reserve':
    'Día de reserva / guardia. Mantente a menos de 2 horas de {base}; ventana de aviso de 06:00 a 18:00 hora local.',
  'liba.roster.baseWord': 'base',
  'liba.roster.noSectors': 'No hay sectores programados para tus habilitaciones.',
  'liba.roster.sectorsScheduledOne': 'Un sector programado.',
  'liba.roster.sectorsScheduledMany': '{count} sectores programados.',

  // Timetable
  'liba.timetable.morning': 'Mañana',
  'liba.timetable.midday': 'Mediodía',
  'liba.timetable.afternoon': 'Tarde',
  'liba.timetable.evening': 'Tarde-noche',
  'liba.timetable.daylight': 'De día',
  'liba.timetable.night': 'De noche',
  'liba.timetable.mixed': 'Día / noche',

  // Airline acceptance bands
  'liba.acceptance.high': 'Alta aceptación',
  'liba.acceptance.medium': 'Aceptación media',
  'liba.acceptance.low': 'Baja aceptación',

  // Relative times
  'libb.time.justNow': 'ahora mismo',
  'libb.time.minutesAgo': 'hace {count} min',
  'libb.time.hoursAgo': 'hace {count} h',
  'libb.time.daysAgo': 'hace {count} d',
  'libb.time.monthsAgo': 'hace {count} meses',

  // Landing grade labels
  'libb.grade.butter': 'Mantequilla',
  'libb.grade.textbook': 'De manual',
  'libb.grade.excellent': 'Excelente',
  'libb.grade.stable': 'Estable',
  'libb.grade.good': 'Bueno',
  'libb.grade.satisfactory': 'Satisfactorio',
  'libb.grade.passable': 'Aceptable',
  'libb.grade.needsPolish': 'Necesita pulido',
  'libb.grade.marginal': 'Marginal',
  'libb.grade.firmArrival': 'Llegada firme',
  'libb.grade.unsatisfactory': 'No satisfactorio',

  // Touchdown rate notes
  'libb.fpm.ideal': 'En la ventana ideal de 60–180 fpm.',
  'libb.fpm.veryGentle': 'Muy suave. Cuidado con flotar en el efecto suelo.',
  'libb.fpm.firm': 'Firme, pero dentro de una tasa de contacto normal.',
  'libb.fpm.hard': 'Llegada dura. Reduce la tasa de descenso en el flare.',
  'libb.fpm.veryHard': 'Aterrizaje muy duro. Un motor y al aire es la opción más segura.',

  // Landing subscores
  'libb.sub.fpm': 'Tasa de contacto',
  'libb.sub.speed': 'Velocidad de aterrizaje',
  'libb.sub.centerline': 'Línea central',
  'libb.sub.roll': 'Recorrido de aterrizaje',
  'libb.sub.tdz': 'Zona de toma de contacto',
  'libb.focus.fpm': 'tasa de contacto',
  'libb.focus.speed': 'velocidad de aterrizaje',
  'libb.focus.centerline': 'línea central',
  'libb.focus.roll': 'recorrido de aterrizaje',
  'libb.focus.tdz': 'zona de toma de contacto',
  'libb.input.fpm': '{value} fpm',
  'libb.input.speed': '{speed} kt frente a {vref} kt Vref',
  'libb.input.centerline': '{value} ft desviado',
  'libb.input.roll': '{value} ft',
  'libb.input.tdz': '{value} ft desde el umbral',

  // Subscore notes
  'libb.note.speedOnTarget': 'En objetivo, a menos de 2 kt de Vref.',
  'libb.note.speedClose': 'A {value} kt de Vref. Hace falta una pequeña corrección.',
  'libb.note.speedFar': 'A {value} kt de Vref. Estabiliza la velocidad de aproximación antes.',
  'libb.note.centerOn': 'Sobre las franjas en el contacto.',
  'libb.note.centerClose': 'Cerca de la línea central. Deriva leve.',
  'libb.note.centerOff': 'Desviación importante. Corrige con el timón antes de tocar.',
  'libb.note.rollOk': 'Igual o por debajo de la referencia de {code} de {value} ft.',
  'libb.note.rollLong': 'Un {value}% más largo que la referencia de {code}.',
  'libb.note.tdzOk': 'Dentro de la zona de toma de contacto.',
  'libb.note.tdzEarly': 'Demasiado pronto. Riesgo de quedarse corto o de golpear la cola.',
  'libb.note.tdzDeep': 'Demasiado profundo. Flota menos y mantén una senda de planeo estable.',

  // Wind and approach penalties
  'libb.penalty.tailwind': 'Viento de cola {value} kt (-{penalty})',
  'libb.penalty.crosswind': 'Viento cruzado {value} kt (-{penalty})',
  'libb.penalty.gust': 'Racha {value} kt (-{penalty})',
  'libb.penalty.gear': 'Tren no bajado en la aproximación (-10)',
  'libb.penalty.flaps': 'Flaps sin configurar para aterrizar (-5)',
  'libb.penalty.bank': 'Balanceo {value}° por debajo de 1.000 ft (-5)',
  'libb.penalty.lights': 'Luces de aterrizaje apagadas (-3)',
  'libb.penalty.load': 'Carga {value} g (-4)',

  // Landing summary
  'libb.summary.balanced': 'Una llegada equilibrada en todas las métricas. Mantén la constancia.',
  'libb.summary.unstable': 'Aproximación inestable: {detail}.',
  'libb.summary.bounces': 'Los rebotes te cuestan puntos. Mantén el flare y evita volver a despegar al rodar.',
  'libb.summary.conditions': 'Las condiciones te cuestan puntos: {detail}.',
  'libb.summary.focusNext': 'Próximo objetivo: {label}. {note}',
  'libb.summary.textbook': 'Llegada de manual. Suave, centrada y a velocidad.',

  // Cabin comfort
  'libb.comfort.fpmHard': 'Contacto a {value} fpm (-{penalty})',
  'libb.comfort.fpmGentle': 'Contacto muy suave, flotación larga (-3)',
  'libb.comfort.speed': 'Velocidad {value} kt fuera de Vref (-5)',
  'libb.comfort.roll': 'Recorrido de aterrizaje largo (-6)',
  'libb.comfort.bounceOne': '1 rebote (-{penalty})',
  'libb.comfort.bounceMany': '{count} rebotes (-{penalty})',
  'libb.comfort.center': 'Muy lejos de la línea central (-4)',
  'libb.comfort.bank': 'Balanceo {value}° en el flare (-2 cada 3°)',
  'libb.comfort.load': 'Carga {value} g (-6)',
  'libb.comfort.silkSmooth': 'Como la seda',
  'libb.comfort.comfortable': 'Cómodo',
  'libb.comfort.noticeable': 'Perceptible',
  'libb.comfort.uncomfortable': 'Incómodo',
  'libb.comfort.none': 'No se informó de molestias en la cabina.',

  // Landing metric validation
  'libb.valid.fpm': 'La tasa de contacto debe estar entre 1 y 3.000 fpm.',
  'libb.valid.speed': 'La velocidad de aterrizaje debe estar entre 60 y 220 kt.',
  'libb.valid.vref': 'Vref debe estar entre 60 y 200 kt.',
  'libb.valid.centerline': 'La desviación de la línea central debe estar entre 0 y 200 ft.',
  'libb.valid.roll': 'El recorrido de aterrizaje debe estar entre 500 y 12.000 ft.',
  'libb.valid.tdz': 'La distancia de la zona de toma de contacto debe estar entre 0 y 10.000 ft.',
  'libb.valid.bounces': 'Los rebotes deben ser un número entero entre 0 y 5.',

  // Flight phases
  'libb.phase.preflight': 'Prevuelo',
  'libb.phase.taxi': 'Rodaje',
  'libb.phase.takeoff': 'Despegue',
  'libb.phase.climb': 'Ascenso',
  'libb.phase.cruise': 'Crucero',
  'libb.phase.descent': 'Descenso',
  'libb.phase.approach': 'Aproximación',
  'libb.phase.rollout': 'Rodaje tras el aterrizaje',
  'libb.phase.taxiIn': 'Rodaje de entrada',
  'libb.phase.parked': 'Estacionado',

  // Live realism checks
  'libb.onOff.on': 'Encendido',
  'libb.onOff.off': 'Apagado',
  'libb.gear.down': 'Bajado',
  'libb.gear.up': 'Subido',
  'libb.check.landingLights': 'Luces de aterrizaje',
  'libb.check.taxiLights': 'Luces de rodaje',
  'libb.check.strobes': 'Luces estroboscópicas',
  'libb.check.beacon': 'Luz de baliza',
  'libb.check.navLights': 'Luces de navegación',
  'libb.check.taxiSpeed': 'Velocidad de rodaje',
  'libb.check.landingGear': 'Tren de aterrizaje',
  'libb.note.onForTakeoffLanding': 'Encendido en despegue y aterrizaje',
  'libb.note.switchOnForTakeoffLanding': 'Enciéndelo para despegue y aterrizaje',
  'libb.note.onBelow10k': 'Encendido por debajo de 10.000 ft',
  'libb.note.switchOnBelow10k': 'Enciéndelo por debajo de 10.000 ft',
  'libb.note.onAbove10k': 'Encendido por encima de 10.000 ft',
  'libb.note.offAbove10k': 'Apagado por encima de 10.000 ft',
  'libb.note.onWhileTaxiing': 'Encendido durante el rodaje',
  'libb.note.offWhileTaxiing': 'Apagado durante el rodaje',
  'libb.note.switchOnWhileTaxiing': 'Enciéndelo durante el rodaje',
  'libb.note.switchOffWhileTaxiing': 'Apágalo durante el rodaje',
  'libb.note.switchOffWhileParked': 'Apágalo con la aeronave estacionada',
  'libb.note.offWhileParked': 'Apagado con la aeronave estacionada',
  'libb.note.onWhileParked': 'Encendido con la aeronave estacionada',
  'libb.note.onDuringTakeoffFlight': 'Encendido en despegue o en vuelo',
  'libb.note.offForTakeoffFlight': 'Apagado para despegue y vuelo',
  'libb.note.onForTakeoffFlight': 'Encendido para despegue y vuelo',
  'libb.note.switchOnForTakeoffFlight': 'Enciéndelo para despegue y vuelo',
  'libb.note.onGroundFlightOps': 'Encendido para operaciones en tierra y vuelo',
  'libb.note.switchOnBeforeMoving': 'Enciéndelo antes de moverte',
  'libb.note.switchOnGroundFlightOps': 'Enciéndelo para operaciones en tierra y vuelo',
  'libb.note.inFlight': 'En vuelo',
  'libb.note.aboveTaxiLimit': 'Por encima del límite de rodaje de {limit} kt',
  'libb.note.withinTaxiLimit': 'Dentro del límite de rodaje de {limit} kt',
  'libb.note.takeoffRoll': 'Carrera de despegue',
  'libb.note.onGround': 'En tierra',
  'libb.note.upInFlight': 'Subido en vuelo',
  'libb.note.downForLanding': 'Bajado para aterrizar',
  'libb.note.lowerGearForLanding': 'Baja el tren para aterrizar',
  'libb.note.downOnGround': 'Bajado en tierra',
  'libb.note.gearUpOnGround': 'El tren está subido en tierra',
  'libb.note.downDuringTransition': 'Bajado durante la transición',
  'libb.note.gearDownInFlight': 'Tren bajado en vuelo',
};
