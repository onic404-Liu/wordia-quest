import React, { useCallback, useEffect, useState } from 'react';
import { loadGameAssets, PixelIcon } from './art/spriteLoader.js';
import { evaluateAchievements } from './data/achievements.js';
import { bgmPlayer, playSfx, setSfxMuted, speakChinese } from './utils/audio.js';
import {
  loadAccountSystem,
  resetSlotSave,
  switchActiveSlot,
  writeSlotSave,
} from './utils/storage.js';
import TitleScreen from './components/TitleScreen.jsx';
import AdventureScreen from './components/AdventureScreen.jsx';
import BattleScreen from './components/BattleScreen.jsx';
import AdminPanel from './components/admin/AdminPanel.jsx';
import { isAdminUrl } from './utils/adminCheats.js';

export default function App() {
  const [accountState, setAccountState] = useState(() => loadAccountSystem());
  const { meta: accountsMeta, activeSlotId, save } = accountState;

  const [screen, setScreen] = useState('title'); // 'title' | 'adventure' | 'battle'
  const [battleEnemy, setBattleEnemy] = useState(null);
  const [assetsReady, setAssetsReady] = useState(false);
  const [achToast, setAchToast] = useState(null);
  const [adminOpen, setAdminOpen] = useState(isAdminUrl);

  useEffect(() => {
    loadGameAssets().then(() => setAssetsReady(true));
  }, []);

  // Persist current active slot strictly bound to activeSlotId
  useEffect(() => {
    setSfxMuted(save.sfxMuted);
    writeSlotSave(activeSlotId, save);
  }, [activeSlotId, save]);

  // Evaluate achievements whenever save changes; apply patch only if newly unlocked
  useEffect(() => {
    const { nextSave, newlyUnlocked } = evaluateAchievements(save);
    if (newlyUnlocked.length > 0) {
      setAccountState((prev) =>
        prev.activeSlotId === activeSlotId ? { ...prev, save: nextSave } : prev
      );
      const firstAch = newlyUnlocked[0];
      playSfx('evolve');
      speakChinese(`恭喜解鎖成就：${firstAch.name}！`, { slow: save.speechSlow });
      setAchToast(firstAch);
    }
  }, [save, activeSlotId]);

  useEffect(() => {
    if (!achToast) return undefined;
    const t = setTimeout(() => setAchToast(null), 4500);
    return () => clearTimeout(t);
  }, [achToast]);

  useEffect(() => {
    return () => bgmPlayer.stop();
  }, []);

  const updateSave = useCallback((patch) => {
    setAccountState((prev) => {
      const nextSave = {
        ...prev.save,
        ...(typeof patch === 'function' ? patch(prev.save) : patch),
      };
      return { ...prev, save: nextSave };
    });
  }, []);

  const handleSwitchSlot = useCallback((targetSlotId, { goTitleIfNew = false } = {}) => {
    bgmPlayer.stop();
    setBattleEnemy(null);
    const result = switchActiveSlot(targetSlotId);
    setAccountState(result);
    if (goTitleIfNew && !result.save?.seenStories?.includes('prologue')) {
      setScreen('title');
    }
  }, []);

  const handleResetSlot = useCallback((targetSlotId) => {
    bgmPlayer.stop();
    setBattleEnemy(null);
    const { meta, save: freshSave } = resetSlotSave(targetSlotId);
    setAccountState((prev) => ({
      meta,
      activeSlotId: prev.activeSlotId,
      save: prev.activeSlotId === targetSlotId ? freshSave : prev.save,
    }));
  }, []);

  if (!assetsReady) {
    return (
      <div className="loading-screen">
        <div className="pixel-panel loading-card">
          <h1>單字王國大冒險 Wordia Quest</h1>
          <p>正在載入 32-bit 繪本像素王國精靈圖與建築畫卷...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      {adminOpen && (
        <AdminPanel
          save={save}
          activeSlotId={activeSlotId}
          onUpdateSave={updateSave}
          onClose={() => setAdminOpen(false)}
        />
      )}

      {achToast && (
        <div className="achievement-toast pixel-panel" role="status" aria-live="polite">
          <PixelIcon name={achToast.icon || 'trophy'} size={28} />
          <div>
            <strong>成就解鎖：{achToast.name}</strong>
            <p>{achToast.desc}（可至「獎盃成就」領取獎勵）</p>
          </div>
          <button
            type="button"
            className="pixel-btn pixel-btn-xs"
            onClick={() => setAchToast(null)}
            aria-label="關閉成就通知"
          >
            <PixelIcon name="cross" size={14} />
          </button>
        </div>
      )}

      {screen === 'title' && (
        <TitleScreen
          save={save}
          activeSlotId={activeSlotId}
          accountsMeta={accountsMeta}
          onUpdateSave={updateSave}
          onSwitchSlot={handleSwitchSlot}
          onResetSlot={handleResetSlot}
          onStart={() => setScreen('adventure')}
          onOpenAdmin={() => setAdminOpen(true)}
        />
      )}

      {screen === 'battle' && battleEnemy && (
        <BattleScreen
          enemy={battleEnemy}
          save={save}
          onUpdateSave={updateSave}
          onFinish={() => {
            setBattleEnemy(null);
            setScreen('adventure');
          }}
        />
      )}

      {screen === 'adventure' && (
        <AdventureScreen
          key={activeSlotId}
          save={save}
          activeSlotId={activeSlotId}
          accountsMeta={accountsMeta}
          onUpdateSave={updateSave}
          onSwitchSlot={handleSwitchSlot}
          onResetSlot={handleResetSlot}
          onStartBattle={(enemy) => {
            setBattleEnemy(enemy);
            setScreen('battle');
          }}
          onReturnTitle={() => {
            bgmPlayer.stop();
            setScreen('title');
          }}
        />
      )}
    </>
  );
}
