import { expect, test } from "@playwright/test";

import { addTea, signIn } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!window.sessionStorage.getItem("e2e-init")) {
      window.localStorage.setItem("czarka.language", JSON.stringify("en"));
      window.localStorage.setItem("czarka.sound", "false");
      window.sessionStorage.setItem("e2e-init", "1");
    }
  });
});

test("sign in, build a shelf, brew with the timer and replay the brew", async ({ page }) => {
  await signIn(page, "Mei");
  await expect(page.getByText("Your shelf is still empty")).toBeVisible();

  await addTea(page, { name: "Da Hong Pao", kind: "Oolong", origin: "Wuyi" });
  await page.locator(".tea-hero").getByRole("link", { name: "Brew", exact: true }).click();

  // Preparation: preset for gongfu oolong, then make the first steep 5 s.
  await expect(page.getByLabel("Tea")).toHaveValue(/\d+/);
  await expect(page.getByLabel("Temperature (°C)")).toHaveValue("95");
  await page.getByRole("button", { name: "Start brewing" }).click();
  for (let i = 0; i < 3; i += 1) await page.getByRole("button", { name: "5 seconds shorter" }).click();
  await expect(page.getByTestId("timer-time")).toHaveText("0:05");

  // Infusion 1 runs to the end.
  await page.getByRole("button", { name: "Pour & start" }).click();
  await expect(page.getByText("Pour off the tea")).toBeVisible({ timeout: 8_000 });
  await expect(page.locator(".steep__list li")).toHaveCount(1);
  await expect(page.locator(".steep__list li").first()).toContainText("5 s");

  // Infusion 2 is poured off early.
  await page.getByRole("button", { name: "Next infusion" }).click();
  await page.getByRole("button", { name: "Pour & start" }).click();
  await page.waitForTimeout(1_200);
  await page.getByRole("button", { name: "Pour off now" }).click();
  await expect(page.locator(".steep__list li")).toHaveCount(2);

  // A reload keeps the brew in progress.
  await page.reload();
  await expect(page.locator(".steep__list li")).toHaveCount(2);

  await page.getByRole("button", { name: "Finish & rate →" }).click();
  await page.getByRole("radiogroup", { name: "Overall rating", exact: true }).getByRole("radio", { name: "Rating 9 of 10" }).click();
  await page.getByRole("button", { name: "roasted" }).click();
  await page.getByLabel(/^Notes/).fill("Mineral, long finish.");
  await page.getByRole("button", { name: "Save to journal" }).click();

  // The saved session.
  await expect(page.getByRole("heading", { name: "Da Hong Pao" })).toBeVisible();
  await expect(page.getByRole("img", { name: "Rating 9 of 10" })).toBeVisible();
  await expect(page.getByText("Mineral, long finish.")).toBeVisible();
  await expect(page.locator(".steeps li")).toHaveCount(2);

  // It shows up in the journal and on the shelf.
  await page.getByRole("link", { name: "Journal" }).click();
  await expect(page.locator(".session-row__tea")).toHaveText(/Da Hong Pao/);
  await page.getByRole("link", { name: "Shelf" }).click();
  await expect(page.getByText("1 brew")).toBeVisible();

  // Replay brings back the same parameters and steep times.
  await page.getByRole("link", { name: "Journal" }).click();
  await page.getByRole("link", { name: /Replay this brew/ }).click();
  await expect(page.getByText(/Replaying the brew from/)).toBeVisible();
  await expect(page.locator(".plan__chips li").first()).toContainText("5 s");
  await page.getByRole("button", { name: "Start brewing" }).click();
  await expect(page.getByTestId("timer-time")).toHaveText("0:05");
});

test("journal entries can be added by hand, edited and deleted", async ({ page }) => {
  await signIn(page);
  await addTea(page, { name: "Sencha", kind: "Green" });

  await page.goto("/sessions/new");
  await page.getByLabel("Tea").selectOption({ label: "Sencha · Green" });
  await page.getByRole("radio", { name: "Kyusu" }).check({ force: true });
  await page.getByRole("button", { name: "+ Add infusion" }).click();
  await page.getByRole("radiogroup", { name: "Overall rating", exact: true }).getByRole("radio", { name: "Rating 6 of 10" }).click();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("heading", { name: "Sencha" })).toBeVisible();
  await expect(page.getByText("Kyusu").first()).toBeVisible();

  await page.getByRole("link", { name: "Edit" }).click();
  await page.getByRole("radiogroup", { name: "Overall rating", exact: true }).getByRole("radio", { name: "Rating 7 of 10" }).click();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("img", { name: "Rating 7 of 10" })).toBeVisible();

  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Yes, delete" }).click();
  await expect(page.getByText(/Your journal is empty/)).toBeVisible();
});

test("users only see their own teas", async ({ page, context }) => {
  await signIn(page, "First");
  await addTea(page, { name: "Private Pu-erh", kind: "Dark / pu-erh" });
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("button", { name: "Enter" })).toBeVisible();
  await context.clearCookies();

  await signIn(page, "Second");
  await page.goto("/teas");
  await expect(page.getByText("There is no tea here yet.")).toBeVisible();
  await expect(page.getByText("Private Pu-erh")).toHaveCount(0);
});

test("the interface switches between Polish and English", async ({ page }) => {
  await signIn(page);
  await page.getByRole("button", { name: "PL" }).click();
  await expect(page.getByRole("heading", { name: "Co dziś parzymy?" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Półka" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("link", { name: "Dziennik" })).toBeVisible();
  await page.getByRole("button", { name: "EN" }).click();
  await expect(page.getByRole("link", { name: "Journal" })).toBeVisible();
});
