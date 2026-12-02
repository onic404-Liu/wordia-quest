import React, { useState } from 'react';
import StoryDialog from './StoryDialog.jsx';
import { PetSpriteCanvas, PixelIcon } from '../art/spriteLoader.js';
import { BALANCE_CONFIG } from '../data/balanceConfig.js';
import { CHAPTERS } from '../data/curriculum.js';
import { PETS, getPetStage } from '../data/itemsAndPets.js';
import { playSfx, speakChinese } from '../utils/audio.js';

const BERRY_SHOP_PRICE = 25;

export function feedPetOneBerry(save, petId, { onUpdateSave, onAfterFeed } = {}) {
  const petDef = PETS.find((p) => p.id === petId) || PETS[0];
  const petData = save?.pets?.[petDef.id] || { unlocked: false, xp: 0, affection: 1, patCount: 0 };

  if (!petData.unlocked) {
    playSfx('wrong');
    return { ok: false, reason: 'locked', message: `請先孵化「${petDef.name}」再餵食單字果實喔！` };
  }
  if ((save?.berries || 0) <= 0) {
    playSfx('wrong');
    return {
      ok: false,
      reason: 'no_berries',
      message: '背包裡目前沒有單字果實！可去冒險戰鬥，或用 25 金幣購買果實喔！',
    };
  }

  const prevStage = getPetStage(petData.xp || 0);
  if (prevStage >= 3) {
    playSfx('coin');
    const bonusG = BALANCE_CONFIG.pets.maxStageFeedBonusGold;
    const msg = `謝謝果實招待！滿階 Lv.3 夥伴開心回贈 +${bonusG} 金幣謝禮！`;
    speakChinese(msg, { slow: save?.speechSlow });
    onUpdateSave?.((prev) => {
      const curPet = prev.pets?.[petDef.id] || petData;
      return {
        berries: Math.max(0, (prev.berries || 0) - 1),
        gold: (prev.gold || 0) + bonusG,
        pets: {
          ...prev.pets,
          [petDef.id]: {
            ...curPet,
            unlocked: true,
            eggObtained: true,
            affection: (curPet.affection || 1) + 1,
          },
        },
      };
    });
    onAfterFeed?.({ evolved: false, message: msg, en: 'Thank you for the sweet berry!' });
    return { ok: true, evolved: false, message: msg };
  }

  const nextXp = Math.min(
    BALANCE_CONFIG.pets.stage3Xp,
    (petData.xp || 0) + BALANCE_CONFIG.pets.berryFeedXp
  );
  const nextStage = getPetStage(nextXp);
  const evolved = nextStage > prevStage;
  playSfx(evolved ? 'evolve' : 'pet');

  const msg = evolved
    ? `太棒了！${petDef.name} 進化為「${petDef.stages[nextStage - 1]}」，戰鬥技能同步升級！`
    : `餵食成功！成長值 +${BALANCE_CONFIG.pets.berryFeedXp} XP（距離下一階進化更近一步囉！）`;
  speakChinese(msg, { slow: save?.speechSlow });

  onUpdateSave?.((prev) => {
    const curPet = prev.pets?.[petDef.id] || petData;
    return {
      berries: Math.max(0, (prev.berries || 0) - 1),
      pets: {
        ...prev.pets,
        [petDef.id]: {
          ...curPet,
          unlocked: true,
          eggObtained: true,
          xp: Math.min(
            BALANCE_CONFIG.pets.stage3Xp,
            (curPet.xp || 0) + BALANCE_CONFIG.pets.berryFeedXp
          ),
          affection: (curPet.affection || 1) + 1,
        },
      },
    };
  });

  const line = petDef.cheers[Math.floor(Math.random() * petDef.cheers.length)];
  onAfterFeed?.({ evolved, message: msg, en: line.en });
  return { ok: true, evolved, message: msg };
}

export function PetPanel({
  save,
  onUpdateSave,
  selectedId: controlledId,
  onSelectId,
  showShowcase = true,
  inSplitInterior = false,
  onTriggerFeed,
  onTriggerCheer,
}) {
  const [localId, setLocalId] = useState(save.activePetId || 'pip');
  const selectedId = controlledId || localId;
  const setSelectedId = (id) => {
    setLocalId(id);
    onSelectId?.(id);
  };

  const [cheerMsg, setCheerMsg] = useState(null);
  const [justEvolved, setJustEvolved] = useState(false);

  const selectedPet = PETS.find((p) => p.id === selectedId) || PETS[0];
  const petData = save.pets?.[selectedPet.id] || {
    unlocked: false,
    eggObtained: selectedPet.id === 'pip',
    xp: 0,
    affection: 1,
    patCount: 0,
  };
  const isUnlocked = Boolean(petData.unlocked);
  const isEggObtained = isUnlocked || Boolean(petData.eggObtained) || selectedPet.id === 'pip';
  const stage = getPetStage(petData.xp || 0);
  const isMaxStage = stage >= 3;
  const nextGoal = stage === 1 ? BALANCE_CONFIG.pets.stage2Xp : BALANCE_CONFIG.pets.stage3Xp;
  const patCount = petData.patCount || 0;
  const maxPats = BALANCE_CONFIG.pets.maxPatsPerCycle;
  const isPatRested = patCount >= maxPats;

  const homeChapter = CHAPTERS.find((c) => c.id === selectedPet.chapterId);

  const handleFeed = () => {
    const res = feedPetOneBerry(save, selectedPet.id, {
      onUpdateSave,
      onAfterFeed: ({ evolved, message, en }) => {
        setJustEvolved(evolved);
        setCheerMsg({ en, zh: message });
        onTriggerFeed?.(selectedPet.id, evolved);
      },
    });
    if (!res.ok && res.message) {
      setCheerMsg({ en: 'Let us find more berries!', zh: res.message });
    }
  };

  const handleBuyBerryWithGold = () => {
    if (save.gold < BERRY_SHOP_PRICE) {
      playSfx('wrong');
      return;
    }
    playSfx('coin');
    onUpdateSave((prev) => {
      if ((prev.gold || 0) < BERRY_SHOP_PRICE) return {};
      return {
        gold: prev.gold - BERRY_SHOP_PRICE,
        berries: (prev.berries || 0) + 1,
      };
    });
  };

  const handlePetCheer = () => {
    if (!isUnlocked || isPatRested) return;
    setJustEvolved(false);
    playSfx('pet');
    const nextPat = patCount + 1;
    const reachedLimit = nextPat >= maxPats;
    const line = selectedPet.cheers[Math.floor(Math.random() * selectedPet.cheers.length)];
    const zhText = reachedLimit
      ? `${line.zh}（${selectedPet.name.split(' ')[0]} 舒服地瞇起眼睛休息囉！去冒險一場後再來摸摸牠吧～）`
      : line.zh;

    setCheerMsg({ en: line.en, zh: zhText });
    speakChinese(line.zh, { slow: save.speechSlow });
    onUpdateSave((prev) => {
      const curPet = prev.pets?.[selectedPet.id] || petData;
      return {
        pets: {
          ...prev.pets,
          [selectedPet.id]: {
            ...curPet,
            affection: (curPet.affection || 1) + 1,
            patCount: (curPet.patCount || 0) + 1,
          },
        },
      };
    });
    onTriggerCheer?.(selectedPet.id);
  };

  const handleHatchWithGold = () => {
    if (isUnlocked || !isEggObtained || save.gold < selectedPet.eggPrice) {
      playSfx('wrong');
      return;
    }
    playSfx('evolve');
    speakChinese(`你好！我是${selectedPet.name}，一起去冒險吧！`, { slow: save.speechSlow });
    setCheerMsg(selectedPet.cheers[0]);
    onUpdateSave((prev) => {
      if ((prev.gold || 0) < selectedPet.eggPrice) return {};
      return {
        gold: prev.gold - selectedPet.eggPrice,
        activePetId: selectedPet.id,
        pets: {
          ...prev.pets,
          [selectedPet.id]: {
            unlocked: true,
            eggObtained: true,
            xp: 0,
            affection: 1,
            patCount: 0,
          },
        },
      };
    });
  };

  // Warm hidden-affection mood description (never shows raw numbers!)
  const moodLabel =
    (petData.affection || 1) >= 8
      ? '心靈相通的摯友'
      : (petData.affection || 1) >= 4
        ? '非常喜歡跟你撒嬌'
        : '元氣滿滿期待冒險';

  return (
    <div className={inSplitInterior ? 'pet-split-panel' : 'pet-layout'}>
      <aside className="pet-list-col">
        <div className="pet-resource-bar">
          <span className="res-pill">
            <PixelIcon name="berry" size={18} /> 果實：{save.berries}
          </span>
          <span className="res-pill">
            <PixelIcon name="coin" size={18} /> {save.gold} G
          </span>
          <button
            type="button"
            className="pixel-btn pixel-btn-xs pixel-btn-gold"
            disabled={save.gold < BERRY_SHOP_PRICE}
            onClick={handleBuyBerryWithGold}
          >
            <PixelIcon name="berry" size={15} />
            <span>買果實 ({BERRY_SHOP_PRICE}G)</span>
          </button>
        </div>

        <div className="pet-roster-grid">
          {PETS.map((pet) => {
            const pState = save.pets?.[pet.id];
            const unlocked = Boolean(pState?.unlocked);
            const eggFound = unlocked || Boolean(pState?.eggObtained) || pet.id === 'pip';
            const st = unlocked ? getPetStage(pState.xp || 0) : 'egg';
            const isActive = save.activePetId === pet.id;

            return (
              <button
                key={pet.id}
                type="button"
                aria-pressed={selectedId === pet.id}
                className={`pet-list-btn ${selectedId === pet.id ? 'is-selected' : ''} ${
                  !eggFound ? 'is-unobtained' : ''
                }`}
                onClick={() => {
                  playSfx('tap');
                  setSelectedId(pet.id);
                  setCheerMsg(null);
                  setJustEvolved(false);
                }}
              >
                {eggFound ? (
                  <PetSpriteCanvas
                    petId={pet.id}
                    stage={st}
                    scale={1.8}
                    paused={save.reduceMotion}
                  />
                ) : (
                  <div className="achievement-icon-box is-dim" style={{ width: 42, height: 42 }}>
                    <PixelIcon name="lock" size={20} />
                  </div>
                )}
                <div className="pet-list-meta">
                  <strong>{eggFound ? pet.name : `？？？神祕精靈 (Ch.${pet.chapterOrder})`}</strong>
                  <small>
                    {unlocked
                      ? pet.stages[st - 1]
                      : eggFound
                        ? '已獲得精靈蛋・等待孵化！'
                        : '於對應章節戰鬥中掉落精靈蛋'}
                  </small>
                </div>
                {isActive && <span className="status-tag status-equipped">出戰中</span>}
              </button>
            );
          })}
        </div>
      </aside>

      <section className="pet-detail-card pixel-subpanel">
        {showShowcase && isEggObtained && (
          <div className="pet-stage-showcase">
            <PetSpriteCanvas
              petId={selectedPet.id}
              stage={isUnlocked ? stage : 'egg'}
              pose={cheerMsg ? 'cheer' : 'idle'}
              scale={4.5}
              paused={save.reduceMotion}
            />
          </div>
        )}

        {justEvolved && (
          <div className="evolve-banner">
            <PixelIcon name="sparkle" size={18} />
            <span>進化大成功！變成「{selectedPet.stages[stage - 1]}」了！</span>
          </div>
        )}
        {cheerMsg && (
          <div className="pet-cheer-bubble">
            <strong className="en-latin">{cheerMsg.en}</strong>
            <span>{cheerMsg.zh}</span>
          </div>
        )}

        <div className="pet-info-block">
          <div className="item-card-top">
            <div>
              <h2>{isEggObtained ? selectedPet.name : `？？？神祕精靈夥伴`}</h2>
              <p className="item-en">
                {isUnlocked
                  ? `${selectedPet.stages[stage - 1]} ・ 心情：${moodLabel}`
                  : isEggObtained
                    ? `${selectedPet.enName} ・ 已放在溫室暖巢等待孵化`
                    : `棲息於 Ch.${selectedPet.chapterOrder} ${homeChapter?.name || ''}`}
              </p>
            </div>
          </div>

          <div className="pet-skill-box">
            <PixelIcon name="sparkle" size={20} />
            <div>
              <strong>專屬支援技（每回合限 1 次）：{selectedPet.skillName}</strong>
              <p>{selectedPet.skillDesc}</p>
            </div>
          </div>

          {/* Crystal-clear Feeding Effect Explanation Box */}
          <div className="pet-feed-guide pixel-subpanel">
            <strong>
              <PixelIcon name="berry" size={15} /> 餵食「單字果實」有什麼效果？
            </strong>
            <p className="hint-note">
              每餵 1 顆果實增加 <strong>+{BALANCE_CONFIG.pets.berryFeedXp} XP</strong>！集滿經驗就能<strong>進化外型並大幅強化戰鬥支援技</strong>：
            </p>
            <ul className="pet-stage-bonus-list">
              {(selectedPet.stageBonuses || []).map((line, i) => (
                <li
                  key={i}
                  className={isUnlocked && stage >= i + 1 ? 'is-reached' : ''}
                >
                  {isUnlocked && stage === i + 1 ? '▶ 目前階級 — ' : ''}
                  {line}
                </li>
              ))}
            </ul>
          </div>

          {isUnlocked ? (
            <>
              <div className="pet-progress-wrap">
                <div className="pet-progress-label">
                  <span>
                    {isMaxStage
                      ? `已達最高 Lv.3 皇冠滿階形態！`
                      : `進化成長值 XP：${petData.xp || 0} / ${nextGoal}（再餵 ${Math.ceil(
                          (nextGoal - (petData.xp || 0)) / BALANCE_CONFIG.pets.berryFeedXp
                        )} 顆果實進化！）`}
                  </span>
                </div>
                <div className="pixel-bar">
                  <div
                    className="pixel-bar-fill bar-xp"
                    style={{
                      width: `${Math.min(100, Math.round(((petData.xp || 0) / nextGoal) * 100))}%`,
                    }}
                  />
                </div>
              </div>

              <div className="pet-action-row">
                <button
                  type="button"
                  className={`pixel-btn pixel-btn-sm ${
                    isMaxStage ? 'pixel-btn-gold' : 'pixel-btn-primary'
                  }`}
                  disabled={save.berries <= 0}
                  onClick={handleFeed}
                >
                  <PixelIcon name="berry" size={18} />
                  <span>
                    {isMaxStage
                      ? `招待果實換謝禮 (+${BALANCE_CONFIG.pets.maxStageFeedBonusGold} G)`
                      : `餵食果實 (+${BALANCE_CONFIG.pets.berryFeedXp} XP)`}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={isPatRested}
                  className="pixel-btn pixel-btn-sm pixel-btn-secondary"
                  onClick={handlePetCheer}
                >
                  <PixelIcon name="heart" size={18} />
                  <span>{isPatRested ? '已摸飽休息中' : '摸頭打氣'}</span>
                </button>
                <button
                  type="button"
                  className={`pixel-btn pixel-btn-sm ${
                    save.activePetId === selectedPet.id ? 'pixel-btn-ghost' : 'pixel-btn-gold'
                  }`}
                  disabled={save.activePetId === selectedPet.id}
                  onClick={() => {
                    playSfx('tap');
                    onUpdateSave({ activePetId: selectedPet.id });
                  }}
                >
                  <PixelIcon name="star" size={18} />
                  <span>
                    {save.activePetId === selectedPet.id ? '目前已出戰' : '設為出戰夥伴'}
                  </span>
                </button>
              </div>
            </>
          ) : isEggObtained ? (
            <div className="pet-locked-box">
              <p style={{ margin: 0 }}>
                已從冒險中取得這顆精靈蛋！可用金幣立即孵化，或擊敗本章魔王免費孵化（提前孵化後擊敗魔王將退還半價金幣並贈送 +25 XP）！
              </p>
              <button
                type="button"
                className="pixel-btn pixel-btn-sm pixel-btn-gold"
                disabled={save.gold < selectedPet.eggPrice}
                onClick={handleHatchWithGold}
              >
                <PixelIcon name="coin" size={18} />
                <span>孵化精靈蛋 ({selectedPet.eggPrice} G)</span>
              </button>
            </div>
          ) : (
            <div className="pet-locked-box">
              <p style={{ margin: 0 }}>
                <PixelIcon name="lock" size={16} /> 溫室裡還沒有這顆精靈蛋喔！請前往{' '}
                <strong>
                  Ch.{selectedPet.chapterOrder} {homeChapter?.name}
                </strong>{' '}
                與怪物或魔王戰鬥，就能把精靈蛋帶回溫室孵化！
              </p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

export default function PetModal({ open, onClose, save, onUpdateSave }) {
  return (
    <StoryDialog open={open} onClose={onClose} title="精靈寵物小屋" iconName="egg" maxWidth="940px">
      <PetPanel save={save} onUpdateSave={onUpdateSave} showShowcase />
    </StoryDialog>
  );
}
