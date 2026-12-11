import { useState } from 'react';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import App from './App';
import { useAuth } from './context/AuthContext';
import { useResourceList } from './hooks/useResourceList';
import * as reservationService from './services/reservationService';
import * as notificationService from './services/notificationService';
import * as userService from './services/userService';
import * as waitlistService from './services/waitlistService';
import type { AuthUser, Notification, Reservation } from './types/resource';

vi.mock('./context/AuthContext', () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
  useAuth: vi.fn(),
}));

vi.mock('./hooks/useResourceList', () => ({
  useResourceList: vi.fn(() => ({
    resources: [],
    pagination: { page: 1, pageSize: 100, totalItems: 0, totalPages: 0 },
    loading: false,
    error: null,
    refresh: vi.fn(),
  })),
}));

vi.mock('./services/userService', () => ({
  listUsers: vi.fn().mockResolvedValue({
    data: [],
    pagination: { page: 1, pageSize: 20, totalItems: 0, totalPages: 0 },
  }),
  updateUser: vi.fn().mockResolvedValue({}),
}));

vi.mock('./services/reservationService', () => ({
  cancelReservation: vi.fn(),
  createReservation: vi.fn(),
  listReservations: vi.fn().mockResolvedValue([]),
  reviewReservation: vi.fn(),
  updateReservation: vi.fn(),
}));

vi.mock('./services/waitlistService', () => ({
  createWaitlistEntry: vi.fn(),
  listWaitlist: vi.fn().mockResolvedValue([]),
  removeWaitlistEntry: vi.fn(),
  updateWaitlistEntry: vi.fn(),
}));

vi.mock('./services/notificationService', () => ({
  listNotifications: vi.fn().mockResolvedValue([]),
  markNotificationRead: vi.fn().mockResolvedValue(undefined),
  markAllNotificationsRead: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('./components/ResourceManagement', () => ({
  default: () => <div>Controale de gestionare a resurselor</div>,
}));

const user: AuthUser = {
  id: 'd1b3efc4-48f4-4ec1-9af0-47eccb939600',
  fullName: 'Andrei Ionescu',
  email: 'andrei@example.edu',
  emailVerified: true,
  role: 'user',
  isActive: true,
  createdAt: '2025-01-15T10:00:00Z',
  updatedAt: '2025-01-15T10:00:00Z',
};

function renderAs(role: AuthUser['role'], emailVerified = true) {
  const resendEmailVerification = vi.fn().mockResolvedValue(undefined);
  vi.mocked(useAuth).mockReturnValue({
    user: { ...user, role, emailVerified },
    isLoading: false,
    error: null,
    login: vi.fn(),
    register: vi.fn(),
    verifyEmail: vi.fn().mockResolvedValue(undefined),
    resendEmailVerification,
    logout: vi.fn(),
  });

  return { ...render(<App />), resendEmailVerification };
}

function renderUnauthenticated(
  register = vi.fn().mockResolvedValue(undefined),
) {
  vi.mocked(useAuth).mockReturnValue({
    user: null,
    isLoading: false,
    error: null,
    login: vi.fn().mockResolvedValue(undefined),
    register,
    verifyEmail: vi.fn().mockResolvedValue(undefined),
    resendEmailVerification: vi.fn().mockResolvedValue(undefined),
    logout: vi.fn(),
  });

  return { ...render(<App />), register };
}

describe('role-based navigation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(notificationService.listNotifications).mockResolvedValue([]);
    vi.mocked(notificationService.markNotificationRead).mockResolvedValue(
      undefined,
    );
    vi.mocked(notificationService.markAllNotificationsRead).mockResolvedValue(
      undefined,
    );
    vi.mocked(userService.listUsers).mockResolvedValue({
      data: [],
      pagination: { page: 1, pageSize: 20, totalItems: 0, totalPages: 0 },
    });

  });

  it('opens notifications from the bell and marks an unread item read', async () => {
    const notification: Notification = {
      id: 'notification-1',
      userId: user.id,
      reservationId: null,
      message: 'Rezervarea ta a fost confirmată.',
      type: 'booking_confirmed',
      isRead: false,
      createdAt: '2026-11-20T10:00:00Z',
    };
    vi.mocked(notificationService.listNotifications).mockResolvedValue([
      notification,
    ]);

    renderAs('user');
    const bell = await screen.findByRole('button', {
      name: 'Notificări, 1 necitite',
    });

    fireEvent.click(bell);

    const item = await screen.findByRole('button', {
      name: /Rezervarea ta a fost confirmată/,
    });
    fireEvent.click(item);

    await waitFor(() => {
      expect(notificationService.markNotificationRead).toHaveBeenCalledWith(
        notification.id,
      );
      expect(
        within(screen.getByRole('banner')).getByRole('button', {
          name: 'Notificări',
        }),
      ).toBeInTheDocument();
    });
  });

  describe('email verification notice', () => {
    beforeEach(() => {
      vi.clearAllMocks();
    });

    it('lets an unverified user request a new confirmation email', async () => {
      const { resendEmailVerification } = renderAs('user', false);

      expect(
        screen.getByText(
          /notificările prin e-mail sunt oprite până la confirmare/,
        ),
      ).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Retrimite linkul' }));

      await waitFor(() => {
        expect(resendEmailVerification).toHaveBeenCalledOnce();
        expect(
          screen.getByText(/linkul apare în terminalul backendului/),
        ).toBeInTheDocument();
      });
    });

    it('automatically confirms an email link and shows a success dialog', async () => {
      const verifyEmail = vi.fn().mockResolvedValue(undefined);
      vi.mocked(useAuth).mockReturnValue({
        user: { ...user, emailVerified: false },
        isLoading: false,
        error: null,
        login: vi.fn(),
        register: vi.fn(),
        verifyEmail,
        resendEmailVerification: vi.fn(),
        logout: vi.fn(),
      });
      window.history.replaceState(null, '', '/?verifyEmail=one-time-token');

      try {
        render(<App />);

        await waitFor(() => {
          expect(verifyEmail).toHaveBeenCalledWith('one-time-token');
        });
        expect(
          await screen.findByRole('dialog', {
            name: 'Adresa de e-mail a fost confirmată',
          }),
        ).toBeInTheDocument();
        expect(
          screen.queryByRole('button', { name: 'Confirmă adresa' }),
        ).not.toBeInTheDocument();
      } finally {
        window.history.replaceState(null, '', '/');
      }
    });
  });

  it('shows an API error when marking a notification as read fails', async () => {
    vi.mocked(notificationService.listNotifications).mockResolvedValue([
      {
        id: 'notification-2',
        userId: user.id,
        reservationId: null,
        message: 'Rezervarea ta a fost confirmată.',
        type: 'booking_confirmed',
        isRead: false,
        createdAt: '2026-11-20T10:00:00Z',
      },
    ]);
    vi.mocked(notificationService.markNotificationRead).mockRejectedValue(
      new Error('Request failed'),
    );

    renderAs('user');
    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Notificări, 1 necitite',
      }),
    );
    fireEvent.click(
      await screen.findByRole('button', {
        name: /Rezervarea ta a fost confirmată/,
      }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Request failed',
    );
  });

  it('marks all notifications read and clears the unread badge', async () => {
    vi.mocked(notificationService.listNotifications).mockResolvedValue([
      {
        id: 'notification-3',
        userId: user.id,
        reservationId: null,
        message: 'Rezervarea ta a fost confirmată.',
        type: 'booking_confirmed',
        isRead: false,
        createdAt: '2026-11-20T10:00:00Z',
      },
    ]);

    renderAs('user');
    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Notificări, 1 necitite',
      }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Marchează toate citite' }),
    );

    await waitFor(() => {
      expect(notificationService.markAllNotificationsRead).toHaveBeenCalled();
      expect(
        within(screen.getByRole('banner')).getByRole('button', {
          name: 'Notificări',
        }),
      ).toBeInTheDocument();
    });
  });

  it('loads calendar resources only after authentication is available', () => {
    const { rerender } = renderUnauthenticated();

    expect(useResourceList).toHaveBeenCalledWith(
      { pageSize: 100 },
      false,
      false,
    );

    vi.mocked(useResourceList).mockClear();
    vi.mocked(useAuth).mockReturnValue({
      user,
      isLoading: false,
      error: null,
      login: vi.fn(),
      register: vi.fn(),
      verifyEmail: vi.fn().mockResolvedValue(undefined),
      resendEmailVerification: vi.fn().mockResolvedValue(undefined),
      logout: vi.fn(),
    });
    rerender(<App />);

    expect(useResourceList).toHaveBeenCalledWith(
      { pageSize: 100 },
      false,
      true,
    );
  });

  it('hides manager and administrator navigation from regular users', () => {
    renderAs('user');

    const navigation = screen.getByRole('navigation', {
      name: 'Navigare principală',
    });

    expect(
      within(navigation).queryByRole('button', {
        name: 'Administrare',
      }),
    ).not.toBeInTheDocument();
    expect(
      within(navigation).queryByRole('button', {
        name: 'Gestionarea resurselor',
      }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText('Controale de gestionare a resurselor'),
    ).not.toBeInTheDocument();
  });

  it('shows resource management but not administrator UI to managers', async () => {
    renderAs('manager');

    const navigation = screen.getByRole('navigation', {
      name: 'Navigare principală',
    });
    fireEvent.click(
      within(navigation).getByRole('button', {
        name: 'Gestionarea resurselor',
      }),
    );

    expect(
      await screen.findByText('Controale de gestionare a resurselor'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Utilizatori și roluri')).not.toBeInTheDocument();
  });

  it('shows resource and user administration controls to administrators', async () => {
    renderAs('administrator');

    const navigation = screen.getByRole('navigation', {
      name: 'Navigare principală',
    });
    fireEvent.click(
      within(navigation).getByRole('button', { name: 'Administrare' }),
    );

    expect(
      await screen.findByText('Utilizatori și roluri'),
    ).toBeInTheDocument();
    expect(
      await screen.findByText('Controale de gestionare a resurselor'),
    ).toBeInTheDocument();
  });

  it('searches administrator user records by name or email', async () => {
    vi.mocked(userService.listUsers).mockResolvedValue({
      data: [
        {
          ...user,
          id: 'target-user',
          fullName: 'Ana Popescu',
          email: 'ana@example.edu',
        },
      ],
      pagination: { page: 1, pageSize: 20, totalItems: 1, totalPages: 1 },
    });

    renderAs('administrator');
    fireEvent.click(
      within(
        screen.getByRole('navigation', { name: 'Navigare principală' }),
      ).getByRole('button', { name: 'Administrare' }),
    );

    expect(await screen.findByText('Ana Popescu')).toBeInTheDocument();
    fireEvent.change(
      screen.getByRole('searchbox', { name: 'Caută utilizatori' }),
      {
        target: { value: 'ana@example.edu' },
      },
    );

    await waitFor(() => {
      expect(userService.listUsers).toHaveBeenLastCalledWith({
        page: 1,
        pageSize: 20,
        search: 'ana@example.edu',
      });
    });
  });

  it('filters reservations by their purpose', async () => {
    vi.mocked(reservationService.listReservations).mockResolvedValue([
      {
        id: 'reservation-microscopy',
        userId: user.id,
        resourceId: 'resource-1',
        startsAt: '2026-12-01T10:00:00Z',
        endsAt: '2026-12-01T11:00:00Z',
        purpose: 'Microscopy',
        teamName: null,
        status: 'confirmed',
        reviewedBy: null,
        createdAt: '2026-11-20T10:00:00Z',
        updatedAt: '2026-11-20T10:00:00Z',
      },
      {
        id: 'reservation-calibration',
        userId: user.id,
        resourceId: 'resource-2',
        startsAt: '2026-12-02T10:00:00Z',
        endsAt: '2026-12-02T11:00:00Z',
        purpose: 'Calibration',
        teamName: null,
        status: 'confirmed',
        reviewedBy: null,
        createdAt: '2026-11-20T10:00:00Z',
        updatedAt: '2026-11-20T10:00:00Z',
      },
    ]);

    renderAs('user');
    fireEvent.click(
      within(
        screen.getByRole('navigation', { name: 'Navigare principală' }),
      ).getByRole('button', { name: 'Rezervările mele' }),
    );

    expect(await screen.findByText('Microscopy')).toBeInTheDocument();
    expect(await screen.findByText('Calibration')).toBeInTheDocument();
    fireEvent.change(
      screen.getByRole('searchbox', { name: 'Caută rezervări' }),
      {
        target: { value: 'calibration' },
      },
    );

    expect(screen.getByText('Calibration')).toBeInTheDocument();
    expect(screen.queryByText('Microscopy')).not.toBeInTheDocument();
  });

  it('labels expired reservations as Expirat', async () => {
    const expiredReservation: Reservation = {
      id: 'reservation-expired',
      userId: user.id,
      resourceId: 'resource-1',
      startsAt: '2026-12-01T10:00:00Z',
      endsAt: '2026-12-01T11:00:00Z',
      purpose: 'Microscopy',
      teamName: null,
      status: 'expired',
      reviewedBy: null,
      createdAt: '2026-11-20T10:00:00Z',
      updatedAt: '2026-12-01T10:00:00Z',
    };
    vi.mocked(reservationService.listReservations).mockResolvedValue([
      expiredReservation,
    ]);

    renderAs('user');
    fireEvent.click(
      within(
        screen.getByRole('navigation', { name: 'Navigare principală' }),
      ).getByRole('button', { name: 'Rezervările mele' }),
    );

    expect(await screen.findByText('Expirat')).toBeInTheDocument();
  });

  it('allows managers to confirm pending reservations', async () => {
    const pendingReservation = {
      id: 'reservation-1',
      userId: user.id,
      resourceId: 'resource-1',
      startsAt: '2026-12-01T10:00:00Z',
      endsAt: '2026-12-01T11:00:00Z',
      purpose: 'Microscopy',
      teamName: null,
      status: 'pending' as const,
      reviewedBy: null,
      createdAt: '2026-11-20T10:00:00Z',
      updatedAt: '2026-11-20T10:00:00Z',
    };
    vi.mocked(reservationService.listReservations).mockResolvedValue([
      pendingReservation,
    ]);
    vi.mocked(reservationService.reviewReservation).mockResolvedValue({
      ...pendingReservation,
      status: 'confirmed',
    });

    renderAs('manager');
    fireEvent.click(
      within(
        screen.getByRole('navigation', { name: 'Navigare principală' }),
      ).getByRole('button', { name: 'Rezervările mele' }),
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Confirmă' }));

    expect(reservationService.reviewReservation).toHaveBeenCalledWith(
      'reservation-1',
      'confirmed',
    );
    expect(await screen.findByText('confirmed')).toBeInTheDocument();
  });

  it('updates the reservation to Expirat after a late review conflict', async () => {
    vi.mocked(reservationService.listReservations).mockResolvedValue([
      {
        id: 'reservation-late',
        userId: user.id,
        resourceId: 'resource-1',
        startsAt: '2026-12-01T10:00:00Z',
        endsAt: '2026-12-01T11:00:00Z',
        purpose: 'Microscopy',
        teamName: null,
        status: 'pending',
        reviewedBy: null,
        createdAt: '2026-11-20T10:00:00Z',
        updatedAt: '2026-11-20T10:00:00Z',
      },
    ]);
    vi.mocked(reservationService.reviewReservation).mockRejectedValue(
      Object.assign(new Error('Rezervarea a expirat.'), {
        isAxiosError: true,
        response: {
          data: {
            code: 'RESERVATION_EXPIRED',
            message: 'Rezervarea a expirat și nu mai poate fi evaluată.',
          },
        },
      }),
    );

    renderAs('manager');
    fireEvent.click(
      within(
        screen.getByRole('navigation', { name: 'Navigare principală' }),
      ).getByRole('button', { name: 'Rezervările mele' }),
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Confirmă' }));

    expect(await screen.findByText('Expirat')).toBeInTheDocument();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Rezervarea a expirat și nu mai poate fi evaluată.',
    );
  });

  it('shows API errors when a manager cannot confirm a reservation', async () => {
    vi.mocked(reservationService.listReservations).mockResolvedValue([
      {
        id: 'reservation-2',
        userId: user.id,
        resourceId: 'resource-1',
        startsAt: '2026-12-01T10:00:00Z',
        endsAt: '2026-12-01T11:00:00Z',
        purpose: 'Microscopy',
        teamName: null,
        status: 'pending',
        reviewedBy: null,
        createdAt: '2026-11-20T10:00:00Z',
        updatedAt: '2026-11-20T10:00:00Z',
      },
    ]);
    vi.mocked(reservationService.reviewReservation).mockRejectedValue(
      new Error('You are not allowed to approve this reservation.'),
    );

    renderAs('manager');
    fireEvent.click(
      within(
        screen.getByRole('navigation', { name: 'Navigare principală' }),
      ).getByRole('button', { name: 'Rezervările mele' }),
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Confirmă' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'You are not allowed to approve this reservation.',
    );
  });

  it('limits reservation dates to the present and later', async () => {
    renderAs('user');
    fireEvent.click(screen.getByRole('button', { name: 'Rezervare nouă' }));

    const start = await screen.findByLabelText('Început');
    const end = screen.getByLabelText('Sfârșit');
    const startMinimum = start.getAttribute('min');
    const endMinimum = end.getAttribute('min');

    expect(startMinimum).not.toBeNull();
    expect(endMinimum).toBe(startMinimum);
    expect(new Date(startMinimum!).getTime()).toBeGreaterThanOrEqual(
      Date.now() - 1000,
    );

    fireEvent.change(start, { target: { value: startMinimum } });
    expect(end.getAttribute('min')! > startMinimum!).toBe(true);
  });

  it('lets users edit active waitlist preferences', async () => {
    const entry = {
      id: 'waitlist-1',
      userId: user.id,
      resourceId: 'resource-1',
      desiredStart: '2027-12-01T10:00:00Z',
      desiredEnd: '2027-12-01T11:00:00Z',
      requirements: { gpuNodes: 4 },
      status: 'waiting' as const,
      resourceName: 'Microscope',
      position: 2,
      createdAt: '2026-11-20T10:00:00Z',
      updatedAt: '2026-11-20T10:00:00Z',
    };
    vi.mocked(waitlistService.listWaitlist).mockResolvedValue([entry]);
    vi.mocked(waitlistService.updateWaitlistEntry).mockResolvedValue(entry);

    renderAs('user');
    fireEvent.click(
      within(
        screen.getByRole('navigation', { name: 'Navigare principală' }),
      ).getByRole('button', { name: 'Lista de așteptare' }),
    );
    fireEvent.click(
      await screen.findByRole('button', { name: 'Modifică preferințele' }),
    );

    expect(screen.getByLabelText('Cerințe suplimentare (JSON)')).toHaveValue(
      '{\n  "gpuNodes": 4\n}',
    );
    fireEvent.change(screen.getByLabelText('Cerințe suplimentare (JSON)'), {
      target: { value: '{\n  "gpuNodes": 8\n}' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Salvează modificările' }),
    );

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Preferințele au fost actualizate.',
    );
    expect(waitlistService.updateWaitlistEntry).toHaveBeenCalledWith(
      entry.id,
      expect.objectContaining({
        requirements: { gpuNodes: 8 },
      }),
    );
  });

  it('creates an account and immediately signs into the new account', async () => {
    let authenticate: (account: AuthUser) => void = () => undefined;
    const register = vi.fn(async () => authenticate(user));
    vi.mocked(useAuth).mockImplementation(() => {
      const [authenticatedUser, setAuthenticatedUser] =
        useState<AuthUser | null>(null);
      authenticate = setAuthenticatedUser;
      return {
        user: authenticatedUser,
        isLoading: false,
        error: null,
        login: vi.fn(),
        register,
        logout: vi.fn(),
      };
    });
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: 'Înregistrează-te' }));
    fireEvent.change(screen.getByLabelText('Nume complet'), {
      target: { value: 'Andrei Ionescu' },
    });
    fireEvent.change(screen.getByLabelText('Adresă de e-mail'), {
      target: { value: 'andrei@example.edu' },
    });
    fireEvent.change(screen.getByLabelText('Parolă'), {
      target: { value: 'parola-sigura-123' },
    });
    fireEvent.change(screen.getByLabelText('Confirmă parola'), {
      target: { value: 'parola-sigura-123' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Creează contul' }));

    expect(register).toHaveBeenCalledWith(
      'Andrei Ionescu',
      'andrei@example.edu',
      'parola-sigura-123',
    );
    expect(await screen.findByText('Andrei Ionescu')).toBeInTheDocument();
  });

  it('does not send registration when passwords do not match', async () => {
    const register = vi.fn().mockResolvedValue(undefined);
    renderUnauthenticated(register);

    fireEvent.click(screen.getByRole('button', { name: 'Înregistrează-te' }));
    fireEvent.change(screen.getByLabelText('Nume complet'), {
      target: { value: 'Andrei Ionescu' },
    });
    fireEvent.change(screen.getByLabelText('Adresă de e-mail'), {
      target: { value: 'andrei@example.edu' },
    });
    fireEvent.change(screen.getByLabelText('Parolă'), {
      target: { value: 'parola-sigura-123' },
    });
    fireEvent.change(screen.getByLabelText('Confirmă parola'), {
      target: { value: 'alta-parola-123' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Creează contul' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Parolele nu coincid.',
    );
    expect(register).not.toHaveBeenCalled();
  });
});
