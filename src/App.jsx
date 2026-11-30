import React, { useCallback, useEffect, useState } from 'react';
import { loadGameAssets } from './art/spriteLoader.js';
import { bgmPlayer, setSfxMuted } from './utils/audio.js';
import { loadSave, resetSave, writeSave } from './utils/storage.js';
import TitleScreen from './components/TitleScreen.jsx';
import AdventureScreen from './components/AdventureScreen.jsx';
import BattleScreen from './components/BattleScreen.jsx';

export default function App() {
  const [save, setSave] = useState(() => loadSave());
  const [screen, setScreen] = useState('title'); // 'title' | 'adventure' | 'battle'
  const [battleEnemy, setBattleEnemy] = useState(null);
  const [assetsReady, setAssetsReady] = useState(false);

  useEffect(() => {
    loadGameAssets().then(() => setAssetsReady(true));
  }, []);

  useEffect(() => {
    setSfxMuted(save.sfxMuted);
    writeSave(save);
  }, [save]);

  useEffect(() => {
    return () => bgmPlayer.stop();
  }, []);

  const updateSave = useCallback((patch) => {
    setSave((prev) => ({
      ...prev,
      ...(typeof patch === 'function' ? patch(prev) : patch),
    }));
  }, []);

  const handleReset = useCallback(() => {
    bgmPlayer.stop();
    const fresh = resetSave();
    setSave(fresh);
  }, []);

  if (!assetsReady) {
    return (
      <div className="loading-screen">
        <div className="pixel-panel loading-card">
          <h1>單字王國大冒險 Wordia Quest</h1>
          <p>正在載入 16-bit 像素王國精靈圖與背景畫卷...</p>
        </div>
      </div>
    );
  }

  if (screen === 'title') {
    return (
      <TitleScreen
        save={save}
        onUpdateSave={updateSave}
        onStart={() => setScreen('adventure')}
        onReset={handleReset}
      />
    );
  }

  if (screen === 'battle' && battleEnemy) {
    return (
      <BattleScreen
        enemy={battleEnemy}
        save={save}
        onUpdateSave={updateSave}
        onFinish={() => {
          setBattleEnemy(null);
          setScreen('adventure');
        }}
      />
    );
  }

  return (
    <AdventureScreen
      save={save}
      onUpdateSave={updateSave}
      onStartBattle={(enemy) => {
        setBattleEnemy(enemy);
        setScreen('battle');
      }}
      onReturnTitle={() => {
        bgmPlayer.stop();
        setScreen('title');
      }}
    />
  );
}
