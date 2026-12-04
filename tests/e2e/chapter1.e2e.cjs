// Plays Chapter 1 from the start: chest, three monsters, the boss, the
// unlock of Chapter 2 and the portal. Fights use the admin "one hit kill"
// switch so the run is short; fight numbers are covered by battle.e2e.cjs.
const { chromium } = require('playwright');
const results = [];
const check = (name, ok, detail = '') => { results.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); };

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('s')) {
      localStorage.setItem('wordia_quest_slot_slot_1_v2', JSON.stringify({ seenStories: ['prologue', 'orchard_intro', 'intro_orchard'] }));
      sessionStorage.setItem('wordia_quest_admin_cheats', JSON.stringify({ oneHitKill: true }));
      sessionStorage.setItem('s', '1');
    }
  });
  const save = () => page.evaluate(() => JSON.parse(localStorage.getItem('wordia_quest_slot_slot_1_v2')));
  const closeAny = async () => { const c = page.locator('[aria-label="關閉視窗"]:visible'); if (await c.count()) await c.first().click().catch(() => {}); };
  const skipStory = async () => {
    for (let i = 0; i < 6; i++) {
      const skip = page.locator('button:visible', { hasText: '跳過劇情' });
      if (!(await skip.count())) return;
      await skip.first().click().catch(() => {}); await page.waitForTimeout(500);
      const done = page.locator('button:visible', { hasText: '完成冒險' });
      if (await done.count()) { await done.first().click().catch(() => {}); await page.waitForTimeout(500); }
    }
  };
  // React keeps two copies of each component; use the one that matches the screen.
  const hookValue = (rootSel, propName, kind) => page.evaluate(([rootSel, propName, kind]) => {
    const root = document.querySelector(rootSel);
    let f = root?.[Object.keys(root).find((k) => k.startsWith('__reactFiber'))];
    while (f && !(f.memoizedProps && propName in f.memoizedProps)) f = f.return;
    const pick = (v) => {
      if (kind === 'chest') return v.q && v.q.target ? { word: v.q.target.word } : null;
      return v.type && v.promptZh ? { type: v.type, word: v.target && v.target.word } : null;
    };
    const read = (fiber) => {
      let h = fiber?.memoizedState;
      while (h) { const v = h.memoizedState; const r = v && typeof v === 'object' ? pick(v) : null; if (r) return r; h = h.next; }
      return null;
    };
    return read(f) || read(f?.alternate);
  }, [rootSel, propName, kind]);

  await page.goto('http://localhost:4173/');
  await page.click('.title-actions .pixel-btn-primary');
  await page.waitForSelector('.main-nav-buttons');
  await page.waitForTimeout(800); await closeAny();

  const seen = new Set();
  const fightLog = [];
  const chestBefore = await save();
  let chestAfter = null;
  let portalSeen = false;

  for (let step = 0; step < 900 && !portalSeen; step++) {
    await closeAny(); await skipStory();
    const back = page.locator('button:visible', { hasText: '返回冒險地圖' });
    if (await back.count()) { await back.first().click().catch(() => {}); await page.waitForTimeout(900); continue; }
    const pill = page.locator('.floating-interact-pill');
    const text = (await pill.count()) ? (await pill.innerText()).replace(/\s+/g, ' ') : '';
    if (/寶箱/.test(text) && !seen.has('chest')) {
      seen.add('chest');
      await page.keyboard.up('ArrowRight');
      await pill.click({ force: true });
      await page.waitForSelector('.chest-options-grid', { timeout: 5000 });
      const target = await hookValue('.chest-quiz-wrap', 'onStartBattle', 'chest');
      const opts = page.locator('.chest-options-grid button:not([disabled])');
      for (let i = 0; i < await opts.count(); i++) {
        const alt = await opts.nth(i).locator('[role=img]').first().getAttribute('aria-label').catch(() => null);
        if (alt === target?.word) { await opts.nth(i).click(); break; }
      }
      await page.waitForTimeout(1500); await closeAny();
      chestAfter = await save();
    } else if (/挑戰|魔王/.test(text) && !/已/.test(text)) {
      const name = text.replace('挑戰', '').trim();
      await pill.click({ force: true });
      await page.waitForSelector('.battle-shell', { timeout: 10000 });
      await page.waitForTimeout(1200); await skipStory(); await closeAny();
      for (let t = 0; t < 8 && !(await page.locator('.battle-result-card').count()); t++) {
        const q = await hookValue('.battle-shell', 'enemy', 'battle');
        const opts = page.locator('.battle-options-grid button:not([disabled])');
        if (q && q.type === 'listen' && (await opts.count())) {
          for (let i = 0; i < await opts.count(); i++) {
            const alt = await opts.nth(i).locator('[role=img]').first().getAttribute('aria-label').catch(() => null);
            if (alt === q.word) { await opts.nth(i).click(); break; }
          }
        }
        await page.waitForTimeout(1800); await skipStory();
      }
      await page.waitForTimeout(1500); await skipStory();
      const won = /戰鬥勝利/.test(await page.locator('.battle-result-card').innerText().catch(() => ''));
      fightLog.push(`${name}:${won ? 'won' : 'NOT won'}`);
      await page.locator('button', { hasText: '返回冒險地圖' }).click({ timeout: 8000 }).catch(() => {});
      await page.waitForTimeout(900); await closeAny();
    } else if (/傳送|前往|門/.test(text) && (await save()).defeatedNodes.includes('orchard_boss')) {
      portalSeen = true;
      await page.keyboard.up('ArrowRight');
      await pill.click({ force: true });
      await page.waitForTimeout(5000);
    }
    await page.keyboard.down('ArrowRight'); await page.waitForTimeout(110); await page.keyboard.up('ArrowRight');
  }

  const s = await save();
  console.log('last pill:', await page.locator('.floating-interact-pill').innerText().catch(() => 'none'), '| dialogs:', await page.locator('dialog[open]').count());
  await page.screenshot({ path: require('os').tmpdir() + '/ch1_end.png' });
  check('opening the chest gives +35 gold and +2 berries once', chestAfter && chestAfter.openedChests.includes('chest_orchard') && chestAfter.gold - chestBefore.gold === 35 && chestAfter.berries - chestBefore.berries === 2, JSON.stringify({ g: chestAfter?.gold, b: chestAfter?.berries }));
  check('all three monsters and the boss were fought and won', fightLog.length === 4 && fightLog.every((l) => l.endsWith(':won')), fightLog.join(' | '));
  check('all four are recorded as defeated', ['orchard_m1', 'orchard_m2', 'orchard_m3', 'orchard_boss'].every((id) => s.defeatedNodes.includes(id)), JSON.stringify(s.defeatedNodes));
  check('defeating the boss unlocks Chapter 2', s.unlockedChapters.includes('forest'), JSON.stringify(s.unlockedChapters));
  check('four victories counted', s.stats.battlesWon === 4, String(s.stats.battlesWon));
  check('hero levelled up from the fights (XP 20+24+28+60 = 132)', s.level >= 2, `level ${s.level}, xp ${s.xp}`);
  check('Pip earned XP from the fights (4 x 6 + 20 boss bonus = 44)', s.pets.pip.xp >= 44, `xp ${s.pets.pip.xp}`);
  check('the portal appeared after the boss and warps to Chapter 2', portalSeen && s.currentChapter === 'forest', `portalSeen=${portalSeen} chapter=${s.currentChapter}`);
  check('no console errors', errs.length === 0, JSON.stringify(errs));
  const failed = results.filter((r) => !r).length;
  console.log(`\n${results.length - failed}/${results.length} passed`);
  await browser.close();
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error('SCRIPT ERROR', e.message); process.exit(2); });
