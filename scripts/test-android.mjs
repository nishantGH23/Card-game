import { chromium } from "playwright-core";
import express from "express";
import { once } from "node:events";
import assert from "node:assert/strict";

const app = express();
app.use(express.static("android/app/src/main/assets/public"));
const server = app.listen(0, "127.0.0.1");
await once(server, "listening");
const base = "http://127.0.0.1:" + server.address().port;
let browser;
try {
  browser = await chromium.launch({channel: process.env.BROWSER_CHANNEL || "chrome", headless:true});
  const page = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("response", r => { if (r.status() >= 400) errors.push(r.url()); });
  page.on("websocket", ws => errors.push(ws.url()));
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.origin === base && !url.pathname.startsWith("/api/")) return route.continue();
    errors.push(url.href);
    return route.abort();
  });
  await page.goto(base);
  const portraits = await page.evaluate(async () => {
    const load = async path => (await (await fetch(path)).json()).map(c => [c.id, c.image]);
    const roster = await load("/roster.json");
    const fighters = await load("/fighters.json");
    await Promise.all(roster.map(async ([, src]) => {
      const image = new Image();
      image.src = src;
      await image.decode();
    }));
    return { roster, fighters };
  });
  assert.deepEqual(portraits.roster, portraits.fighters);
  for (const [id, src] of portraits.roster) {
    assert.notEqual(src, "/images/fighters/" + id + ".svg", "Missing portrait for fighter " + id);
  }
  console.log("Offline portraits decoded:", portraits.roster.length);
  assert.equal(await page.getByRole("button",{name:"Multiplayer"}).count(),1);
  await page.getByText("Single Player").click();
  await page.getByRole("button",{name:"Arena",exact:true,pressed:true}).waitFor();
  await page.getByRole("button",{name:"Cards",exact:true}).click();
  await page.getByRole("button",{name:"Select characters"}).click();
  const cards = page.locator(".fighter-grid [role=button][aria-pressed]");
  await cards.first().waitFor();
  assert.ok(await cards.count() >= 4);
  for (let i=0; i<4; i++) await cards.nth(i).press("Enter");
  await page.getByRole("button",{name:/^confirm( team)?$/i}).click();
  await page.getByRole("button",{name:/start battle/i}).click();
  await page.locator(".battle-slot").nth(3).waitFor();
  await page.getByRole("button",{name:/confirm moves/i}).waitFor({timeout:30000});
  assert.deepEqual(errors,[]);
  console.log("Offline portrait smoke test passed. Four active cards, no APIs, remote assets or sockets.");

  // Test the real selection and confirmation handlers without live audio.
  await page.evaluate(async () => {
    const roster = await (await fetch("/fighters.json")).json();
    sessionStorage.setItem("soloTeams", JSON.stringify([[1,2,3,4],[6,7,8,9]].map((ids,i) => ({
      player: "Player " + (i+1),
      characters: ids.map(id => {
        const c = roster.find(f => f.id === id);
        return { id, name: c.name, moves: c.movePool.slice(0,4) };
      })
    }))));
  });
  await page.addInitScript(() => {
    window.SpeechRecognition = class {
      start() { window.rec = this; }
      abort() { window.rec = null; this.onend(); }
    };
  });
  await page.reload();
  const mic = page.getByRole("button",{name:"Voice commands"});
  await mic.waitFor();
  for (const width of [320,360,390]) {
    await page.setViewportSize({width,height:844});
    const bounds = await page.locator(".battle-controls").boundingBox();
    assert.ok(bounds && bounds.x >= 0 && bounds.x + bounds.width <= width + 1, "Controls overflow at " + width);
  }
  await mic.click({timeout:30000});
  const speak = async text => {
    await page.waitForFunction(() => !!window.rec);
    await page.evaluate(text => {
      const rec = window.rec;
      window.rec = null;
      rec.onresult({results:[[{transcript:text}]]});
      rec.onend();
    },text);
  };
  await speak("Go");
  await page.getByText("Choose an action for each active fighter first.").waitFor();
  await speak("Stop listening");
  await page.getByRole("button",{name:"Stop listening"}).waitFor({state:"hidden"});
  await mic.click();
  await speak("Listen, Go Joe use Hollow Purple");
  await page.getByText(/Say a target name/).waitFor();
  await speak("on Naruto");
  await page.locator('[data-chosen="true"]').first().waitFor();
  await speak("Sukuna use Malevolent Shrine");
  await page.locator('[data-chosen="true"]').nth(1).waitFor();
  await speak("Cancel");
  await page.getByText("Selections cleared.").waitFor();
  assert.equal(await page.locator('[data-chosen="true"]').count(),0);
  await speak("Gojo use hollow purple on the right");
  await speak("Switch Sukuna with Akaza");
  await page.getByText(/Switching to/).waitFor();
  await speak("Go");
  await page.getByText("Resolving",{exact:true}).first().waitFor();
  assert.equal(await mic.getAttribute("aria-pressed"),"false");
  assert.deepEqual(errors,[]);
  console.log("Simulated speech passed for targets, cancel, switching, early and valid confirmation.");
} finally {
  await browser?.close();
  server.close();
}
