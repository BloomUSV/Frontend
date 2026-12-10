/// <reference types="cypress" />

// TC-17: Test E2E UI - Autentificare utilizator
// Locatie: Frontend/cypress/e2e/login.cy.js

const SEL = {
  email: 'input[type="email"]',
  pass: 'input[type="password"]',
  loginBtn: 'form.login-card button.primary',
  alert: '.api-alert',
  logoutBtn: 'button[title="Deconectare"]',
  navCatalog: 'nav button:contains("Catalog resurse")',
};

// SCHIMBA cu contul tau de test (parola de minim 12 caractere)
const VALID_USER = 'test.user@example.com';
const VALID_PASS = 'C7-8qrTSOGGgcyA7x6LwGVFLFZrJnPXm';
const WRONG_PASS = 'parola_gresita_999';

describe('TC-17 - Test E2E UI - Autentificare utilizator', () => {
  beforeEach(() => {
    cy.clearAllCookies();
    cy.clearAllLocalStorage();
    cy.clearAllSessionStorage();
    cy.visit('/');
  });

  it('Pas 1: formularul de autentificare se afiseaza', () => {
    cy.contains('h2', 'Bine ai revenit').should('be.visible');
    cy.get(SEL.email).should('be.visible');
    cy.get(SEL.pass).should('be.visible');
    cy.get(SEL.loginBtn).should('be.visible').and('contain.text', 'Autentificare');
  });

  it('Pas 2: Login cu campurile goale afiseaza validare, fara autentificare', () => {
    cy.get(SEL.loginBtn).click();
    cy.get(SEL.email).then(($el) => {
      expect($el[0].validity.valueMissing).to.be.true;
      expect($el[0].validationMessage).to.not.be.empty;
    });
    cy.contains('h2', 'Bine ai revenit').should('be.visible');
    cy.get(SEL.logoutBtn).should('not.exist');
  });

  it('Pas 3: utilizator valid + parola gresita afiseaza eroare', () => {
    cy.get(SEL.email).type(VALID_USER);
    cy.get(SEL.pass).type(WRONG_PASS, { log: false });
    cy.get(SEL.loginBtn).click();
    cy.get(SEL.alert).should('be.visible');
    cy.contains('h2', 'Bine ai revenit').should('be.visible');
  });

  it('Pas 4-5: login corect, apoi se afiseaza catalogul', () => {
    cy.get(SEL.email).type(VALID_USER);
    cy.get(SEL.pass).type(VALID_PASS, { log: false });
    cy.get(SEL.loginBtn).click();

    cy.get(SEL.logoutBtn).should('be.visible');
    cy.contains('h2', 'Bine ai revenit').should('not.exist');

    cy.get(SEL.navCatalog).click();
    cy.contains('h1', 'Catalog resurse').should('be.visible');
    cy.contains('resurse găsite').should('be.visible');
  });

  it('Pas 6: Logout delogheaza si revine la pagina de login', () => {
    cy.get(SEL.email).type(VALID_USER);
    cy.get(SEL.pass).type(VALID_PASS, { log: false });
    cy.get(SEL.loginBtn).click();
    cy.get(SEL.logoutBtn).should('be.visible').click();

    cy.contains('h2', 'Bine ai revenit').should('be.visible');
    cy.get(SEL.loginBtn).should('be.visible');
  });
});
