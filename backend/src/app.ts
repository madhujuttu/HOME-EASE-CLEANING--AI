import express, { Express, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import dotenv from 'dotenv';
import path from 'path';
import os from 'os';
import apiRouter from './routes/index.js';
import { errorHandler } from './middleware/errorHandler.js';
import { apiRateLimiter } from './middleware/rateLimiter.js';
import { isConnected } from './config/db.js';
import { ensureDatabaseReady } from './config/seed.js';

dotenv.config();

export const app: Express = express();

// Trust Vercel / reverse-proxy headers for express-rate-limit and client IP resolution
app.set('trust proxy', 1);

// Security Middlewares with Cross-Origin Resource Policy for serving uploaded images
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' }
}));

app.use(cors({
  origin: process.env.FRONTEND_URL || '*',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS']
}));

// Body Parsing & Logging
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(morgan('dev'));

// Static files for uploaded service images (serverless-safe fallback to /tmp)
const uploadsStaticDir = process.env.VERCEL
  ? path.join(os.tmpdir(), 'uploads')
  : path.join(process.cwd(), 'uploads');
app.use('/uploads', express.static(uploadsStaticDir));

// Ensure MongoDB connection & seed runs on serverless cold start
app.use(async (_req: Request, _res: Response, next: NextFunction) => {
  await ensureDatabaseReady();
  next();
});

// Rate Limiter on API routes
app.use('/api', apiRateLimiter);

// Health Check Endpoint
app.get('/health', (req: Request, res: Response) => {
  res.status(200).json({
    status: 'ONLINE',
    service: 'HomeEase Guru AI CRM API Engine',
    timestamp: new Date().toISOString(),
    database: isConnected ? 'CONNECTED (MongoDB)' : 'HYBRID IN-MEMORY (Ready for Live Atlas)',
    aiEngine: 'ACTIVE (Aria & Orion Voice Telephony + Gemini RAG)',
    version: '1.0.0'
  });
});

// REST API Routes (supports both /api and /api/v1)
app.use('/api/v1', apiRouter);
app.use('/api', apiRouter);

// 404 Catch-All
app.use('*', (req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    message: `Resource endpoint '${req.originalUrl}' not found on this server.`
  });
});

// Centralized Error Handler
app.use(errorHandler);

export default app;
