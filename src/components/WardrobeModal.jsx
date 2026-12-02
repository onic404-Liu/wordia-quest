import React, { useEffect, useState } from 'react';
import StoryDialog from './StoryDialog.jsx';
import { HeroSpriteCanvas, PixelIcon } from '../art/spriteLoader.js';
import { ACHIEVEMENTS } from '../data/achievements.js';
import {
  WARDROBE_ITEMS,
  WARDROBE_TABS,
  getHeroBonusStats,
  getHeroCombatStats,
} from '../data/itemsAndPets.js';
import { playSfx, speakChinese } from '../utils/audio.js';

export function WardrobePanel({
  save,
  onUpdateSave,
  activeTab,
  onTabChange,
  previewEquipped,
  onPreviewChange,
  showPreviewCard = true,
  inSplitInterior = false,
}) {
  const [previewPose, setPreviewPose] = useState('idle');
  const displayEquipped = previewEquipped || save.equipped;
  const combat = getHeroCombatStats(save, displayEquipped);
  const bonuses = combat.bonuses;
  const filtered = WARDROBE_ITEMS.filter((i) => i.slot === activeTab);

  const handleBuyOrEquip = (item) => {
    const owned = save.ownedItems.includes(item.id);
    if (owned) {
      playSfx('tap');
      speakChinese(`已換上${item.name}`, { slow: save.speechSlow });
      const nextEq = { ...save.equipped, [item.slot]: item.id };
      onUpdateSave((prev) => ({ equipped: { ...prev.equipped, [item.slot]: item.id } }));
      onPreviewChange?.(nextEq);
      return;
    }
    if (item.exclusive || save.gold < item.price) {
      playSfx('wrong');
      return;
    }
    playSfx('coin');
    speakChinese(`購買成功，換上${item.name}！`, { slow: save.speechSlow });
    const nextEq = { ...save.equipped, [item.slot]: item.id };
    onUpdateSave((prev) => {
      if (prev.ownedItems.includes(item.id) || (prev.gold || 0) < item.price) return {};
      const prevBonuses = getHeroBonusStats(prev.equipped);
      const updatedEq = { ...prev.equipped, [item.slot]: item.id };
      const nextBonuses = getHeroBonusStats(updatedEq);
      const hpDelta = Math.max(0, nextBonuses.maxHp - prevBonuses.maxHp);
      const nextMaxHp = prev.baseMaxHp + nextBonuses.maxHp;
      return {
        gold: prev.gold - item.price,
        ownedItems: [...prev.ownedItems, item.id],
        equipped: updatedEq,
        hp: Math.min(nextMaxHp, prev.hp + hpDelta),
      };
    });
    onPreviewChange?.(nextEq);
  };

  const handleTryOn = (item) => {
    playSfx('tap');
    onPreviewChange?.({ ...(previewEquipped || save.equipped), [item.slot]: item.id });
  };

  return (
    <div
      className={
        showPreviewCard
          ? 'wardrobe-layout'
          : inSplitInterior
            ? 'wardrobe-shop-col is-split-pane'
            : 'wardrobe-shop-col'
      }
    >
      {showPreviewCard && (
        <aside className="wardrobe-preview-card pixel-subpanel">
          <div className="wardrobe-gold-pill">
            <PixelIcon name="coin" size={20} />
            <span>持有金幣：{save.gold} G</span>
          </div>

          <div className="wardrobe-stage-box">
            <HeroSpriteCanvas
              equipped={displayEquipped}
              pose={previewPose}
              scale={4.5}
              paused={save.reduceMotion}
            />
          </div>

          <div className="pose-switch-row">
            {[
              ['idle', '待機'],
              ['walk', '走路'],
              ['attack', '攻擊'],
              ['happy', '歡呼'],
            ].map(([poseKey, label]) => (
              <button
                key={poseKey}
                type="button"
                className={`pixel-btn pixel-btn-xs ${previewPose === poseKey ? 'pixel-btn-primary' : ''}`}
                onClick={() => {
                  playSfx('tap');
                  setPreviewPose(poseKey);
                }}
              >
                <span>{label}</span>
              </button>
            ))}
          </div>

          <div className="wardrobe-stats-box">
            <div className="stat-line">
              <PixelIcon name="heart" size={16} />
              <span>總生命上限：{combat.maxHp}（裝備 +{bonuses.maxHp}）</span>
            </div>
            <div className="stat-line">
              <PixelIcon name="sword" size={16} />
              <span>總攻擊力：{combat.atk}（裝備 +{bonuses.atk}）</span>
            </div>
            <div className="stat-line">
              <PixelIcon name="shield" size={16} />
              <span>總防禦力：{combat.def}（裝備 +{bonuses.def}）</span>
            </div>
            <div className="stat-line">
              <PixelIcon name="coin" size={16} />
              <span>勝利金幣加成：+{bonuses.goldBonus} G</span>
            </div>
          </div>
        </aside>
      )}

      <section className="wardrobe-shop-col">
        <div className="wardrobe-bar-head">
          <div className="pixel-tabs">
            {WARDROBE_TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                className={`pixel-btn pixel-btn-xs ${activeTab === t.key ? 'pixel-btn-primary' : ''}`}
                onClick={() => {
                  playSfx('tap');
                  onTabChange(t.key);
                }}
              >
                <span>{t.label}</span>
              </button>
            ))}
          </div>
          {!showPreviewCard && (
            <div className="wardrobe-inline-stats">
              <span className="res-pill">
                <PixelIcon name="coin" size={16} /> {save.gold} G
              </span>
              <span className="res-pill">
                <PixelIcon name="sword" size={15} /> 攻 {combat.atk}
              </span>
              <span className="res-pill">
                <PixelIcon name="shield" size={15} /> 防 {combat.def}
              </span>
              {previewEquipped &&
                JSON.stringify(previewEquipped) !== JSON.stringify(save.equipped) && (
                  <button
                    type="button"
                    className="pixel-btn pixel-btn-xs pixel-btn-ghost"
                    onClick={() => onPreviewChange?.(save.equipped)}
                  >
                    <span>還原穿搭</span>
                  </button>
                )}
            </div>
          )}
        </div>

        <div className="wardrobe-items-scroll">
          <div className="wardrobe-items-grid">
            {filtered.map((item) => {
              const owned = save.ownedItems.includes(item.id);
              const equipped = save.equipped?.[item.slot] === item.id;
              const previewing = previewEquipped?.[item.slot] === item.id && !equipped;
              const canAfford = save.gold >= item.price;
              const reqAch = item.unlockByAchId
                ? ACHIEVEMENTS.find((a) => a.id === item.unlockByAchId)
                : null;

              return (
                <article
                  key={item.id}
                  className={`item-card pixel-subpanel ${
                    equipped ? 'is-equipped' : previewing ? 'is-previewing' : ''
                  }`}
                >
                  <div className="item-card-top">
                    <div>
                      <h2 className="item-name">{item.name}</h2>
                      <p className="item-en">{item.enName}</p>
                    </div>
                    {equipped ? (
                      <span className="status-tag status-equipped">
                        <PixelIcon name="check" size={14} />
                        <span>裝備中</span>
                      </span>
                    ) : owned ? (
                      <span className="status-tag status-owned">已擁有</span>
                    ) : item.exclusive ? (
                      <span className="status-tag">
                        <PixelIcon name="trophy" size={14} />
                        <span>成就限定</span>
                      </span>
                    ) : (
                      <span className="price-tag">
                        <PixelIcon name="coin" size={15} />
                        <span>{item.price}</span>
                      </span>
                    )}
                  </div>
                  <p className="item-desc">
                    {item.desc}
                    {!owned && reqAch ? `（解鎖成就「${reqAch.name}」獲得）` : ''}
                  </p>
                  <div className="item-btn-row">
                    {!owned && onPreviewChange && (
                      <button
                        type="button"
                        className="pixel-btn pixel-btn-xs"
                        onClick={() => handleTryOn(item)}
                      >
                        <span>試穿</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={!owned && (item.exclusive || !canAfford)}
                      className={`pixel-btn pixel-btn-xs ${
                        equipped
                          ? 'pixel-btn-ghost'
                          : owned
                            ? 'pixel-btn-secondary'
                            : 'pixel-btn-primary'
                      }`}
                      onClick={() => handleBuyOrEquip(item)}
                    >
                      <span>
                        {equipped
                          ? '已穿上'
                          : owned
                            ? '立即換裝'
                            : item.exclusive
                              ? '成就限定'
                              : canAfford
                                ? `購買 (${item.price} G)`
                                : '金幣不足'}
                      </span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}

export default function WardrobeModal({ open, onClose, save, onUpdateSave }) {
  const [activeTab, setActiveTab] = useState('hat');
  const [previewEquipped, setPreviewEquipped] = useState(save.equipped);

  useEffect(() => {
    if (open) setPreviewEquipped(save.equipped);
  }, [open, save.equipped]);

  return (
    <StoryDialog open={open} onClose={onClose} title="勇者換裝與像素商店" iconName="wardrobe" maxWidth="940px">
      <WardrobePanel
        save={save}
        onUpdateSave={onUpdateSave}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        previewEquipped={previewEquipped}
        onPreviewChange={setPreviewEquipped}
        showPreviewCard
      />
    </StoryDialog>
  );
}
