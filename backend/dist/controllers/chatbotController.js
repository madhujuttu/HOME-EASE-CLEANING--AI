import jwt from 'jsonwebtoken';
import { ChatbotService } from '../services/chatbotService.js';
/**
 * Resolves the current user ONLY if an explicit valid Bearer JWT or x-user-role header is supplied.
 * Unlike `authenticate`, anonymous visitors remain undefined so they are strictly isolated by visitorToken.
 */
function resolveOptionalChatUser(req) {
    const authHeader = req.headers.authorization;
    const roleHeader = req.headers['x-user-role']?.trim();
    const secret = process.env.JWT_SECRET || 'homeeaseguru_enterprise_jwt_super_secret_key_2026';
    if (authHeader && authHeader.startsWith('Bearer ')) {
        const token = authHeader.slice(7).trim();
        if (token) {
            try {
                const decoded = jwt.verify(token, secret);
                if (decoded && decoded.id && decoded.role) {
                    return {
                        id: String(decoded.id),
                        name: String(decoded.name || decoded.email || 'Authenticated User'),
                        role: String(decoded.role),
                        email: decoded.email ? String(decoded.email) : undefined
                    };
                }
            }
            catch {
                // Invalid or expired JWT falls through to check explicit header or stay anonymous
            }
        }
    }
    if (roleHeader && roleHeader !== 'visitor' && roleHeader !== 'anonymous') {
        const customUserId = req.headers['x-user-id']?.trim();
        const customUserName = req.headers['x-user-name']?.trim();
        const roleNames = {
            admin: 'Alexander Sterling',
            manager: 'Operations Manager',
            sales: 'Marcus Vance',
            support: 'Sophia Montgomery',
            accounts: 'Elena Rostova',
            customer: 'Registered Customer'
        };
        return {
            id: customUserId || `usr-${roleHeader}-1`,
            email: `${roleHeader}@homeeaseguru.com`,
            role: roleHeader,
            name: customUserName || roleNames[roleHeader] || `${roleHeader} User`
        };
    }
    return undefined;
}
function getVisitorToken(req, user) {
    const raw = req.body?.visitorToken ||
        req.query?.visitorToken ||
        req.headers['x-visitor-token'];
    if (raw && raw.trim()) {
        return raw.trim();
    }
    if (user) {
        return `usr-${user.id}`;
    }
    return '';
}
export const getPublicConfig = async (_req, res) => {
    try {
        const config = await ChatbotService.getPublicConfig();
        res.json({ success: true, data: config });
    }
    catch (err) {
        res.status(500).json({ success: false, message: err?.message || 'Failed to load chatbot config.' });
    }
};
export const createOrResumeSession = async (req, res) => {
    try {
        const user = resolveOptionalChatUser(req);
        const visitorToken = getVisitorToken(req, user);
        if (!visitorToken) {
            res.status(400).json({
                success: false,
                message: 'visitorToken is required for anonymous chat sessions.'
            });
            return;
        }
        const { sessionId, language } = req.body || {};
        const session = await ChatbotService.getOrCreateSession({
            sessionId,
            visitorToken,
            language,
            user
        });
        res.json({ success: true, data: session });
    }
    catch (err) {
        res.status(500).json({ success: false, message: err?.message || 'Failed to initialize chat session.' });
    }
};
export const getSession = async (req, res) => {
    try {
        const user = resolveOptionalChatUser(req);
        const visitorToken = getVisitorToken(req, user);
        const sessionId = String(req.params.sessionId || '');
        const result = await ChatbotService.getSessionById({
            sessionId,
            visitorToken,
            user
        });
        if (!result.allowed || !result.conversation) {
            res.status(403).json({
                success: false,
                message: 'Conversation not found or access denied.'
            });
            return;
        }
        res.json({ success: true, data: result.conversation });
    }
    catch (err) {
        res.status(500).json({ success: false, message: err?.message || 'Failed to retrieve chat session.' });
    }
};
export const clearSession = async (req, res) => {
    try {
        const user = resolveOptionalChatUser(req);
        const visitorToken = getVisitorToken(req, user);
        const sessionId = String(req.params.sessionId || '');
        const updated = await ChatbotService.clearSession({
            sessionId,
            visitorToken,
            user
        });
        if (!updated) {
            res.status(403).json({
                success: false,
                message: 'Conversation not found or access denied.'
            });
            return;
        }
        res.json({ success: true, data: updated });
    }
    catch (err) {
        res.status(500).json({ success: false, message: err?.message || 'Failed to clear chat session.' });
    }
};
export const postMessage = async (req, res) => {
    try {
        const user = resolveOptionalChatUser(req);
        const visitorToken = getVisitorToken(req, user);
        if (!visitorToken) {
            res.status(400).json({
                success: false,
                message: 'visitorToken is required to send chat messages.'
            });
            return;
        }
        const { sessionId, message, preferredLanguage } = req.body || {};
        if (!message || !String(message).trim()) {
            res.status(400).json({
                success: false,
                message: 'Message text cannot be empty.'
            });
            return;
        }
        const result = await ChatbotService.processUserMessage({
            sessionId,
            visitorToken,
            message: String(message),
            preferredLanguage,
            user
        });
        res.json({ success: true, data: result });
    }
    catch (err) {
        const msg = err?.message || 'Failed to process message.';
        const status = msg.toLowerCase().includes('disabled') ? 503 : 500;
        res.status(status).json({ success: false, message: msg });
    }
};
export const postCallback = async (req, res) => {
    try {
        const user = resolveOptionalChatUser(req);
        const visitorToken = getVisitorToken(req, user);
        const { sessionId, phone, customerName, preferredTime, department } = req.body || {};
        if (!sessionId || !phone || !String(phone).trim()) {
            res.status(400).json({
                success: false,
                message: 'sessionId and phone number are required to schedule a callback.'
            });
            return;
        }
        const result = await ChatbotService.requestHumanCallback({
            sessionId: String(sessionId),
            visitorToken,
            phone: String(phone),
            customerName: customerName ? String(customerName) : undefined,
            preferredTime: preferredTime ? String(preferredTime) : undefined,
            department,
            user
        });
        if (!result.success) {
            res.status(403).json(result);
            return;
        }
        res.json(result);
    }
    catch (err) {
        res.status(500).json({ success: false, message: err?.message || 'Failed to schedule callback.' });
    }
};
export const postConnectCall = async (req, res) => {
    try {
        const user = resolveOptionalChatUser(req);
        const visitorToken = getVisitorToken(req, user);
        const { sessionId, phone, customerName, department } = req.body || {};
        if (!sessionId) {
            res.status(400).json({
                success: false,
                message: 'sessionId is required to connect to an employee.'
            });
            return;
        }
        const result = await ChatbotService.connectToEmployeeViaAICalling({
            sessionId: String(sessionId),
            visitorToken,
            phone: phone ? String(phone) : undefined,
            customerName: customerName ? String(customerName) : undefined,
            department,
            user
        });
        if (!result.success) {
            res.status(403).json(result);
            return;
        }
        res.json(result);
    }
    catch (err) {
        res.status(500).json({ success: false, message: err?.message || 'Failed to connect call.' });
    }
};
export const getAdminConfig = async (_req, res) => {
    try {
        const config = await ChatbotService.getConfig();
        res.json({ success: true, data: config });
    }
    catch (err) {
        res.status(500).json({ success: false, message: err?.message || 'Failed to load admin chatbot config.' });
    }
};
export const putAdminConfig = async (req, res) => {
    try {
        const updated = await ChatbotService.updateConfig(req.body || {}, req.user?.name || req.user?.email);
        res.json({ success: true, data: updated });
    }
    catch (err) {
        res.status(500).json({ success: false, message: err?.message || 'Failed to update chatbot config.' });
    }
};
export const getAdminConversations = async (req, res) => {
    try {
        const conversations = await ChatbotService.getAdminConversations({
            search: req.query.search ? String(req.query.search) : undefined,
            status: req.query.status ? String(req.query.status) : undefined,
            unresolvedOnly: req.query.unresolvedOnly === 'true',
            humanOnly: req.query.humanOnly === 'true'
        });
        res.json({ success: true, data: conversations });
    }
    catch (err) {
        res.status(500).json({ success: false, message: err?.message || 'Failed to fetch chatbot history.' });
    }
};
export const getAdminAnalytics = async (_req, res) => {
    try {
        const analytics = await ChatbotService.getAdminAnalytics();
        res.json({ success: true, data: analytics });
    }
    catch (err) {
        res.status(500).json({ success: false, message: err?.message || 'Failed to load chatbot analytics.' });
    }
};
