import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import type { ReactNode } from 'react';
import { useAuth } from './AuthContext';
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notificationService';
import { getApiErrorMessage } from '../services/apiError';
import type { Notification } from '../types/resource';

type NotificationsContextValue = {
  items: Notification[];
  unreadCount: number;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  markRead: (id: string) => Promise<void>;
  markAllRead: () => Promise<void>;
};

const NotificationsContext = createContext<NotificationsContextValue | null>(
  null,
);

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id;
  const requestId = useRef(0);
  const [items, setItems] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const unreadCount = items.filter((item) => !item.isRead).length;

  const refresh = useCallback(async () => {
    const request = ++requestId.current;
    if (!userId) {
      setItems([]);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    try {
      const nextItems = await listNotifications();
      if (request === requestId.current) {
        setItems(nextItems);
        setError(null);
      }
    } catch (requestError) {
      if (request === requestId.current) {
        setError(
          getApiErrorMessage(requestError, 'Nu am putut încărca notificările.'),
        );
      }
    } finally {
      if (request === requestId.current) {
        setLoading(false);
      }
    }
  }, [userId]);

  useEffect(() => {
    void refresh();
    return () => {
      requestId.current += 1;
    };
  }, [refresh]);

  useEffect(() => {
    const refreshOnFocus = () => {
      void refresh();
    };
    window.addEventListener('focus', refreshOnFocus);
    return () => window.removeEventListener('focus', refreshOnFocus);
  }, [refresh]);

  const markRead = useCallback(
    async (id: string) => {
      const item = items.find((notification) => notification.id === id);
      if (!item || item.isRead) return;

      try {
        await markNotificationRead(id);
        setItems((current) =>
          current.map((notification) =>
            notification.id === id
              ? { ...notification, isRead: true }
              : notification,
          ),
        );
        setError(null);
      } catch (requestError) {
        setError(
          getApiErrorMessage(
            requestError,
            'Notificarea nu a putut fi marcată ca citită.',
          ),
        );
      }
    },
    [items],
  );

  const markAllRead = useCallback(async () => {
    if (unreadCount === 0) return;

    try {
      await markAllNotificationsRead();
      setItems((current) => current.map((item) => ({ ...item, isRead: true })));
      setError(null);
    } catch (requestError) {
      setError(
        getApiErrorMessage(
          requestError,
          'Notificările nu au putut fi marcate ca citite.',
        ),
      );
    }
  }, [unreadCount]);

  return (
    <NotificationsContext.Provider
      value={{
        items,
        unreadCount,
        loading,
        error,
        refresh,
        markRead,
        markAllRead,
      }}
    >
      {children}
    </NotificationsContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationsContext);
  if (!context) {
    throw new Error(
      'useNotifications must be used within a NotificationsProvider.',
    );
  }
  return context;
}
