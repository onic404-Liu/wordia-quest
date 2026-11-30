import React, { useEffect, useState } from 'react';
import StoryDialog from './StoryDialog.jsx';
import { HeroSpriteCanvas, PetSpriteCanvas, PixelIcon } from '../art/spriteLoader.js';
import { CHAPTERS } from '../data/curriculum.js';
import { getPetStage } from '../data/itemsAndPets.js';
import { listSlotSummaries } from '../utils/storage.js';
import { playSfx, speakChinese } from '../utils/audio.js';

export default function AccountSwitchModal({
  open,
  onClose,
  activeSlotId,
  accountsMeta,
  onSwitchSlot,
  onResetSlot,
  reduceMotion = false,
}) {
  const [slots, setSlots] = useState([]);
  const [confirmResetId, setConfirmResetId] = useState(null);

  useEffect(() => {
    if (open) {
      setSlots(listSlotSummaries());
      setConfirmResetId(null);
    }
  }, [open, activeSlotId, accountsMeta]);

  const handleSelectSlot = (slot) => {
    if (slot.id === activeSlotId) return;
    playSfx('tap');
    speakChinese(`已切換到${slot.hasProgress ? slot.save.heroName : slot.label}`, { slow: false });
    onSwitchSlot?.(slot.id);
    onClose?.();
  };

  const handleConfirmReset = (slotId) => {
    playSfx('wrong');
    onResetSlot?.(slotId);
    setConfirmResetId(null);
    setSlots(listSlotSummaries());
  };

  return (
    <StoryDialog
      open={open}
      onClose={onClose}
      title="冒險存檔管理與切換"
      iconName="switchUser"
      maxWidth="920px"
    >
      <p className="hint-note">
        可建立最多 3 個獨立的勇者存檔！每個檔案的名稱、年級難度、裝備、精靈與錯題紀錄皆完全分開保存，不會互相覆蓋。
      </p>

      <div className="account-slots-grid">
        {slots.map((slot) => {
          const s = slot.save;
          const isCurrent = slot.id === activeSlotId;
          const petId = s.activePetId || 'pip';
          const petXp = s.pets?.[petId]?.xp || 0;
          const petStage = getPetStage(petXp);
          const chapter = CHAPTERS.find((c) => c.id === s.currentChapter) || CHAPTERS[0];
          const isConfirming = confirmResetId === slot.id;

          return (
            <article
              key={slot.id}
              className={`account-slot-card pixel-subpanel ${isCurrent ? 'is-active-slot' : ''}`}
            >
              <div className="account-slot-head">
                <strong>{slot.label}</strong>
                {isCurrent ? (
                  <span className="status-tag status-equipped">
                    <PixelIcon name="check" size={14} />
                    使用中
                  </span>
                ) : slot.hasProgress ? (
                  <span className="status-tag status-owned">冒險中</span>
                ) : (
                  <span className="status-tag">全新空白檔</span>
                )}
              </div>

              <div className="account-slot-actors">
                <PetSpriteCanvas
                  petId={petId}
                  stage={petStage}
                  scale={2}
                  paused={reduceMotion}
                />
                <HeroSpriteCanvas
                  equipped={s.equipped}
                  pose="idle"
                  scale={2}
                  paused={reduceMotion}
                />
              </div>

              <div className="account-slot-meta">
                <h3>{s.heroName}</h3>
                <div className="account-slot-badges">
                  <span className="lv-badge">Lv.{s.level}</span>
                  <span className="status-tag">
                    {s.difficulty === 'low' ? '1-2年級' : '3-6年級'}
                  </span>
                </div>
                <p>
                  進度：Ch.{chapter.order} {chapter.name}
                </p>
                <p>
                  圖鑑：{s.collectedWords?.length || 0} 字 ・ 金幣：{s.gold || 0} G
                </p>
              </div>

              <div className="account-slot-actions">
                <button
                  type="button"
                  disabled={isCurrent}
                  className={`pixel-btn pixel-btn-sm ${
                    isCurrent ? 'pixel-btn-ghost' : 'pixel-btn-primary'
                  }`}
                  onClick={() => handleSelectSlot(slot)}
                >
                  <PixelIcon name={isCurrent ? 'check' : 'play'} size={16} />
                  <span>
                    {isCurrent
                      ? '目前檔案'
                      : slot.hasProgress
                        ? '切換至此檔案'
                        : '建立並開始'}
                  </span>
                </button>

                {slot.hasProgress && !isConfirming && (
                  <button
                    type="button"
                    className="pixel-btn pixel-btn-xs pixel-btn-ghost"
                    onClick={() => {
                      playSfx('tap');
                      setConfirmResetId(slot.id);
                    }}
                  >
                    <PixelIcon name="cross" size={14} />
                    <span>重置</span>
                  </button>
                )}
              </div>

              {isConfirming && (
                <div className="reset-confirm-row">
                  <span>確定清空「{s.heroName}」？</span>
                  <button
                    type="button"
                    className="pixel-btn pixel-btn-xs pixel-btn-danger"
                    onClick={() => handleConfirmReset(slot.id)}
                  >
                    確定清空
                  </button>
                  <button
                    type="button"
                    className="pixel-btn pixel-btn-xs"
                    onClick={() => setConfirmResetId(null)}
                  >
                    取消
                  </button>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </StoryDialog>
  );
}
