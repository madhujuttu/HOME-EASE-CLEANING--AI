import mongoose, { Schema } from 'mongoose';
const TranscriptLineSchema = new Schema({
    speaker: { type: String, required: true },
    text: { type: String, required: true },
    time: { type: String, required: true }
});
const CallLogSchema = new Schema({
    callRef: { type: String, required: true, unique: true, index: true },
    customerId: { type: String, index: true },
    type: { type: String, enum: ['inbound', 'outbound'], required: true, index: true },
    customerName: { type: String, required: true },
    phone: { type: String, required: true, index: true },
    durationSeconds: { type: Number, default: 0 },
    status: {
        type: String,
        enum: ['scheduled', 'initiated', 'ringing', 'connected', 'completed', 'failed', 'no_answer', 'missed', 'transferred'],
        default: 'completed',
        index: true
    },
    outcome: {
        type: String,
        enum: ['answered', 'transferred', 'callback_scheduled', 'missed', 'failed', 'completed', 'no_answer', 'voicemail'],
        default: 'answered',
        index: true
    },
    language: { type: String, default: 'en', index: true },
    timestamp: { type: String, required: true },
    agentType: { type: String, enum: ['ai_voice', 'human_sales'], default: 'ai_voice' },
    agentName: { type: String, required: true },
    sentiment: {
        type: String,
        enum: ['positive', 'neutral', 'hesitant', 'frustrated'],
        default: 'positive'
    },
    consentGiven: { type: Boolean, default: true },
    recordingEnabled: { type: Boolean, default: true },
    recordingUrl: { type: String },
    transcript: [TranscriptLineSchema],
    summary: { type: String },
    detectedIntent: {
        type: String,
        enum: ['service_enquiry', 'reminder', 'booking_status', 'mixed', 'general', 'pricing_enquiry', 'technical_issue', 'payment_enquiry', 'transfer_request', 'greeting'],
        default: 'general'
    },
    interestedInService: { type: Boolean, default: false },
    keyPoints: [{ type: String }],
    serviceEnquired: { type: String },
    reminderScheduled: { type: String },
    followUpId: { type: String },
    transferred: { type: Boolean, default: false, index: true },
    transferStatus: {
        type: String,
        enum: ['none', 'initiated', 'connected', 'no_answer_callback', 'failed'],
        default: 'none'
    },
    transferredToEmployeeId: { type: String },
    transferredToEmployeeName: { type: String },
    transferDepartment: { type: String, enum: ['sales', 'support', 'accounts', 'reception'] },
    transferSummary: { type: String },
    campaignId: { type: String, index: true },
    scheduledCallId: { type: String, index: true },
    conversationSessionId: { type: String, index: true },
    providerCallSid: { type: String, index: true },
    extractedRequirements: [{ type: String }],
    recommendedAction: { type: String },
    recordingSimulationUrl: { type: String },
    cost: { type: Number, default: 0.12 }
}, { timestamps: true });
export const CallLog = mongoose.model('CallLog', CallLogSchema);
const CallConsentSchema = new Schema({
    phoneNumber: { type: String, required: true, index: true },
    customerName: { type: String, required: true },
    consentType: { type: String, enum: ['tcpa_call', 'recording', 'marketing_sms'], required: true },
    consentGranted: { type: Boolean, default: true },
    ipAddress: { type: String },
    source: { type: String, default: 'IVR Speech Confirmation' },
    timestamp: { type: Date, default: Date.now }
}, { timestamps: true });
export const CallConsent = mongoose.model('CallConsent', CallConsentSchema);
const PaymentSchema = new Schema({
    paymentRef: { type: String, required: true, unique: true, index: true },
    invoiceNumber: { type: String, required: true, unique: true, index: true },
    customerName: { type: String, required: true },
    customerEmail: { type: String, required: true },
    amount: { type: Number, required: true, min: 0 },
    method: {
        type: String,
        enum: ['Credit Card', 'UPI', 'Net Banking', 'Cash on Service', 'Stripe'],
        default: 'Credit Card'
    },
    status: {
        type: String,
        enum: ['completed', 'pending', 'refunded', 'failed'],
        default: 'completed',
        index: true
    },
    date: { type: String, required: true },
    serviceName: { type: String, required: true },
    providerPayout: { type: Number, default: 0 },
    receiptNumber: { type: String, required: true },
    refundReason: { type: String }
}, { timestamps: true });
export const Payment = mongoose.model('Payment', PaymentSchema);
const AIKnowledgeBaseSchema = new Schema({
    key: { type: String, required: true, unique: true, default: 'default' },
    companyName: { type: String, required: true },
    registeredPhone: { type: String, required: true },
    tagline: { type: String, default: '' },
    address: { type: String, default: '' },
    contactEmail: { type: String, default: '' },
    website: { type: String, default: '' },
    businessTimings: { type: String, default: 'Monday - Sunday, 8:00 AM - 8:00 PM IST' },
    emergencyHours: { type: String, default: '24/7 Emergency Support Available' },
    policies: {
        cancellation: { type: String, default: '' },
        refund: { type: String, default: '' },
        warranty: { type: String, default: '' },
        safetyAndChemicals: { type: String, default: '' },
        paymentTerms: { type: String, default: '' }
    },
    services: [
        {
            id: String,
            name: String,
            category: String,
            description: String,
            price: { type: Number, default: null },
            pricingCondition: String,
            duration: String,
            available: { type: Boolean, default: true }
        }
    ],
    faqs: [
        {
            id: String,
            question: String,
            answer: String,
            category: String
        }
    ],
    departments: [
        {
            department: { type: String, enum: ['sales', 'support', 'accounts', 'reception'] },
            description: String,
            contactEmail: String,
            escalationNote: String
        }
    ],
    updatedBy: { type: String }
}, { timestamps: true });
export const AIKnowledgeBase = mongoose.model('AIKnowledgeBase', AIKnowledgeBaseSchema);
const AICallingConfigSchema = new Schema({
    key: { type: String, required: true, unique: true, default: 'default' },
    agentName: { type: String, default: 'Aria' },
    voicePersona: { type: String, default: 'Aria (Empathetic & Polished Concierge)' },
    defaultLanguage: { type: String, default: 'en' },
    supportedLanguages: { type: [String], default: ['en', 'hi', 'te', 'ta', 'kn', 'ml'] },
    aiDisclosureEnabled: { type: Boolean, default: true },
    aiDisclosureText: { type: String, default: 'Hello, I am Aria, an automated AI voice assistant calling for HomeEase Guru.' },
    recordingEnabled: { type: Boolean, default: true },
    recordingDisclosureText: { type: String, default: 'This call may be recorded for quality and training purposes.' },
    confidenceThreshold: { type: Number, default: 75 },
    fallbackBehavior: { type: String, enum: ['transfer', 'callback'], default: 'transfer' },
    permittedCallingStartHour: { type: Number, default: 9 },
    permittedCallingEndHour: { type: Number, default: 21 },
    respectOptOuts: { type: Boolean, default: true },
    timezone: { type: String, default: 'Asia/Kolkata' },
    speechRate: { type: Number, default: 1.0 },
    updatedBy: { type: String }
}, { timestamps: true });
export const AICallingConfig = mongoose.model('AICallingConfig', AICallingConfigSchema);
const AIEmployeeRoutingSchema = new Schema({
    employeeId: { type: String, required: true, unique: true, index: true },
    employeeName: { type: String, required: true },
    department: { type: String, enum: ['sales', 'support', 'accounts', 'reception'], default: 'sales', index: true },
    phoneNumber: { type: String, required: true },
    extension: { type: String, default: '101' },
    availability: { type: String, enum: ['available', 'busy', 'offline', 'on_call'], default: 'available', index: true },
    languages: { type: [String], default: ['en', 'hi'] },
    priority: { type: Number, default: 1 },
    acceptTransfers: { type: Boolean, default: true }
}, { timestamps: true });
export const AIEmployeeRouting = mongoose.model('AIEmployeeRouting', AIEmployeeRoutingSchema);
const AIScheduledCallSchema = new Schema({
    scheduleRef: { type: String, required: true, unique: true, index: true },
    dedupeKey: { type: String, required: true, unique: true, index: true },
    customerId: { type: String, index: true },
    customerName: { type: String, required: true },
    phone: { type: String, required: true, index: true },
    purpose: { type: String, required: true },
    callMode: { type: String, enum: ['interactive_ai', 'greeting_only'], default: 'interactive_ai' },
    scheduledDate: { type: String, required: true, index: true },
    scheduledTime: { type: String, required: true },
    language: { type: String, default: 'en' },
    aiInstructions: { type: String, default: '' },
    maxRetries: { type: Number, default: 2 },
    retryCount: { type: Number, default: 0 },
    retryDelayMinutes: { type: Number, default: 30 },
    status: {
        type: String,
        enum: ['scheduled', 'in_progress', 'completed', 'failed', 'cancelled', 'skipped_opt_out'],
        default: 'scheduled',
        index: true
    },
    campaignId: { type: String, index: true },
    lastCallLogId: { type: String },
    lastError: { type: String },
    executedAt: { type: Date },
    createdBy: { type: String }
}, { timestamps: true });
export const AIScheduledCall = mongoose.model('AIScheduledCall', AIScheduledCallSchema);
const AICampaignSchema = new Schema({
    campaignRef: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    purpose: {
        type: String,
        enum: [
            'festival_greeting',
            'birthday_greeting',
            'anniversary_greeting',
            'appointment_reminder',
            'payment_reminder',
            'renewal_reminder',
            'follow_up',
            'service_enquiry_followup',
            'promotional'
        ],
        default: 'follow_up'
    },
    callMode: { type: String, enum: ['interactive_ai', 'greeting_only'], default: 'interactive_ai' },
    scheduledDate: { type: String, required: true },
    scheduledTime: { type: String, required: true },
    language: { type: String, default: 'en' },
    aiInstructions: { type: String, default: '' },
    maxRetries: { type: Number, default: 2 },
    retryDelayMinutes: { type: Number, default: 30 },
    status: {
        type: String,
        enum: ['draft', 'scheduled', 'running', 'completed', 'paused', 'cancelled'],
        default: 'scheduled',
        index: true
    },
    recipients: [
        {
            customerId: String,
            name: String,
            phone: String,
            status: { type: String, enum: ['pending', 'called', 'failed', 'skipped_opt_out'], default: 'pending' },
            callLogId: String
        }
    ],
    executionLockKey: { type: String },
    executedAt: { type: Date },
    createdBy: { type: String }
}, { timestamps: true });
export const AICampaign = mongoose.model('AICampaign', AICampaignSchema);
const AICallingOptOutSchema = new Schema({
    phone: { type: String, required: true, unique: true, index: true },
    customerName: { type: String, default: 'Customer' },
    reason: { type: String, default: 'Customer requested Do-Not-Call preference' },
    active: { type: Boolean, default: true, index: true },
    optedOutAt: { type: Date, default: Date.now },
    updatedBy: { type: String }
}, { timestamps: true });
export const AICallingOptOut = mongoose.model('AICallingOptOut', AICallingOptOutSchema);
