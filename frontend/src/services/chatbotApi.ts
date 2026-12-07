const API_BASE_URL =
  ((import.meta as any).env?.VITE_API_URL as string) ||
  ((import.meta as any).env?.PROD ? '/api/v1' : 'http://localhost:5000/api/v1');

export interface ChatbotHumanSupportOptions {
  department: string;
  availableEmployees: Array<{
    employeeId: string;
    employeeName: string;
    department: string;
    extension: string;
    phoneNumber: string;
    availability: string;
  }>;
  canRequestCallback: boolean;
  canConnectCall: boolean;
}

export interface ChatbotMessage {
  id: string;
  sender: 'user' | 'bot' | 'system';
  text: string;
  timestamp: string;
  intent?: string;
  confidence?: number;
  unresolved?: boolean;
  language?: string;
  humanSupportOptions?: ChatbotHumanSupportOptions;
}

export interface ChatbotPublicConfig {
  enabled: boolean;
  botName: string;
  avatarUrl: string;
  welcomeMessage: string;
  isAvailable: boolean;
  availabilityMessage: string;
  defaultLanguage: string;
  supportedLanguages: string[];
  suggestedQuestions: string[];
  humanSupportEnabled: boolean;
  enableCallback: boolean;
  enableAiCallingConnect: boolean;
}

export interface ChatbotAdminConfig {
  key: string;
  enabled: boolean;
  botName: string;
  avatarUrl: string;
  welcomeMessage: string;
  isAvailable: boolean;
  availabilityMessage: string;
  defaultLanguage: string;
  supportedLanguages: string[];
  suggestedQuestions: string[];
  faqs: Array<{
    id: string;
    question: string;
    answer: string;
    category: string;
  }>;
  knowledgeSources: {
    servicesCatalog: boolean;
    aiCallingKnowledgeBase: boolean;
    employeesAndDepartments: boolean;
    policiesAndTimings: boolean;
    customNotes: string;
  };
  humanSupportRouting: {
    enabled: boolean;
    defaultDepartment: 'sales' | 'support' | 'accounts' | 'reception';
    enableCallback: boolean;
    enableAiCallingConnect: boolean;
  };
  updatedBy?: string;
}

export interface ChatbotConversation {
  id?: string;
  sessionId: string;
  visitorToken: string;
  userId?: string;
  userName: string;
  userRole: string;
  userEmail?: string;
  userPhone?: string;
  isAnonymous: boolean;
  language: string;
  status: 'active' | 'human_requested' | 'callback_scheduled' | 'resolved';
  lastServiceTopic?: string;
  lastDepartment?: string;
  detectedIntents: string[];
  popularQuestions: string[];
  unresolvedQueries: string[];
  humanSupportRequested: boolean;
  routedDepartment?: 'sales' | 'support' | 'accounts' | 'reception';
  routedEmployeeId?: string;
  routedEmployeeName?: string;
  callbackScheduled: boolean;
  callbackDetails?: {
    phone: string;
    preferredTime: string;
    reason: string;
    followUpId?: string;
  };
  contextSummary?: string;
  messages: ChatbotMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface ChatbotAnalytics {
  totalConversations: number;
  totalMessages: number;
  unresolvedQueriesCount: number;
  humanSupportRequestsCount: number;
  callbacksScheduledCount: number;
  popularQuestions: Array<{ question: string; count: number }>;
}

export interface ChatUserContext {
  isAuthenticated: boolean;
  id?: string;
  name?: string;
  role?: string;
}

const VISITOR_TOKEN_KEY = 'homeease_chatbot_visitor_token';

export function getOrCreateVisitorToken(): string {
  try {
    let token = localStorage.getItem(VISITOR_TOKEN_KEY);
    if (!token) {
      const rand =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      token = `vis-${rand}`;
      localStorage.setItem(VISITOR_TOKEN_KEY, token);
    }
    return token;
  } catch {
    return `vis-ephemeral-${Date.now()}`;
  }
}

export function getStoredSessionId(user?: ChatUserContext): string | null {
  try {
    const scope = user?.isAuthenticated && user.id ? `user_${user.id}` : `visitor_${getOrCreateVisitorToken()}`;
    return localStorage.getItem(`homeease_chatbot_session_${scope}`);
  } catch {
    return null;
  }
}

export function setStoredSessionId(sessionId: string, user?: ChatUserContext): void {
  try {
    const scope = user?.isAuthenticated && user.id ? `user_${user.id}` : `visitor_${getOrCreateVisitorToken()}`;
    localStorage.setItem(`homeease_chatbot_session_${scope}`, sessionId);
  } catch {
    // Ignore storage quota errors
  }
}

function buildHeaders(user?: ChatUserContext, requireAdminRole = false): Record<string, string> {
  const visitorToken = getOrCreateVisitorToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'x-visitor-token': visitorToken
  };

  const jwtToken = (() => {
    try {
      return localStorage.getItem('homeease_jwt_token');
    } catch {
      return null;
    }
  })();

  if (jwtToken) {
    headers['Authorization'] = `Bearer ${jwtToken}`;
  }

  if (user?.isAuthenticated && user.role) {
    headers['x-user-role'] = user.role;
    if (user.id) headers['x-user-id'] = user.id;
    if (user.name) headers['x-user-name'] = user.name;
  } else if (requireAdminRole) {
    const storedRole = (() => {
      try {
        return localStorage.getItem('homeease_role');
      } catch {
        return null;
      }
    })();
    if (storedRole) {
      headers['x-user-role'] = storedRole;
    }
  }

  return headers;
}

async function chatFetch<T>(
  endpoint: string,
  options: RequestInit = {},
  user?: ChatUserContext,
  requireAdminRole = false
): Promise<{ success: boolean; data?: T; message?: string; followUpId?: string; botMessage?: ChatbotMessage; transfer?: any }> {
  const res = await fetch(`${API_BASE_URL}/chatbot${endpoint}`, {
    ...options,
    headers: {
      ...buildHeaders(user, requireAdminRole),
      ...((options.headers as Record<string, string>) || {})
    }
  });

  const payload = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(payload?.message || `Request failed (${res.status})`);
  }
  return payload;
}

export const chatbotApi = {
  getPublicConfig: () => chatFetch<ChatbotPublicConfig>('/public-config'),

  createOrResumeSession: (params: { sessionId?: string; language?: string; user?: ChatUserContext }) =>
    chatFetch<ChatbotConversation>(
      '/sessions',
      {
        method: 'POST',
        body: JSON.stringify({
          sessionId: params.sessionId,
          language: params.language,
          visitorToken: getOrCreateVisitorToken()
        })
      },
      params.user
    ),

  clearSession: (sessionId: string, user?: ChatUserContext) =>
    chatFetch<ChatbotConversation>(
      `/sessions/${encodeURIComponent(sessionId)}/clear`,
      {
        method: 'POST',
        body: JSON.stringify({ visitorToken: getOrCreateVisitorToken() })
      },
      user
    ),

  sendMessage: (params: {
    sessionId?: string;
    message: string;
    preferredLanguage?: string;
    user?: ChatUserContext;
  }) =>
    chatFetch<{ conversation: ChatbotConversation; botMessage: ChatbotMessage }>(
      '/message',
      {
        method: 'POST',
        body: JSON.stringify({
          sessionId: params.sessionId,
          visitorToken: getOrCreateVisitorToken(),
          message: params.message,
          preferredLanguage: params.preferredLanguage
        })
      },
      params.user
    ),

  requestCallback: (params: {
    sessionId: string;
    phone: string;
    customerName?: string;
    preferredTime?: string;
    department?: 'sales' | 'support' | 'accounts' | 'reception';
    user?: ChatUserContext;
  }) =>
    chatFetch<any>(
      '/callback',
      {
        method: 'POST',
        body: JSON.stringify({
          sessionId: params.sessionId,
          visitorToken: getOrCreateVisitorToken(),
          phone: params.phone,
          customerName: params.customerName,
          preferredTime: params.preferredTime,
          department: params.department
        })
      },
      params.user
    ),

  connectToEmployee: (params: {
    sessionId: string;
    phone?: string;
    customerName?: string;
    department?: 'sales' | 'support' | 'accounts' | 'reception';
    user?: ChatUserContext;
  }) =>
    chatFetch<any>(
      '/connect-call',
      {
        method: 'POST',
        body: JSON.stringify({
          sessionId: params.sessionId,
          visitorToken: getOrCreateVisitorToken(),
          phone: params.phone,
          customerName: params.customerName,
          department: params.department
        })
      },
      params.user
    ),

  getAdminConfig: (user?: ChatUserContext) =>
    chatFetch<ChatbotAdminConfig>('/admin/config', {}, user, true),

  updateAdminConfig: (updates: Partial<ChatbotAdminConfig>, user?: ChatUserContext) =>
    chatFetch<ChatbotAdminConfig>(
      '/admin/config',
      {
        method: 'PUT',
        body: JSON.stringify(updates)
      },
      user,
      true
    ),

  getAdminConversations: (
    filters: { search?: string; status?: string; unresolvedOnly?: boolean; humanOnly?: boolean },
    user?: ChatUserContext
  ) => {
    const qs = new URLSearchParams();
    if (filters.search) qs.set('search', filters.search);
    if (filters.status) qs.set('status', filters.status);
    if (filters.unresolvedOnly) qs.set('unresolvedOnly', 'true');
    if (filters.humanOnly) qs.set('humanOnly', 'true');
    const queryStr = qs.toString() ? `?${qs.toString()}` : '';
    return chatFetch<ChatbotConversation[]>(`/admin/conversations${queryStr}`, {}, user, true);
  },

  getAdminAnalytics: (user?: ChatUserContext) =>
    chatFetch<ChatbotAnalytics>('/admin/analytics', {}, user, true)
};
