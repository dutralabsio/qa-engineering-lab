import { test, expect } from "@playwright/test";
import { SandboxPage } from "../pages/SandboxPage";

test.describe("PulseCommerce E2E · Web & Mobile @e2e @regression", () => {
  test("@smoke bloqueia criação de pedido sem autenticação prévia", async ({ page }) => {
    const sandbox = new SandboxPage(page);
    await sandbox.goto();
    await sandbox.createOrder("PRD-02", "Visitante Anónimo");
    await expect(page.getByTestId("order-feedback")).toContainText(
      "Faça login antes de criar um pedido."
    );
  });

  test("@e2e realiza login, aplica cupão QA10 e confirma pagamento", async ({ page }) => {
    const sandbox = new SandboxPage(page);
    await sandbox.goto();

    await sandbox.login("qa.pleno@lab.local", "Qa@2026!");
    await expect(page.getByTestId("auth-status")).toContainText("Autenticado: qa.pleno@lab.local");

    await sandbox.createOrder("PRD-01", "Playwright POM User", "QA10");
    await expect(page.getByTestId("order-feedback")).toContainText("Total R$ 1620.00");

    const feedbackText = (await page.getByTestId("order-feedback").textContent()) || "";
    const idMatch = feedbackText.match(/ORD-\d+/);
    expect(idMatch).not.toBeNull();
    const orderId = idMatch![0];

    await expect(page.getByTestId(`order-status-${orderId}`)).toHaveText("created");
    await page.getByTestId(`mark-paid-${orderId}`).click();
    await expect(page.getByTestId(`order-status-${orderId}`)).toHaveText("paid");
  });

  test("@regression rejeita credenciais inválidas com feedback visual", async ({ page }) => {
    const sandbox = new SandboxPage(page);
    await sandbox.goto();
    await sandbox.login("invalido@lab.local", "SenhaErrada!");
    await expect(page.getByTestId("login-feedback")).toContainText("Credenciais inválidas");
  });
});