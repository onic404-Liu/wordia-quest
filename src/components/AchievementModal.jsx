import React, { useEffect, useMemo, useState } from 'react';
import StoryDialog from './StoryDialog.jsx';
import { PixelIcon } from '../art/spriteLoader.js';
import {
  ACHIEVEMENTS,
  ACHIEVEMENT_CATEGORIES,
  claimAchievement,
  evaluateAchievements,
} from '../data/achievements.js';
import { WARDROBE_ITEMS } from '../data/itemsAndPets.js';
import { playSfx, speakChinese } from '../utils/audio.js';

export default function AchievementModal({ open, onClose, save, onUpdateSave }) {
  const [activeCat, setActiveCat] = useState('all');
  const [bannerMsg, setBannerMsg] = useState('');

  // Clear banner only when modal opens; keep achievement unlock state synced
  useEffect(() => {
    if (open) {
      setBannerMsg('');
    }
  }, [open]);

  useEffect(() => {
    if (!open || !save) return;
    const { nextSave, newlyUnlocked } = evaluateAchievements(save);
    if (newlyUnlocked.length > 0) {
      onUpdateSave(nextSave);
    }
  }, [open, save, onUpdateSave]);

  const unlockedList = save?.achievements?.unlocked || [];
  const claimedList = save?.achievements?.claimed || [];

  const unclaimedAchs = useMemo(
    () => ACHIEVEMENTS.filter((a) => unlockedList.includes(a.id) && !claimedList.includes(a.id)),
    [unlockedList, claimedList]
  );

  const filtered = useMemo(
    () =>
      activeCat === 'all'
        ? ACHIEVEMENTS
        : ACHIEVEMENTS.filter((a) => a.category === activeCat),
    [activeCat]
  );

  const handleClaim = (achId) => {
    const result = claimAchievement(save, achId);
    if (!result) {
      playSfx('wrong');
      return;
    }
    const { nextSave, claimedAch, rewardItem } = result;
    playSfx('victory');
    const itemText = rewardItem ? `與限定裝備「${rewardItem.name}」` : '';
    const msg = `太棒了！領取「${claimedAch.name}」獎勵：${claimedAch.reward.gold} 金幣、${claimedAch.reward.berries} 顆果實${itemText}！`;
    setBannerMsg(msg);
    speakChinese(msg, { slow: save.speechSlow });
    onUpdateSave(nextSave);
  };

  const handleClaimAll = () => {
    if (unclaimedAchs.length === 0) return;
    let workingSave = save;
    let totalGold = 0;
    let totalBerries = 0;
    const itemNames = [];
    let count = 0;

    for (const ach of unclaimedAchs) {
      const res = claimAchievement(workingSave, ach.id);
      if (res) {
        workingSave = res.nextSave;
        totalGold += ach.reward?.gold || 0;
        totalBerries += ach.reward?.berries || 0;
        if (res.rewardItem) itemNames.push(res.rewardItem.name);
        count += 1;
      }
    }

    if (count > 0) {
      playSfx('victory');
      const extraItem = itemNames.length > 0 ? `，還有限定裝備「${itemNames.join('、')}」` : '';
      const msg = `恭喜一次領取 ${count} 座獎盃獎勵：共 ${totalGold} 金幣、${totalBerries} 顆果實${extraItem}！`;
      setBannerMsg(msg);
      speakChinese(msg, { slow: save.speechSlow });
      onUpdateSave(workingSave);
    }
  };

  return (
    <StoryDialog open={open} onClose={onClose} title="勇者成就獎盃櫃" iconName="trophy" maxWidth="960px">
      <div className="wordbook-summary">
        <span>
          <PixelIcon name="trophy" size={18} /> 已解鎖獎盃：{unlockedList.length} / {ACHIEVEMENTS.length}
        </span>
        <span>
          <PixelIcon name="sparkle" size={18} /> 可領取獎勵：{unclaimedAchs.length} 項
        </span>
        {unclaimedAchs.length > 0 && (
          <button
            type="button"
            className="pixel-btn pixel-btn-xs pixel-btn-gold"
            onClick={handleClaimAll}
          >
            <PixelIcon name="coin" size={16} />
            <span>一鍵全部領獎</span>
          </button>
        )}
      </div>

      {bannerMsg && (
        <div className="toast-banner pixel-subpanel" role="status">
          <PixelIcon name="sparkle" size={20} />
          <span>{bannerMsg}</span>
        </div>
      )}

      <div className="pixel-tabs" role="tablist" aria-label="成就分類篩選">
        {ACHIEVEMENT_CATEGORIES.map((cat) => (
          <button
            key={cat.key}
            type="button"
            role="tab"
            aria-selected={activeCat === cat.key}
            className={`pixel-btn pixel-btn-xs ${activeCat === cat.key ? 'pixel-btn-primary' : ''}`}
            onClick={() => {
              playSfx('tap');
              setActiveCat(cat.key);
            }}
          >
            {cat.label}
          </button>
        ))}
      </div>

      <div className="achievement-grid">
        {filtered.map((ach) => {
          const isUnlocked = unlockedList.includes(ach.id);
          const isClaimed = claimedList.includes(ach.id);
          const progress = ach.getProgress(save);
          const pct = Math.min(100, Math.round((progress / ach.target) * 100));
          const rewardItem = ach.reward?.itemId
            ? WARDROBE_ITEMS.find((i) => i.id === ach.reward.itemId)
            : null;

          return (
            <article
              key={ach.id}
              className={`achievement-card pixel-subpanel ${
                isClaimed ? 'is-claimed' : isUnlocked ? 'is-unlocked' : 'is-locked'
              }`}
            >
              <div className="achievement-card-head">
                <div className={`achievement-icon-box ${isUnlocked ? 'is-lit' : 'is-dim'}`}>
                  <PixelIcon name={ach.icon} size={32} />
                  {!isUnlocked && (
                    <span className="achievement-lock-pin" aria-hidden="true">
                      <PixelIcon name="lock" size={14} />
                    </span>
                  )}
                </div>

                <div className="achievement-meta">
                  <div className="achievement-title-row">
                    <h2>{ach.name}</h2>
                    <span className="status-tag">{ach.categoryZh}</span>
                  </div>
                  <p className="achievement-desc">{ach.desc}</p>
                </div>
              </div>

              <div className="achievement-progress-block">
                <div className="achievement-progress-label">
                  <span>完成進度</span>
                  <strong>
                    {progress} / {ach.target} {ach.unit}
                  </strong>
                </div>
                <div className="pixel-bar">
                  <div
                    className={`pixel-bar-fill ${isUnlocked ? 'bar-hp' : 'bar-xp'}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>

              <div className="achievement-reward-row">
                <div className="achievement-rewards">
                  {ach.reward?.gold > 0 && (
                    <span className="price-tag">
                      <PixelIcon name="coin" size={14} />
                      +{ach.reward.gold} G
                    </span>
                  )}
                  {ach.reward?.berries > 0 && (
                    <span className="price-tag">
                      <PixelIcon name="berry" size={14} />
                      +{ach.reward.berries} 果實
                    </span>
                  )}
                  {rewardItem && (
                    <span className="status-tag status-equipped">
                      <PixelIcon name="wardrobe" size={14} />
                      限定：{rewardItem.name}
                    </span>
                  )}
                </div>

                {isClaimed ? (
                  <span className="status-tag status-owned">
                    <PixelIcon name="check" size={14} />
                    已領獎
                  </span>
                ) : isUnlocked ? (
                  <button
                    type="button"
                    className="pixel-btn pixel-btn-xs pixel-btn-gold"
                    onClick={() => handleClaim(ach.id)}
                  >
                    <PixelIcon name="sparkle" size={14} />
                    <span>領取獎勵</span>
                  </button>
                ) : (
                  <span className="status-tag">未解鎖</span>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </StoryDialog>
  );
}
