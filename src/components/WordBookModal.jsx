import React, { useMemo, useState } from 'react';
import StoryDialog from './StoryDialog.jsx';
import { PixelIcon, PixelWordIcon } from '../art/spriteLoader.js';
import { CHAPTERS, WORDS } from '../data/curriculum.js';
import { playSfx, speakEnglish } from '../utils/audio.js';

const SKILL_LABELS = [
  { key: 'listen', label: '聽力斬（聽音辨意）', icon: 'sword' },
  { key: 'spell', label: '拼字火球（字母拼寫）', icon: 'fireball' },
  { key: 'sentence', label: '句型護盾（生活句型）', icon: 'shield' },
  { key: 'category', label: '分類治癒（單字分類）', icon: 'potion' },
];

export default function WordBookModal({ open, onClose, save, onOpenMinigame }) {
  const [viewTab, setViewTab] = useState('words'); // 'words' | 'report'
  const [chapterFilter, setChapterFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return WORDS.filter((w) => {
      if (chapterFilter !== 'all' && w.chapterId !== chapterFilter) return false;
      if (statusFilter === 'collected' && !save.collectedWords.includes(w.id)) return false;
      if (statusFilter === 'wrong' && !save.wrongWords.includes(w.id)) return false;
      if (
        q &&
        !w.word.toLowerCase().includes(q) &&
        !w.zh.includes(q) &&
        !w.categoryZh.includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [chapterFilter, statusFilter, searchQuery, save.collectedWords, save.wrongWords]);

  const totalAnswers = (save.stats?.totalCorrect || 0) + (save.stats?.totalWrong || 0);
  const overallAcc =
    totalAnswers > 0 ? Math.round(((save.stats?.totalCorrect || 0) / totalAnswers) * 100) : 0;
  const skillStats = save.stats?.skillStats || {};
  const wrongWordObjs = useMemo(
    () => WORDS.filter((w) => save.wrongWords.includes(w.id)),
    [save.wrongWords]
  );

  return (
    <StoryDialog
      open={open}
      onClose={onClose}
      title="勇者單字圖鑑與學習診斷報告"
      iconName="book"
      maxWidth="960px"
    >
      <div className="wordbook-summary">
        <span>
          <PixelIcon name="check" size={18} /> 已收集單字：{save.collectedWords.length} /{' '}
          {WORDS.length}
        </span>
        <span>
          <PixelIcon name="hint" size={18} /> 待複習錯題：{save.wrongWords.length}
        </span>
        <span>
          <PixelIcon name="trophy" size={18} /> 總答題正確率：{overallAcc}%（{save.stats?.totalCorrect || 0}/{totalAnswers}）
        </span>
        {onOpenMinigame && (
          <button
            type="button"
            className="pixel-btn pixel-btn-xs pixel-btn-gold"
            onClick={() => {
              playSfx('tap');
              onOpenMinigame();
            }}
          >
            <PixelIcon name="gamepad" size={16} />
            <span>去複習小遊戲練習</span>
          </button>
        )}
      </div>

      <div className="pixel-tabs" role="tablist" aria-label="圖鑑與家長老師報表切換">
        <button
          type="button"
          role="tab"
          aria-selected={viewTab === 'words'}
          className={`pixel-btn pixel-btn-sm ${viewTab === 'words' ? 'pixel-btn-primary' : ''}`}
          onClick={() => {
            playSfx('tap');
            setViewTab('words');
          }}
        >
          <PixelIcon name="book" size={18} />
          <span>百字圖鑑與發音卡</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={viewTab === 'report'}
          className={`pixel-btn pixel-btn-sm ${viewTab === 'report' ? 'pixel-btn-secondary' : ''}`}
          onClick={() => {
            playSfx('tap');
            setViewTab('report');
          }}
        >
          <PixelIcon name="star" size={18} />
          <span>家長／老師學習診斷報告</span>
        </button>
      </div>

      {viewTab === 'report' ? (
        <div className="wordbook-filters">
          <div className="diag-stats-grid">
            {SKILL_LABELS.map((sk) => {
              const rec = skillStats[sk.key] || { ok: 0, wrong: 0 };
              const sum = (rec.ok || 0) + (rec.wrong || 0);
              const pct = sum > 0 ? Math.round(((rec.ok || 0) / sum) * 100) : null;
              return (
                <article key={sk.key} className="diag-stat-card pixel-subpanel">
                  <div className="fighter-name-line">
                    <PixelIcon name={sk.icon} size={20} />
                    <strong>{sk.label}</strong>
                  </div>
                  <span>
                    答對 {rec.ok || 0} 次 ／ 需加強 {rec.wrong || 0} 次
                  </span>
                  <div className="pixel-bar">
                    <div
                      className="pixel-bar-fill bar-hp"
                      style={{ width: `${pct ?? 0}%` }}
                    />
                  </div>
                  <small>
                    {pct === null ? '尚未挑戰此題型' : `正確率：${pct}%`}
                  </small>
                </article>
              );
            })}
          </div>

          <section className="pixel-subpanel" style={{ padding: '12px' }}>
            <h2 style={{ margin: '0 0 8px', fontSize: '1rem' }}>
              重點複習單字清單（共 {wrongWordObjs.length} 字）
            </h2>
            {wrongWordObjs.length === 0 ? (
              <p className="hint-note">目前沒有待複習錯題，表現超棒！</p>
            ) : (
              <div className="pixel-tabs">
                {wrongWordObjs.map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    className="pixel-btn pixel-btn-xs pixel-btn-gold"
                    onClick={() => speakEnglish(w.word, { slow: true, priority: 'high' })}
                  >
                    <PixelWordIcon wordId={w.id} size={18} alt={w.word} />
                    <span className="en-latin">{w.word}</span>
                    <span>（{w.zh}）</span>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : (
        <>
          <div className="wordbook-filters">
            <div className="wordbook-search-row">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pixel-input"
                placeholder="搜尋英文單字、中文意思或分類（如 apple、動物）..."
                aria-label="搜尋單字圖鑑"
              />
              {searchQuery && (
                <button
                  type="button"
                  className="pixel-btn pixel-btn-xs"
                  onClick={() => setSearchQuery('')}
                >
                  清除搜尋
                </button>
              )}
            </div>

            <div className="pixel-tabs">
              <button
                type="button"
                aria-pressed={chapterFilter === 'all'}
                className={`pixel-btn pixel-btn-xs ${
                  chapterFilter === 'all' ? 'pixel-btn-primary' : ''
                }`}
                onClick={() => {
                  playSfx('tap');
                  setChapterFilter('all');
                }}
              >
                全部章節
              </button>
              {CHAPTERS.map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  aria-pressed={chapterFilter === ch.id}
                  className={`pixel-btn pixel-btn-xs ${
                    chapterFilter === ch.id ? 'pixel-btn-primary' : ''
                  }`}
                  onClick={() => {
                    playSfx('tap');
                    setChapterFilter(ch.id);
                  }}
                >
                  Ch.{ch.order} {ch.name}
                </button>
              ))}
            </div>

            <div className="pixel-tabs">
              {[
                ['all', '全部單字'],
                ['collected', '已收集'],
                ['wrong', '待復仇錯題'],
              ].map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={statusFilter === k}
                  className={`pixel-btn pixel-btn-xs ${
                    statusFilter === k ? 'pixel-btn-secondary' : ''
                  }`}
                  onClick={() => {
                    playSfx('tap');
                    setStatusFilter(k);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="empty-state-box">
              <PixelIcon name="sparkle" size={32} />
              <p>找不到符合條件的單字喔，試試看切換分類或去地圖探索收集吧！</p>
            </div>
          ) : (
            <div className="wordbook-grid">
              {filtered.map((w) => {
                const mastery = save.wordMastery?.[w.id] || 0;
                const isWrong = save.wrongWords.includes(w.id);
                const isCollected = save.collectedWords.includes(w.id);
                return (
                  <article
                    key={w.id}
                    className={`word-card pixel-subpanel ${
                      isWrong ? 'is-wrong-word' : isCollected ? 'is-collected' : ''
                    }`}
                  >
                    <div className="word-card-head">
                      <div className="word-pixel-frame">
                        <PixelWordIcon wordId={w.id} size={48} alt={w.word} />
                      </div>
                      <div className="word-card-titles">
                        <div className="word-en-row">
                          <strong className="en-latin">{w.word}</strong>
                          <span className="syllable-pill en-latin">{w.syllables}</span>
                        </div>
                        <p className="word-zh">
                          {w.zh} <small>（{w.categoryZh}）</small>
                        </p>
                        <div
                          className="mastery-stars"
                          aria-label={`熟練度 ${Math.min(3, mastery)} 顆星`}
                        >
                          {[1, 2, 3].map((n) => (
                            <PixelIcon
                              key={n}
                              name={mastery >= n ? 'star' : 'starEmpty'}
                              size={16}
                            />
                          ))}
                          {isWrong && <span className="wrong-pill">複習中</span>}
                        </div>
                      </div>
                    </div>
                    <p className="word-example">
                      <span className="en-latin">{w.example}</span>
                      <br />
                      <small>{w.exampleZh}</small>
                    </p>
                    <div className="word-audio-row">
                      <button
                        type="button"
                        className="pixel-btn pixel-btn-xs pixel-btn-secondary"
                        onClick={() => {
                          playSfx('tap');
                          speakEnglish(w.word, { slow: false, priority: 'high' });
                        }}
                      >
                        <PixelIcon name="speaker" size={16} />
                        <span>朗讀</span>
                      </button>
                      <button
                        type="button"
                        className="pixel-btn pixel-btn-xs"
                        onClick={() => {
                          playSfx('tap');
                          speakEnglish(w.word, { slow: true, priority: 'high' });
                        }}
                      >
                        <PixelIcon name="turtle" size={16} />
                        <span>慢速</span>
                      </button>
                      <button
                        type="button"
                        className="pixel-btn pixel-btn-xs"
                        onClick={() => {
                          playSfx('tap');
                          speakEnglish(w.example, { slow: save.speechSlow, priority: 'high' });
                        }}
                      >
                        例句
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
    </StoryDialog>
  );
}
