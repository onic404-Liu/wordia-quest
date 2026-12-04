const { chromium } = require('playwright');
const OUT = require('os').tmpdir();
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); };

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('s')) {
      localStorage.setItem('wordia_quest_slot_slot_1_v2', JSON.stringify({ seenStories: ['prologue', 'orchard_intro', 'intro_orchard'] }));
      sessionStorage.setItem('s', '1');
    }
  });
  const save = () => page.evaluate(() => JSON.parse(localStorage.getItem('wordia_quest_slot_slot_1_v2')));
  const closeAny = async () => { const c = page.locator('[aria-label="關閉視窗"]:visible'); if (await c.count()) await c.first().click().catch(() => {}); };
  const hud = async () => {
    const t = (await page.locator('.battle-top-hud').innerText()).replace(/\s+/g, ' ');
    const m = [...t.matchAll(/HP (\d+) \/ (\d+)/g)].map((x) => [+x[1], +x[2]]);
    return { hero: m[0], enemy: m[1] };
  };
  const getQuestion = () => page.evaluate(() => {
    const root = document.querySelector('.battle-shell');
    let f = root[Object.keys(root).find((k) => k.startsWith('__reactFiber'))];
    while (f && !(f.memoizedProps && f.memoizedProps.enemy && f.memoizedProps.save)) f = f.return;
    const shown = document.querySelector('.question-prompt')?.textContent;
    const read = (fiber) => {
      let h = fiber?.memoizedState;
      while (h) { const v = h.memoizedState; if (v && typeof v === 'object' && v.type && v.promptZh) return v; h = h.next; }
      return null;
    };
    const cands = [read(f), read(f.alternate)].filter(Boolean);
    const choiceTexts = [...document.querySelectorAll('.sentence-choices-row button')].map((b) => b.textContent.trim());
    const v = cands.find((c) => c.promptZh === shown && (!choiceTexts.length || (c.options || []).every((o) => choiceTexts.includes(o)))) || cands.find((c) => c.type === 'sentence' && choiceTexts.length && choiceTexts.every((t) => c.options.includes(t))) || cands.find((c) => c.promptZh === shown) || cands[0];
    return v ? { type: v.type, target: v.target?.word, targetZh: v.target?.zh, answer: v.sentence?.answer } : null;
  });
  const waitIdle = async () => { await page.waitForTimeout(1900); };
  const optionButton = async (q, wantCorrect) => {
    const btns = page.locator('.battle-options-grid button:not([disabled])');
    const n = await btns.count();
    for (let i = 0; i < n; i++) {
      const b = btns.nth(i);
      const alt = await b.locator('[role=img]').first().getAttribute('aria-label').catch(() => null);
      const txt = (await b.innerText()).trim();
      if (q.type === 'listen' && alt === null) throw new Error('option has no aria-label');
      const isCorrect = q.type === 'sentence' ? txt === q.answer : alt === q.target;
      if (isCorrect === wantCorrect) return b;
    }
    return null;
  };

  await page.goto('http://localhost:4173/');
  await page.click('.title-actions .pixel-btn-primary');
  await page.waitForSelector('.main-nav-buttons');
  await page.waitForTimeout(800); await closeAny();
  let pill = '';
  for (let i = 0; i < 120; i++) {
    await closeAny();
    await page.keyboard.down('ArrowRight'); await page.waitForTimeout(120); await page.keyboard.up('ArrowRight');
    const p = page.locator('.floating-interact-pill');
    if (await p.count()) { pill = await p.innerText(); if (/挑戰/.test(pill)) break; }
  }
  await page.locator('.floating-interact-pill').click({ force: true });
  await page.waitForSelector('.battle-shell');
  await page.waitForTimeout(1500); await closeAny();

  const h0 = await hud();
  check('battle starts at full HP (hero 100, Apple Slime 60)', h0.hero[0] === 100 && h0.enemy[0] === 60, JSON.stringify(h0));

  // Wrong answer on the listen skill
  let q = await getQuestion();
  check('first question is a listen question', q?.type === 'listen', JSON.stringify(q));
  const firstTarget = q.target;
  const s0 = await save();
  await (await optionButton(q, false)).click();
  await waitIdle();
  const h1 = await hud(); const s1 = await save();
  check('wrong answer costs the hero 8 HP (10 x 0.75)', h1.hero[0] === 92, `hero ${h1.hero[0]}`);
  check('wrong answer leaves the monster untouched', h1.enemy[0] === 60);
  check('wrong word goes to the review list', s1.wrongWords.includes(q.target), JSON.stringify(s1.wrongWords));
  check('totalWrong +1', s1.stats.totalWrong === s0.stats.totalWrong + 1);

  // Pet support skill (A2-8): Pip heals and removes one more wrong choice
  const enabledBefore = await page.locator('.battle-options-grid button:not([disabled])').count();
  await page.locator('.skill-bar button', { hasText: '支援' }).click();
  await page.waitForTimeout(1500);
  const hp = await hud();
  const enabledAfter = await page.locator('.battle-options-grid button:not([disabled])').count();
  const petBtn = (await page.locator('.skill-bar button', { hasText: /冷卻|支援/ }).last().innerText()).trim();
  check('pet support heals the hero (92 -> 100)', hp.hero[0] === 100, `hero ${hp.hero[0]}`);
  check('pet support removes one more wrong choice', enabledAfter === enabledBefore - 1, `${enabledBefore} -> ${enabledAfter}`);
  check('pet support goes on cooldown', /冷卻/.test(petBtn), petBtn);

  // Correct answer, with a rapid double click (edge case)
  q = await getQuestion();
  const right = await optionButton(q, true);
  await right.click({ force: true }); await right.click({ force: true, timeout: 500 }).catch(() => {});
  await waitIdle();
  const h2 = await hud(); const s2 = await save();
  check('correct answer deals 26 damage (22 + 4) even when clicked twice', h2.enemy[0] === 34, `enemy ${h2.enemy[0]}`);
  check('correct word is collected', s2.collectedWords.includes(firstTarget));
  check('totalCorrect +1 only', s2.stats.totalCorrect === s1.stats.totalCorrect + 1, `${s2.stats.totalCorrect}`);

  // ---- All four skills with exact numbers (hero 92/100, Slime 34/60, combo 1)
  const clickSkill = async (label) => { await page.locator('.skill-bar button', { hasText: label }).click(); await page.waitForTimeout(400); };
  const sentenceButton = async (q, wantCorrect) => {
    const btns = page.locator('.sentence-choices-row button:not([disabled])');
    for (let i = 0; i < await btns.count(); i++) {
      const t = (await btns.nth(i).innerText()).trim();
      if ((t === q.answer) === wantCorrect) return btns.nth(i);
    }
    return null;
  };
  await clickSkill('句型護盾');
  q = await getQuestion();
  check('sentence skill gives a fill-in question', q?.type === 'sentence', JSON.stringify(q));
  await (await sentenceButton(q, true)).click(); await waitIdle();
  let h = await hud();
  check('sentence shield keeps HP full (+8 capped at 100) and deals no damage', h.hero[0] === 100 && h.enemy[0] === 34, JSON.stringify(h));
  await clickSkill('句型護盾');
  q = await getQuestion();
  await (await sentenceButton(q, false)).click(); await waitIdle();
  h = await hud();
  check('a wrong answer under the shield costs only 3 HP (8 x 0.4)', h.hero[0] === 97, `hero ${h.hero[0]}`);

  await clickSkill('拼字火球');
  q = await getQuestion();
  check('spell skill gives a spelling question', q?.type === 'spell', JSON.stringify(q));
  const emptyBefore = await page.locator('.letter-slot.is-filled').count();
  for (const ch of q.target) { await page.keyboard.press(ch); await page.waitForTimeout(60); }
  await waitIdle();
  h = await hud();
  check('spelling the word right throws a fireball for 32 (22 + 10)', h.enemy[0] === 2, `enemy ${h.enemy[0]} (word ${q.target}, filled before ${emptyBefore})`);

  await clickSkill('分類治癒');
  q = await getQuestion();
  check('category skill gives a category question', q?.type === 'category', JSON.stringify(q));
  const catBtn = page.locator('.battle-options-grid button:not([disabled])');
  let clicked = false;
  for (let i = 0; i < await catBtn.count(); i++) {
    const alt = await catBtn.nth(i).locator('[role=img]').first().getAttribute('aria-label');
    if (alt === q.target) { await catBtn.nth(i).click(); clicked = true; break; }
  }
  check('found the right category option', clicked);
  await page.waitForTimeout(3200);
  const resultText = (await page.locator('.battle-result-card').innerText().catch(() => '')).replace(/\s+/g, ' ');
  check('finishing blow ends the fight with a victory card', /戰鬥勝利/.test(resultText), resultText.slice(0, 80));
  const sv = await save();
  check('victory rewards: +22 gold, +1 berry, +20 XP, monster recorded', sv.gold === 60 + 22 && sv.berries === 3 + 1 && sv.xp === 20 && sv.defeatedNodes.includes('orchard_m1') && sv.stats.battlesWon === 1, JSON.stringify({ g: sv.gold, b: sv.berries, xp: sv.xp, d: sv.defeatedNodes }));
  await page.locator('button', { hasText: '返回冒險地圖' }).click();
  await page.waitForTimeout(800);

  // Close and reopen (edge case): progress in the save stays
  const sBefore = await save();
  await page.reload();
  await page.waitForSelector('.title-actions .pixel-btn-primary');
  const s3 = await save();
  check('answering the same question right after a miss fixes the word (A2-4 rule in battle)', !s2.wrongWords.includes(firstTarget) && s2.collectedWords.includes(firstTarget), JSON.stringify({ w: s2.wrongWords }));
  const keys = ['collectedWords', 'wrongWords', 'wordMastery', 'gold', 'level'];
  check('reload mid-battle keeps words, mastery, gold and level exactly', keys.every((k) => JSON.stringify(s3[k]) === JSON.stringify(sBefore[k])) && s3.stats.totalCorrect === sBefore.stats.totalCorrect && s3.stats.totalWrong === sBefore.stats.totalWrong);
  check('reload keeps the defeated monster and win count', s3.stats.battlesWon === 1 && s3.defeatedNodes.includes('orchard_m1'));

  await page.screenshot({ path: `${OUT}/90_integ.png` });
  check('no console errors', errs.length === 0, JSON.stringify(errs));
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} passed`);
  await browser.close();
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error('SCRIPT ERROR', e.message); process.exit(2); });
