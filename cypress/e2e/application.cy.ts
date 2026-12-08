import type {
  AuthUser,
  Reservation,
  Resource,
  ResourceRule,
} from '../../src/types/resource';

const user: AuthUser = {
  id: 'user-e2e',
  fullName: 'Andrei Ionescu',
  email: 'andrei@example.test',
  role: 'user',
  isActive: true,
  createdAt: '2026-01-01T10:00:00Z',
  updatedAt: '2026-01-01T10:00:00Z',
};

const resources: Resource[] = [
  {
    id: 'resource-1',
    name: 'Microscop Alpha',
    type: 'equipment',
    description: 'Microscop pentru cercetare biologică.',
    location: 'Laboratorul 1',
    state: 'available',
    specifications: { Mărire: '40x' },
    managerId: 'manager-e2e',
    isActive: true,
    createdAt: '2026-01-01T10:00:00Z',
    updatedAt: '2026-01-01T10:00:00Z',
  },
  {
    id: 'resource-2',
    name: 'Braț robotic',
    type: 'robot',
    description: 'Platformă robotică pentru experimente.',
    location: 'Laboratorul de robotică',
    state: 'maintenance',
    specifications: {},
    managerId: 'manager-e2e',
    isActive: true,
    createdAt: '2026-01-01T10:00:00Z',
    updatedAt: '2026-01-01T10:00:00Z',
  },
  {
    id: 'resource-3',
    name: 'Laborator de cercetare',
    type: 'laboratory',
    description: 'Spațiu de lucru pentru echipe.',
    location: 'Corpul A',
    state: 'available',
    specifications: {},
    managerId: 'manager-e2e',
    isActive: true,
    createdAt: '2026-01-01T10:00:00Z',
    updatedAt: '2026-01-01T10:00:00Z',
  },
  {
    id: 'resource-4',
    name: 'Sala Beta',
    type: 'room',
    description: 'Sală pentru sesiuni de lucru.',
    location: 'Corpul B',
    state: 'unavailable',
    specifications: {},
    managerId: 'manager-e2e',
    isActive: true,
    createdAt: '2026-01-01T10:00:00Z',
    updatedAt: '2026-01-01T10:00:00Z',
  },
  {
    id: 'resource-5',
    name: 'Cluster HPC',
    type: 'cluster',
    description: 'Resursă de calcul performant.',
    location: 'Centrul de date',
    state: 'available',
    specifications: {},
    managerId: 'manager-e2e',
    isActive: true,
    createdAt: '2026-01-01T10:00:00Z',
    updatedAt: '2026-01-01T10:00:00Z',
  },
];

for (let index = 5; index < 13; index += 1) {
  resources.push({
    ...resources[0],
    id: `resource-${index + 1}`,
    name: `Resursă ${index + 1}`,
  });
}

const rule: ResourceRule = {
  id: 'rule-e2e',
  resourceId: 'resource-1',
  resourceName: 'Microscop Alpha',
  title: 'Utilizarea microscopului',
  content: 'Folosește echipamentul după instruirea obligatorie.',
  createdAt: '2026-01-01T10:00:00Z',
  updatedAt: '2026-01-01T10:00:00Z',
};

const reservation: Reservation = {
  id: 'reservation-e2e',
  userId: user.id,
  resourceId: 'resource-1',
  startsAt: '2027-01-15T10:00:00Z',
  endsAt: '2027-01-15T11:00:00Z',
  purpose: 'Analiza probelor',
  teamName: null,
  status: 'confirmed',
  reviewedBy: 'manager-e2e',
  createdAt: '2026-12-01T10:00:00Z',
  updatedAt: '2026-12-01T10:00:00Z',
};

const notification = {
  id: 'notification-e2e',
  userId: user.id,
  reservationId: reservation.id,
  message: 'Rezervarea ta a fost confirmată.',
  type: 'booking_confirmed' as const,
  isRead: false,
  createdAt: '2026-12-01T10:00:00Z',
};

function formatDateTimeLocal(date: Date) {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

describe('main application', () => {
  beforeEach(() => {
    cy.intercept('GET', '**/api/auth/me', { body: user }).as('session');
    cy.intercept({ method: 'GET', pathname: '/api/resources' }, (request) => {
      const search = String(request.query.search ?? '').toLowerCase();
      const type = String(request.query.type ?? '');
      const state = String(request.query.state ?? '');
      const page = Number(request.query.page ?? 1);
      const pageSize = Number(request.query.pageSize ?? 12);
      const filtered = resources.filter(
        (resource) =>
          (!search ||
            `${resource.name} ${resource.description} ${resource.location}`
              .toLowerCase()
              .includes(search)) &&
          (!type || resource.type === type) &&
          (!state || resource.state === state),
      );

      request.reply({
        body: {
          data: filtered.slice((page - 1) * pageSize, page * pageSize),
          pagination: {
            page,
            pageSize,
            totalItems: filtered.length,
            totalPages: Math.ceil(filtered.length / pageSize),
          },
        },
      });
    }).as('resourceList');
    cy.intercept(
      { method: 'GET', pathname: '/api/resources/resource-1' },
      { body: resources[0] },
    ).as('resourceDetails');
    cy.intercept({ method: 'GET', pathname: '/api/rules' }, { body: [rule] });
    cy.intercept(
      { method: 'GET', pathname: '/api/calendar/events' },
      { body: [] },
    ).as('calendarEvents');
    cy.intercept(
      { method: 'GET', pathname: '/api/reservations' },
      { body: [reservation] },
    ).as('reservationList');
    cy.intercept(
      {
        method: 'POST',
        pathname: `/api/reservations/${reservation.id}/cancel`,
      },
      { body: { ...reservation, status: 'cancelled' } },
    ).as('cancelReservation');
    cy.intercept({ method: 'GET', pathname: '/api/waitlist' }, { body: [] });
    cy.intercept('POST', '**/api/waitlist').as('createWaitlistEntry');
    cy.intercept(
      { method: 'GET', pathname: '/api/notifications' },
      { body: [notification] },
    );
    cy.intercept(
      { method: 'POST', pathname: '/api/notifications/read-all' },
      { statusCode: 204 },
    ).as('markAllNotificationsRead');
    cy.intercept({ method: 'GET', pathname: '/api/feedback' }, { body: [] });
    cy.intercept('POST', '**/api/feedback', {
      statusCode: 201,
      body: {
        id: 'feedback-e2e',
        userId: user.id,
        resourceId: 'resource-1',
        resourceName: 'Microscop Alpha',
        rating: 5,
        message: 'Foarte util pentru cercetare.',
        createdAt: '2026-12-01T10:00:00Z',
      },
    }).as('submitFeedback');
    cy.intercept('POST', '**/api/reservations', {
      statusCode: 201,
      body: reservation,
    }).as('createReservation');

    cy.visit('/');
    cy.wait('@session');
  });

  it('loads the dashboard and the signed-in user navigation', () => {
    cy.contains('h1', 'Bună dimineața').should('be.visible');
    cy.contains('strong', user.fullName).should('be.visible');
    cy.contains('.stat', 'Resurse active').should('contain', '13');
    cy.get('nav[aria-label="Navigare principală"]')
      .contains('button', 'Catalog resurse')
      .should('be.visible');
  });

  it('searches the catalog by resource name', () => {
    cy.contains('button', 'Catalog resurse').click();
    cy.get(
      'input[placeholder="Caută după nume, descriere sau locație..."]',
    ).type('Microscop Alpha');

    cy.contains('button', 'Microscop Alpha').should('be.visible');
    cy.contains('button', 'Braț robotic').should('not.exist');
  });

  it('filters catalog resources by category', () => {
    cy.contains('button', 'Catalog resurse').click();
    cy.contains('button', 'Robotică').click();

    cy.contains('button', 'Braț robotic').should('be.visible');
    cy.contains('button', 'Microscop Alpha').should('not.exist');
  });

  it('filters catalog resources by availability state', () => {
    cy.contains('button', 'Catalog resurse').click();
    cy.get('select[aria-label="Stare resursă"]').select('maintenance');

    cy.contains('button', 'Braț robotic').should('be.visible');
    cy.contains('button', 'Microscop Alpha').should('not.exist');
  });

  it('moves to the next catalog page', () => {
    cy.contains('button', 'Catalog resurse').click();
    cy.contains('Pagina 1 din 2').should('be.visible');
    cy.contains('button', 'Înainte').click();

    cy.contains('Pagina 2 din 2').should('be.visible');
    cy.contains('button', 'Resursă 13').should('be.visible');
  });

  it('opens a resource detail and returns to the catalog', () => {
    cy.contains('button', 'Catalog resurse').click();
    cy.contains('button', 'Microscop Alpha').click();
    cy.wait('@resourceDetails');

    cy.contains('h2', 'Microscop Alpha').should('be.visible');
    cy.contains('h2', 'Specificații tehnice').should('be.visible');
    cy.contains('40x').should('be.visible');
    cy.contains('strong', rule.title).should('be.visible');

    cy.contains('button', 'Înapoi la catalog').click();
    cy.contains('h1', 'Catalog resurse').should('be.visible');
  });

  it('switches calendar views and advances the displayed interval', () => {
    cy.contains('button', 'Calendar disponibilitate').click();
    cy.get('#calendar-resource').select('resource-1');
    cy.wait('@calendarEvents');
    cy.get('[aria-label="Vizualizare calendar"]')
      .contains('button', 'Lună')
      .click();
    cy.get('[aria-label="Vizualizare calendar"]')
      .contains('button', 'Lună')
      .should('have.attr', 'aria-pressed', 'true');

    cy.get('.calendar-title')
      .invoke('text')
      .then((currentTitle) => {
        cy.get('button[aria-label="Interval următor"]').click();
        cy.get('.calendar-title').should(($title) =>
          expect($title.text()).not.to.equal(currentTitle),
        );
      });
  });

  it('submits a resource booking request', () => {
    cy.contains('button', 'Rezervare nouă').click();
    cy.contains('label', 'Resursă').find('select').select('resource-1');
    cy.contains('label', 'Început').find('input').type('2027-01-15T10:00');
    cy.contains('label', 'Sfârșit').find('input').type('2027-01-15T11:00');
    cy.get(
      'textarea[placeholder="Descrie scopul sesiunii de cercetare..."]',
    ).type('Analiza probelor');
    cy.contains('button', 'Trimite cererea').click();

    cy.wait('@createReservation').its('request.body').should('include', {
      resourceId: 'resource-1',
      purpose: 'Analiza probelor',
    });
    cy.contains('h2', 'Cerere trimisă').should('be.visible');
  });

  it('cancels a confirmed reservation', () => {
    cy.contains('button', 'Rezervările mele').click();
    cy.contains('h2', reservation.purpose).should('be.visible');
    cy.contains('button', 'Anulează').click();

    cy.wait('@cancelReservation');
    cy.contains('.panel', reservation.purpose).should('contain', 'cancelled');
  });

  it('validates waitlist requirements before sending a request', () => {
    cy.contains('button', 'Lista de așteptare').click();
    cy.contains('label', 'Resursă').find('select').select('resource-1');
    const start = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const end = new Date(start.getTime() + 60 * 60 * 1000);
    cy.contains('label', 'Început')
      .find('input')
      .type(formatDateTimeLocal(start));
    cy.contains('label', 'Sfârșit')
      .find('input')
      .type(formatDateTimeLocal(end));
    cy.contains('label', 'Cerințe suplimentare (JSON)')
      .find('textarea')
      .clear()
      .type('[]');
    cy.contains('button', 'Alătură-te listei').click();

    cy.contains('Introdu un obiect JSON valid pentru cerințe.').should(
      'be.visible',
    );
    cy.get('@createWaitlistEntry.all').should('have.length', 0);
  });

  it('marks all notifications as read', () => {
    cy.contains('button', 'Notificări').click();
    cy.contains(notification.message).should('be.visible');
    cy.get('.notification-card.unread').should('have.length', 1);
    cy.contains('button', 'Marchează toate citite').click();

    cy.wait('@markAllNotificationsRead');
    cy.get('.notification-card.unread').should('not.exist');
  });

  it('sends feedback with a selected resource and rating', () => {
    cy.contains('button', 'Feedback').click();
    cy.contains('label', 'Resursă').find('select').select('resource-1');
    cy.get('button[aria-label="5 stele"]').click();
    cy.contains('label', 'Mesaj')
      .find('textarea')
      .type('Foarte util pentru cercetare.');
    cy.contains('button', 'Trimite feedback').click();

    cy.wait('@submitFeedback').its('request.body').should('include', {
      resourceId: 'resource-1',
      rating: 5,
      message: 'Foarte util pentru cercetare.',
    });
    cy.contains('Mulțumim pentru feedback!').should('be.visible');
  });

  it('displays the usage rules', () => {
    cy.contains('button', 'Reguli de utilizare').click();

    cy.contains('h2', rule.title).should('be.visible');
    cy.contains(rule.content).should('be.visible');
  });
});
