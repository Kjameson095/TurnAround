// Airport reference data (coordinates, elevation and time zones) sourced from the public
// mwgg/Airports dataset (OurAirports-derived). IATA code is used as the app's key for readability.
import { EXTRA_AIRPORTS } from './airports-extra';
import { REGION_AIRPORTS } from './airports-regions';

export interface Airport {
  iata: string;
  icao: string;
  name: string;
  city: string;
  country: string;
  elevation: number;
  lat: number;
  lon: number;
  tz: string;
}

const BASE_AIRPORTS: Record<string, Airport> = {
  "ABZ": {"iata":"ABZ","icao":"EGPD","name":"Aberdeen Dyce Airport","city":"Aberdeen","country":"GB","elevation":215,"lat":57.2019,"lon":-2.1978,"tz":"Europe/London"},
  "ADD": {"iata":"ADD","icao":"HAAB","name":"Bole International Airport","city":"Addis Ababa","country":"ET","elevation":7630,"lat":8.9779,"lon":38.7993,"tz":"Africa/Addis_Ababa"},
  "ADL": {"iata":"ADL","icao":"YPAD","name":"Adelaide International Airport","city":"Adelaide","country":"AU","elevation":20,"lat":-34.945,"lon":138.531,"tz":"Australia/Adelaide"},
  "AGP": {"iata":"AGP","icao":"LEMG","name":"Malaga Airport","city":"Malaga","country":"ES","elevation":53,"lat":36.6749,"lon":-4.4991,"tz":"Europe/Madrid"},
  "AKL": {"iata":"AKL","icao":"NZAA","name":"Auckland International Airport","city":"Auckland","country":"NZ","elevation":23,"lat":-37.0081,"lon":174.792,"tz":"Pacific/Auckland"},
  "AMS": {"iata":"AMS","icao":"EHAM","name":"Amsterdam Airport Schiphol","city":"Amsterdam","country":"NL","elevation":-11,"lat":52.3086,"lon":4.7639,"tz":"Europe/Amsterdam"},
  "ANC": {"iata":"ANC","icao":"PANC","name":"Ted Stevens Anchorage International Airport","city":"Anchorage","country":"US","elevation":152,"lat":61.1744,"lon":-149.996,"tz":"America/Anchorage"},
  "ARN": {"iata":"ARN","icao":"ESSA","name":"Stockholm-Arlanda Airport","city":"Stockholm","country":"SE","elevation":137,"lat":59.6519,"lon":17.9186,"tz":"Europe/Stockholm"},
  "ATH": {"iata":"ATH","icao":"LGAV","name":"Eleftherios Venizelos International Airport","city":"Athens","country":"GR","elevation":308,"lat":37.9364,"lon":23.9445,"tz":"Europe/Athens"},
  "ATL": {"iata":"ATL","icao":"KATL","name":"Hartsfield Jackson Atlanta International Airport","city":"Atlanta","country":"US","elevation":1026,"lat":33.6367,"lon":-84.4281,"tz":"America/New_York"},
  "AUS": {"iata":"AUS","icao":"KAUS","name":"Austin Bergstrom International Airport","city":"Austin","country":"US","elevation":542,"lat":30.1945,"lon":-97.6699,"tz":"America/Chicago"},
  "BCN": {"iata":"BCN","icao":"LEBL","name":"Barcelona International Airport","city":"Barcelona","country":"ES","elevation":12,"lat":41.2971,"lon":2.0785,"tz":"Europe/Madrid"},
  "BER": {"iata":"BER","icao":"EDDB","name":"Berlin Brandenburg Airport","city":"Berlin","country":"DE","elevation":156,"lat":52.3667,"lon":13.5033,"tz":"Europe/Berlin"},
  "BFS": {"iata":"BFS","icao":"EGAA","name":"Belfast International Airport","city":"Belfast","country":"GB","elevation":268,"lat":54.6575,"lon":-6.2158,"tz":"Europe/London"},
  "BGY": {"iata":"BGY","icao":"LIME","name":"Bergamo / Orio Al Serio Airport","city":"Bergamo","country":"IT","elevation":782,"lat":45.6739,"lon":9.7042,"tz":"Europe/Rome"},
  "BIO": {"iata":"BIO","icao":"LEBB","name":"Bilbao Airport","city":"Bilbao","country":"ES","elevation":138,"lat":43.3011,"lon":-2.9106,"tz":"Europe/Madrid"},
  "BKI": {"iata":"BKI","icao":"WBKK","name":"Kota Kinabalu International Airport","city":"Kota Kinabalu","country":"MY","elevation":10,"lat":5.9372,"lon":116.051,"tz":"Asia/Kuching"},
  "BKK": {"iata":"BKK","icao":"VTBS","name":"Suvarnabhumi Airport","city":"Bangkok","country":"TH","elevation":5,"lat":13.6811,"lon":100.747,"tz":"Asia/Bangkok"},
  "BLR": {"iata":"BLR","icao":"VOBL","name":"Bengaluru International Airport","city":"Bangalore","country":"IN","elevation":3000,"lat":13.1979,"lon":77.7063,"tz":"Asia/Kolkata"},
  "BNA": {"iata":"BNA","icao":"KBNA","name":"Nashville International Airport","city":"Nashville","country":"US","elevation":599,"lat":36.1245,"lon":-86.6782,"tz":"America/Chicago"},
  "BNE": {"iata":"BNE","icao":"YBBN","name":"Brisbane International Airport","city":"Brisbane","country":"AU","elevation":13,"lat":-27.3842,"lon":153.117,"tz":"Australia/Brisbane"},
  "BOD": {"iata":"BOD","icao":"LFBD","name":"Bordeaux-Merignac (BA 106) Airport","city":"Bordeaux/Merignac","country":"FR","elevation":162,"lat":44.8283,"lon":-0.7156,"tz":"Europe/Paris"},
  "BOG": {"iata":"BOG","icao":"SKBO","name":"El Dorado International Airport","city":"Bogota","country":"CO","elevation":8361,"lat":4.7016,"lon":-74.1469,"tz":"America/Bogota"},
  "BOI": {"iata":"BOI","icao":"KBOI","name":"Boise Air Terminal/Gowen field","city":"Boise","country":"US","elevation":2871,"lat":43.5644,"lon":-116.223,"tz":"America/Boise"},
  "BOM": {"iata":"BOM","icao":"VABB","name":"Chhatrapati Shivaji International Airport","city":"Mumbai","country":"IN","elevation":37,"lat":19.0887,"lon":72.8679,"tz":"Asia/Kolkata"},
  "BOS": {"iata":"BOS","icao":"KBOS","name":"General Edward Lawrence Logan International Airport","city":"Boston","country":"US","elevation":20,"lat":42.3643,"lon":-71.0052,"tz":"America/New_York"},
  "BRS": {"iata":"BRS","icao":"EGGD","name":"Bristol International Airport","city":"Bristol","country":"GB","elevation":622,"lat":51.3827,"lon":-2.7191,"tz":"Europe/London"},
  "BSB": {"iata":"BSB","icao":"SBBR","name":"Presidente Juscelino Kubistschek International Airport","city":"Brasilia","country":"BR","elevation":3497,"lat":-15.8692,"lon":-47.9208,"tz":"America/Sao_Paulo"},
  "BUD": {"iata":"BUD","icao":"LHBP","name":"Budapest Ferenc Liszt International Airport","city":"Budapest","country":"HU","elevation":495,"lat":47.4369,"lon":19.2556,"tz":"Europe/Budapest"},
  "BWI": {"iata":"BWI","icao":"KBWI","name":"Baltimore/Washington International Thurgood Marshal Airport","city":"Baltimore","country":"US","elevation":146,"lat":39.1754,"lon":-76.6683,"tz":"America/New_York"},
  "CAI": {"iata":"CAI","icao":"HECA","name":"Cairo International Airport","city":"Cairo","country":"EG","elevation":382,"lat":30.1219,"lon":31.4056,"tz":"Africa/Cairo"},
  "CAN": {"iata":"CAN","icao":"ZGGG","name":"Guangzhou Baiyun International Airport","city":"Guangzhou","country":"CN","elevation":50,"lat":23.3924,"lon":113.299,"tz":"Asia/Shanghai"},
  "CBR": {"iata":"CBR","icao":"YSCB","name":"Canberra International Airport","city":"Canberra","country":"AU","elevation":1886,"lat":-35.3069,"lon":149.195,"tz":"Australia/Sydney"},
  "CCU": {"iata":"CCU","icao":"VECC","name":"Netaji Subhash Chandra Bose International Airport","city":"Kolkata","country":"IN","elevation":16,"lat":22.6547,"lon":88.4467,"tz":"Asia/Kolkata"},
  "CDG": {"iata":"CDG","icao":"LFPG","name":"Charles de Gaulle International Airport","city":"Paris","country":"FR","elevation":392,"lat":49.0128,"lon":2.55,"tz":"Europe/Paris"},
  "CGK": {"iata":"CGK","icao":"WIII","name":"Soekarno-Hatta International Airport","city":"Jakarta","country":"ID","elevation":34,"lat":-6.1256,"lon":106.656,"tz":"Asia/Jakarta"},
  "CHC": {"iata":"CHC","icao":"NZCH","name":"Christchurch International Airport","city":"Christchurch","country":"NZ","elevation":123,"lat":-43.4894,"lon":172.532,"tz":"Pacific/Auckland"},
  "CLT": {"iata":"CLT","icao":"KCLT","name":"Charlotte Douglas International Airport","city":"Charlotte","country":"US","elevation":748,"lat":35.214,"lon":-80.9431,"tz":"America/New_York"},
  "CMH": {"iata":"CMH","icao":"KCMH","name":"John Glenn Columbus International Airport","city":"Columbus","country":"US","elevation":815,"lat":39.998,"lon":-82.8919,"tz":"America/New_York"},
  "CNF": {"iata":"CNF","icao":"SBCF","name":"Tancredo Neves International Airport","city":"Belo Horizonte","country":"BR","elevation":2715,"lat":-19.6244,"lon":-43.9719,"tz":"America/Sao_Paulo"},
  "CNS": {"iata":"CNS","icao":"YBCS","name":"Cairns International Airport","city":"Cairns","country":"AU","elevation":10,"lat":-16.8858,"lon":145.755,"tz":"Australia/Brisbane"},
  "COE": {"iata":"COE","icao":"KCOE","name":"Coeur D'Alene - Pappy Boyington Field","city":"Coeur d'Alene","country":"US","elevation":2320,"lat":47.7743,"lon":-116.82,"tz":"America/Los_Angeles"},
  "COK": {"iata":"COK","icao":"VOCI","name":"Cochin International Airport","city":"Cochin","country":"IN","elevation":30,"lat":10.152,"lon":76.4019,"tz":"Asia/Kolkata"},
  "CPH": {"iata":"CPH","icao":"EKCH","name":"Copenhagen Kastrup Airport","city":"Copenhagen","country":"DK","elevation":17,"lat":55.6179,"lon":12.656,"tz":"Europe/Copenhagen"},
  "CPT": {"iata":"CPT","icao":"FACT","name":"Cape Town International Airport","city":"Cape Town","country":"ZA","elevation":151,"lat":-33.9648,"lon":18.6017,"tz":"Africa/Johannesburg"},
  "CTS": {"iata":"CTS","icao":"RJCC","name":"New Chitose Airport","city":"Chitose / Tomakomai","country":"JP","elevation":82,"lat":42.7752,"lon":141.692,"tz":"Asia/Tokyo"},
  "CVG": {"iata":"CVG","icao":"KCVG","name":"Cincinnati Northern Kentucky International Airport","city":"Hebron","country":"US","elevation":896,"lat":39.0488,"lon":-84.6678,"tz":"America/New_York"},
  "DAL": {"iata":"DAL","icao":"KDAL","name":"Dallas Love Field","city":"Dallas","country":"US","elevation":487,"lat":32.8471,"lon":-96.8518,"tz":"America/Chicago"},
  "DCA": {"iata":"DCA","icao":"KDCA","name":"Ronald Reagan Washington National Airport","city":"Washington","country":"US","elevation":15,"lat":38.8521,"lon":-77.0377,"tz":"America/New_York"},
  "DEL": {"iata":"DEL","icao":"VIDP","name":"Indira Gandhi International Airport","city":"New Delhi","country":"IN","elevation":777,"lat":28.5665,"lon":77.1031,"tz":"Asia/Kolkata"},
  "DEN": {"iata":"DEN","icao":"KDEN","name":"Denver International Airport","city":"Denver","country":"US","elevation":5431,"lat":39.8617,"lon":-104.673,"tz":"America/Denver"},
  "DFW": {"iata":"DFW","icao":"KDFW","name":"Dallas Fort Worth International Airport","city":"Dallas-Fort Worth","country":"US","elevation":607,"lat":32.8968,"lon":-97.038,"tz":"America/Chicago"},
  "DOH": {"iata":"DOH","icao":"OTHH","name":"Hamad International Airport","city":"Doha","country":"QA","elevation":13,"lat":25.2606,"lon":51.6138,"tz":"Asia/Qatar"},
  "DPS": {"iata":"DPS","icao":"WADD","name":"Ngurah Rai (Bali) International Airport","city":"Denpasar-Bali Island","country":"ID","elevation":14,"lat":-8.7482,"lon":115.167,"tz":"Asia/Makassar"},
  "DTW": {"iata":"DTW","icao":"KDTW","name":"Detroit Metropolitan Wayne County Airport","city":"Detroit","country":"US","elevation":645,"lat":42.2124,"lon":-83.3534,"tz":"America/Detroit"},
  "DUB": {"iata":"DUB","icao":"EIDW","name":"Dublin Airport","city":"Dublin","country":"IE","elevation":242,"lat":53.4213,"lon":-6.2701,"tz":"Europe/Dublin"},
  "DUR": {"iata":"DUR","icao":"FALE","name":"King Shaka International Airport","city":"Durban","country":"ZA","elevation":295,"lat":-29.6144,"lon":31.1197,"tz":"Africa/Johannesburg"},
  "DUS": {"iata":"DUS","icao":"EDDL","name":"Dusseldorf International Airport","city":"Dusseldorf","country":"DE","elevation":147,"lat":51.2895,"lon":6.7668,"tz":"Europe/Berlin"},
  "DXB": {"iata":"DXB","icao":"OMDB","name":"Dubai International Airport","city":"Dubai","country":"AE","elevation":34,"lat":25.2528,"lon":55.3644,"tz":"Asia/Dubai"},
  "EDI": {"iata":"EDI","icao":"EGPH","name":"Edinburgh Airport","city":"Edinburgh","country":"GB","elevation":135,"lat":55.95,"lon":-3.3725,"tz":"Europe/London"},
  "EWR": {"iata":"EWR","icao":"KEWR","name":"Newark Liberty International Airport","city":"Newark","country":"US","elevation":18,"lat":40.6925,"lon":-74.1687,"tz":"America/New_York"},
  "EZE": {"iata":"EZE","icao":"SAEZ","name":"Ministro Pistarini International Airport","city":"Ezeiza","country":"AR","elevation":67,"lat":-34.8222,"lon":-58.5358,"tz":"America/Argentina/Buenos_Aires"},
  "FCA": {"iata":"FCA","icao":"KGPI","name":"Glacier Park International Airport","city":"Kalispell","country":"US","elevation":2977,"lat":48.3105,"lon":-114.256,"tz":"America/Denver"},
  "FCO": {"iata":"FCO","icao":"LIRF","name":"Leonardo Da Vinci (Fiumicino) International Airport","city":"Rome","country":"IT","elevation":15,"lat":41.8045,"lon":12.2508,"tz":"Europe/Rome"},
  "FLL": {"iata":"FLL","icao":"KFLL","name":"Fort Lauderdale Hollywood International Airport","city":"Fort Lauderdale","country":"US","elevation":9,"lat":26.0726,"lon":-80.1527,"tz":"America/New_York"},
  "FRA": {"iata":"FRA","icao":"EDDF","name":"Frankfurt am Main International Airport","city":"Frankfurt-am-Main","country":"DE","elevation":364,"lat":50.0264,"lon":8.5431,"tz":"Europe/Berlin"},
  "FUK": {"iata":"FUK","icao":"RJFF","name":"Fukuoka Airport","city":"Fukuoka","country":"JP","elevation":32,"lat":33.5859,"lon":130.451,"tz":"Asia/Tokyo"},
  "GBE": {"iata":"GBE","icao":"FBSK","name":"Sir Seretse Khama International Airport","city":"Gaborone","country":"BW","elevation":3299,"lat":-24.5552,"lon":25.9182,"tz":"Africa/Gaborone"},
  "GEG": {"iata":"GEG","icao":"KGEG","name":"Spokane International Airport","city":"Spokane","country":"US","elevation":2376,"lat":47.6199,"lon":-117.534,"tz":"America/Los_Angeles"},
  "GIG": {"iata":"GIG","icao":"SBGL","name":"Galeao - Antonio Carlos Jobim International Airport","city":"Rio De Janeiro","country":"BR","elevation":28,"lat":-22.81,"lon":-43.2506,"tz":"America/Sao_Paulo"},
  "GLA": {"iata":"GLA","icao":"EGPF","name":"Glasgow International Airport","city":"Glasgow","country":"GB","elevation":26,"lat":55.8719,"lon":-4.4331,"tz":"Europe/London"},
  "GRU": {"iata":"GRU","icao":"SBGR","name":"Guarulhos - Governador Andre Franco Montoro International Airport","city":"Sao Paulo","country":"BR","elevation":2459,"lat":-23.4356,"lon":-46.4731,"tz":"America/Sao_Paulo"},
  "HAM": {"iata":"HAM","icao":"EDDH","name":"Hamburg Airport","city":"Hamburg","country":"DE","elevation":53,"lat":53.6304,"lon":9.9882,"tz":"Europe/Berlin"},
  "HEL": {"iata":"HEL","icao":"EFHK","name":"Helsinki Vantaa Airport","city":"Helsinki","country":"FI","elevation":179,"lat":60.3172,"lon":24.9633,"tz":"Europe/Helsinki"},
  "HKG": {"iata":"HKG","icao":"VHHH","name":"Chek Lap Kok International Airport","city":"Hong Kong","country":"HK","elevation":28,"lat":22.3089,"lon":113.915,"tz":"Asia/Hong_Kong"},
  "HND": {"iata":"HND","icao":"RJTT","name":"Tokyo International Airport","city":"Tokyo","country":"JP","elevation":35,"lat":35.5523,"lon":139.78,"tz":"Asia/Tokyo"},
  "HNL": {"iata":"HNL","icao":"PHNL","name":"Honolulu International Airport","city":"Honolulu","country":"US","elevation":13,"lat":21.3187,"lon":-157.922,"tz":"Pacific/Honolulu"},
  "HOU": {"iata":"HOU","icao":"KHOU","name":"William P Hobby Airport","city":"Houston","country":"US","elevation":46,"lat":29.6454,"lon":-95.2789,"tz":"America/Chicago"},
  "HRE": {"iata":"HRE","icao":"FVHA","name":"Harare International Airport","city":"Harare","country":"ZW","elevation":4887,"lat":-17.9318,"lon":31.0928,"tz":"Africa/Harare"},
  "HYD": {"iata":"HYD","icao":"VOHS","name":"Rajiv Gandhi International Airport Shamshabad","city":"Hyderabad","country":"IN","elevation":2024,"lat":17.2313,"lon":78.4299,"tz":"Asia/Kolkata"},
  "IAD": {"iata":"IAD","icao":"KIAD","name":"Washington Dulles International Airport","city":"Dulles","country":"US","elevation":312,"lat":38.9445,"lon":-77.4558,"tz":"America/New_York"},
  "IAH": {"iata":"IAH","icao":"KIAH","name":"George Bush Intercontinental Houston Airport","city":"Houston","country":"US","elevation":97,"lat":29.9844,"lon":-95.3414,"tz":"America/Chicago"},
  "ICN": {"iata":"ICN","icao":"RKSI","name":"Incheon International Airport","city":"Seoul","country":"KR","elevation":23,"lat":37.4691,"lon":126.451,"tz":"Asia/Seoul"},
  "IND": {"iata":"IND","icao":"KIND","name":"Indianapolis International Airport","city":"Indianapolis","country":"US","elevation":797,"lat":39.7173,"lon":-86.2944,"tz":"America/Indiana/Indianapolis"},
  "INV": {"iata":"INV","icao":"EGPE","name":"Inverness Airport","city":"Inverness","country":"GB","elevation":31,"lat":57.5425,"lon":-4.0475,"tz":"Europe/London"},
  "IST": {"iata":"IST","icao":"LTFM","name":"Istanbul Airport","city":"Arnavutkoy","country":"TR","elevation":325,"lat":41.2622,"lon":28.7278,"tz":"Europe/Istanbul"},
  "ITM": {"iata":"ITM","icao":"RJOO","name":"Osaka International Airport","city":"Osaka","country":"JP","elevation":50,"lat":34.7855,"lon":135.438,"tz":"Asia/Tokyo"},
  "JFK": {"iata":"JFK","icao":"KJFK","name":"John F Kennedy International Airport","city":"New York","country":"US","elevation":13,"lat":40.6398,"lon":-73.7789,"tz":"America/New_York"},
  "JNB": {"iata":"JNB","icao":"FAOR","name":"O. R. Tambo International Airport","city":"Johannesburg","country":"ZA","elevation":5558,"lat":-26.1333,"lon":28.25,"tz":"Africa/Johannesburg"},
  "KCH": {"iata":"KCH","icao":"WBGG","name":"Kuching International Airport","city":"Kuching","country":"MY","elevation":89,"lat":1.4847,"lon":110.347,"tz":"Asia/Kuching"},
  "KIX": {"iata":"KIX","icao":"RJBB","name":"Kansai International Airport","city":"Osaka","country":"JP","elevation":26,"lat":34.4273,"lon":135.244,"tz":"Asia/Tokyo"},
  "KUL": {"iata":"KUL","icao":"WMKK","name":"Kuala Lumpur International Airport","city":"Kuala Lumpur","country":"MY","elevation":69,"lat":2.7456,"lon":101.71,"tz":"Asia/Kuala_Lumpur"},
  "LAS": {"iata":"LAS","icao":"KLAS","name":"Harry Reid International Airport","city":"Las Vegas","country":"US","elevation":2181,"lat":36.0801,"lon":-115.152,"tz":"America/Los_Angeles"},
  "LAX": {"iata":"LAX","icao":"KLAX","name":"Los Angeles International Airport","city":"Los Angeles","country":"US","elevation":125,"lat":33.9425,"lon":-118.408,"tz":"America/Los_Angeles"},
  "LGA": {"iata":"LGA","icao":"KLGA","name":"La Guardia Airport","city":"New York","country":"US","elevation":21,"lat":40.7772,"lon":-73.8726,"tz":"America/New_York"},
  "LGW": {"iata":"LGW","icao":"EGKK","name":"London Gatwick Airport","city":"London","country":"GB","elevation":202,"lat":51.1481,"lon":-0.1903,"tz":"Europe/London"},
  "LHR": {"iata":"LHR","icao":"EGLL","name":"London Heathrow Airport","city":"London","country":"GB","elevation":83,"lat":51.4706,"lon":-0.4619,"tz":"Europe/London"},
  "LIM": {"iata":"LIM","icao":"SPJC","name":"Jorge Chavez International Airport","city":"Lima","country":"PE","elevation":113,"lat":-12.0219,"lon":-77.1143,"tz":"America/Lima"},
  "LIS": {"iata":"LIS","icao":"LPPT","name":"Lisbon Portela Airport","city":"Lisbon","country":"PT","elevation":374,"lat":38.7813,"lon":-9.1359,"tz":"Europe/Lisbon"},
  "LTN": {"iata":"LTN","icao":"EGGW","name":"London Luton Airport","city":"London","country":"GB","elevation":526,"lat":51.8747,"lon":-0.3683,"tz":"Europe/London"},
  "LUN": {"iata":"LUN","icao":"FLKK","name":"Kenneth Kaunda International Airport","city":"Lusaka","country":"ZM","elevation":3779,"lat":-15.3308,"lon":28.4526,"tz":"Africa/Lusaka"},
  "LUX": {"iata":"LUX","icao":"ELLX","name":"Luxembourg-Findel International Airport","city":"Luxembourg","country":"LU","elevation":1234,"lat":49.6266,"lon":6.2115,"tz":"Europe/Luxembourg"},
  "LYS": {"iata":"LYS","icao":"LFLL","name":"Lyon Saint-Exupery Airport","city":"Lyon","country":"FR","elevation":821,"lat":45.7264,"lon":5.0908,"tz":"Europe/Paris"},
  "MAA": {"iata":"MAA","icao":"VOMM","name":"Chennai International Airport","city":"Chennai","country":"IN","elevation":52,"lat":12.99,"lon":80.1693,"tz":"Asia/Kolkata"},
  "MAD": {"iata":"MAD","icao":"LEMD","name":"Madrid Barajas International Airport","city":"Madrid","country":"ES","elevation":2001,"lat":40.4936,"lon":-3.5668,"tz":"Europe/Madrid"},
  "MAN": {"iata":"MAN","icao":"EGCC","name":"Manchester Airport","city":"Manchester","country":"GB","elevation":257,"lat":53.3537,"lon":-2.275,"tz":"Europe/London"},
  "MCO": {"iata":"MCO","icao":"KMCO","name":"Orlando International Airport","city":"Orlando","country":"US","elevation":96,"lat":28.4294,"lon":-81.309,"tz":"America/New_York"},
  "MDW": {"iata":"MDW","icao":"KMDW","name":"Chicago Midway International Airport","city":"Chicago","country":"US","elevation":620,"lat":41.786,"lon":-87.7524,"tz":"America/Chicago"},
  "MEL": {"iata":"MEL","icao":"YMML","name":"Melbourne International Airport","city":"Melbourne","country":"AU","elevation":434,"lat":-37.6733,"lon":144.843,"tz":"Australia/Melbourne"},
  "MEM": {"iata":"MEM","icao":"KMEM","name":"Memphis International Airport","city":"Memphis","country":"US","elevation":341,"lat":35.0424,"lon":-89.9767,"tz":"America/Chicago"},
  "MIA": {"iata":"MIA","icao":"KMIA","name":"Miami International Airport","city":"Miami","country":"US","elevation":8,"lat":25.7932,"lon":-80.2906,"tz":"America/New_York"},
  "MNL": {"iata":"MNL","icao":"RPLL","name":"Ninoy Aquino International Airport","city":"Manila","country":"PH","elevation":75,"lat":14.5086,"lon":121.02,"tz":"Asia/Manila"},
  "MRS": {"iata":"MRS","icao":"LFML","name":"Marseille Provence Airport","city":"Marseille","country":"FR","elevation":74,"lat":43.4393,"lon":5.2214,"tz":"Europe/Paris"},
  "MRU": {"iata":"MRU","icao":"FIMP","name":"Sir Seewoosagur Ramgoolam International Airport","city":"Port Louis","country":"MU","elevation":186,"lat":-20.4302,"lon":57.6836,"tz":"Indian/Mauritius"},
  "MSO": {"iata":"MSO","icao":"KMSO","name":"Missoula International Airport","city":"Missoula","country":"US","elevation":3206,"lat":46.9163,"lon":-114.091,"tz":"America/Denver"},
  "MSP": {"iata":"MSP","icao":"KMSP","name":"Minneapolis-St Paul International/Wold-Chamberlain Airport","city":"Minneapolis","country":"US","elevation":841,"lat":44.882,"lon":-93.2218,"tz":"America/Chicago"},
  "MUC": {"iata":"MUC","icao":"EDDM","name":"Munich International Airport","city":"Munich","country":"DE","elevation":1487,"lat":48.3538,"lon":11.7861,"tz":"Europe/Berlin"},
  "MVD": {"iata":"MVD","icao":"SUMU","name":"Carrasco International /General C L Berisso Airport","city":"Montevideo","country":"UY","elevation":105,"lat":-34.8384,"lon":-56.0308,"tz":"America/Montevideo"},
  "MXP": {"iata":"MXP","icao":"LIMC","name":"Malpensa International Airport","city":"Milan","country":"IT","elevation":768,"lat":45.6306,"lon":8.7281,"tz":"Europe/Rome"},
  "NBO": {"iata":"NBO","icao":"HKJK","name":"Jomo Kenyatta International Airport","city":"Nairobi","country":"KE","elevation":5330,"lat":-1.3192,"lon":36.9278,"tz":"Africa/Nairobi"},
  "NCE": {"iata":"NCE","icao":"LFMN","name":"Nice-Cote d'Azur Airport","city":"Nice","country":"FR","elevation":12,"lat":43.6584,"lon":7.2159,"tz":"Europe/Paris"},
  "NRT": {"iata":"NRT","icao":"RJAA","name":"Narita International Airport","city":"Tokyo","country":"JP","elevation":141,"lat":35.7647,"lon":140.386,"tz":"Asia/Tokyo"},
  "OAK": {"iata":"OAK","icao":"KOAK","name":"Metropolitan Oakland International Airport","city":"Oakland","country":"US","elevation":9,"lat":37.7213,"lon":-122.221,"tz":"America/Los_Angeles"},
  "OKA": {"iata":"OKA","icao":"ROAH","name":"Naha Airport","city":"Naha","country":"JP","elevation":12,"lat":26.1958,"lon":127.646,"tz":"Asia/Tokyo"},
  "ONT": {"iata":"ONT","icao":"KONT","name":"Ontario International Airport","city":"Ontario","country":"US","elevation":944,"lat":34.056,"lon":-117.601,"tz":"America/Los_Angeles"},
  "OOL": {"iata":"OOL","icao":"YBCG","name":"Gold Coast Airport","city":"Gold Coast","country":"AU","elevation":21,"lat":-28.1644,"lon":153.505,"tz":"Australia/Brisbane"},
  "OPO": {"iata":"OPO","icao":"LPPR","name":"Francisco de Sa Carneiro Airport","city":"Porto","country":"PT","elevation":228,"lat":41.2481,"lon":-8.6814,"tz":"Europe/Lisbon"},
  "ORD": {"iata":"ORD","icao":"KORD","name":"Chicago O'Hare International Airport","city":"Chicago","country":"US","elevation":672,"lat":41.9786,"lon":-87.9048,"tz":"America/Chicago"},
  "ORY": {"iata":"ORY","icao":"LFPO","name":"Paris-Orly Airport","city":"Paris","country":"FR","elevation":291,"lat":48.7253,"lon":2.3594,"tz":"Europe/Paris"},
  "OSL": {"iata":"OSL","icao":"ENGM","name":"Oslo Gardermoen Airport","city":"Oslo","country":"NO","elevation":681,"lat":60.1939,"lon":11.1004,"tz":"Europe/Oslo"},
  "PDX": {"iata":"PDX","icao":"KPDX","name":"Portland International Airport","city":"Portland","country":"US","elevation":31,"lat":45.5887,"lon":-122.598,"tz":"America/Los_Angeles"},
  "PEK": {"iata":"PEK","icao":"ZBAA","name":"Beijing Capital International Airport","city":"Beijing","country":"CN","elevation":116,"lat":40.0801,"lon":116.585,"tz":"Asia/Shanghai"},
  "PEN": {"iata":"PEN","icao":"WMKP","name":"Penang International Airport","city":"Penang","country":"MY","elevation":11,"lat":5.2971,"lon":100.277,"tz":"Asia/Kuala_Lumpur"},
  "PER": {"iata":"PER","icao":"YPPH","name":"Perth International Airport","city":"Perth","country":"AU","elevation":67,"lat":-31.9403,"lon":115.967,"tz":"Australia/Perth"},
  "PHL": {"iata":"PHL","icao":"KPHL","name":"Philadelphia International Airport","city":"Philadelphia","country":"US","elevation":36,"lat":39.8719,"lon":-75.2411,"tz":"America/New_York"},
  "PHX": {"iata":"PHX","icao":"KPHX","name":"Phoenix Sky Harbor International Airport","city":"Phoenix","country":"US","elevation":1135,"lat":33.4343,"lon":-112.012,"tz":"America/Phoenix"},
  "PMI": {"iata":"PMI","icao":"LEPA","name":"Palma De Mallorca Airport","city":"Palma De Mallorca","country":"ES","elevation":27,"lat":39.5517,"lon":2.7388,"tz":"Europe/Madrid"},
  "POA": {"iata":"POA","icao":"SBPA","name":"Salgado Filho Airport","city":"Porto Alegre","country":"BR","elevation":11,"lat":-29.9944,"lon":-51.1714,"tz":"America/Sao_Paulo"},
  "PRG": {"iata":"PRG","icao":"LKPR","name":"Vaclav Havel Airport","city":"Prague","country":"CZ","elevation":1247,"lat":50.1008,"lon":14.26,"tz":"Europe/Prague"},
  "PVG": {"iata":"PVG","icao":"ZSPD","name":"Shanghai Pudong International Airport","city":"Shanghai","country":"CN","elevation":13,"lat":31.1434,"lon":121.805,"tz":"Asia/Shanghai"},
  "RDM": {"iata":"RDM","icao":"KRDM","name":"Roberts Field","city":"Redmond","country":"US","elevation":3080,"lat":44.2541,"lon":-121.15,"tz":"America/Los_Angeles"},
  "RDU": {"iata":"RDU","icao":"KRDU","name":"Raleigh Durham International Airport","city":"Raleigh/Durham","country":"US","elevation":435,"lat":35.8776,"lon":-78.7875,"tz":"America/New_York"},
  "REC": {"iata":"REC","icao":"SBRF","name":"Guararapes - Gilberto Freyre International Airport","city":"Recife","country":"BR","elevation":33,"lat":-8.1265,"lon":-34.9236,"tz":"America/Recife"},
  "RFD": {"iata":"RFD","icao":"KRFD","name":"Chicago Rockford International Airport","city":"Chicago/Rockford","country":"US","elevation":742,"lat":42.1954,"lon":-89.0972,"tz":"America/Chicago"},
  "SAN": {"iata":"SAN","icao":"KSAN","name":"San Diego International Airport","city":"San Diego","country":"US","elevation":17,"lat":32.7336,"lon":-117.19,"tz":"America/Los_Angeles"},
  "SCL": {"iata":"SCL","icao":"SCEL","name":"Comodoro Arturo Merino Benitez International Airport","city":"Santiago","country":"CL","elevation":1555,"lat":-33.393,"lon":-70.7858,"tz":"America/Santiago"},
  "SDF": {"iata":"SDF","icao":"KSDF","name":"Louisville Muhammad Ali International Airport","city":"Louisville","country":"US","elevation":501,"lat":38.1744,"lon":-85.736,"tz":"America/Kentucky/Louisville"},
  "SEA": {"iata":"SEA","icao":"KSEA","name":"Seattle Tacoma International Airport","city":"Seattle","country":"US","elevation":433,"lat":47.449,"lon":-122.309,"tz":"America/Los_Angeles"},
  "SFO": {"iata":"SFO","icao":"KSFO","name":"San Francisco International Airport","city":"San Francisco","country":"US","elevation":13,"lat":37.619,"lon":-122.375,"tz":"America/Los_Angeles"},
  "SIN": {"iata":"SIN","icao":"WSSS","name":"Singapore Changi International Airport","city":"Singapore","country":"SG","elevation":22,"lat":1.3502,"lon":103.994,"tz":"Asia/Singapore"},
  "SLC": {"iata":"SLC","icao":"KSLC","name":"Salt Lake City International Airport","city":"Salt Lake City","country":"US","elevation":4227,"lat":40.7884,"lon":-111.978,"tz":"America/Denver"},
  "SOU": {"iata":"SOU","icao":"EGHI","name":"Southampton Airport","city":"Southampton","country":"GB","elevation":44,"lat":50.9503,"lon":-1.3568,"tz":"Europe/London"},
  "SSA": {"iata":"SSA","icao":"SBSV","name":"Deputado Luiz Eduardo Magalhaes International Airport","city":"Salvador","country":"BR","elevation":64,"lat":-12.9086,"lon":-38.3229,"tz":"America/Bahia"},
  "STL": {"iata":"STL","icao":"KSTL","name":"Lambert St Louis International Airport","city":"St Louis","country":"US","elevation":618,"lat":38.7487,"lon":-90.37,"tz":"America/Chicago"},
  "STN": {"iata":"STN","icao":"EGSS","name":"London Stansted Airport","city":"London","country":"GB","elevation":348,"lat":51.885,"lon":0.235,"tz":"Europe/London"},
  "SYD": {"iata":"SYD","icao":"YSSY","name":"Sydney Kingsford Smith International Airport","city":"Sydney","country":"AU","elevation":21,"lat":-33.9461,"lon":151.177,"tz":"Australia/Sydney"},
  "TLS": {"iata":"TLS","icao":"LFBO","name":"Toulouse-Blagnac Airport","city":"Toulouse/Blagnac","country":"FR","elevation":499,"lat":43.6291,"lon":1.3638,"tz":"Europe/Paris"},
  "TLV": {"iata":"TLV","icao":"LLBG","name":"Ben Gurion International Airport","city":"Tel Aviv","country":"IL","elevation":135,"lat":32.0114,"lon":34.8867,"tz":"Asia/Jerusalem"},
  "TPE": {"iata":"TPE","icao":"RCTP","name":"Taiwan Taoyuan International Airport","city":"Taipei","country":"TW","elevation":106,"lat":25.0777,"lon":121.233,"tz":"Asia/Taipei"},
  "VFA": {"iata":"VFA","icao":"FVFA","name":"Victoria Falls International Airport","city":"Victoria Falls","country":"ZW","elevation":3490,"lat":-18.0959,"lon":25.839,"tz":"Africa/Harare"},
  "VIE": {"iata":"VIE","icao":"LOWW","name":"Vienna International Airport","city":"Vienna","country":"AT","elevation":600,"lat":48.1103,"lon":16.5697,"tz":"Europe/Vienna"},
  "VLC": {"iata":"VLC","icao":"LEVC","name":"Valencia Airport","city":"Valencia","country":"ES","elevation":240,"lat":39.4893,"lon":-0.4816,"tz":"Europe/Madrid"},
  "WAW": {"iata":"WAW","icao":"EPWA","name":"Warsaw Chopin Airport","city":"Warsaw","country":"PL","elevation":362,"lat":52.1657,"lon":20.9671,"tz":"Europe/Warsaw"},
  "WDH": {"iata":"WDH","icao":"FYWH","name":"Hosea Kutako International Airport","city":"Windhoek","country":"NA","elevation":5640,"lat":-22.4799,"lon":17.4709,"tz":"Africa/Windhoek"},
  "WLG": {"iata":"WLG","icao":"NZWN","name":"Wellington International Airport","city":"Wellington","country":"NZ","elevation":41,"lat":-41.3272,"lon":174.805,"tz":"Pacific/Auckland"},
  "YEG": {"iata":"YEG","icao":"CYEG","name":"Edmonton International Airport","city":"Edmonton","country":"CA","elevation":2373,"lat":53.3097,"lon":-113.58,"tz":"America/Edmonton"},
  "YOW": {"iata":"YOW","icao":"CYOW","name":"Ottawa Macdonald-Cartier International Airport","city":"Ottawa","country":"CA","elevation":374,"lat":45.3225,"lon":-75.6692,"tz":"America/Toronto"},
  "YUL": {"iata":"YUL","icao":"CYUL","name":"Montreal / Pierre Elliott Trudeau International Airport","city":"Montreal","country":"CA","elevation":118,"lat":45.4706,"lon":-73.7408,"tz":"America/Toronto"},
  "YVR": {"iata":"YVR","icao":"CYVR","name":"Vancouver International Airport","city":"Vancouver","country":"CA","elevation":14,"lat":49.1939,"lon":-123.184,"tz":"America/Vancouver"},
  "YYC": {"iata":"YYC","icao":"CYYC","name":"Calgary International Airport","city":"Calgary","country":"CA","elevation":3557,"lat":51.1139,"lon":-114.02,"tz":"America/Edmonton"},
  "YYZ": {"iata":"YYZ","icao":"CYYZ","name":"Lester B. Pearson International Airport","city":"Toronto","country":"CA","elevation":569,"lat":43.6772,"lon":-79.6306,"tz":"America/Toronto"},
  "ZRH": {"iata":"ZRH","icao":"LSZH","name":"Zurich Airport","city":"Zurich","country":"CH","elevation":1416,"lat":47.4647,"lon":8.5492,"tz":"Europe/Zurich"},
};

export const AIRPORTS: Record<string, Airport> = { ...BASE_AIRPORTS, ...EXTRA_AIRPORTS, ...REGION_AIRPORTS };

export const AIRPORT_LIST: Airport[] = Object.values(AIRPORTS);

export function getAirport(iata: string): Airport {
  return AIRPORTS[iata.toUpperCase()];
}

export const AIRPORT_REGIONS = [
  'North America',
  'Caribbean',
  'South America',
  'Europe',
  'Africa',
  'Middle East',
  'Asia',
  'Oceania',
] as const;

export type AirportRegion = (typeof AIRPORT_REGIONS)[number];

const REGION_BY_COUNTRY: Record<string, AirportRegion> = {};
function addCountries(region: AirportRegion, codes: string) {
  for (const code of codes.split(' ')) REGION_BY_COUNTRY[code] = region;
}

addCountries(
  'North America',
  'US CA MX CR PA GT BZ SV HN NI BM GL PM',
);
addCountries(
  'Caribbean',
  'AG AI AW BB BL BQ BS CU CW DM DO GD GP HT JM KN KY LC MF MQ MS PR SX TC TT VC VG VI',
);
addCountries(
  'South America',
  'AR BO BR CL CO EC FK GF GY PE PY SR UY VE',
);
addCountries(
  'Europe',
  'AD AL AT BA BE BG BY CH CY CZ DE DK EE ES FI FO FR GB GG GI GR HR HU IE IM IS IT JE LI LT LU LV MC MD ME MK MT NL NO PL PT RO RS RU SE SI SK SM TR UA VA',
);
addCountries(
  'Africa',
  'AO BF BI BJ BW CD CF CG CI CM CV DJ DZ EG EH ER ET GA GH GM GN GQ GW KE KM LR LS LY MA MG ML MR MU MW MZ NA NE NG RE RW SC SD SH SL SN SO SS ST SZ TD TG TN TZ UG YT ZA ZM ZW',
);
addCountries(
  'Middle East',
  'AE BH IL IQ IR JO KW LB OM PS QA SA SY YE',
);
addCountries(
  'Asia',
  'AF AM AZ BD BN BT CN GE HK ID IN JP KG KH KP KR KZ LA LK MM MN MO MV MY NP PH PK SG TH TJ TL TM TW UZ VN',
);
addCountries(
  'Oceania',
  'AS AU CK FJ FM GU KI MH NC NF NR NU NZ PF PG PN PW SB TK TO TV VU WF WS',
);

export function airportRegion(iata: string): AirportRegion | null {
  const airport = getAirport(iata);
  if (!airport) return null;
  const byCountry = REGION_BY_COUNTRY[airport.country];
  if (byCountry) return byCountry;
  const prefix = (airport.tz || '').split('/')[0];
  if (prefix === 'Europe') return 'Europe';
  if (prefix === 'Africa') return 'Africa';
  if (prefix === 'Australia' || prefix === 'Pacific') return 'Oceania';
  if (prefix === 'Asia') return 'Asia';
  if (prefix === 'Indian') return 'Africa';
  if (prefix === 'America') return airport.lat >= 14 ? 'North America' : 'South America';
  return null;
}
