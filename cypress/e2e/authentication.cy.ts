describe('authentication form', () => {
  beforeEach(() => {
    cy.intercept('GET', '**/api/auth/me', {
      statusCode: 401,
      body: {},
    }).as('session');

    cy.visit('/');
    cy.wait('@session');
  });

  it('shows the sign-in form and institutional account guidance', () => {
    cy.contains('h2', 'Bine ai revenit').should('be.visible');
    cy.contains('Autentifică-te folosind contul instituțional USV.').should(
      'be.visible',
    );
    cy.contains('Conturile manager și administrator pot gestiona resurse.').should(
      'be.visible',
    );
    cy.contains('button', 'Autentificare').should('be.visible');
  });

  it('requires an email address in the sign-in form', () => {
    cy.contains('label', 'Adresă de e-mail')
      .find('input')
      .should(($input) => {
        expect($input).to.have.attr('type', 'email');
        expect($input).to.have.attr('required');
        expect($input).to.have.attr('autocomplete', 'username');
      });
  });

  it('masks the sign-in password and uses current-password autocomplete', () => {
    cy.contains('label', 'Parolă')
      .find('input')
      .should(($input) => {
        expect($input).to.have.attr('type', 'password');
        expect($input).to.have.attr('required');
        expect($input).to.have.attr('autocomplete', 'current-password');
      });
  });

  it('opens registration and displays its account creation guidance', () => {
    cy.contains('button', 'Înregistrează-te').click();

    cy.contains('h2', 'Creează un cont').should('be.visible');
    cy.contains(
      'Înregistrează-te pentru a rezerva resursele universității.',
    ).should('be.visible');
    cy.contains('Folosește o parolă de cel puțin 12 caractere.').should(
      'be.visible',
    );
    cy.contains('button', 'Creează contul').should('be.visible');
  });

  it('requires a full name of at most 200 characters for registration', () => {
    cy.contains('button', 'Înregistrează-te').click();

    cy.contains('label', 'Nume complet')
      .find('input')
      .should(($input) => {
        expect($input).to.have.attr('type', 'text');
        expect($input).to.have.attr('required');
        expect($input).to.have.attr('maxlength', '200');
        expect($input).to.have.attr('autocomplete', 'name');
      });
  });

  it('requires a valid email address for registration', () => {
    cy.contains('button', 'Înregistrează-te').click();

    cy.contains('label', 'Adresă de e-mail')
      .find('input')
      .should(($input) => {
        expect($input).to.have.attr('type', 'email');
        expect($input).to.have.attr('required');
        expect($input).to.have.attr('autocomplete', 'username');
      });
  });

  it('enforces the registration password length and autocomplete policy', () => {
    cy.contains('button', 'Înregistrează-te').click();

    cy.contains('label', 'Parolă')
      .find('input')
      .should(($input) => {
        expect($input).to.have.attr('type', 'password');
        expect($input).to.have.attr('required');
        expect($input).to.have.attr('minlength', '12');
        expect($input).to.have.attr('maxlength', '72');
        expect($input).to.have.attr('autocomplete', 'new-password');
      });
  });

  it('requires a matching-length confirmation password', () => {
    cy.contains('button', 'Înregistrează-te').click();

    cy.contains('label', 'Confirmă parola')
      .find('input')
      .should(($input) => {
        expect($input).to.have.attr('type', 'password');
        expect($input).to.have.attr('required');
        expect($input).to.have.attr('minlength', '12');
        expect($input).to.have.attr('maxlength', '72');
        expect($input).to.have.attr('autocomplete', 'new-password');
      });
  });

  it('rejects mismatched passwords without sending a registration request', () => {
    cy.intercept('POST', '**/api/auth/register').as('register');
    cy.contains('button', 'Înregistrează-te').click();
    cy.contains('label', 'Nume complet').find('input').type('Test Student');
    cy.contains('label', 'Adresă de e-mail')
      .find('input')
      .type('student@example.test');
    cy.contains('label', 'Parolă').find('input').type('ValidPassword12!');
    cy.contains('label', 'Confirmă parola')
      .find('input')
      .type('DifferentPassword12!');
    cy.contains('button', 'Creează contul').click();

    cy.contains('Parolele nu coincid.').should('be.visible');
    cy.get('@register.all').should('have.length', 0);
  });

  it('shows the API error when sign-in is rejected', () => {
    cy.intercept('POST', '**/api/auth/login', {
      statusCode: 401,
      body: {
        code: 'INVALID_CREDENTIALS',
        message: 'Date de autentificare invalide.',
      },
    }).as('login');

    cy.contains('label', 'Adresă de e-mail')
      .find('input')
      .type('student@example.test');
    cy.contains('label', 'Parolă').find('input').type('not-a-real-password');
    cy.contains('button', 'Autentificare').click();

    cy.wait('@login');
    cy.contains('Date de autentificare invalide.').should('be.visible');
  });
});
