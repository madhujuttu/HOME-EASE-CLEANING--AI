import mongoose, { Schema, Document } from 'mongoose';

export interface IChatbotMessage {
  id: string;
  sender: 'user' | 'bot' | 'system';
  text: string;
  timestamp: string;
  intent?: string;
  confidence?: number;
  unresolved?: boolean;
  language?: string;
  humanSupportOptions?: {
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
  };
}

export interface IChatbotConfig extends Document {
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
  createdAt: Date;
  updatedAt: Date;
}

const ChatbotConfigSchema = new Schema<IChatbotConfig>(
  {
    key: { type: String, required: true, unique: true, default: 'default' },
    enabled: { type: Boolean, default: true },
    botName: { type: String, default: 'Aria — HomeEase AI Support' },
    avatarUrl: { type: String, default: '/logo.png' },
    welcomeMessage: {
      type: String,
      default: 'Hello! Welcome to HomeEase Guru. Ask me about services, verified pricing, timings, bookings, or connect with our team.'
    },
    isAvailable: { type: Boolean, default: true },
    availabilityMessage: { type: String, default: 'Online • Instant AI Assistance' },
    defaultLanguage: { type: String, default: 'en' },
    supportedLanguages: { type: [String], default: ['en', 'hi', 'te', 'ta', 'kn', 'ml'] },
    suggestedQuestions: {
      type: [String],
      default: [
        'What is the price of Sofa Cleaning?',
        'What are your business timings?',
        'Are your cleaning chemicals safe for pets?',
        'How do I book a service or speak to an employee?'
      ]
    },
    faqs: [
      {
        id: String,
        question: String,
        answer: String,
        category: String
      }
    ],
    knowledgeSources: {
      servicesCatalog: { type: Boolean, default: true },
      aiCallingKnowledgeBase: { type: Boolean, default: true },
      employeesAndDepartments: { type: Boolean, default: true },
      policiesAndTimings: { type: Boolean, default: true },
      customNotes: { type: String, default: '' }
    },
    humanSupportRouting: {
      enabled: { type: Boolean, default: true },
      defaultDepartment: { type: String, enum: ['sales', 'support', 'accounts', 'reception'], default: 'reception' },
      enableCallback: { type: Boolean, default: true },
      enableAiCallingConnect: { type: Boolean, default: true }
    },
    updatedBy: { type: String }
  },
  { timestamps: true }
);

export const ChatbotConfig = mongoose.model<IChatbotConfig>('ChatbotConfig', ChatbotConfigSchema);

export interface IChatbotConversation extends Document {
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
  messages: IChatbotMessage[];
  createdAt: Date;
  updatedAt: Date;
}

const ChatbotMessageSchema = new Schema<IChatbotMessage>(
  {
    id: { type: String, required: true },
    sender: { type: String, enum: ['user', 'bot', 'system'], required: true },
    text: { type: String, required: true },
    timestamp: { type: String, required: true },
    intent: { type: String },
    confidence: { type: Number },
    unresolved: { type: Boolean, default: false },
    language: { type: String },
    humanSupportOptions: { type: Schema.Types.Mixed }
  },
  { _id: false }
);

const ChatbotConversationSchema = new Schema<IChatbotConversation>(
  {
    sessionId: { type: String, required: true, unique: true, index: true },
    visitorToken: { type: String, required: true, index: true },
    userId: { type: String, index: true },
    userName: { type: String, default: 'Website Visitor' },
    userRole: { type: String, default: 'visitor' },
    userEmail: { type: String },
    userPhone: { type: String },
    isAnonymous: { type: Boolean, default: true },
    language: { type: String, default: 'en' },
    status: {
      type: String,
      enum: ['active', 'human_requested', 'callback_scheduled', 'resolved'],
      default: 'active',
      index: true
    },
    lastServiceTopic: { type: String },
    lastDepartment: { type: String },
    detectedIntents: { type: [String], default: [] },
    popularQuestions: { type: [String], default: [] },
    unresolvedQueries: { type: [String], default: [] },
    humanSupportRequested: { type: Boolean, default: false, index: true },
    routedDepartment: { type: String, enum: ['sales', 'support', 'accounts', 'reception'] },
    routedEmployeeId: { type: String },
    routedEmployeeName: { type: String },
    callbackScheduled: { type: Boolean, default: false },
    callbackDetails: { type: Schema.Types.Mixed },
    contextSummary: { type: String },
    messages: { type: [ChatbotMessageSchema], default: [] }
  },
  { timestamps: true }
);

export const ChatbotConversation = mongoose.model<IChatbotConversation>('ChatbotConversation', ChatbotConversationSchema);
