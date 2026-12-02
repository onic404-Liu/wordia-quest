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
  save,
  onUpdateSave,
  onSwitchSlot,
  onResetSlot,
  reduceMotion = false,
}) {
  const [slots, setSlots] = useState([]);
  const [confirmResetId, setConfirmResetId] = useState(null);
  const [mathInput, setMathInput] = useState('');
  const [editName, setEditName] = useState(save?.heroName || '拼字小勇者');

  useEffect(() => {
    if (open) {
      setSlots(listSlotSummaries());
      setConfirmResetId(null);
      setMathInput('');
      setEditName(save?.heroName || '拼字小勇者');
    }
  }, [open, activeSlotId, accountsMeta, save?.heroName]);

  const handleSelectSlot = (slot) => {
    if (slot.id === activeSlotId) return;
    playSfx('tap');
    speakChinese(`已切換到${slot.hasProgress ? slot.save.heroName : slot.label}`, { slow: false });
    onSwitchSlot?.(slot.id);
    onClose?.();
  };

  const handleRenameCurrent = () => {
    const clean = editName.trim() || '拼字小勇者';
    playSfx('coin');
    onUpdateSave?.({ heroName: clean });
    speakChinese(`勇者名字已更新為${clean}！`, { slow: false });
    setSlots(listSlotSummaries());
  };

  const handleConfirmReset = (slotId) => {
    if (mathInput.trim() !== '7') {
      playSfx('wrong');
      return;
    }
    playSfx('wrong');
    onResetSlot?.(slotId);
    setConfirmResetId(null);
    setMathInput('');
    setSlots(listSlotSummaries());
  };

  return (
    <StoryDialog
      open={open}
      onClose={onClose}
      title="冒險存檔管理、改名與切換"
      iconName="switchUser"
      maxWidth="920px"
    >
      <p className="hint-note">
        可建立最多 3 個獨立的勇者存檔！重置存檔設有「家長防誤刪算術鎖」，避免弟弟妹妹誤刪進度。
      </p>

      {onUpdateSave && (
        <div className="wordbook-search-row pixel-subpanel" style={{ padding: '10px 12px' }}>
          <strong>修改目前勇者名字：</strong>
          <input
            type="text"
            maxLength={14}
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
            className="pixel-input"
            aria-label="修改目前勇者名字"
          />
          <button
            type="button"
            className="pixel-btn pixel-btn-sm pixel-btn-primary"
            onClick={handleRenameCurrent}
          >
            儲存新名字
          </button>
        </div>
      )}

      <div className="account-slots-grid">
        {slots.map((slot) => {
          const s = slot.id === activeSlotId && save ? save : slot.save;
          const isCurrent = slot.id === activeSlotId;
          const petId = s.activePetId || 'pip';
          const petXp = s.pets?.[petId]?.xp || 0;
          const petStage = getPetStage(petXp);
          const chapter = CHAPTERS.find((c) => c.id === s.currentChapter) || CHAPTERS[0];
          const isConfirming = confirmResetId === slot.id;

          return (
            <article
              key={slot.id}
              className={`account-slot-card pixel-subpanel ${isCurrent ? 'is-active' : ''}`}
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
                <div>
                  <h3 style={{ margin: '0 0 4px' }}>{s.heroName}</h3>
                  <div className="pixel-tabs">
                    <span className="lv-badge">Lv.{s.level}</span>
                    <span className="status-tag">
                      {s.difficulty === 'low' ? '1-2年級' : '3-6年級'}
                    </span>
                  </div>
                  <p style={{ margin: '6px 0 2px', fontSize: '0.9rem' }}>
                    進度：Ch.{chapter.order} {chapter.name}
                  </p>
                  <p style={{ margin: 0, fontSize: '0.9rem' }}>
                    圖鑑：{s.collectedWords?.length || 0} 字 ・ 金幣：{s.gold || 0} G
                  </p>
                </div>
              </div>

              <div className="pixel-tabs">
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
                    className="pixel-btn pixel-btn-sm pixel-btn-ghost"
                    onClick={() => {
                      playSfx('tap');
                      setConfirmResetId(slot.id);
                      setMathInput('');
                    }}
                  >
                    <PixelIcon name="cross" size={14} />
                    <span>重置</span>
                  </button>
                )}
              </div>

              {isConfirming && (
                <div className="reset-confirm-row" style={{ flexWrap: 'wrap' }}>
                  <span>家長防誤刪鎖：請輸入 3 + 4 = ?</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={2}
                    value={mathInput}
                    onChange={(e) => setMathInput(e.target.value)}
                    className="pixel-input"
                    style={{ width: '68px', padding: '4px 8px' }}
                    placeholder="?"
                    aria-label="輸入 3 加 4 的答案以確認重置"
                  />
                  <button
                    type="button"
                    disabled={mathInput.trim() !== '7'}
                    className="pixel-btn pixel-btn-xs pixel-btn-danger"
                    onClick={() => handleConfirmReset(slot.id)}
                  >
                    確認清空
                  </button>
                  <button
                    type="button"
                    className="pixel-btn pixel-btn-xs"
                    onClick={() => {
                      setConfirmResetId(null);
                      setMathInput('');
                    }}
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
