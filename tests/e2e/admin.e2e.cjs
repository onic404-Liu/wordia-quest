const { chromium } = require('playwright');
const OUT = require('os').tmpdir();
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('s')) {
      localStorage.setItem('wordia_quest_slot_slot_1_v2', JSON.stringify({
        seenStories: ['prologue'], collectedWords: ['apple', 'banana', 'red'], wrongWords: ['grape'],
        wordMastery: { apple: 4, banana: 1 }, stats: { totalCorrect: 12, totalWrong: 3, battlesWon: 2, maxCombo: 4 } }));
      sessionStorage.setItem('s', '1');
    }
  });
  const save = () => page.evaluate(() => JSON.parse(localStorage.getItem('wordia_quest_slot_slot_1_v2')));
  // Entry 1: ?admin=1
  await page.goto('http://localhost:4173/?admin=1');
  await page.waitForSelector('.admin-overlay');
  const tabs = await page.locator('.admin-tab').allInnerTexts();
  console.log('tabs:', tabs.length, tabs.join(','));
  for (let i = 0; i < tabs.length; i++) {
    await page.locator('.admin-tab').nth(i).click();
    await page.waitForTimeout(250);
    if (tabs[i] === '題目預覽') { await page.locator('button', { hasText: '產生 5 題' }).click(); await page.waitForTimeout(200); }
    const text = await page.locator('.admin-body').innerText();
    console.log(`[${tabs[i]}] chars=${text.length} :: ${text.replace(/\s+/g, ' ').slice(0, 110)}`);
    await page.screenshot({ path: `${OUT}/80_admin_${String(i).padStart(2, '0')}.png` });
  }
  // Cheats
  await page.locator('.admin-tab', { hasText: '測試工具' }).click();
  const g0 = (await save()).gold;
  await page.getByRole('button', { name: '金幣 +100', exact: true }).click();
  await page.locator('button', { hasText: '升 1 級' }).click();
  await page.locator('.admin-body select').first().selectOption('town');
  await page.locator('button', { hasText: '解鎖並傳送' }).click();
  await page.locator('label', { hasText: '一擊秒殺' }).locator('input').check();
  await page.locator('label', { hasText: '大絕能量全滿' }).locator('input').check();
  await page.waitForTimeout(300);
  const s = await save();
  console.log(`[cheat] gold ${g0}->${s.gold} level=${s.level} baseMaxHp=${s.baseMaxHp} chapter=${s.currentChapter} unlocked=${s.unlockedChapters} flags=${await page.evaluate(() => sessionStorage.getItem('wordia_quest_admin_cheats'))}`);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  console.log('[close] overlay after Esc:', await page.locator('.admin-overlay').count());
  // Entry 2: 5 clicks on logo, from a URL without ?admin
  await page.goto('http://localhost:4173/');
  await page.waitForSelector('.title-logo-badge');
  console.log('[logo] before:', await page.locator('.admin-overlay').count());
  for (let i = 0; i < 4; i++) await page.locator('.title-logo-badge').click();
  console.log('[logo] after 4 clicks:', await page.locator('.admin-overlay').count());
  await page.locator('.title-logo-badge').click();
  console.log('[logo] after 5 clicks:', await page.locator('.admin-overlay').count());
  // Phone width
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('.admin-tab', { hasText: '怪物與經濟' }).click();
  await page.waitForTimeout(300);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  console.log('[phone] horizontal overflow px:', overflow);
  await page.screenshot({ path: `${OUT}/81_admin_phone.png` });
  console.log('errors:', errs);
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
