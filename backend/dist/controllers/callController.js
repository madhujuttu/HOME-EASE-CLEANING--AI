import { CallLog, CallConsent, FollowUp, Notification, Employee } from '../models/index.js';
import { isConnected } from '../config/db.js';
import { MemoryStore } from '../data/memoryStore.js';
import { emitFollowUpCreated, emitNotificationCreated } from '../sockets/socketHandler.js';
export const getCallLogs = async (req, res, next) => {
    try {
        const { type, status } = req.query;
        if (!isConnected) {
            let filtered = [...MemoryStore.calls];
            if (type && type !== 'all')
                filtered = filtered.filter(c => c.type === type);
            if (status && status !== 'all')
                filtered = filtered.filter(c => c.status === status);
            res.status(200).json({ success: true, count: filtered.length, callLogs: filtered });
            return;
        }
        const filter = {};
        if (type && type !== 'all')
            filter.type = type;
        if (status && status !== 'all')
            filter.status = status;
        const callLogs = await CallLog.find(filter).sort({ createdAt: -1 });
        res.status(200).json({ success: true, count: callLogs.length, callLogs });
    }
    catch (err) {
        next(err);
    }
};
export const createCallLog = async (req, res, next) => {
    try {
        const { customerName, phone, type, durationSeconds, transcript, summary, extractedRequirements, recommendedAction, detectedIntent, keyPoints, serviceEnquired, reminderScheduled, reminderSuggestion, sentiment, agentType, agentName } = req.body;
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
                status: 'completed',
                timestamp: new Date().toISOString().slice(0, 16).replace('T', ' '),
                agentType: agentType || 'ai_voice',
                agentName: agentName || 'Aria (AI Voice Assistant v4.2)',
                sentiment: sentiment || 'positive',
                consentGiven: true,
                transcript: transcript || [],
                summary: summary || 'Automated consultation session completed with caller.',
                detectedIntent: detectedIntent || 'general',
                keyPoints: resolvedKeyPoints,
                serviceEnquired: serviceEnquired || undefined,
                reminderScheduled: reminderScheduled || createdFollowUp?.scheduledDateTime || undefined,
                followUpId: createdFollowUp?.id,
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
            status: 'completed',
            timestamp: new Date().toISOString().slice(0, 16).replace('T', ' '),
            agentType: agentType || 'ai_voice',
            agentName: agentName || 'Aria (AI Voice Assistant v4.2)',
            sentiment: sentiment || 'positive',
            consentGiven: true,
            transcript: transcript || [],
            summary: summary || 'Automated consultation session completed with caller.',
            detectedIntent: detectedIntent || 'general',
            keyPoints: resolvedKeyPoints,
            serviceEnquired: serviceEnquired || undefined,
            reminderScheduled: reminderScheduled || createdFollowUp?.scheduledDateTime || undefined,
            followUpId: createdFollowUp ? String(createdFollowUp._id || createdFollowUp.id) : undefined,
            extractedRequirements: extractedRequirements || resolvedKeyPoints,
            recommendedAction: recommendedAction || 'Review captured key points and follow up with customer.'
        });
        // Record TCPA consent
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
