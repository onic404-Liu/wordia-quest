const { chromium } = require('playwright');
const OUT = require('os').tmpdir();
const seed = {
  seenStories: ['prologue'],
  collectedWords: ['apple', 'banana'],
  wrongWords: ['grape', 'mango', 'melon'],
  wordMastery: { apple: 3, banana: 3, orange: 1 },
  berries: 3, gold: 300,
  stats: { battlesWon: 3, maxCombo: 1 },
  pets: { pip: { unlocked: true, xp: 70, affection: 0 } },
};
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
  const logs = [];
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') logs.push(`[error] ${m.text()}`); });
  await page.addInitScript((s) => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('wordia_quest_slot_slot_1_v2', JSON.stringify(s));
      sessionStorage.setItem('seeded', '1');
    }
  }, seed);
  await page.goto('http://localhost:4173/');
  await page.click('.title-actions .pixel-btn-primary');
  await page.waitForSelector('.main-nav-buttons');
  const save = () => page.evaluate(() => JSON.parse(localStorage.getItem('wordia_quest_slot_slot_1_v2')));
  const nav = (t) => page.locator('.main-nav-buttons button', { hasText: t }).first().click();
  const close = async () => { await page.locator('[aria-label="關閉視窗"]:visible').first().click(); await page.waitForTimeout(400); };

  // ---- Word book (A2-6)
  await nav('單字圖鑑'); await page.waitForTimeout(600);
  logs.push(`[book] ${(await page.locator('.wordbook-summary:visible').first().innerText()).replace(/\n/g,' | ')}`);
  await page.screenshot({ path: `${OUT}/61_book.png` });
  await close();

  // ---- Flip (A2-4/5): deliberate "knew partner" miss on grape
  await nav('複習遊戲'); await page.waitForTimeout(500);
  await page.locator('button:visible', { hasText: '翻牌' }).first().click();
  await page.waitForTimeout(400);
  const uids = await page.evaluate(() => [...document.querySelectorAll('button.flip-card')].map((b) => {
    const k = Object.keys(b).find((x) => x.startsWith('__reactFiber'));
    return b[k].key;
  }));
  logs.push(`[flip] deck=${uids.join(',')}`);
  const idx = (u) => uids.indexOf(u);
  const words = [...new Set(uids.map((u) => u.replace(/-(img|txt)$/, '')))];
  const other = words.find((w) => w !== 'grape');
  const cards = page.locator('button.flip-card');
  const flip = async (u, wait = 120) => { await cards.nth(idx(u)).click(); await page.waitForTimeout(wait); };
  await flip('grape-img'); await flip(`${other}-img`, 1000);   // miss, grape partner unseen -> not counted
  await flip('grape-txt'); await flip(`${other}-txt`, 1000);   // grape partner seen -> grape counted as missed
  for (const w of words) { await flip(`${w}-img`); await flip(`${w}-txt`, 400); }
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${OUT}/62_flip_summary.png` });
  logs.push(`[flip] summary: ${(await page.locator('.minigame-summary-card').innerText()).replace(/\n/g,' | ')}`);
  let s = await save();
  logs.push(`[flip] words=${words.join(',')} other=${other}`);
  logs.push(`[flip] wrong=${JSON.stringify(s.wrongWords)} collected=${JSON.stringify(s.collectedWords)} mastery=${JSON.stringify(s.wordMastery)} fixed=${s.stats.fixedWrongCount}`);
  await close();

  // ---- Catch: miss once on round 1, then perfect
  await nav('複習遊戲'); await page.waitForTimeout(500);
  await page.locator('button:visible', { hasText: /抓果實/ }).first().click();
  await page.waitForTimeout(400);
  const targetOf = () => page.evaluate(() => {
    const b = document.querySelector('button.catch-fruit-btn');
    let f = b[Object.keys(b).find((x) => x.startsWith('__reactFiber'))];
    while (f && !(f.memoizedProps && f.memoizedProps.save && f.memoizedProps.onUpdateSave)) f = f.return;
    let h = f.memoizedState; const states = [];
    while (h) { states.push(h.memoizedState); h = h.next; }
    const rounds = states.find((x) => Array.isArray(x) && x[0] && x[0].target && x[0].options);
    const ri = states.find((x, i) => states[i - 1] === rounds);
    return { target: rounds[ri].target.word, all: rounds.map((r) => r.target.word) };
  });
  let first = true; const hits = [];
  for (let g = 0; g < 40; g++) {
    if (await page.locator('.minigame-summary-card').count()) break;
    const t = await targetOf();
    const btns = page.locator('button.catch-fruit-btn:not([disabled])');
    const n = await btns.count();
    let picked = false;
    for (let i = 0; i < n; i++) {
      const txt = (await btns.nth(i).innerText()).trim();
      const isT = txt.split(/\s|\n/)[0] === t.target;
      if (first ? !isT : isT) { await btns.nth(i).click({ force: true }); picked = true; break; }
    }
    if (first) { hits.push(`missed-first:${t.target}`); first = false; await page.waitForTimeout(400); continue; }
    if (picked) hits.push(t.target);
    await page.waitForTimeout(1100);
  }
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${OUT}/63_catch_summary.png` });
  logs.push(`[catch] picks=${hits.join(',')}`);
  logs.push(`[catch] summary: ${(await page.locator('.minigame-summary-card').innerText().catch(() => 'none')).replace(/\n/g,' | ')}`);
  s = await save();
  logs.push(`[catch] wrong=${JSON.stringify(s.wrongWords)} collected=${JSON.stringify(s.collectedWords)} mastery=${JSON.stringify(s.wordMastery)} fixed=${s.stats.fixedWrongCount}`);
  await close();
  // ---- Pet (A2-2, A2-3)
  await nav('精靈溫室'); await page.waitForTimeout(1000);
  logs.push(`[pet] before label: ${await page.locator('.pet-progress-label').first().innerText()}`);
  const feed = page.locator('.pet-action-row button').first();
  await feed.click(); await page.waitForTimeout(800);
  s = await save();
  logs.push(`[pet] after 1 feed: xp=${s.pets.pip.xp} berries=${s.berries} label="${(await page.locator('.pet-progress-label').first().innerText()).replace(/\n/g,' | ')}" btn="${await feed.innerText()}" disabled=${await feed.isDisabled()}`);
  logs.push(`[pet] bar width: ${await page.locator('.pet-progress-wrap .pixel-bar-fill').getAttribute('style')}`);
  await page.screenshot({ path: `${OUT}/60_pet_max.png` });

  console.log(logs.join('\n'));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
