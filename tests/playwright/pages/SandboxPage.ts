import { expect, type Page } from "@playwright/test";

export class SandboxPage {
  constructor(private readonly page: Page) {}

  async goto() {
    await this.page.goto("/");
    await expect(this.page.getByTestId("app-title")).toContainText("PulseCommerce QA Sandbox");
  }

  async login(email: string, password: string) {
    await this.page.getByTestId("login-email").fill(email);
    await this.page.getByTestId("login-password").fill(password);
    await this.page.getByTestId("login-submit").click();
  }

  async createOrder(productId: string, customerName: string, coupon = "") {
    await this.page.getByTestId("checkout-customer").fill(customerName);
    await this.page.getByTestId("checkout-coupon").fill(coupon);
    await this.page.getByTestId(`buy-${productId}`).click();
  }
}