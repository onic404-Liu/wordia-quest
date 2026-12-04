import React, { useEffect, useState } from 'react';
import { CHAPTERS, WORDS } from '../../data/curriculum.js';
import { runContentChecks } from '../../data/contentChecks.js';
import { LEVEL, PET_STAGE_XP, wordPickWeight } from '../../data/balance.js';
import { CHEAT_DEFS, getAdminCheats, setAdminCheat } from '../../utils/adminCheats.js';
import { speakChinese, speakEnglish } from '../../utils/audio.js';
import {
  genCategoryQuestion,
  genListenQuestion,
  genSentenceQuestion,
  genSpellQuestion,
  genUltimateScrambleQuestion,
} from '../../utils/questionGen.js';
import { listSlotSummaries } from '../../utils/storage.js';

const wordById = new Map(WORDS.map((w) => [w.id, w]));

export function SaveTab({ activeSlotId }) {
  const slots = listSlotSummaries();
  const [slotId, setSlotId] = useState(activeSlotId);
  const slot = slots.find((s) => s.id === slotId) || slots[0];
  const s = slot.save;
  return (
    <div className="admin-stack">
      <div className="admin-card">
        <h3>三個存檔槽</h3>
        <table className="admin-table">
          <thead>
            <tr>
              <th>存檔</th>
              <th>等級</th>
              <th>章節</th>
              <th>金幣 / 果實</th>
              <th>已收集 / 錯題</th>
              <th>勝場</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {slots.map((row) => (
              <tr key={row.id} className={row.id === slotId ? 'is-selected' : ''}>
                <td>
                  {row.label || row.id}
                  {row.isActive ? '（使用中）' : ''}
                </td>
                <td>{row.save.level}</td>
                <td>{CHAPTERS.find((c) => c.id === row.save.currentChapter)?.name}</td>
                <td>
                  {row.save.gold} / {row.save.berries}
                </td>
                <td>
                  {row.save.collectedWords.length} / {row.save.wrongWords.length}
                </td>
                <td>{row.save.stats.battlesWon}</td>
                <td>
                  <button type="button" className="pixel-btn pixel-btn-xs" onClick={() => setSlotId(row.id)}>
                    檢視
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="admin-card">
        <h3>{slot.label || slot.id} 原始資料（唯讀）</h3>
        <pre className="admin-json">{JSON.stringify(s, null, 2)}</pre>
      </div>
    </div>
  );
}

const QUESTION_TYPES = [
  { id: 'listen', label: '聽力斬（選擇）' },
  { id: 'spell', label: '拼字火球' },
  { id: 'sentence', label: '句型護盾（填空）' },
  { id: 'category', label: '分類回復' },
  { id: 'ultimate', label: '彩虹終結技（造句）' },
];

function generate(type, chapterId, difficulty, review) {
  if (type === 'listen') return genListenQuestion(chapterId, difficulty, review);
  if (type === 'spell') return genSpellQuestion(chapterId, difficulty, review);
  if (type === 'sentence') return genSentenceQuestion(chapterId, difficulty);
  if (type === 'category') return genCategoryQuestion(chapterId, difficulty, review);
  return genUltimateScrambleQuestion(difficulty);
}

function QuestionView({ q }) {
  const rows = [['題型', q.type], ['說明', q.promptZh]];
  if (q.target) rows.push(['答案', `${q.target.word}（${q.target.zh}）`]);
  if (q.sentence) rows.push(['句子', q.sentence.prompt], ['答案', q.sentence.answer], ['中文', q.sentence.zh]);
  if (q.options) rows.push(['選項', q.options.map((o) => (typeof o === 'string' ? o : o.word)).join('、')]);
  if (q.tiles) rows.push(['字母磚', q.tiles.map((t) => (t.isDecoy ? `[${t.ch}]` : t.ch)).join(' ')]);
  if (q.prefilledIndex >= 0) rows.push(['預填', `第 ${q.prefilledIndex + 1} 個字母`]);
  if (q.blocks) {
    rows.push(['中文', q.zh], ['答案', q.fullSentence]);
    rows.push(['單字塊', q.blocks.map((b) => (b.isDecoy ? `[${b.word}]` : b.word)).join(' ')]);
  }
  return (
    <table className="admin-table">
      <tbody>
        {rows.map(([k, v], i) => (
          <tr key={i}>
            <th>{k}</th>
            <td>{v}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function QuestionTab({ save }) {
  const [type, setType] = useState('listen');
  const [chapterId, setChapterId] = useState(CHAPTERS[0].id);
  const [difficulty, setDifficulty] = useState(save.difficulty || 'high');
  const [useSave, setUseSave] = useState(true);
  const [batch, setBatch] = useState([]);

  const roll = () => {
    const review = useSave ? { wrongWords: save.wrongWords, mastery: save.wordMastery } : {};
    setBatch(Array.from({ length: 5 }, () => generate(type, chapterId, difficulty, review)));
  };

  const chapterWords = WORDS.filter((w) => w.chapterId === chapterId);
  const review = { wrongWords: save.wrongWords, mastery: save.wordMastery };
  const totalWeight = chapterWords.reduce((sum, w) => sum + wordPickWeight(w.id, review), 0);

  return (
    <div className="admin-stack">
      <div className="admin-toolbar">
        <select className="admin-select" value={type} onChange={(e) => setType(e.target.value)}>
          {QUESTION_TYPES.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </select>
        <select className="admin-select" value={chapterId} onChange={(e) => setChapterId(e.target.value)}>
          {CHAPTERS.map((c) => (
            <option key={c.id} value={c.id}>
              Ch.{c.order} {c.name}
            </option>
          ))}
        </select>
        <select className="admin-select" value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
          <option value="low">低年級</option>
          <option value="high">高年級</option>
        </select>
        <label className="admin-check">
          <input type="checkbox" checked={useSave} onChange={(e) => setUseSave(e.target.checked)} />
          套用目前存檔的錯題與熟練度
        </label>
        <button type="button" className="pixel-btn pixel-btn-sm pixel-btn-primary" onClick={roll}>
          產生 5 題
        </button>
      </div>
      <div className="admin-grid-2">
        {batch.map((q, i) => (
          <div className="admin-card" key={i}>
            <QuestionView q={q} />
          </div>
        ))}
      </div>
      <div className="admin-card">
        <h3>本章單字被抽中的機率（依目前存檔）</h3>
        <div className="admin-table-scroll">
          <table className="admin-table">
            <thead>
              <tr>
                <th>單字</th>
                <th>狀態</th>
                <th>熟練度</th>
                <th>機率</th>
              </tr>
            </thead>
            <tbody>
              {chapterWords.map((w) => (
                <tr key={w.id}>
                  <td>{w.word}</td>
                  <td>{save.wrongWords.includes(w.id) ? '錯題' : save.collectedWords.includes(w.id) ? '已收集' : '未見過'}</td>
                  <td>{save.wordMastery?.[w.id] || 0}</td>
                  <td>{((wordPickWeight(w.id, review) / totalWeight) * 100).toFixed(1)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function ChecksTab({ manifest }) {
  const checks = runContentChecks(manifest);
  const failed = checks.filter((c) => c.problems.length > 0).length;
  return (
    <div className="admin-stack">
      <p className="hint-note">
        {failed === 0 ? `全部 ${checks.length} 項檢查通過。` : `${failed} / ${checks.length} 項檢查有問題。`}
        同一份檢查也在 <code>npm test</code> 裡執行。
      </p>
      <div className="admin-card">
        <table className="admin-table">
          <tbody>
            {checks.map((c) => (
              <tr key={c.name} className={c.problems.length ? 'is-fail' : 'is-pass'}>
                <th>{c.problems.length ? '✗' : '✓'}</th>
                <td>
                  {c.name}
                  {c.problems.length > 0 && (
                    <ul className="admin-lines">
                      {c.problems.map((p) => (
                        <li key={p}>{p}</li>
                      ))}
                    </ul>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function LearningTab({ save }) {
  const { totalCorrect = 0, totalWrong = 0 } = save.stats;
  const answered = totalCorrect + totalWrong;
  const masteryBuckets = [0, 1, 2, 3].map((n) =>
    WORDS.filter((w) => {
      const m = save.wordMastery?.[w.id] || 0;
      return save.collectedWords.includes(w.id) && (n === 3 ? m >= 3 : m === n);
    }).length
  );
  const wrongSorted = [...save.wrongWords].map((id) => wordById.get(id)).filter(Boolean);

  return (
    <div className="admin-stack">
      <p className="hint-note">目前存檔的學習紀錄。可作為之後「家長學習報告」的雛形。</p>
      <div className="admin-grid-2">
        <div className="admin-card">
          <h3>答題</h3>
          <table className="admin-table">
            <tbody>
              <tr>
                <th>答題總數</th>
                <td>{answered}</td>
              </tr>
              <tr>
                <th>答對 / 答錯</th>
                <td>
                  {totalCorrect} / {totalWrong}
                </td>
              </tr>
              <tr>
                <th>答對率</th>
                <td>{answered ? `${Math.round((totalCorrect / answered) * 100)}%` : '—'}</td>
              </tr>
              <tr>
                <th>最高連擊</th>
                <td>{save.stats.maxCombo}</td>
              </tr>
              <tr>
                <th>訂正成功（錯題克星）</th>
                <td>{save.stats.fixedWrongCount}</td>
              </tr>
              <tr>
                <th>小遊戲場數</th>
                <td>{save.stats.minigamesPlayed}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div className="admin-card">
          <h3>單字熟練度（已收集 {save.collectedWords.length} 字）</h3>
          <table className="admin-table">
            <tbody>
              {['0 星', '1 星', '2 星', '3 星以上（精熟）'].map((label, i) => (
                <tr key={label}>
                  <th>{label}</th>
                  <td>{masteryBuckets[i]}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <h3>各章收集</h3>
          <table className="admin-table">
            <tbody>
              {CHAPTERS.map((c) => (
                <tr key={c.id}>
                  <th>{c.name}</th>
                  <td>
                    {save.collectedWords.filter((id) => wordById.get(id)?.chapterId === c.id).length} / 20
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="admin-card">
        <h3>錯題本（{wrongSorted.length}）</h3>
        {wrongSorted.length === 0 ? (
          <p className="admin-meta">目前沒有錯題。</p>
        ) : (
          <ul className="admin-chips">
            {wrongSorted.map((w) => (
              <li key={w.id}>
                {w.word} {w.zh}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function VoiceTab() {
  const [text, setText] = useState('I like a red apple.');
  const [voices, setVoices] = useState([]);
  useEffect(() => {
    const synth = window.speechSynthesis;
    if (!synth) return undefined;
    const refresh = () =>
      setVoices(synth.getVoices().filter((v) => /^(en|zh)/i.test(v.lang)));
    refresh();
    synth.addEventListener?.('voiceschanged', refresh);
    return () => synth.removeEventListener?.('voiceschanged', refresh);
  }, []);

  return (
    <div className="admin-stack">
      <div className="admin-card">
        <h3>試聽</h3>
        <textarea className="admin-textarea" value={text} onChange={(e) => setText(e.target.value)} rows={3} />
        <div className="admin-toolbar">
          <button type="button" className="pixel-btn pixel-btn-sm" onClick={() => speakEnglish(text)}>
            英文・正常
          </button>
          <button type="button" className="pixel-btn pixel-btn-sm" onClick={() => speakEnglish(text, { slow: true })}>
            英文・慢速
          </button>
          <button type="button" className="pixel-btn pixel-btn-sm" onClick={() => speakChinese(text)}>
            中文・正常
          </button>
          <button type="button" className="pixel-btn pixel-btn-sm" onClick={() => speakChinese(text, { slow: true })}>
            中文・慢速
          </button>
        </div>
      </div>
      <div className="admin-card">
        <h3>這台裝置可用的英文／中文語音（{voices.length}）</h3>
        {voices.length === 0 ? (
          <p className="admin-meta">瀏覽器沒有回報任何語音（部分瀏覽器要先播放一次才會列出）。</p>
        ) : (
          <table className="admin-table">
            <tbody>
              {voices.map((v) => (
                <tr key={v.voiceURI}>
                  <th>{v.lang}</th>
                  <td>
                    {v.name}
                    {v.localService ? '' : '（線上）'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export function CheatTab({ save, onUpdateSave }) {
  const [cheats, setCheats] = useState(getAdminCheats);
  const [teleportId, setTeleportId] = useState(save.currentChapter);
  const [log, setLog] = useState('');

  const apply = (label, patch) => {
    onUpdateSave(patch);
    setLog(`已執行：${label}`);
  };

  const levelUp = () =>
    apply('升 1 級', (prev) => {
      const baseMaxHp = prev.baseMaxHp + LEVEL.maxHpPerLevel;
      return { level: prev.level + 1, xp: 0, baseMaxHp, hp: baseMaxHp };
    });

  const teleport = () => {
    const order = CHAPTERS.findIndex((c) => c.id === teleportId);
    const unlocked = CHAPTERS.slice(0, order + 1).map((c) => c.id);
    apply(`解鎖並傳送到 ${CHAPTERS[order].name}`, (prev) => ({
      unlockedChapters: [...new Set([...prev.unlockedChapters, ...unlocked])],
      currentChapter: teleportId,
    }));
  };

  return (
    <div className="admin-stack">
      <p className="hint-note">
        這些工具會改動<strong>目前使用中的存檔</strong>，只給測試用。建議切到沒在用的存檔槽再操作。
      </p>
      <div className="admin-grid-2">
        <div className="admin-card">
          <h3>資源與等級</h3>
          <div className="admin-toolbar">
            <button type="button" className="pixel-btn pixel-btn-sm" onClick={() => apply('金幣 +100', (p) => ({ gold: p.gold + 100 }))}>
              金幣 +100
            </button>
            <button type="button" className="pixel-btn pixel-btn-sm" onClick={() => apply('金幣 +1000', (p) => ({ gold: p.gold + 1000 }))}>
              金幣 +1000
            </button>
            <button type="button" className="pixel-btn pixel-btn-sm" onClick={() => apply('果實 +10', (p) => ({ berries: p.berries + 10 }))}>
              果實 +10
            </button>
            <button type="button" className="pixel-btn pixel-btn-sm" onClick={levelUp}>
              升 1 級
            </button>
            <button
              type="button"
              className="pixel-btn pixel-btn-sm"
              onClick={() =>
                apply('出戰精靈 XP 加滿', (p) => {
                  const id = p.activePetId;
                  if (!p.pets?.[id]?.unlocked) return {};
                  return { pets: { ...p.pets, [id]: { ...p.pets[id], xp: PET_STAGE_XP.stage3 } } };
                })
              }
            >
              出戰精靈 XP 加滿
            </button>
          </div>
          <p className="admin-meta">
            目前：Lv.{save.level}、{save.gold} G、{save.berries} 果實
          </p>
        </div>
        <div className="admin-card">
          <h3>章節與關卡</h3>
          <div className="admin-toolbar">
            <select className="admin-select" value={teleportId} onChange={(e) => setTeleportId(e.target.value)}>
              {CHAPTERS.map((c) => (
                <option key={c.id} value={c.id}>
                  Ch.{c.order} {c.name}
                </option>
              ))}
            </select>
            <button type="button" className="pixel-btn pixel-btn-sm pixel-btn-primary" onClick={teleport}>
              解鎖並傳送
            </button>
          </div>
          <div className="admin-toolbar">
            <button
              type="button"
              className="pixel-btn pixel-btn-sm pixel-btn-danger"
              onClick={() => apply('重置寶箱與魔王', { openedChests: [], defeatedNodes: [] })}
            >
              重置寶箱與怪物、魔王
            </button>
          </div>
          <p className="admin-meta">
            已解鎖：{save.unlockedChapters.length} 章；已開寶箱 {save.openedChests.length}；已打倒 {save.defeatedNodes.length}
          </p>
        </div>
      </div>
      <div className="admin-card">
        <h3>戰鬥測試開關（只在這個分頁視窗有效，關閉分頁就恢復）</h3>
        {CHEAT_DEFS.map((c) => (
          <label key={c.id} className="admin-check">
            <input
              type="checkbox"
              checked={Boolean(cheats[c.id])}
              onChange={(e) => setCheats(setAdminCheat(c.id, e.target.checked))}
            />
            <strong>{c.label}</strong>：{c.desc}
          </label>
        ))}
      </div>
      {log && (
        <p className="admin-log" role="status">
          {log}
        </p>
      )}
    </div>
  );
}
