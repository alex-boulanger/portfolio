import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

// Start Astro with `pnpm exec astro dev --background` first.
// Set TEST_BASE_URL when Astro selects another port; optionally set TEST_BROWSER_CHANNEL=chrome.
const baseURL = process.env.TEST_BASE_URL ?? 'http://localhost:4321';
let browser;
before(async () => { browser = await chromium.launch({ channel: process.env.TEST_BROWSER_CHANNEL || undefined }); });
after(async () => { await browser?.close(); });

async function startMenu(page) {
 const menu = page.locator('[data-start-menu]');
 if (!(await menu.evaluate(el => el.open))) await menu.locator('summary').click();
 return menu;
}
async function openApp(page, id) {
 const menu = await startMenu(page);
 const programs = menu.locator('[data-programs] [data-sub-toggle]');
 if ((await programs.getAttribute('aria-expanded')) !== 'true') await programs.click();
 await menu.locator(`[data-app-list] [data-opens="${id}"]`).click();
}
async function reset(page) {
 const menu = await startMenu(page);
 await menu.locator('[data-reset-desktop]').click();
}
async function loaded(page, path = '/') {
 await page.goto(baseURL + path);
 await page.waitForFunction(() => document.querySelector('[data-start-menu]')?.dataset.ready === 'true');
}
const near = (a, b, label) => assert.ok(Math.abs(a - b) < 2, `${label}: ${a} vs ${b}`);

for (const viewport of [{width:1440,height:1000},{width:1024,height:768},{width:390,height:844}]) {
 test(`Window controls and restoration at ${viewport.width}px`, async () => {
  const page = await browser.newPage({viewport, reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror', error => errors.push(error.message));
  try {
   await loaded(page);
   assert.equal(await page.locator('[data-dock]').count(),0);
   assert.equal(await page.locator('[data-screen] [data-opens="projects"], #projects').count(),0);
   assert.deepEqual(await page.locator('[data-win]:visible').evaluateAll(wins=>wins.map(w=>w.id)), ['about','writing','paint','bryce']);
   assert.equal(await page.locator('#paint [data-zoom]').count(),0);
   assert.equal(await page.locator('#paint h2').textContent(),'paint.dll');
   const ids=await page.locator('[data-win]').evaluateAll(wins=>wins.map(w=>w.id));
   for (const id of ids) {
    await openApp(page,id);
    const win=page.locator(`#${id}`);
    assert.ok(await win.isVisible(), `${id} opens`);
    const close=win.locator('[data-close]');
    const minimize=win.locator('[data-minimize]');
    const cb=await close.boundingBox(), mb=await minimize.boundingBox();
    const title=await win.locator('h2').boundingBox();
    assert.ok(cb.width >=32 && cb.height>=32, `${id}: sufficiently large controls`);
    assert.ok(cb.x<mb.x && mb.x<title.x, `${id}: controls before title`);
    await minimize.click();
    assert.ok(await win.isHidden(), `${id}: minimize hides window`);
    assert.equal(await page.locator(`[data-app-list] [data-opens="${id}"]`).getAttribute('data-state'),'minimized');
    // focus lands on the window's taskbar button on desktop, on Start on phones
    assert.equal(await page.evaluate(()=>document.activeElement?.dataset.task ?? document.activeElement?.tagName), viewport.width>900 ? id : 'SUMMARY');
    await openApp(page,id);
    const zoom=win.locator('[data-zoom]');
    if (await zoom.count()) {
     const initial=await win.boundingBox();
     await zoom.click();
     assert.equal(await zoom.getAttribute('aria-pressed'),'true');
     const expanded=await win.boundingBox();
     assert.ok(expanded.width>initial.width, `${id}: expands`);
     const bars=await page.evaluate(()=>{const s=getComputedStyle(document.documentElement);return {top:parseFloat(s.getPropertyValue('--bar-top')),bottom:parseFloat(s.getPropertyValue('--bar-bottom'))};});
     assert.ok(expanded.y>=bars.top && expanded.y+expanded.height<=viewport.height-bars.bottom, `${id}: stays clear of the taskbar`);
     await minimize.click();
     await openApp(page,id);
     assert.equal(await zoom.getAttribute('aria-pressed'),'true',`${id}: minimized fullscreen window restores fullscreen`);
     await zoom.click();
     const restored=await win.boundingBox();
     near(initial.width, restored.width, `${id}: restored width`);
     if(viewport.width>900) {near(initial.x,restored.x,`${id}: restored x`);near(initial.y,restored.y,`${id}: restored y`);}
    }
    await close.click();
    assert.ok(await win.isHidden(),`${id}: close hides window`);
    assert.equal(await page.locator(`[data-app-list] [data-opens="${id}"]`).getAttribute('data-state'),'closed');
    await openApp(page,id);
    assert.ok(await win.isVisible(),`${id}: close is recoverable`);
    await close.click();
   }
   await reset(page);
   assert.deepEqual(await page.locator('[data-win]:visible').evaluateAll(wins=>wins.map(w=>w.id)), ['about','writing','paint','bryce']);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth), 'No horizontal overflow');
   if (process.env.TEST_SCREENSHOT_DIR) await page.screenshot({path:`${process.env.TEST_SCREENSHOT_DIR}/portfolio-${viewport.width}.png`,fullPage:true});
   assert.deepEqual(errors,[]);
  } finally { await page.close(); }
 });
}

test('Dragged position survives maximize and viewport changes recalculate Bryce canvas', async () => {
 const page=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
 try {
  await loaded(page);
  const about=page.locator('#about');
  const bar=await about.locator('[data-drag]').boundingBox();
  await page.mouse.move(bar.x+bar.width-30,bar.y+bar.height/2);
  await page.mouse.down(); await page.mouse.move(bar.x+bar.width+40,bar.y+90,{steps:5});await page.mouse.up();
  const moved=await about.boundingBox();
  await about.locator('[data-zoom]').click();
  await page.keyboard.press('Escape');
  const restored=await about.boundingBox();
  near(moved.x,restored.x,'dragged x restored');near(moved.y,restored.y,'dragged y restored');
  await openApp(page,'bryce');
  const canvas=page.locator('#bryce [data-view]');
  const initial=await canvas.evaluate(c=>({width:c.width,height:c.height}));
  await page.locator('#bryce [data-zoom]').click();
  await page.waitForFunction(width=>document.querySelector('#bryce [data-view]').width>width,initial.width);
  const expanded=await canvas.evaluate(c=>({width:c.width,height:c.height}));
  await page.setViewportSize({width:1100,height:760});
  await page.waitForFunction(width=>document.querySelector('#bryce [data-view]').width<width,expanded.width);
  const resized=await canvas.evaluate(c=>({width:c.width,height:c.height,cssWidth:parseFloat(c.style.width),cssHeight:parseFloat(c.style.height)}));
  near(resized.width*2,resized.cssWidth,'canvas resolution follows CSS width');
  near(resized.height*2,resized.cssHeight,'canvas resolution follows CSS height');
  assert.ok(Number.isFinite(resized.width) && resized.width>20);
  await page.locator('#bryce [data-zoom]').click();
  await page.waitForFunction(width=>document.querySelector('#bryce [data-view]').width===width,initial.width);
 } finally {await page.close();}
});

test('Taskbar and Start menu work through client-side navigation', async () => {
 const page=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 try {
  await loaded(page);
  for(const path of ['/personal-projects','/writing','/personal-projects']) {
   await (await startMenu(page)).locator(`a[data-nav][href="${path}"]`).click();
   await page.waitForURL(baseURL+path);
   await page.waitForSelector('[data-app-list] [data-opens="page-window"]', {state:'attached'});
   const doc=page.locator('#page-window');
   await doc.locator('[data-minimize]').click();
   assert.ok(await doc.isHidden());
   await openApp(page,'page-window');
   await doc.locator('[data-zoom]').click();
   assert.equal(await doc.locator('[data-zoom]').getAttribute('aria-pressed'),'true');
   await page.keyboard.press('Escape');
   assert.equal(await doc.locator('[data-zoom]').getAttribute('aria-pressed'),'false');
   if(await page.locator('#paint').count()) {
    await page.locator('#paint [data-close]').click();
    await openApp(page,'paint');
    assert.ok(await page.locator('#paint').isVisible());
   }
  }
  await page.locator('#page-window .window-control--close').click();
  await page.waitForURL(baseURL+'/');
  await page.waitForSelector('[data-app-list] [data-opens="about"]', {state:'attached'});
  await page.locator('#about [data-minimize]').focus();
  await page.keyboard.press('Enter');
  assert.ok(await page.locator('#about').isHidden());
  await openApp(page,'about');
  assert.deepEqual(errors,[]);
 } finally {await page.close();}
});

test('Desktop shortcuts open on one click, drag to a cell and remember it', async () => {
 const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 try {
  await loaded(page);
  const ids=await page.locator('[data-shortcut]').evaluateAll(els=>els.map(e=>e.dataset.shortcut));
  for (const id of ['about','projects','writing','cv','github','minesweeper','paint','bryce','trash']) assert.ok(ids.includes(id),`${id} has a shortcut`);
  for (const img of await page.locator('[data-shortcut] img').all()) assert.ok(await img.evaluate(i=>i.complete && i.naturalWidth>0),`${await img.getAttribute('src')} loads`);
  // one click opens
  await page.locator('[data-shortcut="minesweeper"]').click();
  assert.ok(await page.locator('#minesweeper').isVisible());
  // a drag moves the icon without opening anything, onto the grid
  const icon=page.locator('[data-shortcut="defrag"]');
  const from=await icon.boundingBox();
  await page.mouse.move(from.x+40,from.y+20); await page.mouse.down();
  await page.mouse.move(from.x+640,from.y+250,{steps:6}); await page.mouse.up();
  assert.ok(await page.locator('#defrag').isHidden(),'dragging does not open');
  const to=await icon.boundingBox();
  assert.ok(to.x>from.x+500,'moved right');
  assert.equal((to.x-8)%84,0,'snapped to a column'); assert.equal((to.y-8)%78,0,'snapped to a row');
  // the cell survives a reload, and reset puts it back
  await loaded(page);
  near((await icon.boundingBox()).x,to.x,'remembered x');
  await reset(page);
  near((await icon.boundingBox()).x,from.x,'reset x');
  // no two icons share a cell
  const boxes=await page.locator('[data-shortcut]').evaluateAll(els=>els.map(e=>`${e.offsetLeft},${e.offsetTop}`));
  assert.equal(new Set(boxes).size,boxes.length);
  assert.deepEqual(errors,[]);
 } finally {await page.close();}
});

test('Taskbar button focuses, minimizes and restores its window', async () => {
 const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
 try {
  await loaded(page);
  const task=page.locator('[data-task="about"]');
  await page.locator('#about').click();
  assert.equal(await task.getAttribute('aria-pressed'),'true');
  await task.click();
  assert.ok(await page.locator('#about').isHidden(),'active window minimizes');
  assert.ok(await task.isVisible(),'minimized keeps its button');
  await task.click();
  assert.ok(await page.locator('#about').isVisible(),'restores');
  await page.locator('#about [data-close]').click();
  assert.ok(await task.isHidden(),'closed windows leave the taskbar');
 } finally {await page.close();}
});
