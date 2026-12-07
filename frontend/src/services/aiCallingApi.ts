const API_BASE_URL =
  ((import.meta as any).env?.VITE_API_URL as string) ||
  ((import.meta as any).env?.PROD ? '/api/v1' : 'http://localhost:5000/api/v1');

export interface SupportedLanguageOption {
  code: string;
  name: string;
  nativeName: string;
  speechLocale: string;
  samplePrompts: string[];
}

export const SUPPORTED_INDIAN_LANGUAGES: SupportedLanguageOption[] = [
  {
    code: 'en',
    name: 'English',
    nativeName: 'English',
    speechLocale: 'en-IN',
    samplePrompts: [
      'What is the price of Sofa Cleaning and how long does it take?',
      'Are your cleaning chemicals safe for pets?',
      'I have a billing question, please connect me to Accounts.'
    ]
  },
  {
    code: 'hi',
    name: 'Hindi',
    nativeName: 'हिन्दी',
    speechLocale: 'hi-IN',
    samplePrompts: [
      'सोफा क्लीनिंग की कीमत कितनी है?',
      'क्या आपके केमिकल बच्चों और पालतू जानवरों के लिए सुरक्षित हैं?',
      'मुझे सेल्स टीम से बात करनी है।'
    ]
  },
  {
    code: 'te',
    name: 'Telugu',
    nativeName: 'తెలుగు',
    speechLocale: 'te-IN',
    samplePrompts: [
      'సోఫా క్లీనింగ్ ధర ఎంత?',
      'మీ పని వేళలు మరియు వారంటీ వివరాలు చెప్పండి.',
      'నన్ను సేల్స్ ప్రతినిధికి కనెక్ట్ చేయండి.'
    ]
  },
  {
    code: 'ta',
    name: 'Tamil',
    nativeName: 'தமிழ்',
    speechLocale: 'ta-IN',
    samplePrompts: [
      'சோபா சுத்தம் செய்யும் விலை எவ்வளவு?',
      'ரத்து செய்யும் கொள்கை என்ன?',
      'தயவுசெய்து ஆதரவு குழுவுடன் இணைக்கவும்.'
    ]
  },
  {
    code: 'kn',
    name: 'Kannada',
    nativeName: 'ಕನ್ನಡ',
    speechLocale: 'kn-IN',
    samplePrompts: [
      'ಸೋಫಾ ಕ್ಲೀನಿಂಗ್ ಬೆಲೆ ಎಷ್ಟು?',
      'ನಿಮ್ಮ ಕೆಲಸದ ಸಮಯ ಯಾವುದು?',
      'ದಯವಿಟ್ಟು ಸೇಲ್ಸ್ ತಂಡಕ್ಕೆ ಕರೆ ವರ್ಗಾಯಿಸಿ.'
    ]
  },
  {
    code: 'ml',
    name: 'Malayalam',
    nativeName: 'മലയാളം',
    speechLocale: 'ml-IN',
    samplePrompts: [
      'സോഫ ക്ലീനിംഗ് നിരക്ക് എത്രയാണ്?',
      'നിങ്ങളുടെ പ്രവൃത്തി സമയം എപ്പോഴാണ്?',
      'ദയവായി ഒരു പ്രതിനിധിയുമായി ബന്ധിപ്പിക്കുക.'
    ]
  }
];

async function apiRequest<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem('homeease_jwt_token');
  const role = localStorage.getItem('homeease_role') || 'admin';
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'x-user-role': role,
    ...(options.headers as Record<string, string> || {})
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE_URL}/calls${endpoint}`, {
    ...options,
    headers
  });

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(data?.message || `HTTP ${res.status}`);
  }
  return data as T;
}

export const aiCallingApi = {
  getDashboard: () => apiRequest<any>('/dashboard'),

  getCallLogs: (params?: Record<string, string>) => {
    const qs = params ? '?' + new URLSearchParams(params).toString() : '';
    return apiRequest<{ success: boolean; count: number; callLogs: any[] }>(qs);
  },

  startSession: (payload: {
    direction: 'inbound' | 'outbound';
    customerId?: string;
    customerName?: string;
    phone?: string;
    language?: string;
    callMode?: 'interactive_ai' | 'greeting_only';
    purpose?: string;
    aiInstructions?: string;
  }) =>
    apiRequest<any>('/sessions/start', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  sendTurn: (payload: {
    sessionId?: string;
    query: string;
    customerName?: string;
    phone?: string;
    preferredLanguage?: string;
    direction?: 'inbound' | 'outbound';
  }) =>
    apiRequest<any>('/sessions/turn', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  transferCall: (payload: {
    sessionId?: string;
    department: 'sales' | 'support' | 'accounts' | 'reception';
    employeeId?: string;
    reason?: string;
    simulateNoAnswer?: boolean;
  }) =>
    apiRequest<any>('/sessions/transfer', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  endSession: (payload: {
    sessionId?: string;
    outcome?: string;
    durationSeconds?: number;
    customerName?: string;
    phone?: string;
    direction?: 'inbound' | 'outbound';
    language?: string;
  }) =>
    apiRequest<any>('/sessions/end', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  getKnowledgeBase: () => apiRequest<{ success: boolean; knowledgeBase: any }>('/knowledge-base'),

  updateKnowledgeBase: (kb: any) =>
    apiRequest<{ success: boolean; knowledgeBase: any; message: string }>('/knowledge-base', {
      method: 'PUT',
      body: JSON.stringify(kb)
    }),

  getRoutings: () => apiRequest<{ success: boolean; routings: any[] }>('/routing'),

  updateRouting: (employeeId: string, data: any) =>
    apiRequest<{ success: boolean; routing: any }>(`/routing/${employeeId}`, {
      method: 'PUT',
      body: JSON.stringify(data)
    }),

  getScheduledCalls: () => apiRequest<{ success: boolean; scheduledCalls: any[] }>('/scheduled'),

  scheduleCall: (data: any) =>
    apiRequest<{ success: boolean; scheduledCall?: any; message: string }>('/scheduled', {
      method: 'POST',
      body: JSON.stringify(data)
    }),

  executeScheduledCall: (id: string, ignoreHoursCheck = false) =>
    apiRequest<any>(`/scheduled/${id}/execute`, {
      method: 'POST',
      body: JSON.stringify({ ignoreHoursCheck })
    }),

  cancelScheduledCall: (id: string) =>
    apiRequest<any>(`/scheduled/${id}/cancel`, { method: 'PATCH' }),

  getCampaigns: () => apiRequest<{ success: boolean; campaigns: any[] }>('/campaigns'),

  createCampaign: (data: any) =>
    apiRequest<{ success: boolean; campaign?: any; message: string }>('/campaigns', {
      method: 'POST',
      body: JSON.stringify(data)
    }),

  executeCampaign: (id: string, ignoreHoursCheck = false) =>
    apiRequest<any>(`/campaigns/${id}/execute`, {
      method: 'POST',
      body: JSON.stringify({ ignoreHoursCheck })
    }),

  getConfig: () => apiRequest<{ success: boolean; config: any; optOuts: any[]; providerStatus: any }>('/config'),

  updateConfig: (config: any) =>
    apiRequest<{ success: boolean; config: any; message: string }>('/config', {
      method: 'PUT',
      body: JSON.stringify(config)
    }),

  upsertOptOut: (data: { phone: string; customerName?: string; reason?: string; active?: boolean }) =>
    apiRequest<{ success: boolean; optOut: any }>('/opt-outs', {
      method: 'POST',
      body: JSON.stringify(data)
    })
};
