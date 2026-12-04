import React from 'react';
import { CHAPTERS } from '../../data/curriculum.js';
import { WARDROBE_ITEMS } from '../../data/itemsAndPets.js';
import {
  ENEMY,
  HERO_START,
  LEVEL,
  PET_GROWTH,
  PET_SKILL,
  PET_STAGE_XP,
  SKILLS,
  ULTIMATE,
  applyXpGain,
  attackDamage,
  categoryDamage,
  enemyHitDamage,
  petSkillHeal,
  ultimateDamage,
  xpForNextLevel,
} from '../../data/balance.js';
import { chapterGold } from '../../data/economy.js';

const NO_GEAR = { maxHp: 0, atk: 0, goldBonus: 0 };

function heroAt(level) {
  return {
    level,
    atk: HERO_START.atk + (level - 1) * LEVEL.atkPerLevel,
    maxHp: HERO_START.maxHp + (level - 1) * LEVEL.maxHpPerLevel,
  };
}

function ConstTable({ title, rows }) {
  return (
    <div className="admin-card">
      <h3>{title}</h3>
      <table className="admin-table">
        <tbody>
          {rows.map(([label, value]) => (
            <tr key={label}>
              <th>{label}</th>
              <td>{value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function FormulaTab() {
  const levels = Array.from({ length: 15 }, (_, i) => heroAt(i + 1));
  return (
    <div className="admin-stack">
      <p className="hint-note">
        以下全部讀自 <code>src/data/balance.js</code>，與遊戲實際使用的是同一份公式。表格以「未穿裝備」的勇者試算。
      </p>
      <div className="admin-grid-2">
        <ConstTable
          title="勇者與升級"
          rows={[
            ['初始生命 / 攻擊', `${HERO_START.maxHp} / ${HERO_START.atk}`],
            ['每升 1 級', `攻擊 +${LEVEL.atkPerLevel}，生命 +${LEVEL.maxHpPerLevel}`],
            ['升級所需 XP', `${LEVEL.xpBase} + (等級 − 1) × ${LEVEL.xpPerLevel}`],
          ]}
        />
        <ConstTable
          title="技能"
          rows={[
            ['聽力斬', `(攻擊 + ${SKILLS.listen.flatBonus}) × 連擊倍率`],
            ['拼字火球', `(攻擊 + ${SKILLS.spell.flatBonus}) × 連擊倍率`],
            ['連擊倍率', `1 + (連擊 − 1) × ${SKILLS.comboStep}`],
            ['分類回復', `傷害 攻擊 × ${SKILLS.category.atkMult}，回復 ${SKILLS.category.heal} HP`],
            ['句型護盾', `${SKILLS.sentence.shieldTurns} 次受擊減傷至 ×${SKILLS.sentence.damageTakenMult}，回復 ${SKILLS.sentence.heal} HP`],
            ['魔法加成', `+${SKILLS.spellBoost} 傷害（精靈 Puff）`],
          ]}
        />
        <ConstTable
          title="怪物攻擊與大絕招"
          rows={[
            ['答錯受傷', `max(${ENEMY.minHit}, 怪物攻擊 × ${ENEMY.hitMult})`],
            ['護盾中受傷', `max(${ENEMY.minShieldedHit}, 受傷 × ${SKILLS.sentence.damageTakenMult})`],
            ['大絕所需能量', `${ULTIMATE.chargeNeeded} 次答對`],
            ['大絕倍率', `攻擊 × ${ULTIMATE.mult}（一次拼對 × ${ULTIMATE.perfectMult}，+${ULTIMATE.perfectHeal} HP）`],
          ]}
        />
        <ConstTable
          title="精靈"
          rows={[
            ['進化門檻', `第 2 階 ${PET_STAGE_XP.stage2} XP，第 3 階 ${PET_STAGE_XP.stage3} XP`],
            ['餵食 / 勝利 XP', `+${PET_GROWTH.feedXp} / +${PET_GROWTH.victoryXp}（Pip 打倒魔王再 +${PET_GROWTH.pipBossBonusXp}）`],
            ['支援技冷卻', `${PET_SKILL.cooldownTurns} 回合`],
            ['支援技回復', `${PET_SKILL.baseHeal} + 階段 × ${PET_SKILL.healPerStage}（第 1～3 階：${[1, 2, 3].map(petSkillHeal).join(' / ')}）`],
            ['Ticky 大回復', `${PET_SKILL.shieldHealBase} + 階段 × ${PET_SKILL.shieldHealPerStage}`],
            ['Lumi 星光', `攻擊 × ${PET_SKILL.starAtkMult} 傷害，回復 ${PET_SKILL.starHeal}，金幣 +${PET_SKILL.starGold}`],
          ]}
        />
      </div>
      <div className="admin-card">
        <h3>等級試算</h3>
        <div className="admin-table-scroll">
          <table className="admin-table">
            <thead>
              <tr>
                <th>等級</th>
                <th>升下一級 XP</th>
                <th>攻擊</th>
                <th>生命</th>
                <th>聽力斬（連擊 1 / 3 / 5）</th>
                <th>拼字火球（連擊 1）</th>
                <th>分類回復傷害</th>
                <th>大絕（一般 / 完美）</th>
              </tr>
            </thead>
            <tbody>
              {levels.map((h) => (
                <tr key={h.level}>
                  <td>{h.level}</td>
                  <td>{xpForNextLevel(h.level)}</td>
                  <td>{h.atk}</td>
                  <td>{h.maxHp}</td>
                  <td>
                    {[1, 3, 5]
                      .map((combo) => attackDamage({ heroAtk: h.atk, skillKind: 'listen', combo, boosted: false }))
                      .join(' / ')}
                  </td>
                  <td>{attackDamage({ heroAtk: h.atk, skillKind: 'spell', combo: 1, boosted: false })}</td>
                  <td>{categoryDamage(h.atk)}</td>
                  <td>
                    {ultimateDamage(h.atk, false)} / {ultimateDamage(h.atk, true)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// Plays every chapter in order (all monsters, boss and chest, no gear) and
// reports the hero's level, damage race and gold against shop prices.
function simulateEconomy() {
  let level = 1;
  let xp = 0;
  let gold = 60;
  return CHAPTERS.map((chapter) => {
    const hero = heroAt(level);
    const hit = attackDamage({ heroAtk: hero.atk, skillKind: 'listen', combo: 1, boosted: false });
    const enemies = [...chapter.monsters, chapter.boss].map((m) => ({
      ...m,
      hitsToKill: Math.ceil(m.hp / hit),
      damageTaken: enemyHitDamage(m.atk, false),
      wrongToLose: Math.ceil(hero.maxHp / enemyHitDamage(m.atk, false)),
    }));
    const chapterGoldTotal = chapterGold(chapter);
    const chapterXp = enemies.reduce((sum, m) => sum + m.xp, 0);
    const entering = { level, gold };
    gold += chapterGoldTotal;
    ({ level, xp } = applyXpGain(level, xp, chapterXp));
    const affordable = WARDROBE_ITEMS.filter((i) => i.price > 0 && i.price <= gold).length;
    return { chapter, hero, enemies, chapterGold: chapterGoldTotal, chapterXp, entering, leaving: { level, gold }, affordable };
  });
}

export function EconomyTab() {
  const rows = simulateEconomy();
  const shopItems = WARDROBE_ITEMS.filter((i) => i.price > 0).length;
  return (
    <div className="admin-stack">
      <p className="hint-note">
        假設：依序打完每章所有怪物、魔王與寶箱，不穿裝備、不花錢、每題用聽力斬（連擊 1）。開局 60 G。
      </p>
      {rows.map((r) => (
        <div className="admin-card" key={r.chapter.id}>
          <h3>
            Ch.{r.chapter.order} {r.chapter.name}
          </h3>
          <p className="admin-meta">
            進入時 Lv.{r.entering.level}（攻擊 {r.hero.atk}、生命 {r.hero.maxHp}）・本章 +{r.chapterGold} G、+{r.chapterXp} XP ・
            離開時 Lv.{r.leaving.level}、累計 {r.leaving.gold} G（{shopItems} 件商店裝備中，單件買得起 {r.affordable} 件）
          </p>
          <div className="admin-table-scroll">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>怪物</th>
                  <th>HP</th>
                  <th>攻擊</th>
                  <th>金幣 / XP / 果實</th>
                  <th>答對幾題打倒</th>
                  <th>答錯一次扣血</th>
                  <th>答錯幾次會倒</th>
                </tr>
              </thead>
              <tbody>
                {r.enemies.map((m) => (
                  <tr key={m.id} className={m.isBoss ? 'is-boss' : ''}>
                    <td>
                      {m.isBoss ? '【魔王】' : ''}
                      {m.name}
                    </td>
                    <td>{m.hp}</td>
                    <td>{m.atk}</td>
                    <td>
                      {m.gold} / {m.xp} / {m.berries}
                    </td>
                    <td>{m.hitsToKill}</td>
                    <td>{m.damageTaken}</td>
                    <td>{m.wrongToLose}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </div>
  );
}
