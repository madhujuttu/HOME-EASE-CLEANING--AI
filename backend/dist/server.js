import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { app } from './app.js';
import { ensureDatabaseReady } from './config/seed.js';
import { setupSocketHandlers } from './sockets/socketHandler.js';
const PORT = process.env.PORT || 5000;
const server = http.createServer(app);
// Setup Socket.IO Server
const io = new SocketIOServer(server, {
    cors: {
        origin: process.env.FRONTEND_URL || '*',
        methods: ['GET', 'POST']
    }
});
setupSocketHandlers(io);
const startServer = async () => {
    await ensureDatabaseReady();
    server.listen(PORT, () => {
        console.log(`===================================================`);
        console.log(`  HOMEEASE GURU — ENTERPRISE AI CRM API SERVER`);
        console.log(`  Mode:        ${process.env.NODE_ENV || 'development'}`);
        console.log(`  Port:        ${PORT}`);
        console.log(`  Healthcheck: http://localhost:${PORT}/health`);
        console.log(`  API Base:    http://localhost:${PORT}/api/v1`);
        console.log(`  Socket.IO:   Listening for real-time events`);
        console.log(`===================================================`);
    });
};
startServer();
