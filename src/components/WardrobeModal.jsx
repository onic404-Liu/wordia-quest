import React, { useEffect, useState } from 'react';
import StoryDialog from './StoryDialog.jsx';
import { HeroSpriteCanvas, PixelIcon } from '../art/spriteLoader.js';
import { ACHIEVEMENTS } from '../data/achievements.js';
import { WARDROBE_ITEMS, WARDROBE_TABS, getHeroBonusStats } from '../data/itemsAndPets.js';
import { playSfx, speakChinese } from '../utils/audio.js';

export function WardrobePanel({
  save,
  onUpdateSave,
  activeTab,
  onTabChange,
  previewEquipped,
  onPreviewChange,
  showPreviewCard = true,
}) {
  const [previewPose, setPreviewPose] = useState('idle');
  const displayEquipped = previewEquipped || save.equipped;
  const bonuses = getHeroBonusStats(displayEquipped);
  const filtered = WARDROBE_ITEMS.filter((i) => i.slot === activeTab);

  const handleBuyOrEquip = (item) => {
    const owned = save.ownedItems.includes(item.id);
    if (owned) {
      playSfx('tap');
      speakChinese(`已換上${item.name}`, { slow: save.speechSlow });
      const nextEq = { ...save.equipped, [item.slot]: item.id };
      onUpdateSave({ equipped: nextEq });
      onPreviewChange?.(nextEq);
      return;
    }
    if (item.exclusive || save.gold < item.price) {
      playSfx('wrong');
      return;
    }
    playSfx('coin');
    speakChinese(`購買成功，換上${item.name}！`, { slow: save.speechSlow });
    const prevBonuses = getHeroBonusStats(save.equipped);
    const nextMaxHp = save.baseMaxHp + prevBonuses.maxHp + (item.bonus?.maxHp || 0);
    const nextEq = { ...save.equipped, [item.slot]: item.id };
    onUpdateSave({
      gold: save.gold - item.price,
      ownedItems: [...save.ownedItems, item.id],
      equipped: nextEq,
      hp: Math.min(nextMaxHp, save.hp + (item.bonus?.maxHp || 0)),
    });
    onPreviewChange?.(nextEq);
  };

  const handleTryOn = (item) => {
    playSfx('tap');
    onPreviewChange?.({ ...(previewEquipped || save.equipped), [item.slot]: item.id });
  };

  return (
    <div className={showPreviewCard ? 'wardrobe-layout' : 'wardrobe-shop-col'}>
      {showPreviewCard && (
        <aside className="wardrobe-preview-card pixel-subpanel">
          <div className="wardrobe-gold-pill">
            <PixelIcon name="coin" size={22} />
            <span>持有金幣：{save.gold} G</span>
          </div>

          <div className="wardrobe-stage-box">
            <HeroSpriteCanvas
              equipped={displayEquipped}
              pose={previewPose}
              scale={5}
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
                {label}
              </button>
            ))}
          </div>

          <div className="wardrobe-stats-box">
            <div className="stat-line">
              <PixelIcon name="heart" size={18} />
              <span>裝備生命加成：+{bonuses.maxHp}</span>
            </div>
            <div className="stat-line">
              <PixelIcon name="sword" size={18} />
              <span>裝備攻擊加成：+{bonuses.atk}</span>
            </div>
            <div className="stat-line">
              <PixelIcon name="coin" size={18} />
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
                className={`pixel-btn pixel-btn-sm ${activeTab === t.key ? 'pixel-btn-primary' : ''}`}
                onClick={() => {
                  playSfx('tap');
                  onTabChange(t.key);
                }}
              >
                {t.label}
              </button>
            ))}
          </div>
          {!showPreviewCard && (
            <div className="wardrobe-inline-stats">
              <span className="res-pill"><PixelIcon name="coin" size={18} /> {save.gold} G</span>
              <span className="res-pill"><PixelIcon name="heart" size={18} /> +{bonuses.maxHp}</span>
              <span className="res-pill"><PixelIcon name="sword" size={18} /> +{bonuses.atk}</span>
              {previewEquipped && JSON.stringify(previewEquipped) !== JSON.stringify(save.equipped) && (
                <button
                  type="button"
                  className="pixel-btn pixel-btn-xs pixel-btn-ghost"
                  onClick={() => onPreviewChange?.(save.equipped)}
                >
                  還原目前穿搭
                </button>
              )}
            </div>
          )}
        </div>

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
                className={`item-card pixel-subpanel ${equipped ? 'is-equipped' : previewing ? 'is-previewing' : ''}`}
              >
                <div className="item-card-top">
                  <div>
                    <h2 className="item-name">{item.name}</h2>
                    <p className="item-en">{item.enName}</p>
                  </div>
                  {equipped ? (
                    <span className="status-tag status-equipped">
                      <PixelIcon name="check" size={16} />
                      裝備中
                    </span>
                  ) : owned ? (
                    <span className="status-tag status-owned">已擁有</span>
                  ) : item.exclusive ? (
                    <span className="status-tag">
                      <PixelIcon name="trophy" size={14} /> 成就限定
                    </span>
                  ) : (
                    <span className="price-tag">
                      <PixelIcon name="coin" size={16} />
                      {item.price}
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
                      試穿預覽
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={!owned && (item.exclusive || !canAfford)}
                    className={`pixel-btn pixel-btn-sm ${
                      equipped ? 'pixel-btn-ghost' : owned ? 'pixel-btn-secondary' : 'pixel-btn-primary'
                    }`}
                    onClick={() => handleBuyOrEquip(item)}
                  >
                    {equipped
                      ? '已穿上'
                      : owned
                        ? '立即換裝'
                        : item.exclusive
                          ? '成就專屬獎勵'
                          : canAfford
                            ? `購買 (${item.price} G)`
                            : '金幣不足'}
                  </button>
                </div>
              </article>
            );
          })}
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
    <StoryDialog open={open} onClose={onClose} title="勇者換裝與像素商店" iconName="wardrobe" maxWidth="920px">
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
