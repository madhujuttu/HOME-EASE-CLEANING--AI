import { Router } from 'express';
import {
  getPublicConfig,
  createOrResumeSession,
  getSession,
  clearSession,
  postMessage,
  postCallback,
  postConnectCall,
  getAdminConfig,
  putAdminConfig,
  getAdminConversations,
  getAdminAnalytics
} from '../controllers/chatbotController.js';
import { authenticate, authorizeRoles } from '../middleware/auth.js';

const router = Router();

// Public & Authenticated Visitor Routes (session-isolated in controller/service)
router.get('/public-config', getPublicConfig);
router.post('/sessions', createOrResumeSession);
router.get('/sessions/:sessionId', getSession);
router.post('/sessions/:sessionId/clear', clearSession);
router.post('/message', postMessage);
router.post('/callback', postCallback);
router.post('/connect-call', postConnectCall);

// Admin & Manager Configuration, History & Analytics Routes
router.get('/admin/config', authenticate, authorizeRoles('admin', 'manager'), getAdminConfig);
router.put('/admin/config', authenticate, authorizeRoles('admin', 'manager'), putAdminConfig);
router.get('/admin/conversations', authenticate, authorizeRoles('admin', 'manager'), getAdminConversations);
router.get('/admin/analytics', authenticate, authorizeRoles('admin', 'manager'), getAdminAnalytics);

export default router;
