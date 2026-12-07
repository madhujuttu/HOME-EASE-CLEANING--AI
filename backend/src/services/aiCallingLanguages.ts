export interface LanguagePack {
  code: string;
  name: string;
  nativeName: string;
  speechLocale: string;
  twilioVoice: string;
  scriptRegex?: RegExp;
  phoneticHints: string[];
  greeting: (companyName: string, agentName: string, customerName?: string) => string;
  aiDisclosure: (agentName: string, companyName: string) => string;
  recordingDisclosure: string;
  transferOffer: (department: string) => string;
  transferringNow: (employeeName: string, department: string) => string;
  employeeUnavailableFallback: (department: string) => string;
  missingInfoFallback: (topic: string) => string;
  askAnythingElse: string;
  campaignTemplates: Record<string, (customerName: string, companyName: string) => string>;
}

export const SUPPORTED_LANGUAGES: Record<string, LanguagePack> = {
  en: {
    code: 'en',
    name: 'English',
    nativeName: 'English',
    speechLocale: 'en-IN',
    twilioVoice: 'Polly.Aditi',
    phoneticHints: ['hello', 'hi', 'price', 'service', 'remind', 'transfer', 'support', 'payment', 'booking'],
    greeting: (company, agent, customer) =>
      `Hello${customer && customer !== 'Valued Customer' ? ` ${customer}` : ''}! Thank you for calling ${company}. I am ${agent}, your AI voice assistant. How may I assist you today?`,
    aiDisclosure: (agent, company) =>
      `I am ${agent}, an automated AI voice assistant representing ${company}.`,
    recordingDisclosure: 'Please note that this call may be recorded for quality assurance and training.',
    transferOffer: (dept) =>
      `I can connect you directly with our ${dept} team, or arrange a callback at your preferred time. Would you like me to transfer you now?`,
    transferringNow: (empName, dept) =>
      `I am transferring you to ${empName} from our ${dept} team right now and sharing a summary of your enquiry so you do not have to repeat yourself. Please hold.`,
    employeeUnavailableFallback: (dept) =>
      `All specialists in our ${dept} team are currently busy on other calls. I have scheduled a priority callback for you and saved your conversation summary.`,
    missingInfoFallback: (topic) =>
      `I do not have confirmed pricing or policy details for ${topic} in our verified knowledge base right now. I will not guess — let me connect you to a specialist or schedule a callback to confirm the exact details.`,
    askAnythingElse: 'Is there anything else regarding our services, timings, or bookings I can help you with?',
    campaignTemplates: {
      festival_greeting: (cust, comp) =>
        `Warm festive greetings ${cust} from ${comp}! Wishing you and your family joy, health, and prosperity. Would you like to know about our seasonal home care services?`,
      birthday_greeting: (cust, comp) =>
        `Happy Birthday ${cust}! Everyone at ${comp} wishes you a wonderful year ahead. Let us know if we can assist with any home care needs.`,
      anniversary_greeting: (cust, comp) =>
        `Happy Anniversary ${cust}! Warm wishes from the entire ${comp} team. We are always happy to assist with your home service needs.`,
      appointment_reminder: (cust, comp) =>
        `Hello ${cust}, this is an automated reminder from ${comp} regarding your upcoming scheduled service appointment. Would you like to confirm or reschedule?`,
      payment_reminder: (cust, comp) =>
        `Hello ${cust}, this is a courtesy payment reminder from ${comp}. If you have already completed the payment or have billing questions, I can connect you to our Accounts team.`,
      renewal_reminder: (cust, comp) =>
        `Hello ${cust}, your periodic maintenance plan with ${comp} is due for renewal. Would you like to hear our verified renewal options or speak with Sales?`,
      follow_up: (cust, comp) =>
        `Hello ${cust}, this is ${comp} following up on your recent enquiry. Would you like verified service details or to speak with our specialist?`
    }
  },
  hi: {
    code: 'hi',
    name: 'Hindi',
    nativeName: 'हिन्दी',
    speechLocale: 'hi-IN',
    twilioVoice: 'Polly.Aditi',
    scriptRegex: /[\u0900-\u097F]/,
    phoneticHints: ['namaste', 'namaskar', 'kya', 'kitna', 'paisa', 'daam', 'madad', 'baat', 'karna', 'seva', 'hindi', 'mujhe', 'chahiye'],
    greeting: (company, agent, customer) =>
      `नमस्ते${customer && customer !== 'Valued Customer' ? ` ${customer} जी` : ''}! ${company} में कॉल करने के लिए धन्यवाद। मैं ${agent} हूँ, आपका AI वॉइस असिस्टेंट। बताइए, आज मैं आपकी क्या सहायता कर सकता हूँ?`,
    aiDisclosure: (agent, company) =>
      `मैं ${agent} हूँ, ${company} का स्वचालित AI वॉइस असिस्टेंट।`,
    recordingDisclosure: 'कृपया ध्यान दें, गुणवत्ता और सेवा सुधार के लिए यह कॉल रिकॉर्ड की जा सकती है।',
    transferOffer: (dept) =>
      `क्या मैं आपकी कॉल हमारे ${dept} विभाग के विशेषज्ञ से जोड़ दूँ, या आपके समय के अनुसार कॉलबैक शेड्यूल कर दूँ?`,
    transferringNow: (empName, dept) =>
      `मैं अभी आपकी कॉल ${dept} टीम के ${empName} जी से जोड़ रहा हूँ और आपकी जानकारी साझा कर रहा हूँ। कृपया लाइन पर बने रहें।`,
    employeeUnavailableFallback: (dept) =>
      `इस समय ${dept} टीम के सभी कर्मचारी अन्य कॉल पर व्यस्त हैं। मैंने आपकी प्राथमिकता कॉलबैक शेड्यूल कर दी है और आपका पूरा विवरण सुरक्षित कर लिया है।`,
    missingInfoFallback: (topic) =>
      `मेरे पास अभी ${topic} की पक्की कीमत या जानकारी सिस्टम में उपलब्ध नहीं है। मैं अनुमान नहीं लगाऊँगा — क्या मैं आपको हमारे कर्मचारी से जोड़ दूँ या कॉलबैक लगा दूँ?`,
    askAnythingElse: 'क्या आप हमारी सेवाओं, समय या बुकिंग के बारे में कुछ और जानना चाहेंगे?',
    campaignTemplates: {
      festival_greeting: (cust, comp) =>
        `नमस्ते ${cust} जी! ${comp} की ओर से आपको और आपके परिवार को त्योहार की हार्दिक शुभकामनाएँ। क्या आप हमारी किसी होम सर्विस की जानकारी लेना चाहेंगे?`,
      birthday_greeting: (cust, comp) =>
        `जन्मदिन की हार्दिक शुभकामनाएँ ${cust} जी! ${comp} परिवार आपके उत्तम स्वास्थ्य और खुशहाली की कामना करता है।`,
      anniversary_greeting: (cust, comp) =>
        `शादी की सालगिरह की बहुत-बहुत शुभकामनाएँ ${cust} जी! ${comp} की ओर से ढेरों बधाइयाँ।`,
      appointment_reminder: (cust, comp) =>
        `नमस्ते ${cust} जी, यह ${comp} की ओर से आपकी आगामी सर्विस अपॉइंटमेंट का रिमाइंडर है। क्या आप इसे कन्फर्म या रीशेड्यूल करना चाहेंगे?`,
      payment_reminder: (cust, comp) =>
        `नमस्ते ${cust} जी, यह ${comp} की ओर से भुगतान से जुड़ा विनम्र रिमाइंडर है। यदि आप चाहें तो मैं आपको एकाउंट्स टीम से जोड़ सकता हूँ।`,
      renewal_reminder: (cust, comp) =>
        `नमस्ते ${cust} जी, ${comp} के साथ आपका सर्विस रिन्यूअल समय नजदीक है। क्या आप हमारे प्लान की जानकारी लेना चाहेंगे?`,
      follow_up: (cust, comp) =>
        `नमस्ते ${cust} जी, ${comp} से आपकी पिछली पूछताछ के संबंध में कॉल किया गया है। बताइए मैं आपकी क्या मदद कर सकता हूँ?`
    }
  },
  te: {
    code: 'te',
    name: 'Telugu',
    nativeName: 'తెలుగు',
    speechLocale: 'te-IN',
    twilioVoice: 'Google.te-IN-Standard-A',
    scriptRegex: /[\u0C00-\u0C7F]/,
    phoneticHints: ['namaskaram', 'ela', 'enta', 'dhara', 'telugu', 'cheppandi', 'kavali', 'sahayam', 'maatladali'],
    greeting: (company, agent, customer) =>
      `నమస్కారం${customer && customer !== 'Valued Customer' ? ` ${customer} గారు` : ''}! ${company} కు కాల్ చేసినందుకు ధన్యవాదాలు. నేను ${agent}, మీ AI వాయిస్ అసిస్టెంట్‌ను. ఈరోజు మీకు ఎలా సహాయపడగలను?`,
    aiDisclosure: (agent, company) =>
      `నేను ${company} తరపున మాట్లాడుతున్న ${agent} అనే ఆటోమేటెడ్ AI వాయిస్ అసిస్టెంట్‌ను.`,
    recordingDisclosure: 'నాణ్యత మరియు శిక్షణ కోసం ఈ కాల్ రికార్డ్ చేయబడవచ్చని గమనించగలరు.',
    transferOffer: (dept) =>
      `మీరు కోరుకుంటే మా ${dept} విభాగంలోని ప్రతినిధికి కాల్ ట్రాన్స్‌ఫర్ చేయగలను లేదా కాల్‌బ్యాక్ ఏర్పాటు చేయగలను. ట్రాన్స్‌ఫర్ చేయమంటారా?`,
    transferringNow: (empName, dept) =>
      `మీ వివరాలు షేర్ చేస్తూ ఇప్పుడే ${dept} విభాగంలోని ${empName} గారికి కాల్ కనెక్ట్ చేస్తున్నాను. దయచేసి లైన్‌లో ఉండండి.`,
    employeeUnavailableFallback: (dept) =>
      `ప్రస్తుతం ${dept} బృందంలోని సిబ్బంది ఇతర కాల్స్‌లో బిజీగా ఉన్నారు. మీ కోసం ప్రాధాన్యత కాల్‌బ్యాక్ షెడ్యూల్ చేశాను మరియు మీ ప్రశ్న సారాంశాన్ని సేవ్ చేశాను.`,
    missingInfoFallback: (topic) =>
      `ప్రస్తుతం ${topic} గురించి నిర్ధారించబడిన ధర లేదా వివరాలు నా వద్ద లేవు. నేను తప్పుగా ఊహించి చెప్పను — ఖచ్చితమైన వివరాల కోసం మిమ్మల్ని మా ప్రతినిధికి కనెక్ట్ చేయమంటారా?`,
    askAnythingElse: 'మా సేవలు, సమయాలు లేదా బుకింగ్‌ల గురించి ఇంకేమైనా తెలుసుకోవాలనుకుంటున్నారా?',
    campaignTemplates: {
      festival_greeting: (cust, comp) =>
        `నమస్కారం ${cust} గారు! ${comp} తరపున మీకు మరియు మీ కుటుంబానికి పండుగ శుభాకాంక్షలు. మా సేవల గురించి ఏమైనా తెలుసుకోవాలనుకుంటున్నారా?`,
      birthday_greeting: (cust, comp) =>
        `పుట్టినరోజు శుభాకాంక్షలు ${cust} గారు! ${comp} తరపున మీకు శుభం కలగాలని కోరుకుంటున్నాము.`,
      anniversary_greeting: (cust, comp) =>
        `వివాహ వార్షికోత్సవ శుభాకాంక్షలు ${cust} గారు! ${comp} నుండి హృదయపూర్వక శుభాభినందనలు.`,
      appointment_reminder: (cust, comp) =>
        `నమస్కారం ${cust} గారు, ${comp} నుండి మీ రాబోయే సర్వీస్ అపాయింట్‌మెంట్ గురించి రిమైండర్. దీనిని కన్ఫర్మ్ చేయమంటారా?`,
      payment_reminder: (cust, comp) =>
        `నమస్కారం ${cust} గారు, ${comp} నుండి పేమెంట్ రిమైండర్ కోసం కాల్ చేస్తున్నాము. బిల్లింగ్ సహాయం కోసం అకౌంట్స్ బృందానికి కనెక్ట్ చేయమంటారా?`,
      renewal_reminder: (cust, comp) =>
        `నమస్కారం ${cust} గారు, ${comp} లో మీ సర్వీస్ రెన్యువల్ గడువు దగ్గరపడింది. వివరాల కోసం సహాయం చేయమంటారా?`,
      follow_up: (cust, comp) =>
        `నమస్కారం ${cust} గారు, మీరు ఇటీవల ${comp} లో చేసిన ఎంక్వైరీ గురించి ఫాలో-అప్ కోసం కాల్ చేస్తున్నాము.`
    }
  },
  ta: {
    code: 'ta',
    name: 'Tamil',
    nativeName: 'தமிழ்',
    speechLocale: 'ta-IN',
    twilioVoice: 'Google.ta-IN-Standard-A',
    scriptRegex: /[\u0B80-\u0BFF]/,
    phoneticHints: ['vanakkam', 'epdi', 'evvalavu', 'vilai', 'tamil', 'venum', 'udavi', 'pesanum'],
    greeting: (company, agent, customer) =>
      `வணக்கம்${customer && customer !== 'Valued Customer' ? ` ${customer}` : ''}! ${company}-க்கு அழைத்தமைக்கு நன்றி. நான் ${agent}, உங்கள் AI குரல் உதவியாளர். இன்று உங்களுக்கு எவ்வாறு உதவ முடியும்?`,
    aiDisclosure: (agent, company) =>
      `நான் ${company} சார்பில் பேசும் ${agent} என்ற தானியங்கி AI குரல் உதவியாளர்.`,
    recordingDisclosure: 'தர உறுதிப்பாட்டிற்காக இந்த அழைப்பு பதிவு செய்யப்படலாம் என்பதை கவனிக்கவும்.',
    transferOffer: (dept) =>
      `எங்கள் ${dept} குழுவினருடன் உங்களை இணைக்கவா அல்லது கால்பேக் ஏற்பாடு செய்யவா?`,
    transferringNow: (empName, dept) =>
      `உங்கள் விவரங்களுடன் ${dept} குழுவைச் சேர்ந்த ${empName}-க்கு இப்போது அழைப்பை மாற்றுகிறேன். தயவுசெய்து காத்திருக்கவும்.`,
    employeeUnavailableFallback: (dept) =>
      `தற்போது ${dept} குழுவினர் அனைவரும் மற்ற அழைப்புகளில் உள்ளனர். உங்களுக்கு முன்னுரிமை கால்பேக் பதிவு செய்யப்பட்டுள்ளது.`,
    missingInfoFallback: (topic) =>
      `${topic} குறித்த உறுதிப்படுத்தப்பட்ட விலை அல்லது விவரங்கள் தற்போது என்னிடம் இல்லை. சரியான தகவலை உறுதிப்படுத்த எங்கள் பிரதிநிதியுடன் இணைக்கவா?`,
    askAnythingElse: 'எங்கள் சேவைகள் அல்லது முன்பதிவு குறித்து வேறு ஏதேனும் தகவல் தேவையா?',
    campaignTemplates: {
      festival_greeting: (cust, comp) =>
        `வணக்கம் ${cust}! ${comp} சார்பில் இனிய பண்டிகை நல்வாழ்த்துக்கள். எங்கள் சேவைகள் பற்றி அறிய விரும்புகிறீர்களா?`,
      birthday_greeting: (cust, comp) =>
        `இனிய பிறந்தநாள் வாழ்த்துக்கள் ${cust}! ${comp} குடும்பத்தின் சார்பில் நல்வாழ்த்துக்கள்.`,
      anniversary_greeting: (cust, comp) =>
        `இனிய திருமண நாள் வாழ்த்துக்கள் ${cust}! ${comp} சார்பில் மனமார்ந்த வாழ்த்துக்கள்.`,
      appointment_reminder: (cust, comp) =>
        `வணக்கம் ${cust}, ${comp}-ல் உங்கள் வரவிருக்கும் சேவை முன்பதிவுக்கான நினைவூட்டல். இதை உறுதிப்படுத்தவா?`,
      payment_reminder: (cust, comp) =>
        `வணக்கம் ${cust}, ${comp}-ன் கட்டண நினைவூட்டல் அழைப்பு. கணக்குப் பிரிவுடன் பேச விரும்புகிறீர்களா?`,
      renewal_reminder: (cust, comp) =>
        `வணக்கம் ${cust}, ${comp} சேவை புதுப்பித்தல் நேரம் வந்துள்ளது. விவரங்கள் தெரிவிக்கவா?`,
      follow_up: (cust, comp) =>
        `வணக்கம் ${cust}, ${comp}-ல் நீங்கள் கேட்ட சேவை தொடர்பான தொடர் அழைப்பு இது.`
    }
  },
  kn: {
    code: 'kn',
    name: 'Kannada',
    nativeName: 'ಕನ್ನಡ',
    speechLocale: 'kn-IN',
    twilioVoice: 'Google.kn-IN-Standard-A',
    scriptRegex: /[\u0C80-\u0CFF]/,
    phoneticHints: ['namaskara', 'hege', 'eshtu', 'bele', 'kannada', 'beku', 'sahaya', 'matanadabeku'],
    greeting: (company, agent, customer) =>
      `ನಮಸ್ಕಾರ${customer && customer !== 'Valued Customer' ? ` ${customer} ಅವರೇ` : ''}! ${company} ಗೆ ಕರೆ ಮಾಡಿದ್ದಕ್ಕಾಗಿ ಧನ್ಯವಾದಗಳು. ನಾನು ${agent}, ನಿಮ್ಮ AI ಧ್ವನಿ ಸಹಾಯಕ. ಇಂದು ನಿಮಗೆ ಹೇಗೆ ಸಹಾಯ ಮಾಡಲಿ?`,
    aiDisclosure: (agent, company) =>
      `ನಾನು ${company} ಪರವಾಗಿ ಮಾತನಾಡುವ ${agent} ಎಂಬ ಸ್ವಯಂಚಾಲಿತ AI ಧ್ವನಿ ಸಹಾಯಕ.`,
    recordingDisclosure: 'ಗುಣಮಟ್ಟದ ಪರಿಶೀಲನೆಗಾಗಿ ಈ ಕರೆಯನ್ನು ರೆಕಾರ್ಡ್ ಮಾಡಲಾಗಬಹುದು ಎಂಬುದನ್ನು ದಯವಿಟ್ಟು ಗಮನಿಸಿ.',
    transferOffer: (dept) =>
      `ನಮ್ಮ ${dept} ವಿಭಾಗದ ಪ್ರತಿನಿಧಿಗೆ ಕರೆ ವರ್ಗಾಯಿಸಲೇ ಅಥವಾ ಕಾಲ್‌ಬ್ಯಾಕ್ ನಿಗದಿಪಡಿಸಲೇ?`,
    transferringNow: (empName, dept) =>
      `ನಿಮ್ಮ ವಿಚಾರಣೆಯ ಸಾರಾಂಶದೊಂದಿಗೆ ಈಗಲೇ ${dept} ವಿಭಾಗದ ${empName} ಅವರಿಗೆ ಕರೆ ವರ್ಗಾಯಿಸುತ್ತಿದ್ದೇನೆ. ದಯವಿಟ್ಟು ಕಾಯಿರಿ.`,
    employeeUnavailableFallback: (dept) =>
      `ಪ್ರಸ್ತುತ ${dept} ತಂಡದ ಎಲ್ಲಾ ಸಿಬ್ಬಂದಿ ಇತರ ಕರೆಗಳಲ್ಲಿ ನಿರತರಾಗಿದ್ದಾರೆ. ನಿಮಗಾಗಿ ಆದ್ಯತೆಯ ಕಾಲ್‌ಬ್ಯಾಕ್ ನಿಗದಿಪಡಿಸಲಾಗಿದೆ.`,
    missingInfoFallback: (topic) =>
      `${topic} ಕುರಿತ ದೃಢೀಕೃತ ದರ ಅಥವಾ ಮಾಹಿತಿ ಸದ್ಯಕ್ಕೆ ನನ್ನ ಬಳಿ ಇಲ್ಲ. ಖಚಿತ ಮಾಹಿತಿಗಾಗಿ ನಮ್ಮ ಸಿಬ್ಬಂದಿಗೆ ಸಂಪರ್ಕಿಸಲೇ?`,
    askAnythingElse: 'ನಮ್ಮ ಸೇವೆಗಳು, ಸಮಯ ಅಥವಾ ಬುಕಿಂಗ್ ಬಗ್ಗೆ ಬೇರೆ ಏನಾದರೂ ಮಾಹಿತಿ ಬೇಕೇ?',
    campaignTemplates: {
      festival_greeting: (cust, comp) =>
        `ನಮಸ್ಕಾರ ${cust} ಅವರೇ! ${comp} ವತಿಯಿಂದ ನಿಮಗೆ ಮತ್ತು ನಿಮ್ಮ ಕುಟುಂಬಕ್ಕೆ ಹಬ್ಬದ ಶುಭಾಶಯಗಳು.`,
      birthday_greeting: (cust, comp) =>
        `ಹುಟ್ಟುಹಬ್ಬದ ಹಾರ್ದಿಕ ಶುಭಾಶಯಗಳು ${cust} ಅವರೇ! ${comp} ವತಿಯಿಂದ ಶುಭ ಹಾರೈಕೆಗಳು.`,
      anniversary_greeting: (cust, comp) =>
        `ವಾರ್ಷಿಕೋತ್ಸವದ ಶುಭಾಶಯಗಳು ${cust} ಅವರೇ! ${comp} ತಂಡದಿಂದ ಶುಭಾಶಯಗಳು.`,
      appointment_reminder: (cust, comp) =>
        `ನಮಸ್ಕಾರ ${cust} ಅವರೇ, ${comp} ನಲ್ಲಿ ನಿಮ್ಮ ಮುಂಬರುವ ಸೇವಾ ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್ ಜ್ಞಾಪನೆಗಾಗಿ ಕರೆ ಮಾಡಿದ್ದೇವೆ.`,
      payment_reminder: (cust, comp) =>
        `ನಮಸ್ಕಾರ ${cust} ಅವರೇ, ${comp} ವತಿಯಿಂದ ಪಾವತಿ ಜ್ಞಾಪನೆ ಕರೆ. ಬಿಲ್ಲಿಂಗ್ ಸಹಾಯಕ್ಕಾಗಿ ಅಕೌಂಟ್ಸ್ ತಂಡಕ್ಕೆ ಸಂಪರ್ಕಿಸಲೇ?`,
      renewal_reminder: (cust, comp) =>
        `ನಮಸ್ಕಾರ ${cust} ಅವರೇ, ${comp} ಸೇವಾ ನವೀಕರಣದ ಸಮಯ ಹತ್ತಿರದಲ್ಲಿದೆ.`,
      follow_up: (cust, comp) =>
        `ನಮಸ್ಕಾರ ${cust} ಅವರೇ, ${comp} ನಲ್ಲಿನ ನಿಮ್ಮ ಇತ್ತೀಚಿನ ವಿಚಾರಣೆಗೆ ಸಂಬಂಧಿಸಿದಂತೆ ಕರೆ ಮಾಡಲಾಗಿದೆ.`
    }
  },
  ml: {
    code: 'ml',
    name: 'Malayalam',
    nativeName: 'മലയാളം',
    speechLocale: 'ml-IN',
    twilioVoice: 'Google.ml-IN-Standard-A',
    scriptRegex: /[\u0D00-\u0D7F]/,
    phoneticHints: ['namaskaram', 'ethra', 'vila', 'malayalam', 'venam', 'sahayam', 'samsarikkanam'],
    greeting: (company, agent, customer) =>
      `നമസ്കാരം${customer && customer !== 'Valued Customer' ? ` ${customer}` : ''}! ${company}-ലേക്ക് വിളിച്ചതിന് നന്ദി. ഞാൻ ${agent}, നിങ്ങളുടെ AI വോയ്സ് അസിസ്റ്റന്റ് ആണ്. ഇന്ന് എങ്ങനെ സഹായിക്കാം?`,
    aiDisclosure: (agent, company) =>
      `ഞാൻ ${company}-ന് വേണ്ടി സംസാരിക്കുന്ന ${agent} എന്ന ഓട്ടോമേറ്റഡ് AI വോയ്സ് അസിസ്റ്റന്റാണ്.`,
    recordingDisclosure: 'സേവന നിലവാരം ഉറപ്പാക്കുന്നതിനായി ഈ കോൾ റെക്കോർഡ് ചെയ്തേക്കാമെന്ന് അറിയിക്കുന്നു.',
    transferOffer: (dept) =>
      `ഞങ്ങളുടെ ${dept} വിഭാഗത്തിലെ പ്രതിനിധിയിലേക്ക് കോൾ കൈമാറണോ അതോ തിരികെ വിളിക്കാൻ സമയം ക്രമീകരിക്കണോ?`,
    transferringNow: (empName, dept) =>
      `നിങ്ങളുടെ വിവരങ്ങൾ പങ്കുവെച്ചുകൊണ്ട് ഇപ്പോൾ തന്നെ ${dept} വിഭാഗത്തിലെ ${empName}-ലേക്ക് കോൾ കണക്ട് ചെയ്യുകയാണ്. ദയവായി കാത്തിരിക്കുക.`,
    employeeUnavailableFallback: (dept) =>
      `ഇപ്പോൾ ${dept} ടീമിലെ ജീവനക്കാർ മറ്റ് കോളുകളിൽ തിരക്കിലാണ്. നിങ്ങൾക്കായി മുൻഗണനാ കോൾബാക്ക് ഷെഡ്യൂൾ ചെയ്തിട്ടുണ്ട്.`,
    missingInfoFallback: (topic) =>
      `${topic} സംബന്ധിച്ച സ്ഥിരീകരിച്ച നിരക്കോ വിവരങ്ങളോ നിലവിൽ ലഭ്യമല്ല. കൃത്യമായ വിവരങ്ങൾക്കായി ഞങ്ങളുടെ പ്രതിനിധിയുമായി ബന്ധിപ്പിക്കട്ടെ?`,
    askAnythingElse: 'ഞങ്ങളുടെ സേവനങ്ങളെക്കുറിച്ചോ സമയത്തെക്കുറിച്ചോ മറ്റെന്തെങ്കിലും അറിയാനുണ്ടോ?',
    campaignTemplates: {
      festival_greeting: (cust, comp) =>
        `നമസ്കാരം ${cust}! ${comp}-ന്റെ പേരിൽ നിങ്ങൾക്കും കുടുംബത്തിനും ആഘോഷ ആശംസകൾ.`,
      birthday_greeting: (cust, comp) =>
        `ജന്മദിനാശംസകൾ ${cust}! ${comp} ടീമിന്റെ എല്ലാവിധ ആശംസകളും നേരുന്നു.`,
      anniversary_greeting: (cust, comp) =>
        `വാർഷികാശംസകൾ ${cust}! ${comp}-ൽ നിന്ന് സ്നേഹപൂർവ്വമായ ആശംസകൾ.`,
      appointment_reminder: (cust, comp) =>
        `നമസ്കാരം ${cust}, ${comp}-ലെ നിങ്ങളുടെ വരാനിരിക്കുന്ന സേവന അപ്പോയിന്റ്മെന്റ് ഓർമ്മപ്പെടുത്തലാണ്.`,
      payment_reminder: (cust, comp) =>
        `നമസ്കാരം ${cust}, ${comp}-ൽ നിന്നുള്ള പേയ്‌മെന്റ് ഓർമ്മപ്പെടുത്തൽ കോളാണിത്.`,
      renewal_reminder: (cust, comp) =>
        `നമസ്കാരം ${cust}, ${comp} സേവന പുതുക്കൽ സമയമായിരിക്കുന്നു.`,
      follow_up: (cust, comp) =>
        `നമസ്കാരം ${cust}, ${comp}-ൽ നിങ്ങൾ അടുത്തിടെ നടത്തിയ അന്വേഷണവുമായി ബന്ധപ്പെട്ട ഫോളോ-അപ്പ് കോളാണ്.`
    }
  }
};

export function getLanguagePack(code?: string): LanguagePack {
  if (code && SUPPORTED_LANGUAGES[code]) {
    return SUPPORTED_LANGUAGES[code];
  }
  return SUPPORTED_LANGUAGES.en;
}

export function listSupportedLanguages() {
  return Object.values(SUPPORTED_LANGUAGES).map(l => ({
    code: l.code,
    name: l.name,
    nativeName: l.nativeName,
    speechLocale: l.speechLocale
  }));
}

export function detectLanguageFromText(text: string, currentLang: string = 'en'): string {
  const clean = (text || '').trim();
  if (!clean) return currentLang;

  // 1. Check Unicode scripts for Indian languages
  for (const pack of Object.values(SUPPORTED_LANGUAGES)) {
    if (pack.scriptRegex && pack.scriptRegex.test(clean)) {
      return pack.code;
    }
  }

  // 2. Explicit language switch commands ("speak in telugu", "hindi please", etc.)
  const lower = clean.toLowerCase();
  if (/\b(telugu|తెలుగు)\b/i.test(lower)) return 'te';
  if (/\b(hindi|हिन्दी|हिंदी)\b/i.test(lower)) return 'hi';
  if (/\b(tamil|தமிழ்)\b/i.test(lower)) return 'ta';
  if (/\b(kannada|ಕನ್ನಡ)\b/i.test(lower)) return 'kn';
  if (/\b(malayalam|മലയാളം)\b/i.test(lower)) return 'ml';
  if (/\b(english)\b/i.test(lower)) return 'en';

  // 3. Phonetic keyword hints if strong match
  for (const pack of Object.values(SUPPORTED_LANGUAGES)) {
    if (pack.code === 'en') continue;
    const hits = pack.phoneticHints.filter(h => lower.includes(h)).length;
    if (hits >= 2) return pack.code;
  }

  return currentLang;
}
