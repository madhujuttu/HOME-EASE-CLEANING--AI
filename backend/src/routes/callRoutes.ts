import { Router } from 'express';
import {
  getCallLogs,
  createCallLog,
  getAICallingDashboard,
  startAICallSession,
  processAICallTurn,
  transferAICall,
  endAICallSession,
  getKnowledgeBase,
  updateKnowledgeBase,
  getEmployeeRouting,
  updateEmployeeRouting,
  getScheduledCalls,
  createScheduledCall,
  executeScheduledCall,
  cancelScheduledCall,
  getCampaigns,
  createCampaign,
  executeCampaign,
  getAICallingConfig,
  updateAICallingConfig,
  upsertOptOut,
  twilioIncomingWebhook,
  twilioGatherWebhook,
  twilioStatusWebhook,
  twilioRecordingWebhook
} from '../controllers/callController.js';
import { authenticate, authorizeRoles } from '../middleware/auth.js';
import { logAuditEvent } from '../middleware/rateLimiter.js';

const router = Router();

// Twilio Telephony Webhook Routes (called directly by Twilio servers)
router.post('/twilio/incoming', twilioIncomingWebhook);
router.post('/twilio/gather', twilioGatherWebhook);
router.post('/twilio/status', twilioStatusWebhook);
router.post('/twilio/recording', twilioRecordingWebhook);

// Role-Protected AI Calling Module Routes (Admin, Manager, Sales only)
router.use(authenticate);
router.use(authorizeRoles('admin', 'manager', 'sales'));

router.get('/', getCallLogs);
router.post('/', logAuditEvent('Log AI Voice Call', 'AI Telephony'), createCallLog);

router.get('/dashboard', getAICallingDashboard);

router.post('/sessions/start', logAuditEvent('Start AI Voice Call Session', 'AI Telephony'), startAICallSession);
router.post('/sessions/turn', processAICallTurn);
router.post('/sessions/transfer', logAuditEvent('Transfer AI Call to Employee', 'AI Telephony'), transferAICall);
router.post('/sessions/end', logAuditEvent('Complete AI Voice Call Session', 'AI Telephony'), endAICallSession);

router.get('/knowledge-base', getKnowledgeBase);
router.put('/knowledge-base', authorizeRoles('admin', 'manager'), logAuditEvent('Update AI Knowledge Base', 'AI Calling'), updateKnowledgeBase);

router.get('/routing', getEmployeeRouting);
router.put('/routing/:employeeId', logAuditEvent('Update Call Routing', 'AI Calling'), updateEmployeeRouting);

router.get('/scheduled', getScheduledCalls);
router.post('/scheduled', logAuditEvent('Schedule Outbound AI Call', 'AI Calling'), createScheduledCall);
router.post('/scheduled/:id/execute', logAuditEvent('Execute Scheduled AI Call', 'AI Calling'), executeScheduledCall);
router.patch('/scheduled/:id/cancel', logAuditEvent('Cancel Scheduled AI Call', 'AI Calling'), cancelScheduledCall);

router.get('/campaigns', getCampaigns);
router.post('/campaigns', authorizeRoles('admin', 'manager'), logAuditEvent('Create AI Call Campaign', 'AI Calling'), createCampaign);
router.post('/campaigns/:id/execute', authorizeRoles('admin', 'manager'), logAuditEvent('Execute AI Call Campaign', 'AI Calling'), executeCampaign);

router.get('/config', getAICallingConfig);
router.put('/config', authorizeRoles('admin', 'manager'), logAuditEvent('Update AI Calling Config', 'AI Calling'), updateAICallingConfig);

router.post('/opt-outs', logAuditEvent('Update Customer Calling Opt-Out', 'AI Calling'), upsertOptOut);

export default router;
