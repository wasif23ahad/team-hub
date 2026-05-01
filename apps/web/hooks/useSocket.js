'use client';
import { useEffect } from 'react';
import { connectSocket, disconnectSocket, getSocket } from '@/lib/socket';
import { useWorkspaceStore }     from '@/stores/workspaceStore';
import { useGoalStore }          from '@/stores/goalStore';
import { useAnnouncementStore }  from '@/stores/announcementStore';
import { useItemStore }          from '@/stores/itemStore';
import { useNotificationStore }  from '@/stores/notificationStore';
import { SOCKET_EVENTS }         from '@team-hub/shared';

export function useWorkspaceSocket(workspaceId) {
  const setMemberOnline        = useWorkspaceStore(s => s.setMemberOnline);
  const updateGoalFromSocket   = useGoalStore(s => s.updateGoalFromSocket);
  const handleAnnNew           = useAnnouncementStore(s => s.handleSocketNew);
  const handleAnnUpdated       = useAnnouncementStore(s => s.handleSocketUpdated);
  const handleReaction         = useAnnouncementStore(s => s.handleSocketReaction);
  const handleComment          = useAnnouncementStore(s => s.handleSocketComment);
  const handleItemUpdate       = useItemStore(s => s.handleSocketUpdate);
  const addNotification        = useNotificationStore(s => s.addNotification);

  useEffect(() => {
    if (!workspaceId) return;

    const socket = connectSocket();

    socket.emit(SOCKET_EVENTS.JOIN_WORKSPACE, workspaceId);

    // Presence
    socket.on(SOCKET_EVENTS.MEMBER_ONLINE,  ({ userId }) => setMemberOnline(userId, true));
    socket.on(SOCKET_EVENTS.MEMBER_OFFLINE, ({ userId }) => setMemberOnline(userId, false));

    // Goals
    socket.on(SOCKET_EVENTS.GOAL_UPDATED, updateGoalFromSocket);

    // Announcements
    socket.on(SOCKET_EVENTS.ANNOUNCEMENT_NEW,     ({ announcement }) => handleAnnNew(announcement));
    socket.on(SOCKET_EVENTS.ANNOUNCEMENT_UPDATED, ({ announcement }) => handleAnnUpdated(announcement));
    socket.on(SOCKET_EVENTS.REACTION_TOGGLE,      handleReaction);
    socket.on(SOCKET_EVENTS.COMMENT_NEW,          handleComment);

    // Items
    socket.on(SOCKET_EVENTS.ITEM_UPDATED, handleItemUpdate);

    // Notifications
    socket.on(SOCKET_EVENTS.NOTIFICATION_NEW, ({ notification }) => addNotification(notification));

    return () => {
      socket.emit(SOCKET_EVENTS.LEAVE_WORKSPACE, workspaceId);
      socket.off(SOCKET_EVENTS.MEMBER_ONLINE);
      socket.off(SOCKET_EVENTS.MEMBER_OFFLINE);
      socket.off(SOCKET_EVENTS.GOAL_UPDATED);
      socket.off(SOCKET_EVENTS.ANNOUNCEMENT_NEW);
      socket.off(SOCKET_EVENTS.ANNOUNCEMENT_UPDATED);
      socket.off(SOCKET_EVENTS.REACTION_TOGGLE);
      socket.off(SOCKET_EVENTS.COMMENT_NEW);
      socket.off(SOCKET_EVENTS.ITEM_UPDATED);
      socket.off(SOCKET_EVENTS.NOTIFICATION_NEW);
    };
  }, [workspaceId]);
}
