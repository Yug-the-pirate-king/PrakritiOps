export const WARD_COORDINATES = {
  'Mumbai - Dadar / Hindmata (Central Mumbai)': { lat: 19.0178, lng: 72.8478, region: 'mumbai' },
  'Mumbai - Andheri Subway (Demo Sensor)': { lat: 19.1197, lng: 72.8464, region: 'mumbai' },
  'Mumbai - Andheri Subway (Western Suburbs)': { lat: 19.1197, lng: 72.8464, region: 'mumbai' },
  'Mumbai - Colaba (South Mumbai)': { lat: 18.9067, lng: 72.8147, region: 'mumbai' },
  'Mumbai - Bandra Kurla Complex': { lat: 19.0653, lng: 72.868, region: 'mumbai' },
  'Mumbai - Sion / King\'s Circle': { lat: 19.0434, lng: 72.8634, region: 'mumbai' },
  'Dadar / Hindmata (Mumbai)': { lat: 19.0178, lng: 72.8478, region: 'mumbai' },
  'Andheri West (Mumbai)': { lat: 19.1197, lng: 72.8464, region: 'mumbai' },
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
    thread_id: 'thr-mum-routine-001',
    status: 'AUTO_PUBLISHED',
    region: 'mumbai',
    ward: 'Mumbai - Colaba (South Mumbai)',
    hazard_type: 'Coastal Heat & High Humidity Advisory',
    severity_tier: 'ROUTINE',
    risk_score: 52,
    ml_confidence: 0.91,
    is_false_alarm_risk: false,
    resident_steps: [
      'Drink ORS or salted lemon water every 45 minutes between 12:00 and 16:00 IST.',
      'Keep cross-ventilation open in shaded rooms and avoid heavy outdoor exertion.',
      'Check on senior citizens and use BMC cooling/drinking water kiosks near stations.',
    ],
    commuter_steps: [
      'Carry at least 1 liter of water on Western/Central local train & BEST bus commutes.',
      'Wait in shaded station concourses rather than open platforms during midday.',
      'Take a break in shade immediately if feeling dizzy or fatigued.',
    ],
    coordinator_steps: [
      'Verify BMC drinking-water points at Colaba Causeway and Churchgate transit hubs.',
      'Keep ward ORS kits stocked for outdoor municipal and traffic staff.',
      'Monitor hourly heat index for escalation above 42°C.',
    ],
    english_summary:
      'High coastal humidity and heat in South Mumbai (Risk 52/100). Stay hydrated and limit midday sun.',
    hindi_summary:
      'दक्षिण मुंबई में उमस और तेज़ गर्मी (जोखिम 52/100)। हर 45 मिनट में ओआरएस या पानी पिएँ और दोपहर की धूप से बचें।',
    marathi_summary:
      'दक्षिण मुंबईत दमटपणा व उष्णतेचा त्रास वाढला आहे (जोखीम ५२/१००). नियमित पाणी व ओआरएस प्या आणि दुपारचे ऊन टाळा.',
    hindi_resident_steps: [
      'दोपहर 12:00 से 16:00 बजे के बीच हर 45 मिनट में ओआरएस या नींबू-पानी पिएँ।',
      'कमरे हवादार व छायादार रखें और तेज़ धूप में भारी काम न करें।',
      'बुज़ुर्गों का ध्यान रखें और स्टेशन के पास बीएमसी प्याऊ का उपयोग करें।',
    ],
    hindi_commuter_steps: [
      'लोकल ट्रेन व बेस्ट बस सफर में साथ में कम से कम 1 लीटर पानी रखें।',
      'दोपहर में खुले प्लेटफॉर्म के बजाय छायादार स्टेशन परिसर में प्रतीक्षा करें।',
      'चक्कर या थकान महसूस हो तो तुरंत छाया में रुकें।',
    ],
    marathi_resident_steps: [
      'दुपारी १२ ते ४ दरम्यान दर ४५ मिनिटांनी ओआरएस किंवा लिंबू-पाणी प्या.',
      'घरात खेळती हवा ठेवा आणि कडक उन्हात जड काम टाळा.',
      'ज्येष्ठांची काळजी घ्या आणि स्थानकाजवळील बीएमसी पाणपोईचा वापर करा.',
    ],
    marathi_commuter_steps: [
      'लोकल ट्रेन व बेस्ट प्रवासात सोबत किमान १ लिटर पाणी ठेवा.',
      'दुपारी उघड्या प्लॅटफॉर्मऐवजी सावलीत थांबा.',
      'चक्कर किंवा थकवा जाणवल्यास तात्काळ सावलीत विश्रांती घ्या.',
    ],
    timestamp: new Date(Date.now() - 35 * 60 * 1000).toISOString(),
  },
];

export const INITIAL_PENDING_APPROVALS = [
  {
    thread_id: 'thr-mum-flashflood-002',
    status: 'PENDING_APPROVAL',
    region: 'mumbai',
    ward: 'Mumbai - Dadar / Hindmata (Central Mumbai)',
    hazard_type: 'Monsoon Flash Flood & High-Tide Waterlogging',
    severity_tier: 'EMERGENCY',
    risk_score: 91,
    ml_confidence: 0.95,
    is_false_alarm_risk: false,
    agent_trace: [
      'Ingested open-meteo telemetry for Mumbai - Dadar / Hindmata: FLOOD risk 91/100 (ML confidence 95%).',
      'Multi-sensor consistency passed -> generated <=3-step EN/HI/MR Resident, Commuter & Coordinator playbooks.',
      "Routing gate: severity_tier=EMERGENCY -> triggered interrupt_before=['broadcast_node']; awaiting human approval.",
    ],
    raw_metrics: {
      rainfall_mm_hr: 82.0,
      humidity_pct: 94,
      temp_c: 27.8,
      high_tide_m: 4.6,
    },
    resident_steps: [
      'Move medicines, dry documents, and valuables to upper shelves; stay indoors on higher floors.',
      'Switch off main electrical breakers if rainwater enters ground-floor rooms.',
      'Avoid wading through flooded Dadar/Hindmata roads or open storm drains.',
    ],
    commuter_steps: [
      'AVOID Hindmata flyover base, Sion, and King\'s Circle; water exceeds 3 feet during high tide.',
      'Check Central Railway updates or wait at Dadar BMC Relief School until pumping clears roads.',
      'Never walk or drive into fast-moving water near manholes; call 112 if stranded.',
    ],
    coordinator_steps: [
      'Activate Hindmata and Sion high-capacity stormwater dewatering pumps immediately.',
      'Divert BEST buses away from Hindmata Junction and open Dadar BMC Relief Shelter.',
      'Broadcast Marathi/Hindi/English advisory after coordinator sign-off.',
    ],
    english_summary:
      'Heavy rain + high tide causing flash flooding near Dadar/Hindmata (Risk 91/100). Avoid underpasses.',
    hindi_summary:
      'दादर और हिंदमाता में भारी बारिश और हाई टाइड से बाढ़ का खतरा (जोखिम 91/100)। अंडरपास व जलभराव से दूर रहें और बिजली बंद रखें।',
    marathi_summary:
      'दादर आणि हिंदमाता परिसरात अतिवृष्टी व भरतीमुळे पूरस्थिती (जोखीम ९१/१००). सखल भाग आणि अंडरपास टाळा, सुरक्षित उंच ठिकाणी राहा.',
    hindi_resident_steps: [
      'दवाइयाँ, जरूरी कागजात और सामान ऊँची जगह पर रखें; ऊपरी मंजिल पर सुरक्षित रहें।',
      'ग्राउंड फ्लोर में पानी घुसने पर तुरंत मुख्य बिजली स्विच बंद कर दें।',
      'दादर-हिंदमाता की जलमग्न सड़कों व खुले नालों में पैदल न चलें।',
    ],
    hindi_commuter_steps: [
      'हिंदमाता, सायन और किंग्स सर्कल से बिल्कुल न जाएँ; पानी 3 फीट से ऊपर है।',
      'पानी कम होने तक दादर बीएमसी राहत स्कूल या ऊँचे स्टेशन पर प्रतीक्षा करें।',
      'मैनहोल या बहते पानी में वाहन न चलाएँ; फँसने पर 112 पर कॉल करें।',
    ],
    marathi_resident_steps: [
      'औषधे, कागदपत्रे व महत्त्वाच्या वस्तू उंच ठिकाणी ठेवा आणि सुरक्षित मजल्यावर राहा.',
      'घरात पाणी शिरल्यास ताबडतोब मुख्य वीज पुरवठा बंद करा.',
      'हिंदमाता व सखल रस्त्यांवरील साचलेल्या पाण्यातून चालणे टाळा.',
    ],
    marathi_commuter_steps: [
      'हिंदमाता, सायन आणि किंग्ज सर्कल मार्ग टाळा; भरतीमुळे पाणी ३ फुटांपेक्षा जास्त आहे.',
      'पाणी ओसरेपर्यंत दादर बीएमसी मदत केंद्रात किंवा उंच स्थानकावर थांबा.',
      'मॅनहोल किंवा वेगाने वाहणाऱ्या पाण्यात वाहन घालू नका; मदतीसाठी ११२ वर कॉल करा.',
    ],
    timestamp: new Date(Date.now() - 6 * 60 * 1000).toISOString(),
  },
];

export const CHAOS_SCENARIOS = {
  mumbai_flash_flood: {
    thread_id: 'thr-chaos-mum-flood',
    status: 'PENDING_APPROVAL',
    region: 'mumbai',
    ward: 'Mumbai - Dadar / Hindmata (Central Mumbai)',
    hazard_type: 'Monsoon Flash Flood & High-Tide Waterlogging',
    severity_tier: 'EMERGENCY',
    risk_score: 94,
    ml_confidence: 0.95,
    is_false_alarm_risk: false,
    agent_trace: [
      'Ingested chaos_simulator telemetry for Mumbai - Dadar / Hindmata: FLOOD risk 94/100 (ML confidence 95%).',
      'Multi-sensor consistency passed -> generated <=3-step EN/HI/MR playbooks.',
      "Routing gate: severity_tier=EMERGENCY -> triggered interrupt_before=['broadcast_node']; awaiting human approval.",
    ],
    raw_metrics: {
      rainfall_mm_hr: 84.0,
      humidity_pct: 92,
      temp_c: 27.6,
      high_tide_meters: 4.6,
    },
    resident_steps: [
      'Move family, medicines, and dry essentials to upper floors or shelves immediately.',
      'Switch off main electrical supply if water enters ground-floor rooms.',
      'Call 112 or 1916 (BMC) / 1078 (NDMA) if anyone is trapped.',
    ],
    commuter_steps: [
      'Avoid Hindmata, Sion, and Andheri Subway; subways are closed due to deep waterlogging.',
      'Use Mumbai Metro Line 1/2A/7 or wait at Dadar BMC Relief School until tide recedes.',
      'Abandon stalled vehicles in rising floodwater and move to elevated platforms.',
    ],
    coordinator_steps: [
      'Deploy BMC dewatering pumps at Hindmata, Dadar TT, and King\'s Circle.',
      'Barricade Andheri Subway & Milan Subway with Mumbai Traffic Police.',
      'Approve and broadcast Marathi/Hindi/English citizen alert.',
    ],
    english_summary:
      'Severe flash flooding at Dadar/Hindmata during 4.6m high tide. Subways closed.',
    hindi_summary:
      'दादर-हिंदमाता में 4.6 मीटर हाई टाइड के साथ भारी बाढ़। सबवे बंद हैं, सुरक्षित ऊँचे स्थान पर रहें।',
    marathi_summary:
      'दादर-हिंदमाता परिसरात ४.६ मीटर भरतीसह तीव्र पूरस्थिती. सर्व सबवे बंद आहेत; सुरक्षित उंच ठिकाणी राहा.',
    hindi_resident_steps: [
      'परिवार, दवाइयाँ और जरूरी सामान तुरंत ऊपरी मंजिल पर ले जाएँ।',
      'नीचे पानी भरने पर मुख्य बिजली स्विच तुरंत बंद कर दें।',
      'आपात मदद के लिए 112, 1916 या 1078 पर कॉल करें।',
    ],
    hindi_commuter_steps: [
      'हिंदमाता, सायन और अंधेरी सबवे से न जाएँ; सबवे पूरी तरह बंद हैं।',
      'ज्वार उतरने तक मेट्रो या दादर बीएमसी राहत केंद्र में सुरक्षित प्रतीक्षा करें।',
      'बढ़ते पानी में गाड़ी न चलाएँ; तुरंत ऊँची जगह पर जाएँ।',
    ],
    marathi_resident_steps: [
      'कुटुंबीय, औषधे व जीवनावश्यक वस्तू त्वरित वरच्या मजल्यावर हलवा.',
      'तळमजल्यात पाणी शिरल्यास मुख्य वीज पुरवठा बंद करा.',
      'मदतीसाठी ११२, १९१६ किंवा १०७८ वर संपर्क साधा.',
    ],
    marathi_commuter_steps: [
      'हिंदमाता, सायन आणि अंधेरी सबवे टाळा; पाणी साचल्याने सबवे बंद आहेत.',
      'पाणी ओसरेपर्यंत मेट्रो किंवा दादर बीएमसी मदत केंद्रात थांबा.',
      'वाढत्या पाण्यात वाहन सोडून तात्काळ उंच सुरक्षित ठिकाणी जा.',
    ],
  },
  mumbai_false_alarm: {
    thread_id: 'thr-chaos-mum-false',
    status: 'PENDING_APPROVAL',
    region: 'mumbai',
    ward: 'Mumbai - Andheri Subway (Demo Sensor)',
    hazard_type: 'Unverified Flash Flood Sensor Spike',
    severity_tier: 'EMERGENCY',
    risk_score: 82,
    ml_confidence: 0.34,
    is_false_alarm_risk: true,
    false_alarm_reason: 'Andheri rain gauge spike (195 mm/hr) conflicts with 21% humidity and 0 mm neighbors.',
    agent_trace: [
      'Ingested chaos_simulator telemetry for Mumbai - Andheri Subway: FLOOD risk 82/100 (ML confidence 34%).',
      'Anomaly check flagged sensor contradiction (195 mm/hr rain vs 21% RH) -> capped confidence for coordinator rejection.',
      "Routing gate: severity_tier=EMERGENCY -> triggered interrupt_before=['broadcast_node']; awaiting human approval.",
    ],
    raw_metrics: {
      rainfall_mm_hr: 195.0,
      humidity_pct: 21,
      temp_c: 35.8,
      neighboring_rain_mm: 0.0,
    },
    resident_steps: [
      '[DRAFT HELD BY ML ANOMALY FILTER] Verify local rainfall visually before evacuating.',
      'Await confirmed BMC ward coordinator bulletin before relocating.',
      'Continue normal hydration and daily precautions.',
    ],
    commuter_steps: [
      '[DRAFT HELD] Andheri Subway gauge shows conflicting readings against neighboring stations.',
      'Verify live Mumbai Traffic Police updates before altering commute routes.',
      'Carry drinking water and watch official advisories.',
    ],
    coordinator_steps: [
      'WARNING: Anomaly detector flagged broken rain gauge at Andheri (195mm rain at 21% humidity).',
      'Recommend REJECTING broadcast to prevent commuter panic and wasted rescue dispatch.',
      'Dispatch field technician to inspect Andheri Subway gauge #AND-02.',
    ],
    english_summary:
      'Possible sensor glitch at Andheri Subway (195mm rain at 21% RH). Human rejection recommended.',
    hindi_summary:
      '[चेतावनी: संभावित झूठा अलार्म] अंधेरी सबवे सेंसर में गड़बड़ी के संकेत हैं (21% नमी पर 195 मिमी बारिश)। बिना पुष्टि प्रसारित न करें।',
    marathi_summary:
      '[इशारा: संभाव्य चुकीचा अलार्म] अंधेरी सबवे सेन्सरमध्ये बिघाड असण्याची शक्यता आहे. पडताळणीशिवाय प्रसारित करू नका.',
  },
  mumbai_heat_humidity: {
    thread_id: 'thr-chaos-mum-heat',
    status: 'PENDING_APPROVAL',
    region: 'mumbai',
    ward: 'Mumbai - Bandra Kurla Complex',
    hazard_type: 'Severe Coastal Heat & Humidity Stress',
    severity_tier: 'EMERGENCY',
    risk_score: 85,
    ml_confidence: 0.91,
    is_false_alarm_risk: false,
    raw_metrics: {
      temp_c: 39.2,
      humidity_pct: 78,
      heat_index_c: 48.6,
    },
    resident_steps: [
      'Stay in cool, ventilated shade between 11:30 and 16:30 IST; heat index exceeds 48°C.',
      'Drink ORS or coconut/lemon water every 30 minutes; monitor elderly and infants.',
      'Call 108 immediately if someone stops sweating, feels confused, or faints.',
    ],
    commuter_steps: [
      'Avoid midday outdoor walks across BKC and Western Express Highway junctions.',
      'Use AC Metro / BEST buses and refill bottles at station hydration booths.',
      'Rest immediately in shade if experiencing muscle cramps or nausea.',
    ],
    coordinator_steps: [
      'Open BKC & Bandra East cooling shelters with ORS packets and cold water.',
      'Issue outdoor worker rest advisory (12:00–16:00 IST) for construction sites.',
      'Alert KEM, Sion, and Cooper Hospital heatstroke units.',
    ],
    english_summary:
      'Dangerous 48.6°C heat index in BKC / Mumbai Suburban. Open cooling kiosks and alert clinics.',
    hindi_summary:
      'बीकेसी और मुंबई उपनगरों में 48.6°C हीट इंडेक्स की आपात चेतावनी। दोपहर में बाहर न निकलें और ओआरएस लेते रहें।',
    marathi_summary:
      'बीकेसी व मुंबई उपनगरांत ४८.६°C उष्णता निर्देशांकाचा गंभीर इशारा. दुपारी सावलीत राहा आणि भरपूर पाणी व ओआरएस प्या.',
  },
  delhi_aqi_heatwave: {
    thread_id: 'thr-chaos-del-aqi-heat',
    status: 'PENDING_APPROVAL',
    region: 'delhi',
    ward: 'Delhi NCR - Anand Vihar / ITO',
    hazard_type: 'AIR_QUALITY',
    severity_tier: 'EMERGENCY',
    risk_score: 88,
    ml_confidence: 0.92,
    is_false_alarm_risk: false,
    agent_trace: [
      'Ingested telemetry for Delhi NCR - Anand Vihar / ITO: AIR_QUALITY risk 88/100 (PM2.5 245, Temp 44.2°C, ML confidence 92%).',
      'Multi-sensor & Kaggle heatwave check passed -> drafted <=3-step EN/HI/MR respiratory + heat actions.',
      "Routing gate: severity_tier=EMERGENCY -> triggered interrupt_before=['broadcast_node']; awaiting human approval.",
    ],
    raw_metrics: {
      aqi: 388,
      pm2_5: 245,
      temperature_c: 44.2,
      humidity_pct: 22,
    },
    resident_steps: [
      'Keep doors/windows closed during peak smog; stay indoors between 12:00 and 16:30 IST.',
      'Drink ORS/water every 45 mins and keep prescribed inhalers or respiratory medicines handy.',
      'Call 108 or 112 immediately for severe breathlessness or heatstroke symptoms.',
    ],
    commuter_steps: [
      'Wear a well-fitted N95 mask on your commute; avoid open two-wheelers at traffic junctions.',
      'Prefer air-conditioned Delhi Metro routes and carry at least 1L drinking water.',
      'Limit outdoor exertion and rest inside shaded Metro concourses if dizzy.',
    ],
    coordinator_steps: [
      'Issue school/outdoor-worker advisory for combined Severe AQI (388) + 44.2°C heat.',
      'Verify ORS & misting/cooling stations at Anand Vihar ISBT and ITO.',
      'Approve bilingual Hindi/English bulletin for Citizen & Commuter feed.',
    ],
    english_summary:
      'Severe AQI (388, PM2.5 245) combined with 44.2°C heatwave in Delhi NCR. Wear N95 and stay hydrated.',
    hindi_summary:
      'दिल्ली में गंभीर वायु प्रदूषण (AQI 388, PM2.5 245) और 44.2°C लू। बाहर जाते समय N95 मास्क पहनें और नियमित पानी पिएँ।',
    marathi_summary:
      'दिल्लीत गंभीर हवा प्रदूषण (AQI 388) आणि ४४.२°C उष्णतेची लाट आहे. N95 मास्क वापरा आणि भरपूर पाणी प्या.',
  },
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
