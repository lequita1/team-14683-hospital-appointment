import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { getCorsOrigins } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { getSpecialties } from './controllers/clinician.controller.js';
import authRoutes from './routes/auth.routes.js';
import clinicianRoutes from './routes/clinician.routes.js';
import healthRoutes from './routes/health.routes.js';
import appointmentRoutes from './routes/appointment.routes.js';
import reminderRoutes from './routes/reminder.routes.js';
import slotRoutes from './routes/slot.routes.js';
import queueRoutes from './routes/queue.routes.js';

const app = express();

// Security headers
app.use(helmet());

// CORS restricted to configured frontend origin(s)
const allowedOrigins = getCorsOrigins();
app.use(
  cors({
    origin(origin, callback) {
      // Allow non-browser requests (e.g., curl / health checks) without an Origin header
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: false,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// Parse bounded JSON payloads
app.use(express.json({ limit: '100kb' }));

// API v1 routes
app.use('/api/v1/health', healthRoutes);
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/clinicians', clinicianRoutes);
app.use('/api/v1/clinicians', slotRoutes);
app.get('/api/v1/specialties', getSpecialties);
app.use('/api/v1/appointments', appointmentRoutes);
app.use('/api/v1/reminders', reminderRoutes);
app.use('/api/v1/queue', queueRoutes);

// 404 & centralized error handler
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
