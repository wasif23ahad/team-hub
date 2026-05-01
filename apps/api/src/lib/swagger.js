const swaggerJsdoc = require('swagger-jsdoc');

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title:       'Team Hub API',
      version:     '1.0.0',
      description: 'Collaborative Team Hub — REST API documentation',
      contact:     { name: 'FredoCloud Technical Assessment' },
    },
    servers: [
      { url: '/api/v1', description: 'Current environment' },
    ],
    components: {
      securitySchemes: {
        cookieAuth: {
          type: 'apiKey',
          in:   'cookie',
          name: 'accessToken',
        },
      },
    },
    security: [{ cookieAuth: [] }],
    tags: [
      { name: 'Auth',          description: 'Authentication endpoints' },
      { name: 'Workspaces',    description: 'Workspace management' },
      { name: 'Goals',         description: 'Goals & milestones' },
      { name: 'Announcements', description: 'Announcements, reactions & comments' },
      { name: 'Items',         description: 'Action items (Kanban)' },
      { name: 'Analytics',     description: 'Dashboard stats & CSV export' },
      { name: 'Notifications', description: 'In-app notifications' },
    ],
  },
  apis: ['./src/routes/*.js'],
};

const swaggerSpec = swaggerJsdoc(options);

module.exports = swaggerSpec;
