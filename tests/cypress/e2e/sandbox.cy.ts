describe("PulseCommerce Cypress E2E · Intercept & Fluxo Crítico", () => {
  it("intercepta POST /api/orders e valida desconto QA10 no browser", () => {
    cy.intercept("POST", "/api/auth/login").as("loginReq");
    cy.intercept("POST", "/api/orders").as("createOrderReq");

    cy.visit("/");
    cy.get("[data-testid='login-submit']").click();
    cy.wait("@loginReq").its("response.statusCode").should("eq", 200);

    cy.get("[data-testid='checkout-customer']").clear().type("Cypress E2E User");
    cy.get("[data-testid='checkout-coupon']").clear().type("QA10");
    cy.get("[data-testid='buy-PRD-03']").click();

    cy.wait("@createOrderReq").then((interception) => {
      expect(interception.response?.statusCode).to.eq(201);
      expect(interception.response?.body.total).to.eq(378);
    });

    cy.get("[data-testid='order-feedback']").should("contain.text", "Total R$ 378.00");
  });
});