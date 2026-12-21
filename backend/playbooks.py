"""Deterministic emergency actions and optional, review-gated LLM drafting."""

from __future__ import annotations

import json
import os
import re
from typing import Any

import httpx

from backend.schemas import DraftAlert, HazardSignal

_TRANSLATION_REVIEW = {
    "hi": "[स्थानीय भाषा विशेषज्ञ से समीक्षा लंबित]",
    "mr": "[स्थानिक भाषा तज्ज्ञांकडून पडताळणी बाकी]",
}
_PUBLIC_SAFETY_NOTICE = {
    "en": "Draft advisory, not an official warning—follow verified local-authority instructions.",
    "hi": "यह प्रारंभिक सूचना है, आधिकारिक चेतावनी नहीं। स्थानीय प्रशासन के सत्यापित निर्देश मानें।",
    "mr": "ही प्राथमिक सूचना आहे, अधिकृत इशारा नाही. स्थानिक प्रशासनाच्या खात्रीशीर सूचना पाळा.",
}

_PLAYBOOKS: dict[str, dict[str, Any]] = {
    "HEAT": {
        "resident": [
            "Move to shade or a cool indoor place; avoid strenuous outdoor work during peak heat.",
            "Drink safe water regularly. Check on older adults, children, and anyone feeling unwell.",
            "If someone is confused, fainting, or very unwell, call 112 and follow local health guidance.",
        ],
        "commuter": [
            "Use shaded routes and take breaks in a cool public place.",
            "Carry drinking water; avoid walking through the hottest part of the day where possible.",
            "If you feel faint or confused, seek help and call 112 for an emergency.",
        ],
        "coordinator": [
            "Verify local conditions and official IMD/authority bulletins before issuing wider guidance.",
            "Check drinking-water points, shaded shelters, and outreach to people at higher risk.",
            "Escalate heat illness reports to local health services; record actions and unmet needs.",
        ],
        "hi_resident": [
            "धूप से बचें और ठंडी या छायादार जगह पर रहें; तेज गर्मी में भारी काम न करें।",
            "सुरक्षित पानी नियमित रूप से पिएँ और बुज़ुर्गों, बच्चों व अस्वस्थ लोगों का हाल पूछें।",
            "बेहोशी, भ्रम या गंभीर परेशानी में 112 पर कॉल करें और स्थानीय स्वास्थ्य निर्देश मानें।",
        ],
        "hi_commuter": [
            "छायादार रास्ता चुनें और ठंडी सार्वजनिक जगह पर विश्राम करें।",
            "पीने का पानी साथ रखें; संभव हो तो दोपहर की तेज धूप में बाहर न जाएँ।",
            "चक्कर या भ्रम हो तो मदद लें; आपात स्थिति में 112 पर कॉल करें।",
        ],
        "mr_resident": [
            "ऊन टाळा आणि थंड किंवा सावलीच्या ठिकाणी राहा; कडक उन्हात जड काम करू नका.",
            "नियमित सुरक्षित पाणी प्या आणि ज्येष्ठ, मुले व आजारी व्यक्तींची विचारपूस करा.",
            "बेशुद्धी, गोंधळ किंवा गंभीर त्रास असल्यास ११२ वर कॉल करा आणि स्थानिक आरोग्य सूचना पाळा.",
        ],
        "mr_commuter": [
            "सावलीचा मार्ग निवडा आणि थंड सार्वजनिक ठिकाणी विश्रांती घ्या.",
            "पिण्याचे पाणी सोबत ठेवा; शक्य असल्यास दुपारच्या कडक उन्हात बाहेर जाणे टाळा.",
            "चक्कर किंवा गोंधळ जाणवल्यास मदत घ्या; आपत्कालीन स्थितीत ११२ वर कॉल करा.",
        ],
        "en": "Heat risk is elevated. Use shade, drink safe water, and check on people who may need help.",
        "hi": "गर्मी का जोखिम बढ़ा है। छाया में रहें, सुरक्षित पानी पिएँ और ज़रूरतमंद लोगों का हाल पूछें।",
        "mr": "उष्णतेचा धोका वाढला आहे. सावलीत राहा, सुरक्षित पाणी प्या आणि गरजू व्यक्तींची विचारपूस करा.",
    },
    "FLOOD": {
        "resident": [
            "Move to higher ground if water is rising; follow directions from local authorities.",
            "Do not walk, drive, or ride through floodwater. Keep away from drains and electric wires.",
            "Call 112 for immediate danger and share your location with a trusted person if safe.",
        ],
        "commuter": [
            "Avoid flooded roads, underpasses, bridges, and fast-moving water; turn around and choose another route.",
            "Follow official route and shelter instructions; do not enter closed roads.",
            "Call 112 if you are trapped or in immediate danger.",
        ],
        "coordinator": [
            "Verify the signal with local responders and official weather/disaster-management bulletins.",
            "Check underpasses, road closures, shelters, and accessible routes; communicate verified changes.",
            "Keep responders informed and log decisions. Do not issue an evacuation order without authority approval.",
        ],
        "hi_resident": [
            "पानी बढ़ रहा हो तो ऊँची सुरक्षित जगह जाएँ और स्थानीय प्रशासन के निर्देश मानें।",
            "बाढ़ के पानी में पैदल या वाहन से न जाएँ; नालों और बिजली के तारों से दूर रहें।",
            "तत्काल खतरे में 112 पर कॉल करें; सुरक्षित हो तो किसी भरोसेमंद व्यक्ति को जगह बताएँ।",
        ],
        "hi_commuter": [
            "जलमग्न सड़क, अंडरपास, पुल और तेज बहते पानी से दूर रहें; दूसरा रास्ता चुनें।",
            "बंद सड़कों पर न जाएँ और प्रशासन के मार्ग व आश्रय निर्देश मानें।",
            "फँसने या तत्काल खतरे में 112 पर कॉल करें।",
        ],
        "mr_resident": [
            "पाणी वाढत असल्यास उंच सुरक्षित ठिकाणी जा आणि स्थानिक प्रशासनाच्या सूचना पाळा.",
            "पुराच्या पाण्यातून चालत किंवा वाहनाने जाऊ नका; नाले आणि विजेच्या तारांपासून दूर राहा.",
            "तातडीचा धोका असल्यास ११२ वर कॉल करा; सुरक्षित असल्यास विश्वासू व्यक्तीला ठिकाण कळवा.",
        ],
        "mr_commuter": [
            "पाण्याने भरलेले रस्ते, अंडरपास, पूल आणि वेगाने वाहणारे पाणी टाळा; दुसरा मार्ग घ्या.",
            "बंद रस्त्यावर जाऊ नका आणि प्रशासनाच्या मार्ग व निवारा सूचनांचे पालन करा.",
            "अडकल्यास किंवा तातडीचा धोका असल्यास ११२ वर कॉल करा.",
        ],
        "en": "Possible flood danger. Move away from rising water and follow verified local instructions.",
        "hi": "बाढ़ का खतरा हो सकता है। बढ़ते पानी से दूर जाएँ और स्थानीय प्रशासन के सत्यापित निर्देश मानें।",
        "mr": "पूराचा धोका असू शकतो. वाढत्या पाण्यापासून दूर जा आणि स्थानिक प्रशासनाच्या खात्रीशीर सूचनांचे पालन करा.",
    },
    "AIR_QUALITY": {
        "resident": [
            "Reduce strenuous outdoor activity and keep windows closed if outdoor air is visibly poor.",
            "If you have a prescribed respiratory plan, follow it and keep needed medicine nearby.",
            "Seek medical help for severe breathing difficulty; call 112 for an emergency.",
        ],
        "commuter": [
            "Limit hard exercise outdoors and choose a less traffic-heavy route if practical.",
            "Follow local air-quality guidance; a well-fitting mask may reduce particle exposure.",
            "If breathing becomes severely difficult, seek help or call 112.",
        ],
        "coordinator": [
            "Check current CPCB/official AQI readings and confirm station coverage before sharing an advisory.",
            "Prioritise outreach to schools, outdoor workers, older adults, and people with respiratory illness.",
            "Share practical exposure-reduction steps and update the advisory when verified readings change.",
        ],
        "hi_resident": [
            "बाहर की हवा खराब हो तो तेज शारीरिक गतिविधि कम करें और खिड़कियाँ बंद रखें।",
            "डॉक्टर द्वारा दी गई साँस संबंधी योजना मानें और ज़रूरी दवा पास रखें।",
            "साँस लेने में गंभीर कठिनाई हो तो चिकित्सा सहायता लें; आपात स्थिति में 112 पर कॉल करें।",
        ],
        "hi_commuter": [
            "बाहर कठिन व्यायाम कम करें और संभव हो तो कम यातायात वाला रास्ता चुनें।",
            "स्थानीय वायु गुणवत्ता निर्देश मानें; कणों से बचाव वाला अच्छी तरह फिट मास्क मदद कर सकता है।",
            "साँस लेने में गंभीर कठिनाई हो तो मदद लें या 112 पर कॉल करें।",
        ],
        "mr_resident": [
            "बाहेरील हवा खराब असल्यास जोरदार शारीरिक हालचाल कमी करा आणि खिडक्या बंद ठेवा.",
            "डॉक्टरांनी दिलेल्या श्वसनविषयक योजनेचे पालन करा आणि आवश्यक औषध जवळ ठेवा.",
            "श्वास घेण्यास गंभीर त्रास झाल्यास वैद्यकीय मदत घ्या; आपत्कालीन स्थितीत ११२ वर कॉल करा.",
        ],
        "mr_commuter": [
            "बाहेरचा जोरदार व्यायाम कमी करा आणि शक्य असल्यास कमी वाहतुकीचा मार्ग निवडा.",
            "स्थानिक हवा-गुणवत्ता सूचनांचे पालन करा; कणांपासून बचाव करणारा नीट बसणारा मास्क मदत करू शकतो.",
            "श्वास घेण्यास गंभीर त्रास झाल्यास मदत घ्या किंवा ११२ वर कॉल करा.",
        ],
        "en": "Air quality may be unhealthy. Reduce strenuous outdoor activity and check official local readings.",
        "hi": "हवा की गुणवत्ता खराब हो सकती है। बाहर कठिन गतिविधि कम करें और आधिकारिक स्थानीय माप देखें।",
        "mr": "हवेची गुणवत्ता खराब असू शकते. बाहेरील कष्टाची कामे कमी करा आणि अधिकृत स्थानिक मोजमाप तपासा.",
    },
    "DROUGHT": {
        "resident": [
            "Use drinking water carefully and store it in clean, covered containers.",
            "Follow local water-supply schedules and avoid using drinking water for non-essential tasks.",
            "Report a prolonged outage to the local water authority; call 112 only for immediate danger.",
        ],
        "commuter": [
            "Carry drinking water and use public refill points only when their water is confirmed safe.",
            "Follow local supply notices and do not drink water from an unknown source.",
            "Report urgent water access needs to the local authority or coordinator.",
        ],
        "coordinator": [
            "Confirm reservoir, supply-schedule, and ward-level outage information with the water authority.",
            "Prioritise safe drinking-water access for health facilities and people at higher risk.",
            "Publish verified collection points and update them when supply or water-quality status changes.",
        ],
        "hi_resident": [
            "पीने का पानी सावधानी से उपयोग करें और साफ, ढके बर्तनों में रखें।",
            "स्थानीय जल-आपूर्ति समय-सारणी मानें; पीने के पानी का गैर-ज़रूरी उपयोग न करें।",
            "लंबी कटौती की सूचना जल प्राधिकरण को दें; 112 केवल तत्काल खतरे में करें।",
        ],
        "hi_commuter": [
            "पीने का पानी साथ रखें और केवल सत्यापित सुरक्षित सार्वजनिक जल केंद्र से पानी लें।",
            "स्थानीय आपूर्ति सूचना मानें और अज्ञात स्रोत का पानी न पिएँ।",
            "पानी न मिलने की तत्काल समस्या स्थानीय अधिकारी या समन्वयक को बताएँ।",
        ],
        "mr_resident": [
            "पिण्याचे पाणी जपून वापरा आणि स्वच्छ, झाकलेल्या भांड्यात ठेवा.",
            "स्थानिक पाणीपुरवठ्याचे वेळापत्रक पाळा; पिण्याचे पाणी अनावश्यक कामासाठी वापरू नका.",
            "दीर्घकाळ पाणीपुरवठा बंद असल्यास प्राधिकरणाला कळवा; तातडीच्या धोक्यातच ११२ वर कॉल करा.",
        ],
        "mr_commuter": [
            "पिण्याचे पाणी सोबत ठेवा आणि फक्त खात्रीशीर सुरक्षित सार्वजनिक केंद्रातून पाणी घ्या.",
            "स्थानिक पुरवठा सूचनांचे पालन करा आणि अज्ञात स्रोताचे पाणी पिऊ नका.",
            "पाणी मिळण्यात तातडीची अडचण असल्यास स्थानिक अधिकारी किंवा समन्वयकाला कळवा.",
        ],
        "en": "Water stress may be increasing. Conserve water and follow verified local supply guidance.",
        "hi": "पानी की कमी बढ़ सकती है। पानी बचाएँ और स्थानीय आपूर्ति के सत्यापित निर्देशों का पालन करें।",
        "mr": "पाण्याचा ताण वाढू शकतो. पाणी जपून वापरा आणि स्थानिक पुरवठ्याच्या खात्रीशीर सूचनांचे पालन करा.",
    },
    "WATER_SHORTAGE": {
        "resident": [
            "Store available drinking water in clean, covered containers.",
            "Follow verified local water-supply and collection-point notices.",
            "Report an urgent shortage to the local authority; use 112 only for immediate danger.",
        ],
        "commuter": [
            "Carry drinking water and check verified public refill-point notices.",
            "Do not drink from an unverified source.",
            "Share urgent access needs with a local coordinator or water authority.",
        ],
        "coordinator": [
            "Confirm outages and collection points with the local water authority before sharing.",
            "Prioritise safe supply to clinics, schools, and households with urgent needs.",
            "Track replenishment, water quality, and unresolved reports by ward.",
        ],
        "hi_resident": [
            "पीने का उपलब्ध पानी साफ और ढके बर्तनों में रखें।",
            "सत्यापित स्थानीय आपूर्ति और पानी लेने के स्थान की सूचनाएँ मानें।",
            "तत्काल कमी स्थानीय प्रशासन को बताएँ; 112 केवल तत्काल खतरे में करें।",
        ],
        "hi_commuter": [
            "पीने का पानी साथ रखें और सत्यापित सार्वजनिक जल केंद्रों की जानकारी देखें।",
            "अज्ञात स्रोत का पानी न पिएँ।",
            "पानी की तत्काल ज़रूरत स्थानीय समन्वयक या जल प्राधिकरण को बताएँ।",
        ],
        "mr_resident": [
            "उपलब्ध पिण्याचे पाणी स्वच्छ आणि झाकलेल्या भांड्यात ठेवा.",
            "खात्रीशीर स्थानिक पुरवठा आणि पाणी घेण्याच्या ठिकाणांच्या सूचना पाळा.",
            "तातडीची टंचाई स्थानिक प्रशासनाला कळवा; तातडीच्या धोक्यातच ११२ वर कॉल करा.",
        ],
        "mr_commuter": [
            "पिण्याचे पाणी सोबत ठेवा आणि खात्रीशीर सार्वजनिक पाणी केंद्रांची माहिती तपासा.",
            "अज्ञात स्रोताचे पाणी पिऊ नका.",
            "पाण्याची तातडीची गरज स्थानिक समन्वयक किंवा जल प्राधिकरणाला कळवा.",
        ],
        "en": "A local water shortage may be developing. Use verified supply information and conserve safe water.",
        "hi": "स्थानीय स्तर पर पानी की कमी हो सकती है। सत्यापित आपूर्ति जानकारी लें और सुरक्षित पानी बचाएँ।",
        "mr": "स्थानिक पातळीवर पाण्याची टंचाई असू शकते. खात्रीशीर पुरवठा माहिती घ्या आणि सुरक्षित पाणी जपून वापरा.",
    },
}


def _hazard_key(signal: HazardSignal) -> str:
    return "DROUGHT" if signal.hazard_type == "DROUGHT" else str(signal.hazard_type)


def _with_public_safety_notices(alert: DraftAlert) -> DraftAlert:
    updates: dict[str, str] = {}
    for field, notice in (
        ("english_summary", _PUBLIC_SAFETY_NOTICE["en"]),
        ("hindi_summary", _PUBLIC_SAFETY_NOTICE["hi"]),
        ("marathi_summary", _PUBLIC_SAFETY_NOTICE["mr"]),
    ):
        if notice not in getattr(alert, field):
            updates[field] = f"{getattr(alert, field)} {notice}"
    for field, notice in (
        ("hindi_summary", _TRANSLATION_REVIEW["hi"]),
        ("marathi_summary", _TRANSLATION_REVIEW["mr"]),
    ):
        if notice not in getattr(alert, field):
            updates[field] = f"{updates.get(field, getattr(alert, field))} {notice}"
    if not updates:
        return alert
    return DraftAlert.model_validate(
        {**alert.model_dump(mode="json"), **updates}
    )


def build_draft(signal: HazardSignal, thread_id: str) -> DraftAlert:
    """Build a bounded, deterministic baseline that never depends on an LLM."""
    playbook = _PLAYBOOKS[_hazard_key(signal)]
    summary_suffix = f" जोखिम स्कोर {signal.risk_score}/100।"
    draft = DraftAlert(
        thread_id=thread_id,
        status="PENDING_APPROVAL",
        region=signal.region,
        ward=signal.location,
        hazard_type=signal.hazard_type,
        severity_tier=signal.severity_tier,
        risk_score=signal.risk_score,
        resident_steps=playbook["resident"],
        commuter_steps=playbook["commuter"],
        coordinator_steps=playbook["coordinator"],
        hindi_resident_steps=playbook["hi_resident"],
        hindi_commuter_steps=playbook["hi_commuter"],
        marathi_resident_steps=playbook["mr_resident"],
        marathi_commuter_steps=playbook["mr_commuter"],
        english_summary=playbook["en"],
        hindi_summary=playbook["hi"] + summary_suffix,
        marathi_summary=playbook["mr"] + f" जोखीम गुण {signal.risk_score}/100.",
        ml_confidence=signal.confidence_score,
        is_false_alarm_risk=signal.is_false_alarm_risk,
        false_alarm_reason=signal.raw_metrics.get("false_alarm_reason"),
        raw_metrics=signal.raw_metrics,
    )
    return _with_public_safety_notices(draft)


def _extract_json(text: str) -> dict[str, Any]:
    text = text.strip()
    text = re.sub(r"^```(?:json)?\s*|\s*```$", "", text, flags=re.IGNORECASE)
    value = json.loads(text)
    if not isinstance(value, dict):
        raise ValueError("LLM response must be a JSON object")
    return value


def _llm_candidate(signal: HazardSignal, draft: DraftAlert) -> dict[str, Any] | None:
    """Request an optional draft enhancement; only used for gated emergencies."""
    groq_key = os.getenv("GROQ_API_KEY")
    gemini_key = os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_GENAI_API_KEY")
    if not groq_key and not gemini_key:
        return None

    prompt = {
        "task": "Improve this emergency response draft using plain, short language.",
        "safety": [
            "Draft only: a human coordinator must approve before any emergency broadcast.",
            "Do not invent facts, phone numbers, shelters, weather readings, or official orders.",
            "Return no more than three short steps for each role.",
            "Keep the deterministic safety instructions and use the supplied signal only.",
        ],
        "signal": signal.model_dump(mode="json"),
        "baseline": draft.model_dump(mode="json"),
        "required_json_keys": [
            "resident_steps", "commuter_steps", "coordinator_steps",
            "english_summary", "hindi_summary", "marathi_summary",
        ],
    }
    try:
        with httpx.Client(timeout=1.5) as client:
            if groq_key:
                response = client.post(
                    "https://api.groq.com/openai/v1/chat/completions",
                    headers={"Authorization": f"Bearer {groq_key}"},
                    json={
                        "model": os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile"),
                        "temperature": 0,
                        "messages": [
                            {"role": "system", "content": "Return only valid JSON."},
                            {"role": "user", "content": json.dumps(prompt, ensure_ascii=False)},
                        ],
                    },
                )
                response.raise_for_status()
                content = response.json()["choices"][0]["message"]["content"]
            else:
                response = client.post(
                    "https://generativelanguage.googleapis.com/v1beta/models/"
                    f"{os.getenv('GEMINI_MODEL', 'gemini-2.0-flash')}:generateContent",
                    params={"key": gemini_key},
                    json={
                        "generationConfig": {"temperature": 0, "responseMimeType": "application/json"},
                        "contents": [{"parts": [{"text": json.dumps(prompt, ensure_ascii=False)}]}],
                    },
                )
                response.raise_for_status()
                content = response.json()["candidates"][0]["content"]["parts"][0]["text"]
        candidate = _extract_json(content)
        for key in ("resident_steps", "commuter_steps", "coordinator_steps"):
            steps = candidate.get(key)
            if not isinstance(steps, list) or not steps or len(steps) > 3:
                return None
            if any(not isinstance(step, str) or not step.strip() or len(step) > 300 for step in steps):
                return None
        for key in ("english_summary", "hindi_summary", "marathi_summary"):
            if not isinstance(candidate.get(key), str) or not candidate[key].strip():
                return None
            if len(candidate[key]) > 350:
                return None
        return candidate
    except (httpx.HTTPError, KeyError, IndexError, TypeError, ValueError):
        return None


def build_emergency_draft(signal: HazardSignal, thread_id: str) -> DraftAlert:
    """Enhance emergency copy when configured, but preserve schema/safety gates."""
    draft = build_draft(signal, thread_id)
    candidate = _llm_candidate(signal, draft)
    if candidate is None:
        return draft
    allowed_keys = {
        "resident_steps",
        "commuter_steps",
        "coordinator_steps",
        "english_summary",
        "hindi_summary",
        "marathi_summary",
    }
    enhanced = DraftAlert.model_validate(
        {
            **draft.model_dump(mode="json"),
            **{key: value for key, value in candidate.items() if key in allowed_keys},
        }
    )
    return _with_public_safety_notices(enhanced)
