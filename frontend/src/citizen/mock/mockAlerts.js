// MOCK data shaped like the `DraftAlert` contract in backend/schemas.py,
// as returned by GET /api/alerts/live (only APPROVED alerts reach citizens).
//
// Contract fields used: thread_id, status, ward, resident_steps, commuter_steps,
// hindi_summary, marathi_summary.
// Extra fields the Citizen PWA can use if the backend sends them (all optional):
// region, hazard_type, severity_tier, english_summary, approved_at, approved_by.
//
// Steps may be either:
//   ["step 1", "step 2", "step 3"]                       (English only), or
//   { en: [...], hi: [...], mr: [...] }                   (multilingual — preferred)
// normalizeAlert() in citizenApi.js handles both.
//
// Wards and places are illustrative demo data, not real ward boundaries.

const now = Date.now()
const minsAgo = (m) => new Date(now - m * 60000).toISOString()

export const MOCK_ALERTS = [
  {
    thread_id: 'demo-mumbai-flood-1',
    status: 'APPROVED',
    region: 'MUMBAI',
    ward: 'Dadar / Hindmata (demo)',
    hazard_type: 'FLASH_FLOOD',
    severity_tier: 'Critical',
    approved_at: minsAgo(4),
    approved_by: 'BMC Ward Coordinator',
    english_summary: 'Heavy monsoon rain + high tide. Hindmata & Sion subways flooding.',
    hindi_summary: 'तेज़ बारिश और हाई टाइड। दादर-हिंदमाता और सायन सबवे में पानी भर रहा है।',
    marathi_summary: 'मुसळधार पाऊस व भरती. दादर-हिंदमाता आणि सायन सबवेमध्ये पाणी साचत आहे.',
    resident_steps: {
      en: [
        'Move medicines and dry essentials to higher shelves now.',
        'Switch off main power if rainwater enters ground-floor rooms.',
        'Do not step into flooded lanes. Call 112 or 1916 if trapped.',
      ],
      hi: [
        'दवाइयाँ और ज़रूरी सामान अभी ऊँची जगह पर रखें।',
        'घर में पानी आए तो मेन बिजली बंद कर दें।',
        'भरे पानी में न उतरें। फँसने पर 112 या 1916 पर कॉल करें।',
      ],
      mr: [
        'औषधे आणि जीवनावश्यक वस्तू आत्ताच उंच ठिकाणी ठेवा.',
        'घरात पाणी आल्यास मुख्य वीज बंद करा.',
        'साचलेल्या पाण्यात उतरू नका. अडकल्यास 112 किंवा 1916 वर कॉल करा.',
      ],
    },
    commuter_steps: {
      en: [
        'Avoid Hindmata, Sion, and Andheri Subway immediately.',
        'Use Mumbai Metro or wait at Dadar BMC Relief School until tide drops.',
        'Stay clear of open manholes and submerged vehicles.',
      ],
      hi: [
        'हिंदमाता, सायन और अंधेरी सबवे से तुरंत बचें।',
        'मेट्रो लें या ज्वार कम होने तक दादर बीएमसी राहत केंद्र पर रुकें।',
        'खुले मैनहोल और डूबे वाहनों से दूर रहें।',
      ],
      mr: [
        'हिंदमाता, सायन आणि अंधेरी सबवे टाळा.',
        'मेट्रो वापरा किंवा भरती ओसरेपर्यंत दादर बीएमसी मदत केंद्रात थांबा.',
        'उघड्या मॅनहोल आणि पाण्यातील वाहनांपासून दूर रहा.',
      ],
    },
  },
  {
    thread_id: 'demo-mumbai-heat-1',
    status: 'APPROVED',
    region: 'MUMBAI',
    ward: 'Bandra Kurla Complex (demo)',
    hazard_type: 'HEATWAVE',
    severity_tier: 'High',
    approved_at: minsAgo(35),
    approved_by: 'BMC Ward Coordinator',
    english_summary: 'High coastal heat & humidity (47°C Heat Index) in Mumbai.',
    hindi_summary: 'मुंबई में तेज़ उमस और गर्मी (47°C हीट इंडेक्स)।',
    marathi_summary: 'मुंबईत तीव्र दमटपणा व उष्णता (47°C उष्णता निर्देशांक).',
    resident_steps: {
      en: [
        'Drink ORS or lemon water every 30 minutes from 12 to 4 pm.',
        'Keep rooms shaded and ventilated; check on seniors.',
        'Call 108 immediately if anyone feels faint or confused.',
      ],
      hi: [
        'दोपहर 12 से 4 बजे तक हर 30 मिनट में ओआरएस या नींबू पानी पिएँ।',
        'कमरे ठंडे व हवादार रखें; बुज़ुर्गों का ध्यान रखें।',
        'कोई बेहोश हो तो तुरंत 108 पर कॉल करें।',
      ],
      mr: [
        'दुपारी 12 ते 4 दरम्यान दर 30 मिनिटांनी ओआरएस किंवा लिंबू पाणी प्या.',
        'खोल्या सावलीत व हवेशीर ठेवा; ज्येष्ठांची काळजी घ्या.',
        'कोणी बेशुद्ध झाल्यास त्वरित 108 वर कॉल करा.',
      ],
    },
    commuter_steps: {
      en: [
        'Carry 1L drinking water on local train & BEST bus travel.',
        'Wait in shaded station concourses rather than open sun.',
        'Pause in shade at once if dizzy or nauseous.',
      ],
      hi: [
        'लोकल ट्रेन व बस सफर में 1 लीटर पानी साथ रखें।',
        'धूप के बजाय छायादार स्टेशन परिसर में रुकें।',
        'चक्कर आए तो तुरंत छाँव में रुकें।',
      ],
      mr: [
        'लोकल ट्रेन व बस प्रवासात 1 लिटर पाणी सोबत ठेवा.',
        'उन्हाऐवजी सावलीतील स्थानक परिसरात थांबा.',
        'चक्कर आल्यास तात्काळ सावलीत थांबा.',
      ],
    },
  },
  {
    thread_id: 'demo-delhi-flood-1',
    status: 'APPROVED',
    region: 'DELHI',
    ward: 'Ward 12 (demo)',
    hazard_type: 'FLASH_FLOOD',
    severity_tier: 'Critical',
    approved_at: minsAgo(6),
    approved_by: 'Ward Coordinator',
    english_summary: 'Heavy rain. Underpasses and low roads in Ward 12 are flooding.',
    hindi_summary: 'भारी बारिश। वार्ड 12 के अंडरपास और निचली सड़कों पर पानी भर रहा है।',
    marathi_summary: 'मुसळधार पाऊस. प्रभाग 12 मधील अंडरपास आणि सखल रस्त्यांवर पाणी साचत आहे.',
    resident_steps: {
      en: [
        'Move valuables and medicines to a higher shelf now.',
        'Switch off the main power if water enters your home.',
        'Do not step into flowing water. Call 112 if trapped.',
      ],
      hi: [
        'कीमती सामान और दवाइयाँ अभी ऊँची जगह पर रखें।',
        'घर में पानी आए तो मेन बिजली बंद कर दें।',
        'बहते पानी में न उतरें। फँसने पर 112 पर कॉल करें।',
      ],
      mr: [
        'मौल्यवान वस्तू आणि औषधे आत्ताच उंच ठिकाणी ठेवा.',
        'घरात पाणी आल्यास मुख्य वीज बंद करा.',
        'वाहत्या पाण्यात उतरू नका. अडकल्यास 112 वर कॉल करा.',
      ],
    },
    commuter_steps: {
      en: [
        'Do not drive or walk through any flooded underpass.',
        'Take the metro or a higher main road instead.',
        'Stay away from electric poles and open drains.',
      ],
      hi: [
        'पानी भरे अंडरपास से गाड़ी न चलाएँ, पैदल भी न जाएँ।',
        'मेट्रो या ऊँची मुख्य सड़क का इस्तेमाल करें।',
        'बिजली के खंभों और खुले नालों से दूर रहें।',
      ],
      mr: [
        'पाणी साचलेल्या अंडरपासमधून गाडी चालवू नका किंवा चालत जाऊ नका.',
        'मेट्रो किंवा उंचावरचा मुख्य रस्ता वापरा.',
        'विजेचे खांब आणि उघड्या गटारांपासून दूर रहा.',
      ],
    },
  },
  {
    thread_id: 'demo-delhi-heat-1',
    status: 'APPROVED',
    region: 'DELHI',
    ward: 'Ward 12 (demo)',
    hazard_type: 'HEATWAVE',
    severity_tier: 'High',
    approved_at: minsAgo(40),
    approved_by: 'Ward Coordinator',
    english_summary: 'Heatwave: 45°C expected this afternoon.',
    hindi_summary: 'लू: आज दोपहर 45°C तक तापमान।',
    marathi_summary: 'उष्णतेची लाट: आज दुपारी 45°C तापमान अपेक्षित.',
    resident_steps: {
      en: [
        'Stay indoors from 12 to 4 pm. Keep curtains closed.',
        'Drink water every 30 minutes, even if not thirsty.',
        'Check on elderly neighbours. Call 108 if someone faints.',
      ],
      hi: [
        'दोपहर 12 से 4 बजे तक घर के अंदर रहें। पर्दे बंद रखें।',
        'हर 30 मिनट में पानी पिएँ, प्यास न लगे तब भी।',
        'बुज़ुर्ग पड़ोसियों का हाल पूछें। कोई बेहोश हो तो 108 पर कॉल करें।',
      ],
      mr: [
        'दुपारी 12 ते 4 घरात रहा. पडदे बंद ठेवा.',
        'तहान नसली तरी दर 30 मिनिटांनी पाणी प्या.',
        'वृद्ध शेजाऱ्यांची चौकशी करा. कोणी बेशुद्ध झाल्यास 108 वर कॉल करा.',
      ],
    },
    commuter_steps: {
      en: [
        'Avoid travel from 12 to 4 pm. Carry water.',
        'Rest at a cooling centre or shaded metro station.',
        'If dizzy, stop in shade and drink water. Call 108 if worse.',
      ],
      hi: [
        'दोपहर 12 से 4 बजे तक यात्रा से बचें। पानी साथ रखें।',
        'कूलिंग सेंटर या छाँव वाले मेट्रो स्टेशन पर आराम करें।',
        'चक्कर आए तो छाँव में रुककर पानी पिएँ। हालत बिगड़े तो 108 पर कॉल करें।',
      ],
      mr: [
        'दुपारी 12 ते 4 प्रवास टाळा. पाणी सोबत ठेवा.',
        'कूलिंग सेंटर किंवा सावलीतील मेट्रो स्टेशनवर विश्रांती घ्या.',
        'चक्कर आल्यास सावलीत थांबून पाणी प्या. त्रास वाढल्यास 108 वर कॉल करा.',
      ],
    },
  },
  {
    thread_id: 'demo-delhi-aqi-1',
    status: 'APPROVED',
    region: 'DELHI',
    ward: 'Ward 12 (demo)',
    hazard_type: 'AQI',
    severity_tier: 'Moderate',
    approved_at: minsAgo(180),
    approved_by: 'Auto (routine advisory)',
    english_summary: 'Air quality is very poor this morning (AQI ~380).',
    hindi_summary: 'आज सुबह हवा बहुत खराब है (AQI लगभग 380)।',
    marathi_summary: 'आज सकाळी हवा खूप खराब आहे (AQI सुमारे 380).',
    resident_steps: {
      en: [
        'Keep windows closed in the morning and evening.',
        'Children and elderly: no outdoor exercise today.',
        'Wear an N95 mask if you must go out.',
      ],
      hi: [
        'सुबह और शाम खिड़कियाँ बंद रखें।',
        'बच्चे और बुज़ुर्ग आज बाहर व्यायाम न करें।',
        'बाहर जाना ज़रूरी हो तो N95 मास्क पहनें।',
      ],
      mr: [
        'सकाळी आणि संध्याकाळी खिडक्या बंद ठेवा.',
        'मुले आणि वृद्धांनी आज बाहेर व्यायाम करू नये.',
        'बाहेर जावे लागल्यास N95 मास्क वापरा.',
      ],
    },
    commuter_steps: {
      en: [
        'Wear an N95 mask on your commute.',
        'Prefer metro or closed bus over two-wheeler.',
        'Avoid busy traffic junctions where possible.',
      ],
      hi: [
        'यात्रा में N95 मास्क पहनें।',
        'दोपहिया की जगह मेट्रो या बंद बस लें।',
        'जहाँ हो सके, भीड़ वाले ट्रैफिक चौराहों से बचें।',
      ],
      mr: [
        'प्रवासात N95 मास्क वापरा.',
        'दुचाकीऐवजी मेट्रो किंवा बंद बस वापरा.',
        'शक्य असल्यास गर्दीचे वाहतूक चौक टाळा.',
      ],
    },
  },
  {
    thread_id: 'demo-mh-drought-1',
    status: 'APPROVED',
    region: 'MAHARASHTRA',
    ward: 'Jalgaon Rural (demo)',
    hazard_type: 'DROUGHT',
    severity_tier: 'High',
    approved_at: minsAgo(25),
    approved_by: 'Taluka Coordinator',
    english_summary: 'Piped water cut for 3 days. Tanker supply at the Panchayat office.',
    hindi_summary: '3 दिन नल का पानी बंद। पंचायत कार्यालय पर टैंकर से पानी मिलेगा।',
    marathi_summary: '3 दिवस नळाचे पाणी बंद. पंचायत कार्यालयाजवळ टँकरने पाणी मिळेल.',
    resident_steps: {
      en: [
        'Store drinking water in clean, covered containers.',
        'Collect tanker water at the Panchayat office, 7–9 am.',
        'Reuse washing water for toilets and plants.',
      ],
      hi: [
        'पीने का पानी साफ़, ढके बर्तनों में भरकर रखें।',
        'सुबह 7–9 बजे पंचायत कार्यालय पर टैंकर से पानी लें।',
        'धुलाई का पानी शौचालय और पौधों में दोबारा इस्तेमाल करें।',
      ],
      mr: [
        'पिण्याचे पाणी स्वच्छ, झाकलेल्या भांड्यांत साठवा.',
        'सकाळी 7–9 पंचायत कार्यालयाजवळ टँकरचे पाणी घ्या.',
        'धुण्याचे पाणी शौचालय आणि झाडांसाठी पुन्हा वापरा.',
      ],
    },
    commuter_steps: {
      en: [
        'Carry at least 1 litre of drinking water.',
        'Refill only at marked safe water points.',
        'Avoid travel in peak afternoon heat.',
      ],
      hi: [
        'कम से कम 1 लीटर पीने का पानी साथ रखें।',
        'केवल चिह्नित सुरक्षित पानी केंद्रों से ही पानी भरें।',
        'दोपहर की तेज़ गर्मी में यात्रा से बचें।',
      ],
      mr: [
        'किमान 1 लिटर पिण्याचे पाणी सोबत ठेवा.',
        'फक्त चिन्हांकित सुरक्षित पाणी केंद्रांवरूनच पाणी भरा.',
        'दुपारच्या कडक उन्हात प्रवास टाळा.',
      ],
    },
  },
]

export const MOCK_SHELTERS = [
  { id: 's-mum-1', region: 'MUMBAI', ward: 'Dadar / Hindmata (demo)', type: 'SHELTER', name: 'Dadar BMC School Flood Shelter (demo)', name_hi: 'दादर बीएमसी स्कूल राहत केंद्र (डेमो)', name_mr: 'दादर बीएमसी शाळा मदत निवारा (डेमो)', lat: 19.0178, lng: 72.8478 },
  { id: 's-mum-2', region: 'MUMBAI', ward: 'Andheri West (demo)', type: 'COOLING', name: 'Andheri Sports Complex Relief Hub (demo)', name_hi: 'अंधेरी स्पोर्ट्स कॉम्प्लेक्स राहत केंद्र (डेमो)', name_mr: 'अंधेरी स्पोर्ट्स कॉम्प्लेक्स मदत केंद्र (डेमो)', lat: 19.1268, lng: 72.8304 },
  { id: 's-mum-3', region: 'MUMBAI', ward: 'Sion (demo)', type: 'HOSPITAL', name: 'Lokmanya Tilak Municipal Hospital, Sion (demo)', name_hi: 'लोकमान्य तिलक अस्पताल, सायन (डेमो)', name_mr: 'लोकमान्य टिळक रुग्णालय, सायन (डेमो)', lat: 19.0402, lng: 72.8618 },
  { id: 's1', region: 'DELHI', ward: 'Ward 12 (demo)', type: 'COOLING', name: 'Community Hall Cooling Centre (demo)', name_hi: 'सामुदायिक भवन कूलिंग सेंटर (डेमो)', name_mr: 'समाज मंदिर कूलिंग सेंटर (डेमो)', lat: 28.6519, lng: 77.1909 },
  { id: 's2', region: 'DELHI', ward: 'Ward 12 (demo)', type: 'SHELTER', name: 'Govt. School Relief Shelter (demo)', name_hi: 'सरकारी स्कूल राहत शिविर (डेमो)', name_mr: 'सरकारी शाळा मदत निवारा (डेमो)', lat: 28.6545, lng: 77.1880 },
  { id: 's3', region: 'DELHI', ward: 'Ward 12 (demo)', type: 'HOSPITAL', name: 'Nearest Govt. Dispensary (demo)', name_hi: 'नज़दीकी सरकारी डिस्पेंसरी (डेमो)', name_mr: 'जवळचा सरकारी दवाखाना (डेमो)', lat: 28.6498, lng: 77.1931 },
  { id: 's4', region: 'MAHARASHTRA', ward: 'Jalgaon Rural (demo)', type: 'WATER', name: 'Tanker Point — Gram Panchayat Office (demo)', name_hi: 'टैंकर केंद्र — ग्राम पंचायत कार्यालय (डेमो)', name_mr: 'टँकर केंद्र — ग्रामपंचायत कार्यालय (डेमो)', lat: 21.0077, lng: 75.5626 },
  { id: 's5', region: 'MAHARASHTRA', ward: 'Jalgaon Rural (demo)', type: 'HOSPITAL', name: 'Primary Health Centre (demo)', name_hi: 'प्राथमिक स्वास्थ्य केंद्र (डेमो)', name_mr: 'प्राथमिक आरोग्य केंद्र (डेमो)', lat: 21.0112, lng: 75.5671 },
]
