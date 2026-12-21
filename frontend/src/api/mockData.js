export const WARD_COORDINATES = {
  'ITO & Yamuna Floodplain (Ward 42)': { lat: 28.6289, lng: 77.2414, region: 'delhi' },
  'Minto Bridge & Connaught Place': { lat: 28.6304, lng: 77.2241, region: 'delhi' },
  'Rohini Sector 7 (Ward 21)': { lat: 28.7041, lng: 77.1186, region: 'delhi' },
  'Anand Vihar ISBT (Ward 19)': { lat: 28.6469, lng: 77.316, region: 'delhi' },
  'Jalgaon Municipal Ward 12': { lat: 21.0077, lng: 75.5626, region: 'north_maharashtra' },
  'Nashik Panchavati (Ward 08)': { lat: 20.0084, lng: 73.7924, region: 'north_maharashtra' },
  'Bhusawal Railway Ward 05': { lat: 21.0468, lng: 75.7878, region: 'north_maharashtra' },
};

export const INITIAL_LIVE_ALERTS = [
  {
    thread_id: 'thr-del-routine-001',
    status: 'AUTO_PUBLISHED',
    region: 'delhi',
    ward: 'Rohini Sector 7 (Ward 21)',
    hazard_type: 'Heatwave & Moderate AQI Advisory',
    severity_tier: 'ROUTINE',
    risk_score: 54,
    ml_confidence: 0.91,
    is_false_alarm_risk: false,
    resident_steps: [
      'Drink ORS or salted lemon water every 45 minutes between 12:00 and 16:00 IST.',
      'Close west-facing curtains and keep elderly family members in shaded rooms.',
      'Use nearest municipal piyau (drinking water kiosk) at Sector 7 Market if traveling.',
    ],
    commuter_steps: [
      'Avoid waiting in direct sun at open bus stops; use Metro concourses when possible.',
      'Carry at least 1 liter of water and wear a damp cotton cloth over your head.',
      'Postpone outdoor cycling or two-wheeler errands until after 17:00 IST.',
    ],
    coordinator_steps: [
      'Verify Sector 7 transit hub piyau water tanks are refilled before 11:00 IST.',
      'Keep Rohini Community Hall cooling center open from 12:00 to 17:00 IST.',
      'Monitor hourly Open-Meteo heat index for escalation above 41°C.',
    ],
    hindi_summary:
      'रोहिणी सेक्टर 7 में दोपहर 12 से 4 बजे तक लू और मध्यम वायु प्रदूषण की चेतावनी। हर 45 मिनट में ओआरएस या पानी पिएं, छाया में रहें और जरूरी न हो तो धूप में बाहर न निकलें।',
    marathi_summary:
      'रोहिणी सेक्टर ७ मध्ये दुपारी १२ ते ४ दरम्यान उष्णतेची लाट व मध्यम हवेची गुणवत्ता आहे. दर ४५ मिनिटांनी पाणी किंवा ओआरएस घ्या आणि सावलीत राहा.',
    hindi_resident_steps: [
      'दोपहर 12:00 से 16:00 बजे के बीच हर 45 मिनट में ओआरएस या नींबू-नमक पानी पिएं।',
      'पश्चिम दिशा की खिड़कियां व पर्दे बंद रखें और बुजुर्गों को ठंडे कमरे में रखें।',
      'बाहर होने पर सेक्टर 7 मार्केट के नगर निगम प्याऊ से ठंडा पानी लें।',
    ],
    hindi_commuter_steps: [
      'खुले बस स्टॉप पर धूप में खड़े न हों; संभव हो तो मेट्रो स्टेशन के अंदर प्रतीक्षा करें।',
      'साथ में कम से कम 1 लीटर पानी रखें और सिर पर गीला सूती कपड़ा ढकें।',
      'दोपहिया वाहन से गैर-जरूरी यात्रा शाम 5:00 बजे के बाद ही करें।',
    ],
    marathi_resident_steps: [
      'दुपारी १२ ते ४ दरम्यान दर ४५ मिनिटांनी ओआरएस किंवा लिंबू-मीठ पाणी प्या.',
      'दुपारच्या वेळी खिडक्यांचे पडदे बंद ठेवा आणि ज्येष्ठ नागरिकांना सावलीत ठेवा.',
      'बाहेर असल्यास सेक्टर ७ मार्केटमधील महापालिका पाणपोईचा वापर करा.',
    ],
    marathi_commuter_steps: [
      'उन्हात बस स्टॉपवर थांबणे टाळा; शक्य असल्यास मेट्रो स्थानकाच्या सावलीत थांबा.',
      'सोबत किमान १ लिटर पाणी ठेवा आणि डोक्यावर ओला सुती कपडा ठेवा.',
      'दुचाकीवरील अनावश्यक प्रवास संध्याकाळी ५ नंतर करा.',
    ],
    timestamp: new Date(Date.now() - 35 * 60 * 1000).toISOString(),
  },
];

export const INITIAL_PENDING_APPROVALS = [
  {
    thread_id: 'thr-del-flashflood-002',
    status: 'PENDING_APPROVAL',
    region: 'delhi',
    ward: 'ITO & Yamuna Floodplain (Ward 42)',
    hazard_type: 'Flash Flood & Underpass Waterlogging',
    severity_tier: 'EMERGENCY',
    risk_score: 89,
    ml_confidence: 0.94,
    is_false_alarm_risk: false,
    raw_metrics: {
      rainfall_mm_hr: 74.5,
      humidity_pct: 93,
      temp_c: 29.2,
      aqi: 112,
      soil_saturation: 0.88,
    },
    resident_steps: [
      'Move family members, medicines, and dry documents to upper floors or higher ground immediately.',
      'Switch off main electrical breakers if water enters ground-floor rooms or basements.',
      'Boil drinking water or use sealed municipal supply; avoid wading through fast-moving drain water.',
    ],
    commuter_steps: [
      'DO NOT enter Minto Bridge, ITO, or Ring Road underpasses; water depth exceeds 3 feet.',
      'Use elevated Delhi Metro lines (Blue/Violet) or park vehicles on high-elevation flyover approaches.',
      'Wait at ITO Civic Relief Shelter until ward drainage pumps clear the carriageway.',
    ],
    coordinator_steps: [
      'Barricade Minto Bridge and ITO underpasses immediately with Delhi Traffic Police.',
      'Deploy 4 high-capacity dewatering pumps and open ITO Civic Relief Center (Capacity: 320).',
      'Dispatch NDMA/ASHA volunteer alert to Yamuna Khadar low-lying settlements.',
    ],
    hindi_summary:
      'आईटीओ और यमुना क्षेत्र में भारी बारिश से अचानक बाढ़ का खतरा (जोखिम 89/100)। निचली मंजिलों का बिजली मेन स्विच बंद करें, मिंटो ब्रिज व अंडरपास से न जाएं, और ऊंचे या राहत शिविर में सुरक्षित रहें।',
    marathi_summary:
      'आयटीओ आणि यमुना परिसरात अतिवृष्टीमुळे अचानक पुराचा धोका आहे (धोका ८९/१००). तळमजल्याचा वीज पुरवठा बंद करा, अंडरपास टाळा आणि सुरक्षित उंच ठिकाणी राहा.',
    hindi_resident_steps: [
      'परिवार, दवाइयां और जरूरी कागजात तुरंत ऊपरी मंजिल या ऊंचे सुरक्षित स्थान पर ले जाएं।',
      'ग्राउंड फ्लोर या बेसमेंट में पानी घुसने पर तुरंत मुख्य बिजली स्विच बंद करें।',
      'उबला हुआ पानी पिएं और तेज बहते नाले के पानी में पैदल न चलें।',
    ],
    hindi_commuter_steps: [
      'मिंटो ब्रिज, आईटीओ और रिंग रोड अंडरपास में बिल्कुल प्रवेश न करें; पानी 3 फीट से ऊपर है।',
      'यात्रा के लिए एलिवेटेड दिल्ली मेट्रो (ब्लू/वायलेट लाइन) का उपयोग करें।',
      'पानी निकलने तक आईटीओ सिविक राहत शिविर में प्रतीक्षा करें।',
    ],
    marathi_resident_steps: [
      'कुटुंबीय, औषधे आणि महत्त्वाची कागदपत्रे तात्काळ वरच्या मजल्यावर किंवा उंच ठिकाणी हलवा.',
      'तळमजल्यात पाणी शिरल्यास ताबडतोब मुख्य वीज पुरवठा बंद करा.',
      'उकळलेले पाणी प्या आणि वेगाने वाहणाऱ्या पाण्यात चालणे टाळा.',
    ],
    marathi_commuter_steps: [
      'मिंटो ब्रिज आणि आयटीओ अंडरपासमध्ये जाऊ नका; तिथे ३ फुटांपेक्षा जास्त पाणी साचले आहे.',
      'प्रवासासाठी मेट्रो सेवेचा वापर करा किंवा उंच पुलावर सुरक्षित थांबा.',
      'पाणी ओसरेपर्यंत आयटीओ मदत केंद्रात सुरक्षित राहा.',
    ],
    timestamp: new Date(Date.now() - 6 * 60 * 1000).toISOString(),
  },
];

export const CHAOS_SCENARIOS = {
  delhi_flash_flood: {
    thread_id: 'thr-chaos-del-flood',
    status: 'PENDING_APPROVAL',
    region: 'delhi',
    ward: 'Minto Bridge & Connaught Place',
    hazard_type: 'Flash Flood & Severe Waterlogging',
    severity_tier: 'EMERGENCY',
    risk_score: 92,
    ml_confidence: 0.96,
    is_false_alarm_risk: false,
    raw_metrics: {
      rainfall_mm_hr: 86.2,
      humidity_pct: 95,
      temp_c: 28.4,
      aqi: 98,
    },
    resident_steps: [
      'Stay indoors on upper levels; disconnect ground-floor appliances and power mains if water rises.',
      'Keep emergency kit (torch, power bank, ORS, medicines) in a waterproof pouch.',
      'Call 1078 (NDMA) or 112 if elderly or disabled residents need evacuation.',
    ],
    commuter_steps: [
      'Avoid Minto Bridge and Tilak Bridge underpasses immediately due to flash flooding.',
      'Switch to Rajiv Chowk Metro concourse shelter until traffic police reopen surface roads.',
      'Never drive through stalled floodwater; abandon submerged vehicles and move to high ground.',
    ],
    coordinator_steps: [
      'Close Minto Bridge underpass gates and reroute DTC buses via Barakhamba Road.',
      'Activate Rajiv Chowk Metro emergency refuge and deploy municipal dewatering unit #3.',
      'Broadcast bilingual Hindi/English advisory after coordinator sign-off.',
    ],
    hindi_summary:
      'मिंटो ब्रिज और कनॉट प्लेस में अचानक बाढ़ की आपात स्थिति। अंडरपास पूरी तरह बंद हैं, निचली मंजिल की बिजली बंद रखें और निकटतम राहत केंद्र या मेट्रो शेल्टर में सुरक्षित रहें।',
    marathi_summary:
      'मिंटो ब्रिज आणि कॅनॉट प्लेस येथे अचानक पूरस्थिती आहे. अंडरपास पूर्णपणे बंद आहेत; सुरक्षित उंच ठिकाणी किंवा मेट्रो निवारा केंद्रात थांबा.',
    hindi_resident_steps: [
      'ऊपरी मंजिल पर घर के अंदर रहें; पानी बढ़ने पर ग्राउंड फ्लोर की बिजली बंद कर दें।',
      'टॉर्च, पावर बैंक, ओआरएस और दवाइयां वाटरप्रूफ बैग में तैयार रखें।',
      'निकासी सहायता के लिए तुरंत 1078 (NDMA) या 112 पर कॉल करें।',
    ],
    hindi_commuter_steps: [
      'मिंटो ब्रिज और तिलक ब्रिज अंडरपास की ओर न जाएं; वहां जलभराव खतरनाक स्तर पर है।',
      'सड़कें खुलने तक राजीव चौक मेट्रो कॉनकोर्स आश्रय में सुरक्षित प्रतीक्षा करें।',
      'डूबे हुए वाहन में न बैठें; तुरंत बाहर निकलकर ऊंचे स्थान पर जाएं।',
    ],
    marathi_resident_steps: [
      'घरात वरच्या मजल्यावर राहा; पाणी वाढल्यास तळमजल्याची वीज बंद करा.',
      'टॉर्च, पॉवर बँक, ओआरएस आणि औषधे वॉटरप्रूफ पिशवीत तयार ठेवा.',
      'मदतीसाठी त्वरित १०७८ किंवा ११२ वर संपर्क साधा.',
    ],
    marathi_commuter_steps: [
      'मिंटो ब्रिज आणि टिळक ब्रिज अंडरपास टाळा; तेथे तीव्र पाणी साचले आहे.',
      'रस्ते मोकळे होईपर्यंत राजीव चौक मेट्रो निवाऱ्यात थांबा.',
      'पाण्यात अडकलेले वाहन सोडून तात्काळ उंच ठिकाणी जा.',
    ],
  },
  delhi_false_alarm: {
    thread_id: 'thr-chaos-false-alarm',
    status: 'PENDING_APPROVAL',
    region: 'delhi',
    ward: 'Anand Vihar ISBT (Ward 19)',
    hazard_type: 'Unverified Flash Flood Sensor Spike',
    severity_tier: 'EMERGENCY',
    risk_score: 78,
    ml_confidence: 0.34,
    is_false_alarm_risk: true,
    raw_metrics: {
      rainfall_mm_hr: 198.0,
      humidity_pct: 22,
      temp_c: 41.8,
      neighboring_rain_mm: 0.0,
      anomaly_reason: 'Single-sensor 198mm/hr rain spike conflicts with 22% humidity & 0mm neighbors',
    },
    resident_steps: [
      '[DRAFT HELD BY ML ANOMALY FILTER] Verify local rainfall visually before evacuating.',
      'Await confirmed ward coordinator bulletin before relocating.',
      'Continue normal heat-safety hydration precautions (41.8°C dry weather).',
    ],
    commuter_steps: [
      '[DRAFT HELD] Anand Vihar ISBT underpass sensors show conflicting readings.',
      'Check live traffic advisories before altering bus or train routes.',
      'Carry drinking water due to prevailing 41.8°C dry heat.',
    ],
    coordinator_steps: [
      'WARNING: IsolationForest flagged single-sensor malfunction (198mm rain at 22% humidity).',
      'Recommend REJECTING broadcast to prevent public panic and wasted ambulance dispatch.',
      'Assign field technician to inspect Anand Vihar rain gauge #AV-04.',
    ],
    hindi_summary:
      '[चेतावनी: संभावित झूठा अलार्म] आनंद विहार सेंसर में तकनीकी गड़बड़ी के संकेत हैं (22% नमी पर 198 मिमी बारिश)। कृपया समन्वयक पुष्टि के बिना इसे प्रसारित न करें।',
    marathi_summary:
      '[इशारा: संभाव्य चुकीचा अलार्म] आनंद विहार सेन्सरमध्ये तांत्रिक बिघाडाची शक्यता आहे. समन्वयक पडताळणीशिवाय हा संदेश प्रसारित करू नका.',
    hindi_resident_steps: [
      '[समीक्षा लंबित] बाहर निकलने से पहले स्थानीय बारिश की वास्तविक स्थिति जांचें।',
      'वार्ड समन्वयक की आधिकारिक पुष्टि की प्रतीक्षा करें।',
      '41.8°C शुष्क गर्मी को देखते हुए नियमित पानी व ओआरएस लेते रहें।',
    ],
    hindi_commuter_steps: [
      '[समीक्षा लंबित] आनंद विहार अंडरपास सेंसर में विरोधाभासी डेटा मिला है।',
      'यात्रा मार्ग बदलने से पहले लाइव ट्रैफिक पुष्टि देखें।',
      'तेज गर्मी के कारण पीने का पानी साथ रखें।',
    ],
    marathi_resident_steps: [
      '[तपासणी प्रलंबित] स्थलांतर करण्यापूर्वी स्थानिक पावसाची खात्री करा.',
      'वॉर्ड समन्वयकांच्या अधिकृत सूचनेची प्रतीक्षा करा.',
      '४१.८°C कोरड्या उष्णतेमुळे भरपूर पाणी प्या.',
    ],
    marathi_commuter_steps: [
      '[तपासणी प्रलंबित] आनंद विहार सेन्सरमध्ये विसंगत नोंदी आढळल्या आहेत.',
      'प्रवास मार्ग बदलण्यापूर्वी अधिकृत वाहतूक माहिती तपासा.',
      'उष्णतेमुळे सोबत पिण्याचे पाणी ठेवा.',
    ],
  },
  maharashtra_water_crisis: {
    thread_id: 'thr-chaos-mh-drought',
    status: 'PENDING_APPROVAL',
    region: 'north_maharashtra',
    ward: 'Jalgaon Municipal Ward 12',
    hazard_type: 'Acute Water Scarcity & 44.5°C Heat Stress',
    severity_tier: 'EMERGENCY',
    risk_score: 86,
    ml_confidence: 0.92,
    is_false_alarm_risk: false,
    raw_metrics: {
      temp_c: 44.5,
      soil_moisture: 0.08,
      rainfall_deficit_pct: 68,
      humidity_pct: 18,
    },
    resident_steps: [
      'Store municipal tanker supply coming at 17:30 IST in clean covered drums; prioritize drinking water.',
      'Keep infants and seniors inside shaded rooms between 11:00 and 16:30 IST; prepare ORS at home.',
      'Report broken standpipes or empty ward tanks immediately in the Citizen app.',
    ],
    commuter_steps: [
      'Refill bottles at Jalgaon Civil Tanker Hub or Bhusawal Station Piyau before afternoon travel.',
      'Avoid agricultural/highway travel between 12:00 and 16:00 IST during peak 44.5°C heat.',
      'Seek immediate medical help at Civil Hospital if dizziness or dry skin occurs.',
    ],
    coordinator_steps: [
      'Dispatch 3 emergency water tankers to Jalgaon Ward 12 (Priority: Anganwadi & Senior blocks).',
      'Activate daytime cooling shelter at Station Road Community Center with 500 ORS packs.',
      'Coordinate Marathi/Hindi WhatsApp bulletin for ward tanker timings.',
    ],
    hindi_summary:
      'जलगांव वार्ड 12 में भीषण जल संकट और 44.5°C लू की आपात चेतावनी। शाम 5:30 बजे टैंकर आपूर्ति के लिए बर्तन तैयार रखें, दोपहर 11 से 4:30 तक छाया में रहें और ओआरएस पिएं।',
    marathi_summary:
      'जळगाव प्रभाग १२ मध्ये तीव्र पाणीटंचाई आणि ४४.५°C उष्णतेच्या लाटेचा इशारा. संध्याकाळी ५:३० वाजता टँकरद्वारे पाणीपुरवठा होईल; दुपारी ११ ते ४:३० सावलीत राहा व ओआरएस घ्या.',
    hindi_resident_steps: [
      'शाम 17:30 बजे आने वाले नगर निगम पानी के टैंकर के लिए साफ ढके हुए बर्तन तैयार रखें।',
      'सुबह 11:00 से शाम 16:30 तक बच्चों और बुजुर्गों को छायादार कमरों में रखें और ओआरएस दें।',
      'नल टूटने या टंकी खाली होने की सूचना तुरंत नागरिक ऐप में दर्ज करें।',
    ],
    hindi_commuter_steps: [
      'दोपहर की यात्रा से पहले जलगांव सिविल हब या भुसावल स्टेशन प्याऊ से पानी भर लें।',
      '44.5°C की भीषण गर्मी में दोपहर 12:00 से 16:00 तक हाईवे यात्रा से बचें।',
      'चक्कर आने या त्वचा सूखने पर तुरंत सिविल अस्पताल में संपर्क करें।',
    ],
    marathi_resident_steps: [
      'संध्याकाळी ५:३० वाजता येणाऱ्या महापालिका टँकरचे पाणी स्वच्छ झाकलेल्या भांड्यात साठवा.',
      'सकाळी ११ ते दुपारी ४:३० दरम्यान मुले व ज्येष्ठांना सावलीत ठेवा आणि ओआरएस द्या.',
      'पाण्याची टाकी रिकामी असल्यास किंवा पाईप फुटल्यास त्वरित नागरिक अ‍ॅपवर कळवा.',
    ],
    marathi_commuter_steps: [
      'दुपारच्या प्रवासापूर्वी जळगाव सिव्हिल हब किंवा भुसावळ पाणपोईवरून पाणी भरून घ्या.',
      '४४.५°C तापमानात दुपारी १२ ते ४ दरम्यान महामार्ग प्रवास टाळा.',
      'चक्कर येणे किंवा अस्वस्थ वाटल्यास तात्काळ सिव्हिल हॉस्पिटलमध्ये जा.',
    ],
  },
};

export const INITIAL_AUDIT_LOGS = [
  {
    thread_id: 'thr-del-routine-001',
    ward: 'Rohini Sector 7 (Ward 21)',
    hazard_type: 'Heatwave & Moderate AQI Advisory',
    action: 'AUTO_PUBLISHED',
    coordinator_name: 'LangGraph Routine Gate',
    reason: 'Severity tier ROUTINE (Risk 54/100, ML Confidence 91%) — auto-published without panic delay.',
    timestamp: new Date(Date.now() - 35 * 60 * 1000).toISOString(),
  },
];
