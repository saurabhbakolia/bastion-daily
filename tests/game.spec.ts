import { expect, test } from "@playwright/test";

test("visual How to Play guide works on desktop and mobile without a game connection", async ({page}) => {
  await page.route("**/api/daily", route => route.fulfill({status:503, contentType:"application/json", body:JSON.stringify({ok:false,error:"Game unavailable"})}));
  for (const [width,height] of [[1024,768],[320,568]]) {
    await page.setViewportSize({width,height});
    await page.goto("/");
    const help = page.getByRole("button",{name:"How to Play",exact:false});
    await help.click();
    const dialog = page.getByRole("dialog",{name:"How to Play",exact:true});
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("heading",{name:"Your little castle needs you!"})).toBeVisible();
    const screenshot = dialog.getByRole("img");
    await expect(screenshot).toBeVisible();
    await expect.poll(() => screenshot.evaluate((image:HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
    expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    await page.screenshot({path:`test-results/how-to-play-${width}.png`});
    await dialog.getByRole("button",{name:"Next →"}).click();
    await expect(dialog.getByRole("heading",{name:"Build, watch, improve"})).toBeVisible();
    await expect.poll(() => dialog.getByRole("img").evaluate((image:HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
    await dialog.getByRole("button",{name:"Next →"}).click();
    await expect(dialog.getByRole("heading",{name:"Challenge the community"})).toBeVisible();
    await dialog.getByRole("button",{name:"← Back"}).click();
    await expect(dialog.getByRole("heading",{name:"Build, watch, improve"})).toBeVisible();
    await dialog.getByRole("button",{name:"4. All controls"}).click();
    await expect(dialog.getByRole("heading",{name:"Every button, explained"})).toBeVisible();
    await expect(dialog).toContainText("Retry connection / Retry save");
    await expect(dialog).toContainText("Support & privacy");
    await dialog.getByRole("button",{name:"Let's play!"}).click();
    await expect(dialog).not.toBeVisible();
    await help.click();
    await expect(dialog.getByRole("button",{name:"1. Start here"})).toHaveAttribute("aria-pressed","true");
    await page.keyboard.press("Escape");
    await expect(dialog).not.toBeVisible();
  }
});

test("support and privacy remain available when the game API fails", async ({page}) => {
  await page.route("**/api/daily", route => route.fulfill({status:503, contentType:"application/json", body:JSON.stringify({ok:false,error:"Game unavailable"})}));
  await page.setViewportSize({width:320,height:568});
  await page.goto("/");
  await expect(page.getByRole("status")).toContainText("Game unavailable");
  await page.getByRole("button",{name:"Support & privacy",exact:true}).click();
  const dialog = page.getByRole("dialog",{name:"Support & privacy"});
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("14 days after their last update");
  await expect(dialog).toContainText("Streak records have no automatic expiry");
  await expect(dialog).toContainText("contact the developer running the preview");
  await expect(dialog.getByRole("link",{name:"Report a problem"})).toHaveCount(0);
  await page.getByRole("button",{name:"Close dialog"}).click();
  await expect(dialog).not.toBeVisible();
});

test("support uses the hosting community and prepares private messages without sending them", async ({page}) => {
  await page.addInitScript(() => {
    Object.defineProperty(globalThis,"devvit",{value:{context:{subredditName:"BastionTest",postId:"t3_example"}},configurable:true});
  });
  await page.goto("/");
  await page.getByRole("button",{name:"Support & privacy",exact:true}).click();
  const dialog = page.getByRole("dialog",{name:"Support & privacy"});
  for (const [name, subject] of [["Report a problem","Bastion Daily — problem report"],["Ask about my data","Bastion Daily — data request"]]) {
    const url = new URL((await dialog.getByRole("link",{name,exact:true}).getAttribute("href"))!);
    expect(url.origin).toBe("https://www.reddit.com");
    expect(url.pathname).toBe("/message/compose");
    expect(url.searchParams.get("to")).toBe("/r/BastionTest");
    expect(url.searchParams.get("subject")).toBe(subject);
    expect(url.searchParams.get("message")).toContain("https://www.reddit.com/comments/example/");
  }
  await expect(dialog).toContainText("Opening it sends nothing");
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
});

test("all build controls, playback, persistence, leaderboard, and ranked raids", async ({ page, context }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await expect(page.getByRole("button", {name:"Publish Fortress",exact:true})).toBeEnabled();
  await page.getByRole("button",{name:"Archer ◉ 3",exact:true}).click();
  const empty=page.getByRole("button",{name:"Empty at 1, 1",exact:true});
  await empty.click();
  await expect(page.getByRole("button",{name:"Archer at 1, 1",exact:true})).toBeVisible();
  await page.getByRole("button",{name:"Undo",exact:false}).click();
  await expect(empty).toBeVisible();
  await page.getByRole("button",{name:"Barricade ◉ 5",exact:true}).click();
  await empty.press("Enter");
  await expect(page.getByRole("button",{name:"Barricade at 1, 1",exact:true})).toBeVisible();
  await page.getByRole("button",{name:"Restart",exact:false}).click();
  await expect(empty).toBeVisible();
  await page.getByRole("button",{name:"How to Play",exact:false}).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await page.getByRole("combobox",{name:"Replay speed"}).selectOption("4");
  await page.getByRole("button",{name:"SIMULATE",exact:true}).click();
  await expect(page.getByRole("button",{name:"■ Stop",exact:true})).toBeVisible();
  await page.getByRole("button",{name:"■ Stop",exact:true}).click();
  await expect(page.getByRole("button",{name:"SIMULATE",exact:true})).toBeEnabled();
  await page.getByRole("button",{name:"TEST DEFENSE",exact:true}).click();
  await expect(page.getByText("Practice complete.",{exact:false})).toBeVisible({timeout:30_000});
  await expect(page.locator(".wave-count")).toContainText("3/3");
  await page.getByRole("button",{name:"Copy Summary",exact:true}).click();
  await expect(page.getByRole("status")).toContainText("Summary copied");
  await page.getByRole("button",{name:"Publish Fortress",exact:true}).click();
  await expect(page.getByRole("button",{name:"✓ Published",exact:true})).toBeDisabled();
  await page.getByRole("button",{name:"Leaderboard",exact:false}).click();
  const own = await page.evaluate(async()=> (await (await fetch("/api/daily")).json()).data.playerId as string);
  await expect(page.locator(".leaderboard-content li").filter({hasText:own})).toHaveCount(1);
  await page.keyboard.press("Escape");
  await page.getByRole("button",{name:"⚔ Raid",exact:true}).click();
  await expect(page.getByRole("button",{name:"Empty at 1, 1",exact:true})).toHaveAttribute("aria-disabled","true");
  await page.getByRole("button",{name:"SIMULATE",exact:true}).click();
  await expect(page.getByRole("status")).toContainText("Raid verified and saved",{timeout:25_000});
  await expect(page.locator(".wave-count")).toContainText("1/3");
  const first=await page.evaluate(async()=> (await (await fetch("/api/daily")).json()).data);
  await page.getByRole("button",{name:"SIMULATE",exact:true}).click();
  await expect(page.getByRole("status")).toContainText("Raid verified and saved",{timeout:25_000});
  const second=await page.evaluate(async()=> (await (await fetch("/api/daily")).json()).data);
  expect(second.fortress.raids).toBe(first.fortress.raids);
  await page.reload();
  await expect(page.getByRole("button",{name:"✓ Published",exact:true})).toBeDisabled();
  expect(errors).toEqual([]);
  await page.screenshot({path:"test-results/bastion-desktop.png"});
});

test("no page scrolling or clipped actions at desktop, mobile, and short heights", async ({page}) => {
  for (const [width,height] of [[1024,768],[390,844],[320,568],[667,375]]) {
    await page.setViewportSize({width,height}); await page.goto("/");
    await expect(page.getByRole("button",{name:"SIMULATE",exact:true})).toBeEnabled();
    const sizes=await page.evaluate(()=>({ width:innerWidth,height:innerHeight,scrollWidth:document.documentElement.scrollWidth,scrollHeight:document.documentElement.scrollHeight,buttons:[...document.querySelectorAll(".build-card,.action-buttons button,.footer-actions button")].map(button=>{const r=button.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom};}) }));
    expect(sizes.scrollWidth).toBeLessThanOrEqual(width); expect(sizes.scrollHeight).toBeLessThanOrEqual(height);
    for(const r of sizes.buttons) {expect(r.x).toBeGreaterThanOrEqual(0); expect(r.y).toBeGreaterThanOrEqual(0); expect(r.right).toBeLessThanOrEqual(width); expect(r.bottom).toBeLessThanOrEqual(height);}
    await page.screenshot({path:`test-results/bastion-${width}x${height}.png`});
  }
});

test("save failures are visible and retryable without losing the replay",async({page})=>{
  await page.goto("/");
  await expect(page.getByRole("button",{name:"⚔ Raid",exact:true})).toBeEnabled();
  await page.route("**/api/raid-result",route=>route.fulfill({status:503,contentType:"application/json",body:JSON.stringify({ok:false,error:"Temporary outage"})}));
  await page.getByRole("button",{name:"⚔ Raid",exact:true}).click();
  await page.getByRole("combobox",{name:"Replay speed"}).selectOption("4");
  await page.getByRole("button",{name:"SIMULATE",exact:true}).click();
  await expect(page.getByRole("button",{name:"Retry save",exact:true})).toBeVisible({timeout:25_000});
  await expect(page.getByRole("status")).toContainText("Temporary outage");
  await page.unroute("**/api/raid-result");
  await page.getByRole("button",{name:"Retry save",exact:true}).click();
  await expect(page.getByRole("status")).toContainText("Raid verified and saved");
});
