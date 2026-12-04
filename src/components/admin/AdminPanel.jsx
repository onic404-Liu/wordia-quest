import React, { useEffect, useState } from 'react';
import { loadGameAssets } from '../../art/spriteLoader.js';
import { EconomyTab, FormulaTab } from './BalanceTabs.jsx';
import { AssetsTab, GearPetsTab, StoryTab, WordsTab } from './ContentTabs.jsx';
import { ChecksTab, CheatTab, LearningTab, QuestionTab, SaveTab, VoiceTab } from './ToolTabs.jsx';

const TABS = [
  { id: 'formula', label: '數值公式', Tab: FormulaTab },
  { id: 'words', label: '單字庫', Tab: WordsTab },
  { id: 'story', label: '對話劇情', Tab: StoryTab },
  { id: 'economy', label: '怪物與經濟', Tab: EconomyTab },
  { id: 'gear', label: '裝備與精靈', Tab: GearPetsTab },
  { id: 'save', label: '存檔檢視', Tab: SaveTab },
  { id: 'question', label: '題目預覽', Tab: QuestionTab },
  { id: 'checks', label: '完整度檢查', Tab: ChecksTab },
  { id: 'learning', label: '學習數據', Tab: LearningTab },
  { id: 'voice', label: '語音測試', Tab: VoiceTab },
  { id: 'assets', label: '資源盤點', Tab: AssetsTab },
  { id: 'cheat', label: '測試工具', Tab: CheatTab },
];

export default function AdminPanel({ save, activeSlotId, onUpdateSave, onClose }) {
  const [tabId, setTabId] = useState('formula');
  const [manifest, setManifest] = useState(null);

  useEffect(() => {
    loadGameAssets().then(setManifest);
  }, []);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const { Tab } = TABS.find((t) => t.id === tabId);

  return (
    <div className="admin-overlay" role="dialog" aria-modal="true" aria-label="管理員面板">
      <div className="admin-shell pixel-panel">
        <header className="admin-header">
          <h2>管理員面板</h2>
          <span className="admin-meta">唯讀檢視（測試工具分頁除外）</span>
          <button type="button" className="pixel-btn pixel-btn-sm pixel-btn-danger" onClick={onClose}>
            關閉
          </button>
        </header>
        <nav className="admin-tabs" aria-label="管理員分頁">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`admin-tab ${t.id === tabId ? 'is-active' : ''}`}
              aria-current={t.id === tabId ? 'page' : undefined}
              onClick={() => setTabId(t.id)}
            >
              {t.label}
            </button>
          ))}
        </nav>
        <main className="admin-body">
          <Tab save={save} activeSlotId={activeSlotId} onUpdateSave={onUpdateSave} manifest={manifest} />
        </main>
      </div>
    </div>
  );
}
