import React, { useEffect, useMemo, useState } from 'react';
import { WORDS } from '../data/curriculum.js';
import {
  HeroSpriteCanvas,
  MonsterSpriteCanvas,
  NpcSpriteCanvas,
  PetSpriteCanvas,
  PixelIcon,
  PixelWordIcon,
} from '../art/spriteLoader.js';
import { playSfx, speakChinese, speakEnglish } from '../utils/audio.js';
import StoryDialog from './StoryDialog.jsx';

const WORD_MAP = Object.fromEntries(WORDS.map((w) => [w.id, w]));

function resolvePageText(page, difficulty) {
  if (!page) return '';
  if (difficulty === 'low') {
    return page.low || page.text || page.high || '';
  }
  return page.high || page.text || page.low || '';
}

function stripWordTokens(rawText) {
  return rawText.replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, (_, wordId) => WORD_MAP[wordId]?.word || wordId);
}

function parseTextSegments(rawText) {
  const parts = [];
  const regex = /\{\{([a-zA-Z0-9_]+)\}\}/g;
  let lastIdx = 0;
  let match;
  while ((match = regex.exec(rawText)) !== null) {
    if (match.index > lastIdx) {
      parts.push({ kind: 'text', value: rawText.slice(lastIdx, match.index) });
    }
    const wordId = match[1];
    const wordObj = WORD_MAP[wordId];
    if (wordObj) {
      parts.push({ kind: 'word', wordObj });
    } else {
      parts.push({ kind: 'text', value: wordId });
    }
    lastIdx = regex.lastIndex;
  }
  if (lastIdx < rawText.length) {
    parts.push({ kind: 'text', value: rawText.slice(lastIdx) });
  }
  return parts;
}

export default function StoryCutsceneModal({
  open,
  onClose,
  title = '王國冒險故事',
  pages = [],
  difficulty = 'high',
  speechSlow = false,
  reduceMotion = false,
  heroEquipped,
}) {
  const pageList = useMemo(() => {
    if (Array.isArray(pages)) return pages;
    if (Array.isArray(pages?.pages)) return pages.pages;
    return [];
  }, [pages]);

  const [pageIdx, setPageIdx] = useState(0);

  useEffect(() => {
    if (open) {
      setPageIdx(0);
    }
  }, [open, pageList]);

  const currentPage = pageList[pageIdx] || null;
  const rawText = useMemo(() => resolvePageText(currentPage, difficulty), [currentPage, difficulty]);
  const spokenText = useMemo(() => stripWordTokens(rawText), [rawText]);
  const segments = useMemo(() => parseTextSegments(rawText), [rawText]);

  useEffect(() => {
    if (!open || !spokenText) return;
    speakChinese(spokenText, { slow: speechSlow });
  }, [open, pageIdx, spokenText, speechSlow]);

  const isLastPage = pageIdx >= pageList.length - 1;

  const handleClose = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
    onClose?.();
  };

  const handleNext = () => {
    playSfx('tap');
    if (isLastPage) {
      handleClose();
    } else {
      setPageIdx((i) => Math.min(pageList.length - 1, i + 1));
    }
  };

  const renderPortrait = (page) => {
    if (!page) return null;
    switch (page.speakerType) {
      case 'hero':
        return (
          <HeroSpriteCanvas
            equipped={heroEquipped}
            pose="happy"
            scale={3}
            paused={reduceMotion}
          />
        );
      case 'pet':
        return (
          <PetSpriteCanvas
            petId={page.speakerId || 'pip'}
            stage={1}
            scale={3}
            paused={reduceMotion}
          />
        );
      case 'npc':
        return (
          <NpcSpriteCanvas
            npcId={page.speakerId}
            scale={3}
            paused={reduceMotion}
          />
        );
      case 'monster':
        return (
          <MonsterSpriteCanvas
            spriteId={page.speakerId}
            isBoss={Boolean(page.isBoss)}
            pose="idle"
            scale={page.isBoss ? 2 : 3}
            paused={reduceMotion}
          />
        );
      default:
        return <PixelIcon name={page.iconName || 'book'} size={56} />;
    }
  };

  return (
    <StoryDialog
      open={open && pageList.length > 0}
      onClose={handleClose}
      title={title}
      iconName="book"
      maxWidth="720px"
      lightDismiss={false}
    >
      {currentPage && (
        <div className="cutscene-box">
          <div className="cutscene-stage pixel-subpanel">
            <div className="npc-portrait-wrap cutscene-portrait">
              {renderPortrait(currentPage)}
            </div>
            <div className="cutscene-text-col">
              <div className="cutscene-speaker-row">
                <strong className="cutscene-speaker-name">
                  {currentPage.speakerName || '冒險旁白'}
                </strong>
                <span className="status-tag">
                  第 {pageIdx + 1} / {pageList.length} 幕
                </span>
              </div>

              <p className="cutscene-line">
                {segments.map((seg, idx) =>
                  seg.kind === 'word' ? (
                    <button
                      key={`${seg.wordObj.id}-${idx}`}
                      type="button"
                      className="word-pill-inline pixel-btn pixel-btn-xs pixel-btn-gold"
                      title={`點擊聆聽 ${seg.wordObj.word}（${seg.wordObj.zh}）`}
                      onClick={() => {
                        playSfx('tap');
                        speakEnglish(seg.wordObj.word, { slow: speechSlow });
                      }}
                    >
                      <PixelWordIcon wordId={seg.wordObj.id} size={20} alt={seg.wordObj.word} />
                      <span>{seg.wordObj.word}</span>
                    </button>
                  ) : (
                    <React.Fragment key={idx}>{seg.value}</React.Fragment>
                  )
                )}
              </p>

              <p className="cutscene-tip">
                提示：點擊金色單字卡可以再聽一次英文發音！
              </p>
            </div>
          </div>

          <div className="cutscene-actions">
            <button
              type="button"
              className="pixel-btn pixel-btn-sm pixel-btn-secondary"
              onClick={() => {
                playSfx('tap');
                speakChinese(spokenText, { slow: speechSlow });
              }}
            >
              <PixelIcon name="speaker" size={18} />
              <span>重聽旁白</span>
            </button>

            <div className="cutscene-nav-right">
              {!isLastPage && (
                <button
                  type="button"
                  className="pixel-btn pixel-btn-sm pixel-btn-ghost"
                  onClick={() => {
                    playSfx('tap');
                    handleClose();
                  }}
                >
                  <span>跳過劇情</span>
                </button>
              )}

              <button
                type="button"
                className="pixel-btn pixel-btn-sm pixel-btn-primary"
                onClick={handleNext}
              >
                <PixelIcon name={isLastPage ? 'check' : 'play'} size={18} />
                <span>{isLastPage ? '完成冒險' : '下一頁'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </StoryDialog>
  );
}
