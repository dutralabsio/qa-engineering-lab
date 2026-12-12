const { defineConfig } = require("cypress");

module.exports = defineConfig({
  video: false,
  screenshotOnRunFailure: true,
  e2e: {
    baseUrl: process.env.SANDBOX_URL || "http://127.0.0.1:4101",
    specPattern: "tests/cypress/e2e/**/*.cy.{js,ts}",
    supportFile: false
  }
});