import React, { useState } from 'react';
import StoryDialog from './StoryDialog.jsx';
import { PixelIcon, PixelWordIcon } from '../art/spriteLoader.js';
import { CHAPTERS, WORDS } from '../data/curriculum.js';
import { playSfx, speakEnglish } from '../utils/audio.js';

export default function WordBookModal({ open, onClose, save, onOpenMinigame }) {
  const [chapterFilter, setChapterFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const filtered = WORDS.filter((w) => {
    if (chapterFilter !== 'all' && w.chapterId !== chapterFilter) return false;
    if (statusFilter === 'collected' && !save.collectedWords.includes(w.id)) return false;
    if (statusFilter === 'wrong' && !save.wrongWords.includes(w.id)) return false;
    return true;
  });

  const masteredCount = WORDS.filter((w) => (save.wordMastery?.[w.id] || 0) >= 3).length;

  return (
    <StoryDialog open={open} onClose={onClose} title="勇者單字圖鑑與錯題本" iconName="book" maxWidth="960px">
      <div className="wordbook-summary">
        <span>
          <PixelIcon name="check" size={18} /> 已收集單字：{save.collectedWords.length} / {WORDS.length}
        </span>
        <span>
          <PixelIcon name="star" size={18} /> 精熟（3 星）：{masteredCount}
        </span>
        <span>
          <PixelIcon name="hint" size={18} /> 待複習錯題：{save.wrongWords.length}
        </span>
        <span>
          <PixelIcon name="trophy" size={18} /> 勝利場次：{save.stats.battlesWon}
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
            <span>用複習小遊戲挑戰錯題／圖鑑</span>
          </button>
        )}
      </div>

      <div className="wordbook-filters">
        <div className="pixel-tabs">
          <button
            type="button"
            className={`pixel-btn pixel-btn-xs ${chapterFilter === 'all' ? 'pixel-btn-primary' : ''}`}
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
              className={`pixel-btn pixel-btn-xs ${chapterFilter === ch.id ? 'pixel-btn-primary' : ''}`}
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
              className={`pixel-btn pixel-btn-xs ${statusFilter === k ? 'pixel-btn-secondary' : ''}`}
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
          <p>這個分類目前還沒有單字喔，快去地圖打怪收集吧！</p>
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
                className={`word-card pixel-subpanel ${isWrong ? 'is-wrong-word' : isCollected ? 'is-collected' : ''}`}
              >
                <div className="word-card-head">
                  <div className="word-pixel-frame">
                    <PixelWordIcon wordId={w.id} size={48} alt={w.word} />
                  </div>
                  <div className="word-card-titles">
                    <div className="word-en-row">
                      <strong>{w.word}</strong>
                      <span className="syllable-pill">{w.syllables}</span>
                    </div>
                    <p className="word-zh">{w.zh}</p>
                    <div className="mastery-stars" aria-label={`熟練度 ${Math.min(3, mastery)} 顆星`}>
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
                  {w.example}
                  <br />
                  <small>{w.exampleZh}</small>
                </p>
                <div className="word-audio-row">
                  <button
                    type="button"
                    className="pixel-btn pixel-btn-xs pixel-btn-secondary"
                    onClick={() => {
                      playSfx('tap');
                      speakEnglish(w.word, { slow: false });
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
                      speakEnglish(w.word, { slow: true });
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
                      speakEnglish(w.example, { slow: save.speechSlow });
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
    </StoryDialog>
  );
}
