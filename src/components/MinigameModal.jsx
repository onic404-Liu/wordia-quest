import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import StoryDialog from './StoryDialog.jsx';
import { HeroSpriteCanvas, PixelIcon, PixelWordIcon } from '../art/spriteLoader.js';
import { WORDS } from '../data/curriculum.js';
import { evaluateAchievements } from '../data/achievements.js';
import { playSfx, speakChinese, speakEnglish } from '../utils/audio.js';
import { shuffle } from '../utils/questionGen.js';

const DAILY_HIGH_REWARD_LIMIT = 5;
const CATCH_ROUNDS = 6;

function getTodayDateKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function buildWordPool(save, sourceMode, neededCount) {
  const isLow = save?.difficulty === 'low';
  const unlocked = save?.unlockedChapters || ['orchard'];
  const preferredIds =
    sourceMode === 'wrong' ? save?.wrongWords || [] : save?.collectedWords || [];

  const byId = new Map(WORDS.map((w) => [w.id, w]));
  const picked = [];
  const usedIds = new Set();

  const pushUnique = (wordObj) => {
    if (!wordObj || usedIds.has(wordObj.id)) return;
    usedIds.add(wordObj.id);
    picked.push(wordObj);
  };

  // 1. Prioritize user's wrongWords or collectedWords
  const preferredWords = preferredIds
    .map((id) => byId.get(id))
    .filter(Boolean);
  const sortedPreferred = isLow
    ? [
        ...preferredWords.filter((w) => w.grade === 'low' || w.word.length <= 5),
        ...preferredWords.filter((w) => w.grade !== 'low' && w.word.length > 5),
      ]
    : preferredWords;

  for (const w of shuffle(sortedPreferred)) {
    if (picked.length >= neededCount) break;
    pushUnique(w);
  }

  // 2. Safely fill from unlocked chapters if user pool has fewer than neededCount
  if (picked.length < neededCount) {
    const unlockedPool = WORDS.filter(
      (w) => unlocked.includes(w.chapterId) && !usedIds.has(w.id)
    );
    const orderedPool = isLow
      ? [
          ...shuffle(unlockedPool.filter((w) => w.grade === 'low' || w.word.length <= 5)),
          ...shuffle(unlockedPool.filter((w) => w.grade !== 'low' && w.word.length > 5)),
        ]
      : shuffle(unlockedPool);

    for (const w of orderedPool) {
      if (picked.length >= neededCount) break;
      pushUnique(w);
    }
  }

  // 3. Final fallback from all WORDS
  if (picked.length < neededCount) {
    for (const w of shuffle(WORDS)) {
      if (picked.length >= neededCount) break;
      pushUnique(w);
    }
  }

  return shuffle(picked).slice(0, neededCount);
}

function buildFlipDeck(pool) {
  const cards = [];
  for (const w of pool) {
    cards.push({ uid: `${w.id}-img`, wordId: w.id, kind: 'image', word: w });
    cards.push({ uid: `${w.id}-txt`, wordId: w.id, kind: 'text', word: w });
  }
  return shuffle(cards);
}

function buildCatchRounds(save, sourceMode) {
  const targets = buildWordPool(save, sourceMode, CATCH_ROUNDS);
  const isLow = save?.difficulty === 'low';
  const choiceCount = isLow ? 3 : 4;
  const lanes = isLow ? [18, 50, 82] : [14, 38, 62, 86];

  return targets.map((target) => {
    const candidates = WORDS.filter((w) => w.id !== target.id);
    const sameChapter = candidates.filter((w) => w.chapterId === target.chapterId);
    const ordered = isLow
      ? shuffle(sameChapter.filter((w) => w.grade === 'low' || w.word.length <= 5))
      : shuffle([
          ...sameChapter.filter((w) => Math.abs(w.word.length - target.word.length) <= 2),
          ...sameChapter,
        ]);

    const distractors = [];
    const seen = new Set([target.id]);
    for (const c of [...ordered, ...shuffle(candidates)]) {
      if (distractors.length >= choiceCount - 1) break;
      if (!seen.has(c.id)) {
        seen.add(c.id);
        distractors.push(c);
      }
    }

    const options = shuffle([target, ...distractors]).map((word, idx) => ({
      word,
      xPct: lanes[idx],
      yStart: 10 + (idx % 2) * 8,
    }));

    return { target, options };
  });
}

export default function MinigameModal({ open, onClose, save, onUpdateSave }) {
  const [gameMode, setGameMode] = useState('flip'); // 'flip' | 'catch'
  const [sourceMode, setSourceMode] = useState(() =>
    (save?.wrongWords?.length || 0) > 0 ? 'wrong' : 'collected'
  );
  const [phase, setPhase] = useState('lobby'); // 'lobby' | 'playing' | 'summary'
  const [summaryInfo, setSummaryInfo] = useState(null);

  // Flip Match state
  const [flipDeck, setFlipDeck] = useState([]);
  const [flippedUids, setFlippedUids] = useState([]);
  const [matchedWordIds, setMatchedWordIds] = useState([]);
  const [flipMistakes, setFlipMistakes] = useState(0);
  const [flipFeedback, setFlipFeedback] = useState('');
  const flipLockRef = useRef(false);
  const flipSeenUidsRef = useRef(new Set());
  const flipMissedIdsRef = useRef(new Set());
  const flipFirstKnewPartnerRef = useRef(false);

  // Sound Catch state
  const [catchRounds, setCatchRounds] = useState([]);
  const [roundIdx, setRoundIdx] = useState(0);
  const [eliminatedIds, setEliminatedIds] = useState([]);
  const [roundHadMiss, setRoundHadMiss] = useState(false);
  const [firstTryHits, setFirstTryHits] = useState(0);
  const [catchFeedback, setCatchFeedback] = useState(null);
  const [solvedCatchIds, setSolvedCatchIds] = useState([]);
  const [firstTryCatchIds, setFirstTryCatchIds] = useState([]);
  const [heroX, setHeroX] = useState(50);
  const [fruitPositions, setFruitPositions] = useState([]);
  const fruitPositionsRef = useRef([]);
  const catchLockedRef = useRef(false);
  const heroXRef = useRef(50);
  const catchKeysRef = useRef({ left: false, right: false });
  const timersRef = useRef([]);

  const isLow = save?.difficulty === 'low';
  const todayKey = getTodayDateKey();
  const dailyCount = save?.dailyMinigame?.date === todayKey ? save.dailyMinigame.count : 0;
  const remainingHighRewards = Math.max(0, DAILY_HIGH_REWARD_LIMIT - dailyCount);

  const scheduleTimer = useCallback((fn, ms) => {
    const id = setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  const clearAllTimers = useCallback(() => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
  }, []);

  useEffect(() => {
    if (!open) {
      clearAllTimers();
      setPhase('lobby');
      setSummaryInfo(null);
      flipLockRef.current = false;
      catchLockedRef.current = false;
    }
    return () => clearAllTimers();
  }, [open, clearAllTimers]);

  const commitMinigameRewards = useCallback(
    ({ reviewedIds, firstTryIds, baseGold, baseBerries, petXp = 0, label, detail }) => {
      onUpdateSave((prev) => {
        const prevToday = prev.dailyMinigame?.date === todayKey ? prev.dailyMinigame.count : 0;
        const withinCap = prevToday < DAILY_HIGH_REWARD_LIMIT;
        const earnedGold = withinCap ? baseGold : 5;
        const earnedBerries = withinCap ? baseBerries : 0;

        const nextMastery = { ...(prev.wordMastery || {}) };
        const prevCollected = prev.collectedWords || [];
        const prevWrong = prev.wrongWords || [];
        // Filler words (picked only to reach the round size) are practice only:
        // they never enter the word book or gain mastery.
        const isKnown = (id) => prevCollected.includes(id) || prevWrong.includes(id);
        const fixedIds = firstTryIds.filter(isKnown);
        const fixedSet = new Set(fixedIds);

        for (const id of fixedIds) nextMastery[id] = (nextMastery[id] || 0) + 1;
        const nextCollected = [
          ...prevCollected,
          ...fixedIds.filter((id) => !prevCollected.includes(id)),
        ];
        const fixedCount = fixedIds.filter((id) => prevWrong.includes(id)).length;
        const nextWrong = prevWrong.filter((id) => !fixedSet.has(id));

        const nextPets = { ...(prev.pets || {}) };
        const activeId = prev.activePetId || 'pip';
        if (withinCap && petXp > 0 && nextPets[activeId]?.unlocked) {
          nextPets[activeId] = {
            ...nextPets[activeId],
            xp: (nextPets[activeId].xp || 0) + petXp,
          };
        }

        const updated = {
          ...prev,
          gold: (prev.gold || 0) + earnedGold,
          berries: (prev.berries || 0) + earnedBerries,
          collectedWords: nextCollected,
          wrongWords: nextWrong,
          wordMastery: nextMastery,
          pets: nextPets,
          dailyMinigame: {
            date: todayKey,
            count: prevToday + 1,
          },
          stats: {
            ...prev.stats,
            fixedWrongCount: (prev.stats?.fixedWrongCount || 0) + fixedCount,
            minigamesPlayed: (prev.stats?.minigamesPlayed || 0) + 1,
          },
        };

        const { nextSave } = evaluateAchievements(updated);
        return nextSave;
      });

      const withinCap = dailyCount < DAILY_HIGH_REWARD_LIMIT;
      const earnedGold = withinCap ? baseGold : 5;
      const earnedBerries = withinCap ? baseBerries : 0;
      const earnedPetXp = withinCap ? petXp : 0;
      playSfx('victory');
      const speech = `${label}完成！獲得 ${earnedGold} 金幣！`;
      speakChinese(speech, { slow: save.speechSlow });

      setSummaryInfo({
        label,
        detail,
        earnedGold,
        earnedBerries,
        earnedPetXp,
        reviewedCount: reviewedIds.length,
        firstTryCount: firstTryIds.length,
        withinCap,
      });
      setPhase('summary');
    },
    [dailyCount, onUpdateSave, save.speechSlow, todayKey]
  );

  // Start Game 1: Flip Match
  const startFlipGame = () => {
    clearAllTimers();
    playSfx('tap');
    const pairCount = isLow ? 3 : 6;
    const pool = buildWordPool(save, sourceMode, pairCount);
    setFlipDeck(buildFlipDeck(pool));
    setFlippedUids([]);
    setMatchedWordIds([]);
    setFlipMistakes(0);
    flipSeenUidsRef.current = new Set();
    flipMissedIdsRef.current = new Set();
    setFlipFeedback('點擊卡片翻開並聽英文發音，找出配對的一組！');
    flipLockRef.current = false;
    setGameMode('flip');
    setPhase('playing');
  };

  // Start Game 2: Sound Catch
  const startCatchGame = () => {
    clearAllTimers();
    playSfx('tap');
    const rounds = buildCatchRounds(save, sourceMode);
    setCatchRounds(rounds);
    setRoundIdx(0);
    setEliminatedIds([]);
    setRoundHadMiss(false);
    setFirstTryHits(0);
    setCatchFeedback(null);
    setSolvedCatchIds([]);
    setFirstTryCatchIds([]);
    heroXRef.current = 50;
    setHeroX(50);
    catchLockedRef.current = false;
    catchKeysRef.current = { left: false, right: false };
    const initPos = rounds[0].options.map((o) => ({ id: o.word.id, xPct: o.xPct, yPct: o.yStart }));
    fruitPositionsRef.current = initPos;
    setFruitPositions(initPos);
    setGameMode('catch');
    setPhase('playing');
    speakEnglish(rounds[0].target.word, { slow: save.speechSlow });
  };

  const handleFlipCard = (card) => {
    if (flipLockRef.current || phase !== 'playing' || gameMode !== 'flip') return;
    if (matchedWordIds.includes(card.wordId) || flippedUids.includes(card.uid)) return;

    playSfx('tap');
    speakEnglish(card.word.word, { slow: save.speechSlow });
    const nextFlipped = [...flippedUids, card.uid];
    setFlippedUids(nextFlipped);

    if (nextFlipped.length < 2) {
      // Partner already seen: the player knows where the match is, so a
      // mismatch on this turn means the word was not remembered.
      const partnerUid = flipDeck.find((c) => c.wordId === card.wordId && c.uid !== card.uid)?.uid;
      flipFirstKnewPartnerRef.current = flipSeenUidsRef.current.has(partnerUid);
      flipSeenUidsRef.current.add(card.uid);
      return;
    }
    flipSeenUidsRef.current.add(card.uid);

    const firstCard = flipDeck.find((c) => c.uid === nextFlipped[0]);
    const secondCard = card;
    if (!firstCard) return;

    if (firstCard.wordId === secondCard.wordId) {
      const nextMatched = [...matchedWordIds, card.wordId];
      setMatchedWordIds(nextMatched);
      setFlippedUids([]);
      playSfx('coin');
      setFlipFeedback(`配對成功！「${card.word.word}」＝ ${card.word.zh}`);

      if (nextMatched.length >= flipDeck.length / 2) {
        const baseGold = (isLow ? 15 : 22) + (flipMistakes <= 2 ? 5 : 0);
        const firstTryIds = nextMatched.filter((id) => !flipMissedIdsRef.current.has(id));
        scheduleTimer(() => {
          commitMinigameRewards({
            reviewedIds: nextMatched,
            firstTryIds,
            baseGold,
            baseBerries: 1,
            petXp: 0,
            label: '像素單字翻牌配對',
            detail: `成功配對 ${nextMatched.length} 組單字（失誤 ${flipMistakes} 次）`,
          });
        }, 650);
      }
    } else {
      flipLockRef.current = true;
      if (flipFirstKnewPartnerRef.current) flipMissedIdsRef.current.add(firstCard.wordId);
      setFlipMistakes((m) => m + 1);
      setFlipFeedback('差一點點！記住剛才的圖案與發音再試一次！');
      scheduleTimer(() => {
        playSfx('wrong');
        setFlippedUids([]);
        flipLockRef.current = false;
      }, 780);
    }
  };

  const currentRound = catchRounds[roundIdx] || null;

  const handleCatchPick = useCallback(
    (pickedWord) => {
      if (!currentRound || catchLockedRef.current || phase !== 'playing' || gameMode !== 'catch') {
        return;
      }
      if (eliminatedIds.includes(pickedWord.id)) return;

      if (pickedWord.id === currentRound.target.id) {
        catchLockedRef.current = true;
        playSfx('coin');
        const nextSolved = solvedCatchIds.includes(pickedWord.id)
          ? solvedCatchIds
          : [...solvedCatchIds, pickedWord.id];
        const nextFirstTry = firstTryHits + (roundHadMiss ? 0 : 1);
        const nextFirstTryIds = roundHadMiss
          ? firstTryCatchIds
          : [...firstTryCatchIds, pickedWord.id];
        setSolvedCatchIds(nextSolved);
        setFirstTryCatchIds(nextFirstTryIds);
        setFirstTryHits(nextFirstTry);
        setCatchFeedback({
          ok: true,
          text: `接住正確單字！「${pickedWord.word}」（${pickedWord.zh}）`,
        });

        scheduleTimer(() => {
          const nextIdx = roundIdx + 1;
          if (nextIdx >= catchRounds.length) {
            const earnedGold = nextFirstTry * 4;
            const bonusBerry = nextFirstTry >= 5 ? 2 : 1;
            commitMinigameRewards({
              reviewedIds: nextSolved,
              firstTryIds: nextFirstTryIds,
              baseGold: Math.max(8, earnedGold),
              baseBerries: bonusBerry,
              petXp: 5,
              label: '聽音抓果實大作戰',
              detail: `完成 ${catchRounds.length} 題聽力挑戰，一次接對 ${nextFirstTry} 題！`,
            });
          } else {
            const nextR = catchRounds[nextIdx];
            setRoundIdx(nextIdx);
            setEliminatedIds([]);
            setRoundHadMiss(false);
            setCatchFeedback(null);
            const nextPos = nextR.options.map((o) => ({ id: o.word.id, xPct: o.xPct, yPct: o.yStart }));
            fruitPositionsRef.current = nextPos;
            setFruitPositions(nextPos);
            catchLockedRef.current = false;
            speakEnglish(nextR.target.word, { slow: save.speechSlow });
          }
        }, 850);
      } else {
        playSfx('wrong');
        setRoundHadMiss(true);
        setEliminatedIds((prev) => [...prev, pickedWord.id]);
        setCatchFeedback({
          ok: false,
          text: `那是「${pickedWord.word}」（${pickedWord.zh}）喔，再仔細聽一次目標單字！`,
        });
        speakEnglish(currentRound.target.word, { slow: true });
      }
    },
    [
      catchRounds,
      commitMinigameRewards,
      currentRound,
      eliminatedIds,
      firstTryCatchIds,
      firstTryHits,
      gameMode,
      phase,
      roundHadMiss,
      roundIdx,
      save.speechSlow,
      scheduleTimer,
      solvedCatchIds,
    ]
  );

  // Keyboard support for moving hero in Sound Catch
  useEffect(() => {
    if (!open || phase !== 'playing' || gameMode !== 'catch') return;
    const onKeyDown = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        catchKeysRef.current.left = true;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        catchKeysRef.current.right = true;
      }
    };
    const onKeyUp = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        catchKeysRef.current.left = false;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        catchKeysRef.current.right = false;
      }
    };
    const onBlur = () => {
      catchKeysRef.current = { left: false, right: false };
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [open, phase, gameMode]);

  // Animation loop for Sound Catch (disabled when reduceMotion is active)
  useEffect(() => {
    if (!open || phase !== 'playing' || gameMode !== 'catch' || !currentRound || save.reduceMotion) {
      return;
    }

    let rafId = 0;
    let lastTs = performance.now();
    const fallSpeed = isLow ? 10 : 15; // % per second

    const tick = (now) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      if (catchKeysRef.current.left) {
        heroXRef.current = Math.max(10, heroXRef.current - 52 * dt);
        setHeroX(heroXRef.current);
      } else if (catchKeysRef.current.right) {
        heroXRef.current = Math.min(90, heroXRef.current + 52 * dt);
        setHeroX(heroXRef.current);
      }

      if (!catchLockedRef.current) {
        let caughtWord = null;
        const nextPositions = fruitPositionsRef.current.map((fp) => {
          if (eliminatedIds.includes(fp.id)) return fp;
          let nextY = fp.yPct + fallSpeed * dt;
          if (!caughtWord && nextY >= 74 && Math.abs(heroXRef.current - fp.xPct) <= 11) {
            const matchedOpt = currentRound.options.find((o) => o.word.id === fp.id);
            if (matchedOpt) caughtWord = matchedOpt.word;
            return fp;
          }
          if (nextY > 86) nextY = 8;
          return { ...fp, yPct: nextY };
        });
        fruitPositionsRef.current = nextPositions;
        setFruitPositions(nextPositions);
        if (caughtWord) {
          handleCatchPick(caughtWord);
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [
    open,
    phase,
    gameMode,
    currentRound,
    save.reduceMotion,
    isLow,
    eliminatedIds,
    handleCatchPick,
  ]);

  const poolHintText = useMemo(() => {
    const count =
      sourceMode === 'wrong'
        ? save?.wrongWords?.length || 0
        : save?.collectedWords?.length || 0;
    const minNeeded = gameMode === 'catch' ? 6 : isLow ? 3 : 6;
    if (count >= minNeeded) {
      return sourceMode === 'wrong'
        ? `目前有 ${count} 個待複習錯題，將優先抽出複習！`
        : `目前圖鑑共有 ${count} 個單字，將隨機抽出複習！`;
    }
    return `目前字數（${count} 字）較少，不足部分會自動從已解鎖章節安全補齊！`;
  }, [sourceMode, save?.wrongWords?.length, save?.collectedWords?.length, gameMode, isLow]);

  return (
    <StoryDialog open={open} onClose={onClose} title="單字複習小遊戲樂園" iconName="gamepad" maxWidth="920px">
      <div className="wordbook-summary">
        <span>
          <PixelIcon name="star" size={18} /> 目前模式：{isLow ? '1-2 年級啟蒙' : '3-6 年級進階'}
        </span>
        <span>
          <PixelIcon name="berry" size={18} /> 今日完整獎勵剩餘：{remainingHighRewards} / {DAILY_HIGH_REWARD_LIMIT} 場
        </span>
        <span>
          <PixelIcon name="trophy" size={18} /> 累計完成：{save?.stats?.minigamesPlayed || 0} 局
        </span>
      </div>

      {phase === 'lobby' && (
        <div className="minigame-lobby">
          <div className="pixel-subpanel minigame-source-box">
            <strong>選擇複習字庫來源：</strong>
            <div className="pixel-tabs">
              <button
                type="button"
                className={`pixel-btn pixel-btn-sm ${sourceMode === 'wrong' ? 'pixel-btn-primary' : ''}`}
                onClick={() => {
                  playSfx('tap');
                  setSourceMode('wrong');
                }}
              >
                <PixelIcon name="hint" size={18} />
                <span>復仇錯題模式 ({save?.wrongWords?.length || 0})</span>
              </button>
              <button
                type="button"
                className={`pixel-btn pixel-btn-sm ${sourceMode === 'collected' ? 'pixel-btn-secondary' : ''}`}
                onClick={() => {
                  playSfx('tap');
                  setSourceMode('collected');
                }}
              >
                <PixelIcon name="book" size={18} />
                <span>圖鑑溫習模式 ({save?.collectedWords?.length || 0})</span>
              </button>
            </div>
            <p className="hint-note">{poolHintText}</p>
          </div>

          <div className="minigame-mode-cards">
            <article className="pixel-subpanel minigame-mode-card">
              <div className="minigame-mode-head">
                <PixelIcon name="book" size={28} />
                <div>
                  <h2>像素單字翻牌配對</h2>
                  <p className="item-en">Word Flip Match</p>
                </div>
              </div>
              <p>
                翻開圖案卡聽英文發音，找出對應的單字卡！無時間壓力、答錯不扣血。
              </p>
              <p className="hint-note">
                {isLow ? '1-2 年級：3x2 共 6 張牌，附中文提示' : '3-6 年級：4x3 共 12 張牌，純英文拼字配對'}
              </p>
              <button
                type="button"
                className="pixel-btn pixel-btn-primary"
                onClick={startFlipGame}
              >
                <PixelIcon name="play" size={18} />
                <span>開始翻牌配對</span>
              </button>
            </article>

            <article className="pixel-subpanel minigame-mode-card">
              <div className="minigame-mode-head">
                <PixelIcon name="speaker" size={28} />
                <div>
                  <h2>聽音抓果實大作戰</h2>
                  <p className="item-en">Sound Catch Harvest</p>
                </div>
              </div>
              <p>
                仔細聽英文發音，控制小勇者移動或直接點擊接住正確的單字果實！共 {CATCH_ROUNDS} 題。
              </p>
              <p className="hint-note">
                {isLow ? '1-2 年級：3 顆慢速果實 + 中文提示' : '3-6 年級：4 顆果實 + 純聽力挑戰'}
              </p>
              <button
                type="button"
                className="pixel-btn pixel-btn-gold"
                onClick={startCatchGame}
              >
                <PixelIcon name="play" size={18} />
                <span>開始聽音抓果實</span>
              </button>
            </article>
          </div>
        </div>
      )}

      {phase === 'playing' && gameMode === 'flip' && (
        <div className="minigame-play-wrap">
          <div className="minigame-play-top">
            <span>
              配對進度：{matchedWordIds.length} / {flipDeck.length / 2} 組
            </span>
            <span>失誤次數：{flipMistakes}</span>
            <button
              type="button"
              className="pixel-btn pixel-btn-xs"
              onClick={() => {
                playSfx('tap');
                setPhase('lobby');
              }}
            >
              返回選單
            </button>
          </div>

          <div className="toast-banner pixel-subpanel" role="status">
            <PixelIcon name="speaker" size={18} />
            <span>{flipFeedback}</span>
          </div>

          <div className={`minigame-grid ${isLow ? 'is-low-grade' : ''}`}>
            {flipDeck.map((card) => {
              const isMatched = matchedWordIds.includes(card.wordId);
              const isFlipped = isMatched || flippedUids.includes(card.uid);
              return (
                <button
                  key={card.uid}
                  type="button"
                  className={`flip-card pixel-subpanel ${isFlipped ? 'is-flipped' : ''} ${
                    isMatched ? 'is-matched' : ''
                  }`}
                  onClick={() => handleFlipCard(card)}
                  aria-label={isFlipped ? `${card.word.word} ${card.word.zh}` : '未翻開的單字牌'}
                >
                  {!isFlipped ? (
                    <div className="flip-card-back">
                      <PixelIcon name="star" size={24} />
                      <span>翻開</span>
                    </div>
                  ) : card.kind === 'image' ? (
                    <div className="flip-card-front">
                      <PixelWordIcon wordId={card.wordId} size={44} alt={card.word.word} />
                      {(isLow || isMatched) && <small>{card.word.zh}</small>}
                    </div>
                  ) : (
                    <div className="flip-card-front">
                      <strong>{card.word.word}</strong>
                      <span className="syllable-pill">{card.word.syllables}</span>
                      {(isLow || isMatched) && <small>{card.word.zh}</small>}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {phase === 'playing' && gameMode === 'catch' && currentRound && (
        <div className="minigame-play-wrap">
          <div className="minigame-play-top">
            <span>
              第 {roundIdx + 1} / {catchRounds.length} 題（一次接對 {firstTryHits} 題）
            </span>
            <div className="pixel-tabs">
              <button
                type="button"
                className="pixel-btn pixel-btn-xs pixel-btn-secondary"
                onClick={() => speakEnglish(currentRound.target.word, { slow: false })}
              >
                <PixelIcon name="speaker" size={16} />
                <span>重聽發音</span>
              </button>
              <button
                type="button"
                className="pixel-btn pixel-btn-xs"
                onClick={() => speakEnglish(currentRound.target.word, { slow: true })}
              >
                <PixelIcon name="turtle" size={16} />
                <span>慢速</span>
              </button>
              <button
                type="button"
                className="pixel-btn pixel-btn-xs"
                onClick={() => {
                  clearAllTimers();
                  setPhase('lobby');
                }}
              >
                返回選單
              </button>
            </div>
          </div>

          <div className="toast-banner pixel-subpanel" role="status">
            <PixelIcon name="hint" size={18} />
            <span>
              {catchFeedback
                ? catchFeedback.text
                : isLow
                  ? `請聽發音並點擊或接住「${currentRound.target.zh}」的單字果實！`
                  : '仔細聽英文發音，移動勇者或直接點擊正確的單字果實！'}
            </span>
          </div>

          <div className={`catch-arena pixel-subpanel ${save.reduceMotion ? 'is-static' : ''}`}>
            {save.reduceMotion ? (
              <div className="catch-static-row">
                {currentRound.options.map((opt) => {
                  const eliminated = eliminatedIds.includes(opt.word.id);
                  return (
                    <button
                      key={opt.word.id}
                      type="button"
                      disabled={eliminated}
                      className={`catch-fruit-btn pixel-btn ${eliminated ? 'is-eliminated' : ''}`}
                      onClick={() => handleCatchPick(opt.word)}
                    >
                      {isLow && <PixelWordIcon wordId={opt.word.id} size={28} alt={opt.word.word} />}
                      <span>{opt.word.word}</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <>
                {currentRound.options.map((opt) => {
                  const pos = fruitPositions.find((p) => p.id === opt.word.id) || {
                    xPct: opt.xPct,
                    yPct: opt.yStart,
                  };
                  const eliminated = eliminatedIds.includes(opt.word.id);
                  return (
                    <button
                      key={opt.word.id}
                      type="button"
                      disabled={eliminated}
                      className={`catch-fruit-btn catch-fruit-floating pixel-btn ${
                        eliminated ? 'is-eliminated' : ''
                      }`}
                      style={{ left: `${pos.xPct}%`, top: `${pos.yPct}%` }}
                      onClick={() => handleCatchPick(opt.word)}
                    >
                      {isLow && <PixelWordIcon wordId={opt.word.id} size={24} alt={opt.word.word} />}
                      <span>{opt.word.word}</span>
                    </button>
                  );
                })}

                <div className="catch-hero-catcher" style={{ left: `${heroX}%` }}>
                  <HeroSpriteCanvas
                    equipped={save.equipped}
                    pose="happy"
                    scale={2}
                    paused={save.reduceMotion}
                  />
                </div>
              </>
            )}
          </div>

          {!save.reduceMotion && (
            <div className="walk-controls">
              <button
                type="button"
                className="pixel-btn pixel-btn-sm"
                onPointerDown={() => {
                  catchKeysRef.current.left = true;
                }}
                onPointerUp={() => {
                  catchKeysRef.current.left = false;
                }}
                onPointerLeave={() => {
                  catchKeysRef.current.left = false;
                }}
                onPointerCancel={() => {
                  catchKeysRef.current.left = false;
                }}
              >
                <PixelIcon name="arrowLeft" size={18} />
                <span>往左接</span>
              </button>
              <button
                type="button"
                className="pixel-btn pixel-btn-sm"
                onPointerDown={() => {
                  catchKeysRef.current.right = true;
                }}
                onPointerUp={() => {
                  catchKeysRef.current.right = false;
                }}
                onPointerLeave={() => {
                  catchKeysRef.current.right = false;
                }}
                onPointerCancel={() => {
                  catchKeysRef.current.right = false;
                }}
              >
                <span>往右接</span>
                <PixelIcon name="arrowRight" size={18} />
              </button>
            </div>
          )}
        </div>
      )}

      {phase === 'summary' && summaryInfo && (
        <div className="pixel-subpanel minigame-summary-card">
          <PixelIcon name="trophy" size={40} />
          <h2>{summaryInfo.label} 通關！</h2>
          <p>{summaryInfo.detail}</p>
          <div className="achievement-rewards">
            <span className="price-tag">
              <PixelIcon name="coin" size={16} /> +{summaryInfo.earnedGold} 金幣
            </span>
            {summaryInfo.earnedBerries > 0 && (
              <span className="price-tag">
                <PixelIcon name="berry" size={16} /> +{summaryInfo.earnedBerries} 顆果實
              </span>
            )}
            {summaryInfo.earnedPetXp > 0 && (
              <span className="status-tag status-equipped">
                <PixelIcon name="heart" size={16} /> 精靈 +{summaryInfo.earnedPetXp} XP
              </span>
            )}
            <span className="status-tag status-owned">
              <PixelIcon name="check" size={16} /> 已複習 {summaryInfo.reviewedCount} 個單字
            </span>
            <span className="status-tag status-owned">
              <PixelIcon name="star" size={16} /> 一次答對 {summaryInfo.firstTryCount} 個
            </span>
          </div>
          {summaryInfo.firstTryCount < summaryInfo.reviewedCount && (
            <p className="hint-note">中途答錯的單字會留在錯題本，下次再來挑戰！</p>
          )}
          {!summaryInfo.withinCap && (
            <p className="hint-note">
              今日已領滿 5 次高額果實獎勵，仍可繼續無限免費練習並消除錯題喔！
            </p>
          )}
          <div className="pixel-tabs">
            <button
              type="button"
              className="pixel-btn pixel-btn-primary"
              onClick={gameMode === 'flip' ? startFlipGame : startCatchGame}
            >
              <PixelIcon name="play" size={18} />
              <span>再玩一局</span>
            </button>
            <button
              type="button"
              className="pixel-btn pixel-btn-secondary"
              onClick={() => {
                playSfx('tap');
                setPhase('lobby');
              }}
            >
              <span>換另一款小遊戲</span>
            </button>
          </div>
        </div>
      )}
    </StoryDialog>
  );
}
