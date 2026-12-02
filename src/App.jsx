import React, { useCallback, useEffect, useState } from 'react';
import { loadGameAssets, PixelIcon } from './art/spriteLoader.js';
import { applySaveTransition } from './gameplay/saveUpdater.js';
import { bgmPlayer, playSfx, setSfxMuted, speakChinese } from './utils/audio.js';
import {
  getLastStorageError,
  loadAccountSystem,
  resetSlotSave,
  switchActiveSlot,
  writeSlotSave,
} from './utils/storage.js';
import TitleScreen from './components/TitleScreen.jsx';
import AdventureScreen from './components/AdventureScreen.jsx';
import BattleScreen from './components/BattleScreen.jsx';

export default function App() {
  const [accountState, setAccountState] = useState(() => ({
    ...loadAccountSystem(),
    achQueue: [],
  }));
  const { meta: accountsMeta, activeSlotId, save, achQueue = [] } = accountState;

  const [screen, setScreen] = useState('title'); // 'title' | 'adventure' | 'battle'
  const [battleEnemy, setBattleEnemy] = useState(null);
  const [assetsReady, setAssetsReady] = useState(false);
  const [assetError, setAssetError] = useState(null);
  const [storageWarning, setStorageWarning] = useState(() =>
    accountState.save?._corruptBackupSaved
      ? '偵測到先前存檔格式異常，已自動為您備份原始紀錄並建立安全新檔。'
      : null
  );

  const retryLoadAssets = useCallback(() => {
    setAssetError(null);
    loadGameAssets()
      .then(() => setAssetsReady(true))
      .catch((err) => setAssetError(err?.message || '資源載入失敗，請檢查網路連線後重試。'));
  }, []);

  useEffect(() => {
    retryLoadAssets();
  }, [retryLoadAssets]);

  // Apply Bopomofo Zhuyin font attribute onto root <html> so even top-layer <dialog> modals inherit it!
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.zhuyin = save.zhuyinEnabled ? 'on' : 'off';
    }
  }, [save.zhuyinEnabled]);

  // Listen for OS prefers-reduced-motion changes dynamically
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e) => {
      setAccountState((prev) => ({
        ...prev,
        save: { ...prev.save, reduceMotion: Boolean(e.matches) },
      }));
    };
    mql.addEventListener?.('change', onChange);
    return () => mql.removeEventListener?.('change', onChange);
  }, []);

  // Persist current active slot strictly bound to activeSlotId
  useEffect(() => {
    setSfxMuted(save.sfxMuted);
    writeSlotSave(activeSlotId, save);
    const writeErr = getLastStorageError();
    if (writeErr) {
      setStorageWarning('瀏覽器儲存空間不足或處於無痕限制模式，進度可能無法永久保存。');
    }
  }, [activeSlotId, save]);

  // Suppress achievement popups during active battle — celebrate once back on Adventure Map!
  const achToast = screen === 'adventure' ? achQueue[0] || null : null;

  const dismissFirstAchToast = useCallback(() => {
    setAccountState((prev) => ({
      ...prev,
      achQueue: (prev.achQueue || []).slice(1),
    }));
  }, []);

  useEffect(() => {
    if (!achToast) return undefined;
    playSfx('evolve');
    // Priority 'low' ensures achievement voice queues AFTER any active English word pronunciation!
    speakChinese(`恭喜解鎖成就：${achToast.name}！`, {
      slow: save.speechSlow,
      priority: 'low',
    });
    const t = setTimeout(dismissFirstAchToast, 4400);
    return () => clearTimeout(t);
  }, [achToast, save.speechSlow, dismissFirstAchToast]);

  useEffect(() => {
    return () => bgmPlayer.stop();
  }, []);

  // Central pure atomic save updater: evaluates achievements inside state transition (React 19 safe)
  const updateSave = useCallback((patchOrUpdater) => {
    setAccountState((prev) => {
      const { nextSave, newlyUnlocked } = applySaveTransition(prev.save, patchOrUpdater);
      if (newlyUnlocked.length === 0) {
        return { ...prev, save: nextSave };
      }
      const prevQ = prev.achQueue || [];
      const existingIds = new Set(prevQ.map((a) => a.id));
      const fresh = newlyUnlocked.filter((a) => !existingIds.has(a.id));
      return {
        ...prev,
        save: nextSave,
        achQueue: fresh.length > 0 ? [...prevQ, ...fresh] : prevQ,
      };
    });
  }, []);

  const handleSwitchSlot = useCallback((targetSlotId, { goTitleIfNew = false } = {}) => {
    bgmPlayer.stop();
    setBattleEnemy(null);
    const result = switchActiveSlot(targetSlotId);
    setAccountState({ ...result, achQueue: [] });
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
      achQueue: prev.activeSlotId === targetSlotId ? [] : prev.achQueue || [],
    }));
  }, []);

  if (!assetsReady) {
    return (
      <div className="loading-screen">
        <div className="pixel-panel loading-card">
          <h1>單字王國大冒險 Wordia Quest</h1>
          {assetError ? (
            <>
              <p className="gentle-feedback">{assetError}</p>
              <button
                type="button"
                className="pixel-btn pixel-btn-primary"
                onClick={retryLoadAssets}
              >
                重新載入像素資源
              </button>
            </>
          ) : (
            <p>正在載入 16-bit 像素王國精靈圖與建築畫卷...</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <>
      {storageWarning && (
        <div className="toast-banner pixel-panel" role="alert">
          <PixelIcon name="hint" size={22} />
          <span>{storageWarning}</span>
          <button
            type="button"
            className="pixel-btn pixel-btn-xs"
            onClick={() => setStorageWarning(null)}
          >
            知道了
          </button>
        </div>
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
            onClick={dismissFirstAchToast}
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
