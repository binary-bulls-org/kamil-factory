import { expect } from "@playwright/test";

let counter = 0;

/** Sign in through the developer login as a brand-new user. */
export async function signIn(page, name = "Tester") {
  counter += 1;
  const email = `e2e-${Date.now()}-${counter}@example.com`;
  await page.goto("/");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel(/^Name/).fill(name);
  await page.getByRole("button", { name: "Enter" }).click();
  await expect(page.getByRole("heading", { name: "What shall we brew today?" })).toBeVisible();
  return email;
}

export async function addTea(page, { name, kind = "Oolong", origin = "" }) {
  await page.goto("/teas/new");
  await page.getByLabel("Name").fill(name);
  await page.getByText(kind, { exact: true }).click();
  if (origin) await page.getByLabel(/^Origin/).fill(origin);
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
}
