// Goal statuses
const GOAL_STATUS = {
  NOT_STARTED: 'NOT_STARTED',
  IN_PROGRESS:  'IN_PROGRESS',
  DONE:         'DONE',
  BLOCKED:      'BLOCKED',
};

const GOAL_STATUS_LABELS = {
  NOT_STARTED: 'Not Started',
  IN_PROGRESS:  'In Progress',
  DONE:         'Done',
  BLOCKED:      'Blocked',
};

// Action item statuses (Kanban columns)
const ITEM_STATUS = {
  TODO:        'TODO',
  IN_PROGRESS: 'IN_PROGRESS',
  IN_REVIEW:   'IN_REVIEW',
  DONE:        'DONE',
};

const ITEM_STATUS_LABELS = {
  TODO:        'To Do',
  IN_PROGRESS: 'In Progress',
  IN_REVIEW:   'In Review',
  DONE:        'Done',
};

// Priority levels
const PRIORITY = {
  LOW:      'LOW',
  MEDIUM:   'MEDIUM',
  HIGH:     'HIGH',
  CRITICAL: 'CRITICAL',
};

const PRIORITY_LABELS = {
  LOW:      'Low',
  MEDIUM:   'Medium',
  HIGH:     'High',
  CRITICAL: 'Critical',
};

const PRIORITY_COLORS = {
  LOW:      '#6b7280',
  MEDIUM:   '#3b82f6',
  HIGH:     '#f59e0b',
  CRITICAL: '#ef4444',
};

// Workspace roles
const WORKSPACE_ROLE = {
  ADMIN:  'ADMIN',
  MEMBER: 'MEMBER',
};

// Notification types
const NOTIFICATION_TYPE = {
  MENTION:     'MENTION',
  INVITE:      'INVITE',
  GOAL_UPDATE: 'GOAL_UPDATE',
};

// Socket events (single source of truth)
const SOCKET_EVENTS = {
  // Server → Client
  ANNOUNCEMENT_NEW:     'announcement:new',
  ANNOUNCEMENT_UPDATED: 'announcement:updated',
  ANNOUNCEMENT_DELETED: 'announcement:deleted',
  REACTION_TOGGLE:      'reaction:toggle',
  COMMENT_NEW:          'comment:new',
  GOAL_UPDATED:         'goal:updated',
  ITEM_UPDATED:         'item:updated',
  MEMBER_ONLINE:        'member:online',
  MEMBER_OFFLINE:       'member:offline',
  NOTIFICATION_NEW:     'notification:new',
  // Client → Server
  JOIN_WORKSPACE:       'join:workspace',
  LEAVE_WORKSPACE:      'leave:workspace',
};

module.exports = {
  GOAL_STATUS,
  GOAL_STATUS_LABELS,
  ITEM_STATUS,
  ITEM_STATUS_LABELS,
  PRIORITY,
  PRIORITY_LABELS,
  PRIORITY_COLORS,
  WORKSPACE_ROLE,
  NOTIFICATION_TYPE,
  SOCKET_EVENTS,
};
