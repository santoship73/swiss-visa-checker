// Draws the link preview picture (public/preview.png) from the real sample timeline.
// Usage: node tests/live/make-preview.mjs   (needs `npm run dev` running)
import { chromium } from "playwright-core";
const b = await chromium.launch({ channel: "chrome" }), p = await (await b.newContext({ viewport: { width: 1200, height: 630 }, reducedMotion: "reduce" })).newPage();
await p.goto((process.env.APP_URL ?? "http://localhost:5173") + "/#/sample"); await p.locator(".gap-days").waitFor(); await p.evaluate(() => document.fonts.ready);
await p.evaluate(() => {
  const cal = document.querySelector(".calendar"), box = document.createElement("div"); box.id = "preview";
  box.innerHTML = `<div class="left"><p class="name"><img src="/icon.svg" alt="">Visa document checker</p><h1>Do your visa papers agree?</h1><p>Find out what needs fixing before your appointment.</p><p class="small">Made-up sample. Not an official visa service.</p></div>`;
  box.append(cal.cloneNode(true)); document.body.replaceChildren(box);
  const css = document.createElement("style"); css.textContent = `body{margin:0}#preview{width:1200px;height:630px;display:grid;grid-template-columns:440px 1fr;gap:48px;align-items:center;padding:0 56px;background:#eef1f7}#preview .name{display:flex;gap:14px;align-items:center;font-size:25px;font-weight:700;margin:0 0 28px}#preview img{width:46px}#preview h1{font-size:54px;margin:0 0 20px}#preview p{font-size:27px;line-height:1.35}#preview .small{font-size:20px;color:#4b5670;margin-top:28px}#preview .calendar{margin:0;padding:26px 28px}#preview .paper-top{margin-top:16px}#preview .calendar h2,#preview .state,#preview .days span{font-size:19px}#preview .bar{font-size:20px}`; document.head.append(css);
});
await p.waitForTimeout(300); await p.screenshot({ path: "public/preview.png" }); await b.close(); console.log("Saved public/preview.png");
