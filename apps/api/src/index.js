require('express-async-errors');
require('dotenv').config();

const express       = require('express');
const http          = require('http');
const { Server }    = require('socket.io');
const cookieParser  = require('cookie-parser');
const cors          = require('cors');
const helmet        = require('helmet');
const morgan        = require('morgan');
const swaggerUi     = require('swagger-ui-express');

const swaggerSpec      = require('./lib/swagger');
const errorHandler     = require('./middleware/errorHandler');
const { verifyAccess } = require('./lib/jwt');
const prisma           = require('./lib/prisma');
const { SOCKET_EVENTS } = require('@team-hub/shared');

// ─── Routes ──────────────────────────────────────────────────────────────────
const authRoutes          = require('./routes/auth');
const workspaceRoutes     = require('./routes/workspaces');
const goalRoutes          = require('./routes/goals');
const announcementRoutes  = require('./routes/announcements');
const itemRoutes          = require('./routes/items');
const analyticsRoutes     = require('./routes/analytics');
const notificationRoutes  = require('./routes/notifications');

// ─── App Setup ───────────────────────────────────────────────────────────────
const app    = express();
const server = http.createServer(app);
const PORT   = process.env.PORT || 4000;

// ─── CORS ─────────────────────────────────────────────────────────────────────
const corsOptions = {
  origin:      process.env.CLIENT_URL || 'http://localhost:3000',
  credentials: true,                    // allow httpOnly cookies cross-origin
  methods:     ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
};
app.use(cors(corsOptions));

// ─── Security & Parsing ───────────────────────────────────────────────────────
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// ─── Socket.io ───────────────────────────────────────────────────────────────
const io = new Server(server, {
  cors: corsOptions,
  transports: ['websocket', 'polling'],
});

app.set('io', io); // expose io to route handlers

// Socket auth middleware — reads the accessToken cookie from handshake
io.use((socket, next) => {
  try {
    const cookie = socket.handshake.headers.cookie || '';
    const match  = cookie.match(/accessToken=([^;]+)/);
    if (!match) return next(new Error('Not authenticated'));

    const payload = verifyAccess(match[1]);
    socket.userId = payload.userId;
    next();
  } catch {
    next(new Error('Invalid token'));
  }
});

// Socket connection handler
io.on('connection', async (socket) => {
  // Join personal room for targeted notifications
  socket.join(`user:${socket.userId}`);

  socket.on(SOCKET_EVENTS.JOIN_WORKSPACE, async (workspaceId) => {
    // Verify membership before joining room
    const member = await prisma.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId: socket.userId } },
    }).catch(() => null);

    if (!member) return;

    socket.join(`workspace:${workspaceId}`);
    socket.workspaceId = workspaceId;

    // Broadcast online presence
    socket.to(`workspace:${workspaceId}`).emit(SOCKET_EVENTS.MEMBER_ONLINE, {
      userId: socket.userId,
    });
  });

  socket.on(SOCKET_EVENTS.LEAVE_WORKSPACE, (workspaceId) => {
    socket.leave(`workspace:${workspaceId}`);
    socket.to(`workspace:${workspaceId}`).emit(SOCKET_EVENTS.MEMBER_OFFLINE, {
      userId: socket.userId,
    });
  });

  socket.on('disconnect', () => {
    if (socket.workspaceId) {
      socket.to(`workspace:${socket.workspaceId}`).emit(SOCKET_EVENTS.MEMBER_OFFLINE, {
        userId: socket.userId,
      });
    }
  });
});

// ─── Swagger Docs ─────────────────────────────────────────────────────────────
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
  customSiteTitle: 'Team Hub API Docs',
}));
app.get('/api/docs.json', (req, res) => res.json(swaggerSpec));

// ─── API Routes ───────────────────────────────────────────────────────────────
app.use('/api/v1/auth',                                   authRoutes);
app.use('/api/v1/workspaces',                             workspaceRoutes);
app.use('/api/v1/workspaces/:workspaceId/goals',          goalRoutes);
app.use('/api/v1/workspaces/:workspaceId/announcements',  announcementRoutes);
app.use('/api/v1/workspaces/:workspaceId/items',          itemRoutes);
app.use('/api/v1/workspaces/:workspaceId/analytics',      analyticsRoutes);
app.use('/api/v1/notifications',                          notificationRoutes);

// ─── Health Check ─────────────────────────────────────────────────────────────
app.get('/health', (req, res) => res.json({ status: 'ok', timestamp: new Date() }));

// ─── 404 Handler ─────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: `Route ${req.method} ${req.path} not found` });
});

// ─── Global Error Handler ─────────────────────────────────────────────────────
app.use(errorHandler);

// ─── Start Server ─────────────────────────────────────────────────────────────
server.listen(PORT, () => {
  console.log(`
🚀 Team Hub API running
   ├─ REST:    http://localhost:${PORT}/api/v1
   ├─ Docs:    http://localhost:${PORT}/api/docs
   ├─ Socket:  ws://localhost:${PORT}
   └─ Health:  http://localhost:${PORT}/health
  `);
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  await prisma.$disconnect();
  server.close(() => process.exit(0));
});
