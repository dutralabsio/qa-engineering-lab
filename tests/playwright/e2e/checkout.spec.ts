import { test, expect } from "@playwright/test";
import { SandboxPage } from "../pages/SandboxPage";

test.describe("PulseCommerce E2E · Web & Mobile @e2e @regression", () => {
  test("@smoke bloqueia criação de pedido sem autenticação prévia", async ({ page }) => {
    const sandbox = new SandboxPage(page);
    await sandbox.goto();
    await sandbox.createOrder("PRD-02", "Visitante Anônimo");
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

    const statusBadge = page.getByTestId(`order-status-${orderId}`);
    await expect(statusBadge).toHaveText("created");

    const payBtn = page.getByTestId(`mark-paid-${orderId}`);
    await payBtn.scrollIntoViewIfNeeded();
    await expect(payBtn).toBeVisible();
    await payBtn.evaluate((el) => (el as HTMLElement).click());

    await expect(statusBadge).toHaveText("paid");
  });

  test("@regression rejeita credenciais inválidas com feedback visual", async ({ page }) => {
    const sandbox = new SandboxPage(page);
    await sandbox.goto();
    await sandbox.login("invalido@lab.local", "SenhaErrada!");
    await expect(page.getByTestId("login-feedback")).toContainText("Credenciais inválidas");
  });
});
