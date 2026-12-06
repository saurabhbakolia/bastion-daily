import { expect, test } from "@playwright/test";

test.skip(process.env.PRACTICE_TEST !== "true", "Requires a build:vercel static preview.");

test("static practice supports editing, both battle buttons, persistence, and result copying without an API", async ({page,context}) => {
  const apiRequests: string[] = [];
  const errors: string[] = [];
  page.on("request", request => { if (new URL(request.url()).pathname.startsWith("/api/")) apiRequests.push(request.url()); });
  page.on("pageerror", error => errors.push(error.message));
  await context.grantPermissions(["clipboard-read","clipboard-write"]);
  await page.goto("/");
  await expect(page.getByRole("status")).toContainText("Browser practice");
  await expect(page.getByRole("button",{name:"SIMULATE",exact:true})).toBeEnabled();
  await expect(page.getByRole("button",{name:"TEST DEFENSE",exact:true})).toBeEnabled();
  await expect(page.getByRole("button",{name:"⚔ Raid",exact:true})).toBeDisabled();
  await expect(page.getByRole("button",{name:"Publish Fortress",exact:true})).toBeDisabled();
  await page.getByRole("button",{name:"Archer ◉ 3",exact:true}).click();
  await page.getByRole("button",{name:"Empty at 1, 1",exact:true}).click();
  await page.reload();
  await expect(page.getByRole("button",{name:"Archer at 1, 1",exact:true})).toBeVisible();
  await page.getByRole("combobox",{name:"Replay speed"}).selectOption("4");
  await page.getByRole("button",{name:"SIMULATE",exact:true}).click();
  await expect(page.getByRole("status")).toContainText("Practice complete",{timeout:25_000});
  await page.getByRole("button",{name:"TEST DEFENSE",exact:true}).click();
  await expect(page.locator(".wave-count")).toContainText("3/3",{timeout:30_000});
  await expect(page.getByRole("status")).toContainText("Practice complete");
  await page.getByRole("button",{name:"Copy Summary",exact:true}).click();
  await expect(page.getByRole("status")).toContainText("Summary copied");
  await page.getByRole("button",{name:"Leaderboard",exact:false}).click();
  await expect(page.getByRole("dialog")).toContainText("Community rankings are available in the Reddit game");
  await page.keyboard.press("Escape");
  await page.getByRole("button",{name:"Support & privacy",exact:true}).click();
  await expect(page.getByRole("dialog")).toContainText("Only your draft fortress is saved in this browser");
  expect(apiRequests).toEqual([]);
  expect(errors).toEqual([]);
});

test("a Reddit context always uses the real API and never hides connection errors with browser practice", async ({page}) => {
  await page.addInitScript(() => {
    Object.defineProperty(globalThis,"devvit",{value:{context:{subredditName:"BastionTest",postId:"t3_example"}},configurable:true});
  });
  await page.route("**/api/daily", route => route.fulfill({status:503,contentType:"application/json",body:JSON.stringify({ok:false,error:"Reddit service unavailable"})}));
  await page.goto("/");
  await expect(page.getByRole("status")).toContainText("Reddit service unavailable");
  await expect(page.getByRole("button",{name:"SIMULATE",exact:true})).toBeDisabled();
  await expect(page.locator(".game-footer")).not.toContainText("Browser practice");
});
