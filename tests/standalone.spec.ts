import {expect,test,type Page} from "@playwright/test";

test.skip(process.env.STANDALONE_TEST!=="true","Requires standalone build and integration fixture.");
test.beforeEach(async({request})=>{expect((await request.post("/__test/reset")).status()).toBe(204);});

const accountDialog=(page:Page)=>page.getByRole("dialog",{name:"Your account",exact:true});
async function openAccount(page:Page){await page.getByRole("button",{name:/^(Sign in|Account)$/}).click();await expect(accountDialog(page)).toBeVisible();}
async function signup(page:Page,email:string){
  await openAccount(page);
  await accountDialog(page).getByRole("button",{name:"Create account",exact:true}).click();
  await accountDialog(page).getByLabel("Email",{exact:true}).fill(email);
  await accountDialog(page).getByLabel("Password",{exact:true}).fill("Test-password-123!");
  await accountDialog(page).locator('button[type="submit"]').click();
  await expect(accountDialog(page)).toContainText("Signed in as");
  await page.getByRole("button",{name:"Close dialog"}).click();
  await expect(page.getByRole("button",{name:"Publish Fortress",exact:true})).toBeEnabled();
}

test("two accounts publish, raid shared defenses, persist progress, share, report privately, and sign out",async({browser})=>{
  const email=`alice-${Date.now()}@example.test`,otherEmail=`bob-${Date.now()}@example.test`;
  const first=await browser.newContext(),second=await browser.newContext();
  try {
    const a=await first.newPage(),b=await second.newPage();
    const errors:string[]=[];a.on("pageerror",error=>errors.push(error.message));b.on("pageerror",error=>errors.push(error.message));
    await a.goto("/");await expect(a.getByRole("button",{name:"SIMULATE",exact:true})).toBeEnabled();
    await signup(a,email);
    await a.getByRole("button",{name:"Publish Fortress",exact:true}).click();
    await expect(a.getByRole("button",{name:"✓ Published",exact:true})).toBeDisabled();
    const aDaily=await a.evaluate(async()=>{
      const key=Object.keys(localStorage).find(key=>key.endsWith("-auth-token"))!;
      const token=JSON.parse(localStorage.getItem(key)!).access_token;
      return (await(await fetch("/api/daily",{headers:{Authorization:`Bearer ${token}`}})).json()).data;
    });
    await b.goto("/");await signup(b,otherEmail);
    await b.getByRole("button",{name:"⚔ Raid",exact:true}).click();
    await expect(b.locator(".replay-tools")).toContainText(aDaily.playerName);
    await b.getByRole("combobox",{name:"Replay speed"}).selectOption("4");
    await b.getByRole("combobox",{name:"Select wave"}).selectOption("2");
    await b.getByRole("button",{name:"SIMULATE",exact:true}).click();
    await expect(b.getByRole("status")).toContainText("Raid verified and saved",{timeout:25_000});
    await expect(b.locator(".wave-count")).toContainText("1/3");
    await b.reload();await b.getByRole("button",{name:"⚔ Raid",exact:true}).click();
    await expect(b.locator(".wave-count")).toContainText("1/3");
    await b.getByRole("button",{name:"Leaderboard",exact:false}).click();
    await expect(b.getByRole("dialog")).toContainText(aDaily.playerName);
    await expect(b.getByRole("dialog")).not.toContainText(email);
    await b.keyboard.press("Escape");
    await b.getByRole("button",{name:"Support & privacy",exact:true}).click();
    await b.getByRole("combobox",{name:"Request type"}).selectOption("data");
    await b.getByLabel("Details",{exact:true}).fill("Please provide access to my saved game records.");
    await b.getByRole("button",{name:"Send request",exact:true}).click();
    await expect(b.getByRole("dialog")).toContainText("Request saved for developer review");
    await b.keyboard.press("Escape");
    await openAccount(a);await accountDialog(a).getByRole("button",{name:"Sign out",exact:true}).click();
    await expect(accountDialog(a)).toContainText("Signed out");
    await a.keyboard.press("Escape");
    await expect(a.getByRole("button",{name:"Sign in to publish",exact:true})).toBeEnabled();
    await openAccount(a);
    await accountDialog(a).getByLabel("Email",{exact:true}).fill(email);
    await accountDialog(a).getByLabel("Password",{exact:true}).fill("Test-password-123!");
    await accountDialog(a).locator('button[type="submit"]').click();
    await expect(accountDialog(a)).toContainText("Signed in as");
    await a.keyboard.press("Escape");
    await expect(a.getByRole("button",{name:"✓ Published",exact:true})).toBeDisabled();
    expect(errors).toEqual([]);
  }finally{await first.close();await second.close();}
});

test("account controls fit on mobile and support sign-in errors, reset requests, and password changes",async({page})=>{
  const email=`mobile-${Date.now()}@example.test`;
  await page.setViewportSize({width:320,height:568});await page.goto("/");
  await openAccount(page);
  await accountDialog(page).getByLabel("Email",{exact:true}).fill("missing@example.test");
  await accountDialog(page).getByLabel("Password",{exact:true}).fill("wrong-password");
  await accountDialog(page).locator('button[type="submit"]').click();
  await expect(accountDialog(page)).toContainText("Invalid login credentials");
  await accountDialog(page).getByRole("button",{name:"Forgot password",exact:true}).click();
  await accountDialog(page).locator('button[type="submit"]').click();
  await expect(accountDialog(page)).toContainText("If this account exists");
  await page.keyboard.press("Escape");
  await signup(page,email);
  await openAccount(page);
  await accountDialog(page).getByRole("button",{name:"Change password",exact:true}).click();
  await accountDialog(page).getByLabel("New password",{exact:true}).fill("Changed-password-123!");
  await accountDialog(page).getByRole("button",{name:"Save password",exact:true}).click();
  await expect(accountDialog(page)).toContainText("Password updated");
  expect(await accountDialog(page).evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  await page.keyboard.press("Escape");
  const rect=await page.getByRole("button",{name:"Account",exact:true}).boundingBox();
  expect(rect!.x+rect!.width).toBeLessThanOrEqual(320);
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem(Object.keys(localStorage).find(key=>key.endsWith("-auth-token"))!)!));
  await openAccount(page);await accountDialog(page).getByRole("button",{name:"Sign out",exact:true}).click();
  await expect(accountDialog(page)).toContainText("Signed out");
  await page.goto("about:blank");
  await page.goto(`/#access_token=${saved.access_token}&refresh_token=${saved.refresh_token}&token_type=bearer&expires_in=3600&type=recovery`);
  await expect(accountDialog(page)).toBeVisible();
  await expect(accountDialog(page).getByLabel("New password",{exact:true})).toBeVisible();
  await accountDialog(page).getByLabel("New password",{exact:true}).fill("Recovered-password-123!");
  await accountDialog(page).getByRole("button",{name:"Save password",exact:true}).click();
  await expect(accountDialog(page)).toContainText("Password updated");
});
