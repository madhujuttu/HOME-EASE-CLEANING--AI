import { CallLog, CallConsent, FollowUp, Notification, Employee } from '../models/index.js';
import { isConnected } from '../config/db.js';
import { MemoryStore } from '../data/memoryStore.js';
import { emitFollowUpCreated, emitNotificationCreated } from '../sockets/socketHandler.js';
import { AICallingService } from '../services/aiCallingService.js';
import { TelephonyService } from '../services/telephonyService.js';
export const getCallLogs = async (req, res, next) => {
    try {
        const { type, status, language, outcome, transferred, search } = req.query;
        let items = [];
        if (!isConnected) {
            items = [...MemoryStore.calls];
        }
        else {
            const filter = {};
            if (type && type !== 'all')
                filter.type = type;
            if (status && status !== 'all')
                filter.status = status;
            if (language && language !== 'all')
                filter.language = language;
            if (outcome && outcome !== 'all')
                filter.outcome = outcome;
            if (transferred === 'true')
                filter.transferred = true;
            items = await CallLog.find(filter).sort({ createdAt: -1 }).lean();
        }
        let filtered = items.map(c => ({
            ...c,
            id: String(c.id || c.callRef || c._id)
        }));
        if (!isConnected) {
            if (type && type !== 'all')
                filtered = filtered.filter(c => c.type === type);
            if (status && status !== 'all')
                filtered = filtered.filter(c => c.status === status);
            if (language && language !== 'all')
                filtered = filtered.filter(c => (c.language || 'en') === language);
            if (outcome && outcome !== 'all')
                filtered = filtered.filter(c => (c.outcome || 'answered') === outcome);
            if (transferred === 'true')
                filtered = filtered.filter(c => Boolean(c.transferred));
        }
        if (search && String(search).trim()) {
            const q = String(search).toLowerCase().trim();
            filtered = filtered.filter(c => c.customerName?.toLowerCase().includes(q) ||
                c.phone?.toLowerCase().includes(q) ||
                c.summary?.toLowerCase().includes(q) ||
                c.serviceEnquired?.toLowerCase().includes(q) ||
                c.transferredToEmployeeName?.toLowerCase().includes(q));
        }
        res.status(200).json({ success: true, count: filtered.length, callLogs: filtered });
    }
    catch (err) {
        next(err);
    }
};
export const createCallLog = async (req, res, next) => {
    try {
        const { customerName, phone, type, durationSeconds, transcript, summary, extractedRequirements, recommendedAction, detectedIntent, keyPoints, serviceEnquired, reminderScheduled, reminderSuggestion, sentiment, agentType, agentName, language, outcome, interestedInService, transferred, transferStatus, transferredToEmployeeId, transferredToEmployeeName, transferDepartment, transferSummary, recordingEnabled, recordingUrl } = req.body;
        const callRef = `call-${Math.floor(1000 + Math.random() * 9000)}`;
        const resolvedName = customerName || 'Valued Customer';
        const resolvedPhone = phone || '+1 (555) 000-0000';
        const resolvedKeyPoints = Array.isArray(keyPoints) && keyPoints.length > 0
            ? keyPoints
            : Array.isArray(extractedRequirements)
                ? extractedRequirements
                : ['Customer inquiry recorded'];
        let createdFollowUp = null;
        if (!isConnected) {
            if (reminderSuggestion?.scheduledDateTime) {
                const fuId = `flw-${Date.now()}`;
                createdFollowUp = {
                    id: fuId,
                    customerName: resolvedName,
                    customerPhone: resolvedPhone,
                    employeeId: 'emp-1',
                    employeeName: 'Marcus Vance',
                    type: reminderSuggestion.type || 'call',
                    scheduledDateTime: reminderSuggestion.scheduledDateTime,
                    status: 'pending',
                    priority: reminderSuggestion.priority || 'high',
                    purpose: reminderSuggestion.purpose || 'AI Voice Captured Reminder',
                    notes: `Auto-saved from AI Voice Assistant (${callRef}). Key points: ${resolvedKeyPoints.join(' | ')}`
                };
                MemoryStore.followUps.unshift(createdFollowUp);
                emitFollowUpCreated(createdFollowUp);
            }
            const newCall = {
                id: callRef,
                type: type || 'outbound',
                customerName: resolvedName,
                phone: resolvedPhone,
                durationSeconds: durationSeconds || 120,
                status: transferred ? 'transferred' : 'completed',
                outcome: outcome || (transferred ? 'transferred' : 'answered'),
                language: language || 'en',
                timestamp: new Date().toISOString().slice(0, 16).replace('T', ' '),
                agentType: agentType || 'ai_voice',
                agentName: agentName || 'Aria (AI Voice Assistant)',
                sentiment: sentiment || 'positive',
                consentGiven: true,
                recordingEnabled: recordingEnabled !== false,
                recordingUrl: recordingUrl || `transcript-audio://${callRef}`,
                transcript: transcript || [],
                summary: summary || 'Automated consultation session completed with caller.',
                detectedIntent: detectedIntent || 'general',
                interestedInService: Boolean(interestedInService || serviceEnquired),
                keyPoints: resolvedKeyPoints,
                serviceEnquired: serviceEnquired || undefined,
                reminderScheduled: reminderScheduled || createdFollowUp?.scheduledDateTime || undefined,
                followUpId: createdFollowUp?.id,
                transferred: Boolean(transferred),
                transferStatus: transferStatus || (transferred ? 'connected' : 'none'),
                transferredToEmployeeId,
                transferredToEmployeeName,
                transferDepartment,
                transferSummary,
                extractedRequirements: extractedRequirements || resolvedKeyPoints,
                recommendedAction: recommendedAction || 'Review captured key points and follow up with customer.'
            };
            MemoryStore.calls.unshift(newCall);
            res.status(201).json({
                success: true,
                message: 'Call log & key points stored.',
                callLog: newCall,
                followUp: createdFollowUp
            });
            return;
        }
        if (reminderSuggestion?.scheduledDateTime) {
            const emp = await Employee.findOne({ employeeId: 'emp-1' }) || await Employee.findOne();
            const empId = emp ? String(emp.employeeId || emp._id) : 'emp-1';
            const empName = emp?.name || 'Marcus Vance';
            createdFollowUp = await FollowUp.create({
                customerName: resolvedName,
                customerPhone: resolvedPhone,
                employeeId: empId,
                employeeName: empName,
                type: reminderSuggestion.type || 'call',
                scheduledDateTime: reminderSuggestion.scheduledDateTime,
                status: 'pending',
                priority: reminderSuggestion.priority || 'high',
                purpose: reminderSuggestion.purpose || 'AI Voice Captured Reminder',
                notes: `Auto-saved from AI Voice Assistant (${callRef}). Key points: ${resolvedKeyPoints.join(' | ')}`,
                createdByName: 'Aria (AI Voice Assistant)'
            });
            emitFollowUpCreated(createdFollowUp);
            const notif = await Notification.create({
                title: 'AI Voice Reminder Captured',
                message: `Aria captured a reminder for ${resolvedName} at ${reminderSuggestion.scheduledDateTime}: ${reminderSuggestion.purpose}`,
                type: 'followup',
                scheduledTime: reminderSuggestion.scheduledDateTime,
                timestamp: reminderSuggestion.scheduledDateTime,
                read: false,
                recipientRole: 'admin',
                relatedEntityId: createdFollowUp._id,
                relatedEntityType: 'followup',
                link: '/admin/ai-calling'
            });
            emitNotificationCreated(notif);
        }
        const callLog = await CallLog.create({
            callRef,
            type: type || 'outbound',
            customerName: resolvedName,
            phone: resolvedPhone,
            durationSeconds: durationSeconds || 120,
            status: transferred ? 'transferred' : 'completed',
            outcome: outcome || (transferred ? 'transferred' : 'answered'),
            language: language || 'en',
            timestamp: new Date().toISOString().slice(0, 16).replace('T', ' '),
            agentType: agentType || 'ai_voice',
            agentName: agentName || 'Aria (AI Voice Assistant)',
            sentiment: sentiment || 'positive',
            consentGiven: true,
            recordingEnabled: recordingEnabled !== false,
            recordingUrl: recordingUrl || `transcript-audio://${callRef}`,
            transcript: transcript || [],
            summary: summary || 'Automated consultation session completed with caller.',
            detectedIntent: detectedIntent || 'general',
            interestedInService: Boolean(interestedInService || serviceEnquired),
            keyPoints: resolvedKeyPoints,
            serviceEnquired: serviceEnquired || undefined,
            reminderScheduled: reminderScheduled || createdFollowUp?.scheduledDateTime || undefined,
            followUpId: createdFollowUp ? String(createdFollowUp._id || createdFollowUp.id) : undefined,
            transferred: Boolean(transferred),
            transferStatus: transferStatus || (transferred ? 'connected' : 'none'),
            transferredToEmployeeId,
            transferredToEmployeeName,
            transferDepartment,
            transferSummary,
            extractedRequirements: extractedRequirements || resolvedKeyPoints,
            recommendedAction: recommendedAction || 'Review captured key points and follow up with customer.'
        });
        await CallConsent.create({
            phoneNumber: resolvedPhone,
            customerName: resolvedName,
            consentType: 'recording',
            consentGranted: true,
            source: 'AI Voice Automated Consent Dialogue'
        });
        res.status(201).json({
            success: true,
            message: 'Call log & key points stored.',
            callLog,
            followUp: createdFollowUp
        });
    }
    catch (err) {
        next(err);
    }
};
// -----------------------------------------------------------------------------
// AI CALLING MODULE — DASHBOARD & ANALYTICS
// -----------------------------------------------------------------------------
export const getAICallingDashboard = async (_req, res, next) => {
    try {
        const data = await AICallingService.getDashboardAndAnalytics();
        res.status(200).json({ success: true, ...data });
    }
    catch (err) {
        next(err);
    }
};
// -----------------------------------------------------------------------------
// AI CALLING MODULE — ACTIVE VOICE SESSIONS & TRANSFER
// -----------------------------------------------------------------------------
export const startAICallSession = async (req, res, next) => {
    try {
        const result = await AICallingService.startCallSession(req.body || {});
        res.status(200).json({ success: true, ...result });
    }
    catch (err) {
        next(err);
    }
};
export const processAICallTurn = async (req, res, next) => {
    try {
        const { query } = req.body;
        if (!query || !String(query).trim()) {
            res.status(400).json({ success: false, message: 'Spoken query or text is required.' });
            return;
        }
        const result = await AICallingService.processConversationTurn(req.body);
        res.status(200).json({ success: true, ...result });
    }
    catch (err) {
        next(err);
    }
};
export const transferAICall = async (req, res, next) => {
    try {
        const result = await AICallingService.transferActiveCall({
            sessionId: req.body.sessionId,
            department: req.body.department || 'reception',
            employeeId: req.body.employeeId,
            reason: req.body.reason,
            simulateNoAnswer: Boolean(req.body.simulateNoAnswer)
        });
        res.status(200).json({ success: true, ...result });
    }
    catch (err) {
        next(err);
    }
};
export const endAICallSession = async (req, res, next) => {
    try {
        const callLog = await AICallingService.finalizeCallSession(req.body || {});
        res.status(201).json({ success: true, callLog });
    }
    catch (err) {
        next(err);
    }
};
// -----------------------------------------------------------------------------
// AI CALLING MODULE — KNOWLEDGE BASE
// -----------------------------------------------------------------------------
export const getKnowledgeBase = async (_req, res, next) => {
    try {
        const knowledgeBase = await AICallingService.getKnowledgeBase();
        res.status(200).json({ success: true, knowledgeBase });
    }
    catch (err) {
        next(err);
    }
};
export const updateKnowledgeBase = async (req, res, next) => {
    try {
        const knowledgeBase = await AICallingService.updateKnowledgeBase(req.body, req.user?.name);
        res.status(200).json({ success: true, message: 'Knowledge base updated.', knowledgeBase });
    }
    catch (err) {
        next(err);
    }
};
// -----------------------------------------------------------------------------
// AI CALLING MODULE — EMPLOYEES & CALL ROUTING
// -----------------------------------------------------------------------------
export const getEmployeeRouting = async (_req, res, next) => {
    try {
        const routings = await AICallingService.getEmployeeRoutings();
        res.status(200).json({ success: true, routings });
    }
    catch (err) {
        next(err);
    }
};
export const updateEmployeeRouting = async (req, res, next) => {
    try {
        const { employeeId } = req.params;
        const routing = await AICallingService.upsertEmployeeRouting({ ...req.body, employeeId });
        res.status(200).json({ success: true, message: 'Employee routing updated.', routing });
    }
    catch (err) {
        next(err);
    }
};
// -----------------------------------------------------------------------------
// AI CALLING MODULE — CALL SCHEDULER
// -----------------------------------------------------------------------------
export const getScheduledCalls = async (_req, res, next) => {
    try {
        const scheduledCalls = await AICallingService.getScheduledCalls();
        res.status(200).json({ success: true, scheduledCalls });
    }
    catch (err) {
        next(err);
    }
};
export const createScheduledCall = async (req, res, next) => {
    try {
        const { customerName, phone, purpose, scheduledDate, scheduledTime } = req.body;
        if (!customerName || !phone || !purpose || !scheduledDate || !scheduledTime) {
            res.status(400).json({ success: false, message: 'Customer name, phone, purpose, date, and time are required.' });
            return;
        }
        const result = await AICallingService.scheduleIndividualCall({
            ...req.body,
            createdBy: req.user?.name
        });
        if (!result.success) {
            res.status(409).json(result);
            return;
        }
        res.status(201).json(result);
    }
    catch (err) {
        next(err);
    }
};
export const executeScheduledCall = async (req, res, next) => {
    try {
        const { id } = req.params;
        const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'https';
        const host = req.headers.host || 'localhost:5000';
        const webhookBaseUrl = `${protocol}://${host}`;
        const result = await AICallingService.executeScheduledCall(id, {
            ignoreHoursCheck: Boolean(req.body?.ignoreHoursCheck),
            webhookBaseUrl
        });
        res.status(result.success ? 200 : 400).json(result);
    }
    catch (err) {
        next(err);
    }
};
export const cancelScheduledCall = async (req, res, next) => {
    try {
        const ok = await AICallingService.cancelScheduledCall(req.params.id);
        if (!ok) {
            res.status(404).json({ success: false, message: 'Scheduled call not found.' });
            return;
        }
        res.status(200).json({ success: true, message: 'Scheduled call cancelled.' });
    }
    catch (err) {
        next(err);
    }
};
// -----------------------------------------------------------------------------
// AI CALLING MODULE — CAMPAIGN MANAGEMENT
// -----------------------------------------------------------------------------
export const getCampaigns = async (_req, res, next) => {
    try {
        const campaigns = await AICallingService.getCampaigns();
        res.status(200).json({ success: true, campaigns });
    }
    catch (err) {
        next(err);
    }
};
export const createCampaign = async (req, res, next) => {
    try {
        const { name, purpose, scheduledDate, scheduledTime, recipients } = req.body;
        if (!name || !purpose || !scheduledDate || !scheduledTime || !Array.isArray(recipients) || recipients.length === 0) {
            res.status(400).json({ success: false, message: 'Campaign name, purpose, date, time, and at least one customer are required.' });
            return;
        }
        const result = await AICallingService.createCampaign({
            ...req.body,
            createdBy: req.user?.name
        });
        if (!result.success) {
            res.status(409).json(result);
            return;
        }
        res.status(201).json(result);
    }
    catch (err) {
        next(err);
    }
};
export const executeCampaign = async (req, res, next) => {
    try {
        const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'https';
        const host = req.headers.host || 'localhost:5000';
        const result = await AICallingService.executeCampaign(req.params.id, {
            ignoreHoursCheck: Boolean(req.body?.ignoreHoursCheck),
            webhookBaseUrl: `${protocol}://${host}`
        });
        res.status(result.success ? 200 : 400).json(result);
    }
    catch (err) {
        next(err);
    }
};
// -----------------------------------------------------------------------------
// AI CALLING MODULE — CONFIG & COMPLIANCE (OPT-OUTS)
// -----------------------------------------------------------------------------
export const getAICallingConfig = async (_req, res, next) => {
    try {
        const [config, optOuts] = await Promise.all([
            AICallingService.getConfig(),
            AICallingService.getOptOuts()
        ]);
        res.status(200).json({
            success: true,
            config,
            optOuts,
            providerStatus: TelephonyService.getProviderReadiness()
        });
    }
    catch (err) {
        next(err);
    }
};
export const updateAICallingConfig = async (req, res, next) => {
    try {
        const config = await AICallingService.updateConfig(req.body, req.user?.name);
        res.status(200).json({ success: true, message: 'AI Calling configuration saved.', config });
    }
    catch (err) {
        next(err);
    }
};
export const upsertOptOut = async (req, res, next) => {
    try {
        const { phone } = req.body;
        if (!phone) {
            res.status(400).json({ success: false, message: 'Phone number is required.' });
            return;
        }
        const optOut = await AICallingService.upsertOptOut({ ...req.body, updatedBy: req.user?.name });
        res.status(200).json({ success: true, optOut });
    }
    catch (err) {
        next(err);
    }
};
// -----------------------------------------------------------------------------
// TWILIO TELEPHONY WEBHOOKS (Inbound, Speech Gather, Recording & Status)
// -----------------------------------------------------------------------------
export const twilioIncomingWebhook = async (req, res) => {
    const fromPhone = String(req.body?.From || req.query?.From || '+91 98450 00000');
    const direction = req.query?.direction === 'outbound' ? 'outbound' : 'inbound';
    const sessionIdParam = req.query?.sessionId ? String(req.query.sessionId) : undefined;
    const config = await AICallingService.getConfig();
    const started = await AICallingService.startCallSession({
        direction,
        phone: fromPhone,
        language: config.defaultLanguage
    });
    const sessionId = sessionIdParam || started.session.sessionId;
    const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'https';
    const host = req.headers.host || 'localhost:5000';
    const baseUrl = `${protocol}://${host}`;
    const twiml = TelephonyService.buildGatherTwiML({
        sayText: started.openingMessage,
        languageCode: started.session.language,
        gatherActionUrl: `${baseUrl}/api/v1/calls/twilio/gather?sessionId=${encodeURIComponent(sessionId)}`,
        recordCall: config.recordingEnabled,
        recordingCallbackUrl: `${baseUrl}/api/v1/calls/twilio/recording?sessionId=${encodeURIComponent(sessionId)}`
    });
    res.type('text/xml').status(200).send(twiml);
};
export const twilioGatherWebhook = async (req, res) => {
    const sessionId = req.query?.sessionId ? String(req.query.sessionId) : undefined;
    const speechResult = String(req.body?.SpeechResult || req.body?.TranscriptionText || '').trim();
    const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'https';
    const host = req.headers.host || 'localhost:5000';
    const baseUrl = `${protocol}://${host}`;
    if (!speechResult) {
        const twiml = TelephonyService.buildSayAndHangupTwiML('Thank you for calling HomeEase Guru. Goodbye.', 'en');
        res.type('text/xml').status(200).send(twiml);
        return;
    }
    const turn = await AICallingService.processConversationTurn({
        sessionId,
        query: speechResult,
        phone: req.body?.From
    });
    if (turn.transferResult?.initiated && turn.transferResult.status === 'connected') {
        const routings = await AICallingService.getEmployeeRoutings();
        const emp = routings.find(r => r.employeeName === turn.transferResult?.employeeName);
        if (emp?.phoneNumber) {
            const twiml = TelephonyService.buildTransferTwiML({
                announcementText: turn.answer,
                employeePhone: emp.phoneNumber,
                languageCode: turn.language,
                statusCallbackUrl: `${baseUrl}/api/v1/calls/twilio/status?sessionId=${encodeURIComponent(turn.sessionId)}`,
                recordCall: true
            });
            res.type('text/xml').status(200).send(twiml);
            return;
        }
    }
    const config = await AICallingService.getConfig();
    const twiml = TelephonyService.buildGatherTwiML({
        sayText: turn.answer,
        languageCode: turn.language,
        gatherActionUrl: `${baseUrl}/api/v1/calls/twilio/gather?sessionId=${encodeURIComponent(turn.sessionId)}`,
        recordCall: config.recordingEnabled,
        recordingCallbackUrl: `${baseUrl}/api/v1/calls/twilio/recording?sessionId=${encodeURIComponent(turn.sessionId)}`
    });
    res.type('text/xml').status(200).send(twiml);
};
export const twilioStatusWebhook = async (req, res) => {
    const sessionId = req.query?.sessionId ? String(req.query.sessionId) : undefined;
    const callStatus = String(req.body?.CallStatus || 'completed').toLowerCase();
    const duration = Number(req.body?.CallDuration || 0);
    if (['completed', 'busy', 'no-answer', 'failed', 'canceled'].includes(callStatus)) {
        await AICallingService.finalizeCallSession({
            sessionId,
            durationSeconds: duration || undefined,
            outcome: callStatus === 'completed'
                ? 'answered'
                : callStatus === 'no-answer' || callStatus === 'busy'
                    ? 'no_answer'
                    : 'failed',
            status: callStatus === 'completed' ? 'completed' : 'no_answer'
        }).catch(() => { });
    }
    res.status(200).json({ received: true });
};
export const twilioRecordingWebhook = async (req, res) => {
    const sessionId = req.query?.sessionId ? String(req.query.sessionId) : undefined;
    const recordingUrl = req.body?.RecordingUrl ? String(req.body.RecordingUrl) : undefined;
    if (isConnected && sessionId && recordingUrl) {
        await CallLog.findOneAndUpdate({ conversationSessionId: sessionId }, { $set: { recordingUrl } }).catch(() => { });
    }
    res.status(200).json({ received: true });
};
