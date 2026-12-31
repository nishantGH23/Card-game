import { chromium } from "playwright-core";
import express from "express";
import { once } from "node:events";
import assert from "node:assert/strict";

const server = express().use(express.static("android/app/src/main/assets/public")).listen(0,"127.0.0.1");
await once(server,"listening");
const base = "http://127.0.0.1:" + server.address().port;
const room = "test-" + crypto.randomUUID().slice(0,8);
let browser;
const pages = [], errors = [], snapshots = new Map();
const arena = (i) => process.argv.includes("--arena") || (i===1 && process.argv.includes("--mixed"));
try {
  browser = await chromium.launch({channel:process.env.BROWSER_CHANNEL || "chrome"});
  for (const mode of ["Create","Join"]) {
    const page = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    const web=mode==="Create" && process.env.TEST_WEB_URL;
    if(!web && process.env.TEST_SOCKET_URL)await page.addInitScript(url=>{
      window.WebSocket=class extends WebSocket {
        constructor(address,protocols){
          const path=new URL(address);
          super(path.pathname.startsWith("/socket.io/")?url+path.pathname+path.search:address,protocols);
        }
      };
    },process.env.TEST_SOCKET_URL);
    pages.push(page);
    page.setDefaultTimeout(15000);
    page.on("pageerror", e=>errors.push(e.message));
    page.on("websocket", ws=>{
      console.log(mode,ws.url().split("?")[0]);
      ws.on("framereceived", ({payload})=>{
        if (typeof payload !== "string" || !payload.startsWith('42["battleState"')) return;
        const [,packet] = JSON.parse(payload.slice(2));
        if (packet.state.round >= 2 && packet.playback) snapshots.set(mode,packet.state);
      });
    });
    if(!web)page.on("request", r=>{ if (!r.url().startsWith(base) && /^https?:/.test(r.url())) errors.push(r.url().slice(0,60)); });
    await page.goto(web || base);
    await page.getByRole("button",{name:"Multiplayer"}).click();
    await page.getByRole("link",{name:mode+" room"}).click();
    await page.locator("#player-name").fill(mode+"Test");
    await page.locator("#room-id").fill(room);
    await page.locator("button[type=submit]").click({timeout:90000});
    await page.waitForURL(/\/waiting-room\/?$/);
    console.log(mode,"lobby");
  }
  await pages[0].getByRole("button",{name:/choose fighters/i}).click();
  await Promise.all(pages.map(async (p,i)=>{
    await p.getByRole("button",{name:"Arena",exact:true,pressed:true}).waitFor();
    if(!arena(i))await p.getByRole("button",{name:"Cards",exact:true}).click();
    await p.getByRole("button",{name:"Select characters"}).click();
    const cards = p.locator(".fighter-grid [role=button][aria-pressed]");
    const team = arena(i) ? ["Gyomei","Naruto","Sukuna","Doma"] : i ? ["Muzan Kibutsuji","Naruto","Monkey D. Luffy","Doma"]
                   : ["Sung Jinwoo","Sukuna","Akaza","Satoru Gojo"];
    for (const name of team) await cards.filter({hasText:name}).press("Enter");
    await p.getByRole("button",{name:/^confirm( team)?$/i}).click();
  }));
  await pages[0].getByRole("button",{name:/start battle/i}).click();
  await Promise.all(pages.map(async (p,i)=>{
    if(arena(i)){
      const tap=name=>p.getByRole("button",{name}).last().click();
      const own=p.locator('[data-side="ally"]').first();
      await own.waitFor();
      const actor=await own.getAttribute("data-fighter");
      await p.getByRole("button",{name:/View Naruto card/}).first().waitFor({timeout:45000});
      await tap(/Gyomei .*HP/i);
      await tap(/Stone Skin/i);
      await tap(/Naruto .*HP/i);
      await tap(/Sage Mode/i);
      await tap(/^Fight$/i);
      await p.getByRole("button",{name:/View Naruto card/}).first().waitFor({state:"hidden",timeout:45000});
      await p.getByRole("button",{name:/View Naruto card/}).first().waitFor({timeout:45000});
      assert.equal(actor,snapshots.get(i?"Join":"Create")[i?"player2Deck":"player1Deck"][0].deckid);
      return;
    }
    await p.locator(".battle-slot").nth(3).waitFor();
    const confirm = p.getByRole("button",{name:/confirm moves/i});
    await confirm.waitFor({timeout:45000});
    await p.locator(".type-move").getByText(i ? "Sage Mode" : "Stealth",{exact:true}).click();
    await confirm.click();
    await p.getByText("Round 2",{exact:true}).waitFor({timeout:45000});
  }));
  assert.deepEqual(errors,[]);
  assert.equal(snapshots.size,2);
  assert.deepEqual(snapshots.get("Create"), snapshots.get("Join"));
  console.log("Both players reached round 2");
  if(process.argv.includes("--arena")){
    await Promise.all(pages.map(async p=>{
      const tap=name=>p.getByRole("button",{name}).last().click();
      await tap(/^Squad$/i);
      await tap(/Sukuna .*HP/i);
      await tap(/Queue switch/i);
      await tap(/Naruto .*HP/i);
      await tap(/Rasengan/i);
      await p.getByAltText("Naruto",{exact:true}).click();
      await tap(/Confirm Target/i);
      await tap(/^Fight$/i);
      const replacement=p.getByRole("button",{name:/Doma.*Send in/i});
      const ready=p.getByRole("button",{name:/View Sukuna card/}).first();
      await replacement.or(ready).first().waitFor({timeout:45000});
      if(await replacement.isVisible())await replacement.click();
      await p.getByRole("button",{name:/View Sukuna card/}).first().waitFor({timeout:45000});
    }));
    const state=snapshots.get("Create");
    assert.equal(state.round,3);
    assert.deepEqual(state,snapshots.get("Join"));
    for(const deck of [state.player1Deck,state.player2Deck]){
      assert.equal(deck[0].character.name,"Sukuna");
      assert.ok(state.player1Deck.concat(state.player2Deck).some(d=>d.currentStats.hp<d.maxHP));
      assert.ok(deck[1].currentStats.hp>0);
    }
    assert.deepEqual(errors,[]);
    console.log("Both players switched and attacked in round 2");
  }
} catch (e) {
  for(const p of pages) console.log(p.url(),(await p.locator("body").innerText()).slice(0,400));
  console.log(errors);
  throw e;
} finally {
  await browser?.close();
  server.close();
}
