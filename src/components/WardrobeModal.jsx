import React, { useState } from 'react';
import StoryDialog from './StoryDialog.jsx';
import { HeroSpriteCanvas, PixelIcon } from '../art/spriteLoader.js';
import { WARDROBE_ITEMS, WARDROBE_TABS, getHeroBonusStats } from '../data/itemsAndPets.js';
import { playSfx, speakChinese } from '../utils/audio.js';

export default function WardrobeModal({ open, onClose, save, onUpdateSave }) {
  const [activeTab, setActiveTab] = useState('hat');
  const [previewPose, setPreviewPose] = useState('idle');

  const bonuses = getHeroBonusStats(save.equipped);
  const filtered = WARDROBE_ITEMS.filter((i) => i.slot === activeTab);

  const handleBuyOrEquip = (item) => {
    const owned = save.ownedItems.includes(item.id);
    if (owned) {
      playSfx('tap');
      speakChinese(`已換上${item.name}`, { slow: save.speechSlow });
      onUpdateSave({
        equipped: { ...save.equipped, [item.slot]: item.id },
      });
      return;
    }
    if (save.gold < item.price) {
      playSfx('wrong');
      return;
    }
    playSfx('coin');
    speakChinese(`購買成功，換上${item.name}！`, { slow: save.speechSlow });
    const nextMaxHp = save.baseMaxHp + bonuses.maxHp + (item.bonus?.maxHp || 0);
    onUpdateSave({
      gold: save.gold - item.price,
      ownedItems: [...save.ownedItems, item.id],
      equipped: { ...save.equipped, [item.slot]: item.id },
      hp: Math.min(nextMaxHp, save.hp + (item.bonus?.maxHp || 0)),
    });
  };

  return (
    <StoryDialog open={open} onClose={onClose} title="勇者換裝與像素商店" iconName="wardrobe" maxWidth="920px">
      <div className="wardrobe-layout">
        <aside className="wardrobe-preview-card pixel-subpanel">
          <div className="wardrobe-gold-pill">
            <PixelIcon name="coin" size={22} />
            <span>持有金幣：{save.gold} G</span>
          </div>

          <div className="wardrobe-stage-box">
            <HeroSpriteCanvas
              equipped={save.equipped}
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

        <section className="wardrobe-shop-col">
          <div className="pixel-tabs">
            {WARDROBE_TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                className={`pixel-btn pixel-btn-sm ${activeTab === t.key ? 'pixel-btn-primary' : ''}`}
                onClick={() => {
                  playSfx('tap');
                  setActiveTab(t.key);
                }}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="wardrobe-items-grid">
            {filtered.map((item) => {
              const owned = save.ownedItems.includes(item.id);
              const equipped = save.equipped?.[item.slot] === item.id;
              const canAfford = save.gold >= item.price;

              return (
                <article key={item.id} className={`item-card pixel-subpanel ${equipped ? 'is-equipped' : ''}`}>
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
                    ) : (
                      <span className="price-tag">
                        <PixelIcon name="coin" size={16} />
                        {item.price}
                      </span>
                    )}
                  </div>
                  <p className="item-desc">{item.desc}</p>
                  <button
                    type="button"
                    disabled={!owned && !canAfford}
                    className={`pixel-btn pixel-btn-sm ${
                      equipped ? 'pixel-btn-ghost' : owned ? 'pixel-btn-secondary' : 'pixel-btn-primary'
                    }`}
                    onClick={() => handleBuyOrEquip(item)}
                  >
                    {equipped ? '已穿上' : owned ? '立即換裝' : canAfford ? `購買 (${item.price} G)` : '金幣不足'}
                  </button>
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </StoryDialog>
  );
}
