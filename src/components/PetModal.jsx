import React, { useState } from 'react';
import StoryDialog from './StoryDialog.jsx';
import { PetSpriteCanvas, PixelIcon } from '../art/spriteLoader.js';
import { PETS } from '../data/itemsAndPets.js';
import {
  PET_AFFECTION,
  PET_GROWTH,
  PET_STAGE_XP,
  getPetStage,
  petAffectionBonus,
} from '../data/balance.js';
import { playSfx, speakChinese } from '../utils/audio.js';

export function PetPanel({
  save,
  onUpdateSave,
  selectedId: controlledId,
  onSelectId,
  showShowcase = true,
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
  const petData = save.pets?.[selectedPet.id] || { unlocked: false, xp: 0, affection: 0 };
  const stage = getPetStage(petData.xp || 0);
  const MAX_XP = PET_STAGE_XP.stage3;
  const isMaxStage = (petData.xp || 0) >= MAX_XP;
  const nextGoal = stage === 1 ? PET_STAGE_XP.stage2 : MAX_XP;
  const affection = Math.min(PET_AFFECTION.max, petData.affection ?? 0);
  const affectionBonus = petAffectionBonus(affection);

  const handleFeed = () => {
    if (!petData.unlocked || isMaxStage || save.berries <= 0) {
      playSfx('wrong');
      return;
    }
    const prevStage = getPetStage(petData.xp || 0);
    const nextXp = Math.min(MAX_XP, (petData.xp || 0) + PET_GROWTH.feedXp);
    const nextStage = getPetStage(nextXp);
    const evolved = nextStage > prevStage;
    setJustEvolved(evolved);
    playSfx(evolved ? 'evolve' : 'pet');

    const line = selectedPet.cheers[Math.floor(Math.random() * selectedPet.cheers.length)];
    setCheerMsg(line);
    speakChinese(line.zh, { slow: save.speechSlow });

    onUpdateSave({
      berries: save.berries - 1,
      pets: {
        ...save.pets,
        [selectedPet.id]: {
          ...petData,
          unlocked: true,
          xp: nextXp,
          affection: Math.min(PET_AFFECTION.max, (petData.affection || 0) + 1),
        },
      },
    });
    onTriggerFeed?.(selectedPet.id, evolved);
  };

  const handlePetCheer = () => {
    if (!petData.unlocked) return;
    setJustEvolved(false);
    playSfx('pet');
    const line = selectedPet.cheers[Math.floor(Math.random() * selectedPet.cheers.length)];
    setCheerMsg(line);
    speakChinese(line.zh, { slow: save.speechSlow });
    const nextAffection = Math.min(PET_AFFECTION.max, (petData.affection || 0) + 1);
    onUpdateSave({
      pets: {
        ...save.pets,
        [selectedPet.id]: {
          ...petData,
          affection: nextAffection,
        },
      },
    });
    onTriggerCheer?.(selectedPet.id);
  };

  const handleHatchWithGold = () => {
    if (petData.unlocked || save.gold < selectedPet.eggPrice) {
      playSfx('wrong');
      return;
    }
    playSfx('evolve');
    speakChinese(`你好！我是${selectedPet.name}，一起去冒險吧！`, { slow: save.speechSlow });
    setCheerMsg(selectedPet.cheers[0]);
    onUpdateSave({
      gold: save.gold - selectedPet.eggPrice,
      activePetId: selectedPet.id,
      pets: {
        ...save.pets,
        [selectedPet.id]: { unlocked: true, xp: 0, affection: 1 },
      },
    });
  };

  return (
    <div className="pet-layout">
      <aside className="pet-list-col">
        <div className="pet-resource-bar">
          <span>
            <PixelIcon name="berry" size={20} /> 單字果實：{save.berries}
          </span>
          <span>
            <PixelIcon name="coin" size={20} /> {save.gold} G
          </span>
        </div>

        {PETS.map((pet) => {
          const pState = save.pets?.[pet.id];
          const unlocked = Boolean(pState?.unlocked);
          const st = unlocked ? getPetStage(pState.xp || 0) : 'egg';
          const isActive = save.activePetId === pet.id;
          return (
            <button
              key={pet.id}
              type="button"
              className={`pet-list-btn ${selectedId === pet.id ? 'is-selected' : ''}`}
              onClick={() => {
                playSfx('tap');
                setSelectedId(pet.id);
                setCheerMsg(null);
                setJustEvolved(false);
              }}
            >
              <PetSpriteCanvas
                petId={pet.id}
                stage={st}
                scale={2}
                paused={save.reduceMotion}
              />
              <div className="pet-list-meta">
                <strong>{pet.name}</strong>
                <small>{unlocked ? pet.stages[st - 1] : '未孵化精靈蛋'}</small>
              </div>
              {isActive && <span className="status-tag status-equipped">出戰中</span>}
            </button>
          );
        })}
      </aside>

      <section className="pet-detail-card pixel-subpanel">
        {showShowcase && (
          <div className="pet-stage-showcase">
            <PetSpriteCanvas
              petId={selectedPet.id}
              stage={petData.unlocked ? stage : 'egg'}
              pose={cheerMsg ? 'cheer' : 'idle'}
              scale={5}
              paused={save.reduceMotion}
            />
          </div>
        )}

        {justEvolved && (
          <div className="evolve-banner">
            <PixelIcon name="sparkle" size={20} />
            <span>進化成功！變成「{selectedPet.stages[stage - 1]}」了！</span>
          </div>
        )}
        {cheerMsg && (
          <div className="pet-cheer-bubble">
            <strong>{cheerMsg.en}</strong>
            <span>{cheerMsg.zh}</span>
          </div>
        )}

        <div className="pet-info-block">
          <h2>{selectedPet.name}</h2>
          <p className="item-en">
            {selectedPet.enName} ・ {petData.unlocked ? selectedPet.stages[stage - 1] : '精靈蛋等待孵化'}
          </p>

          <div className="pet-skill-box">
            <PixelIcon name="sparkle" size={20} />
            <div>
              <strong>戰鬥夥伴技：{selectedPet.skillName}</strong>
              <p>{selectedPet.skillDesc}</p>
            </div>
          </div>

          {petData.unlocked ? (
            <>
              <div className="pet-progress-wrap">
                <div className="pet-progress-label">
                  <span>
                    {isMaxStage ? '已達最終形態' : `成長經驗值 XP：${petData.xp || 0} / ${nextGoal}`}
                  </span>
                  <span>
                    親密度：{affection} / {PET_AFFECTION.max}
                    {affectionBonus > 0 ? `（夥伴補血 +${affectionBonus}）` : ''}
                  </span>
                </div>
                <div className="pixel-bar">
                  <div
                    className="pixel-bar-fill bar-xp"
                    style={{
                      width: isMaxStage
                        ? '100%'
                        : `${Math.min(100, Math.round(((petData.xp || 0) / nextGoal) * 100))}%`,
                    }}
                  />
                </div>
              </div>

              <div className="pet-action-row">
                <button
                  type="button"
                  className="pixel-btn pixel-btn-primary"
                  disabled={isMaxStage || save.berries <= 0}
                  onClick={handleFeed}
                >
                  <PixelIcon name="berry" size={20} />
                  <span>{isMaxStage ? '已達最終形態' : `餵食果實 (+${PET_GROWTH.feedXp} XP)`}</span>
                </button>
                <button
                  type="button"
                  className="pixel-btn pixel-btn-secondary"
                  onClick={handlePetCheer}
                >
                  <PixelIcon name="heart" size={20} />
                  <span>摸頭打氣</span>
                </button>
                <button
                  type="button"
                  className={`pixel-btn ${save.activePetId === selectedPet.id ? 'pixel-btn-ghost' : 'pixel-btn-gold'}`}
                  disabled={save.activePetId === selectedPet.id}
                  onClick={() => {
                    playSfx('tap');
                    onUpdateSave({ activePetId: selectedPet.id });
                  }}
                >
                  <PixelIcon name="star" size={20} />
                  <span>{save.activePetId === selectedPet.id ? '目前已出戰' : '設為出戰夥伴'}</span>
                </button>
              </div>
            </>
          ) : (
            <div className="pet-locked-box">
              <p>
                <PixelIcon name="lock" size={18} /> 打敗對應章節守關 Boss 即可免費獲得這顆精靈蛋！或者使用金幣提早孵化：
              </p>
              <button
                type="button"
                className="pixel-btn pixel-btn-gold"
                disabled={save.gold < selectedPet.eggPrice}
                onClick={handleHatchWithGold}
              >
                <PixelIcon name="coin" size={20} />
                <span>提前孵化 ({selectedPet.eggPrice} G)</span>
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

export default function PetModal({ open, onClose, save, onUpdateSave }) {
  return (
    <StoryDialog open={open} onClose={onClose} title="精靈寵物小屋" iconName="egg" maxWidth="920px">
      <PetPanel save={save} onUpdateSave={onUpdateSave} showShowcase />
    </StoryDialog>
  );
}
