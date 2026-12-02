import React, { useEffect, useMemo, useState } from 'react';
import StoryDialog from './StoryDialog.jsx';
import { PixelIcon } from '../art/spriteLoader.js';
import {
  ACHIEVEMENTS,
  ACHIEVEMENT_CATEGORIES,
  claimAchievement,
} from '../data/achievements.js';
import { WARDROBE_ITEMS } from '../data/itemsAndPets.js';
import { playSfx, speakChinese } from '../utils/audio.js';

export default function AchievementModal({ open, onClose, save, onUpdateSave }) {
  const [activeCat, setActiveCat] = useState('all');
  const [bannerMsg, setBannerMsg] = useState('');

  useEffect(() => {
    if (open) {
      setBannerMsg('');
    }
  }, [open]);

  const unlockedList = save?.achievements?.unlocked || [];
  const claimedList = save?.achievements?.claimed || [];

  const unclaimedAchs = useMemo(
    () => ACHIEVEMENTS.filter((a) => unlockedList.includes(a.id) && !claimedList.includes(a.id)),
    [unlockedList, claimedList]
  );

  // Sort rule: (1) Claimable Unlocked ALWAYS at the very top -> (2) In-progress sorted by % desc -> (3) Already Claimed at bottom
  const sortedFiltered = useMemo(() => {
    const base =
      activeCat === 'all'
        ? ACHIEVEMENTS
        : ACHIEVEMENTS.filter((a) => a.category === activeCat);

    return [...base].sort((a, b) => {
      const aUnlocked = unlockedList.includes(a.id);
      const aClaimed = claimedList.includes(a.id);
      const bUnlocked = unlockedList.includes(b.id);
      const bClaimed = claimedList.includes(b.id);

      const aRank = aUnlocked && !aClaimed ? 0 : !aUnlocked ? 1 : 2;
      const bRank = bUnlocked && !bClaimed ? 0 : !bUnlocked ? 1 : 2;
      if (aRank !== bRank) return aRank - bRank;

      const aPct = a.getProgress(save) / Math.max(1, a.target);
      const bPct = b.getProgress(save) / Math.max(1, b.target);
      return bPct - aPct;
    });
  }, [activeCat, unlockedList, claimedList, save]);

  const handleClaim = (achId) => {
    const previewRes = claimAchievement(save, achId);
    if (!previewRes) {
      playSfx('wrong');
      return;
    }
    const { claimedAch, rewardItem } = previewRes;
    playSfx('victory');
    const itemText = rewardItem ? `與限定裝備「${rewardItem.name}」` : '';
    const msg = `太棒了！領取「${claimedAch.name}」獎勵：${claimedAch.reward.gold} 金幣、${claimedAch.reward.berries} 顆果實${itemText}！`;
    setBannerMsg(msg);
    speakChinese(msg, { slow: save.speechSlow });
    onUpdateSave((prev) => {
      const res = claimAchievement(prev, achId);
      return res ? res.nextSave : {};
    });
  };

  const handleClaimAll = () => {
    if (unclaimedAchs.length === 0) return;
    let totalGold = 0;
    let totalBerries = 0;
    const itemNames = [];
    let count = 0;

    let previewWorking = save;
    for (const ach of unclaimedAchs) {
      const res = claimAchievement(previewWorking, ach.id);
      if (res) {
        previewWorking = res.nextSave;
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
      onUpdateSave((prev) => {
        let working = prev;
        for (const ach of ACHIEVEMENTS) {
          const res = claimAchievement(working, ach.id);
          if (res) working = res.nextSave;
        }
        return working;
      });
    }
  };

  return (
    <StoryDialog open={open} onClose={onClose} title="勇者成就獎盃櫃" iconName="trophy" maxWidth="960px">
      <div className="wordbook-summary">
        <span>
          <PixelIcon name="trophy" size={18} /> 已解鎖獎盃：{unlockedList.length} / {ACHIEVEMENTS.length}
        </span>
        <span>
          <PixelIcon name="sparkle" size={18} /> 可領取獎勵：{unclaimedAchs.length} 項（已自動置頂，可直接點擊卡片領獎！）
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
            <span>{cat.label}</span>
          </button>
        ))}
      </div>

      {/* Half-height compact cards with Claimable items pinned to the top */}
      <div className="achievement-compact-grid">
        {sortedFiltered.map((ach) => {
          const isUnlocked = unlockedList.includes(ach.id);
          const isClaimed = claimedList.includes(ach.id);
          const isClaimable = isUnlocked && !isClaimed;
          const progress = ach.getProgress(save);
          const pct = Math.min(100, Math.round((progress / ach.target) * 100));
          const rewardItem = ach.reward?.itemId
            ? WARDROBE_ITEMS.find((i) => i.id === ach.reward.itemId)
            : null;

          return (
            <article
              key={ach.id}
              onClick={isClaimable ? () => handleClaim(ach.id) : undefined}
              className={`achievement-compact-card pixel-subpanel ${
                isClaimable
                  ? 'is-claimable'
                  : isClaimed
                    ? 'is-claimed'
                    : 'is-locked'
              }`}
            >
              <div className="ach-compact-left">
                <div className={`achievement-icon-box ${isUnlocked ? 'is-lit' : 'is-dim'}`}>
                  <PixelIcon name={ach.icon} size={24} />
                </div>

                <div className="ach-compact-body">
                  <div className="ach-compact-title-row">
                    <strong>{ach.name}</strong>
                    <span className="status-tag">{ach.categoryZh}</span>
                  </div>
                  <small className="ach-compact-desc">{ach.desc}</small>
                  <div className="ach-compact-bar-row">
                    <div className="pixel-bar" style={{ height: 8, flex: 1 }}>
                      <div
                        className={`pixel-bar-fill ${isUnlocked ? 'bar-hp' : 'bar-xp'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="bar-num">
                      {progress}/{ach.target} {ach.unit}
                    </span>
                  </div>
                </div>
              </div>

              <div className="ach-compact-right">
                <div className="ach-compact-rewards">
                  {ach.reward?.gold > 0 && (
                    <span className="price-tag">
                      <PixelIcon name="coin" size={13} /> +{ach.reward.gold}G
                    </span>
                  )}
                  {ach.reward?.berries > 0 && (
                    <span className="price-tag">
                      <PixelIcon name="berry" size={13} /> +{ach.reward.berries}
                    </span>
                  )}
                  {rewardItem && (
                    <span className="status-tag status-equipped">{rewardItem.name}</span>
                  )}
                </div>

                {isClaimed ? (
                  <span className="status-tag status-owned">
                    <PixelIcon name="check" size={13} /> 已領獎
                  </span>
                ) : isClaimable ? (
                  <button
                    type="button"
                    className="pixel-btn pixel-btn-xs pixel-btn-gold"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleClaim(ach.id);
                    }}
                  >
                    <PixelIcon name="sparkle" size={14} />
                    <span>點此領取！</span>
                  </button>
                ) : (
                  <span className="status-tag">進行中</span>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </StoryDialog>
  );
}
