import React, { useMemo, useState } from 'react';
import { ACHIEVEMENTS } from '../../data/achievements.js';
import { CHAPTERS, SENTENCES, WORDS } from '../../data/curriculum.js';
import { EXTRA_LOW_SENTENCES, ULTIMATE_SCRAMBLE_SENTENCES } from '../../data/curriculumExtra.js';
import { PETS, WARDROBE_ITEMS } from '../../data/itemsAndPets.js';
import { CHAPTER_STORIES, EPILOGUE_SCRIPT, PROLOGUE_SCRIPT } from '../../data/storyData.js';
import { speakEnglish } from '../../utils/audio.js';

function ChapterSelect({ value, onChange, allowAll = true }) {
  return (
    <select className="admin-select" value={value} onChange={(e) => onChange(e.target.value)}>
      {allowAll && <option value="all">全部章節</option>}
      {CHAPTERS.map((c) => (
        <option key={c.id} value={c.id}>
          Ch.{c.order} {c.name}
        </option>
      ))}
    </select>
  );
}

export function WordsTab() {
  const [chapterId, setChapterId] = useState('all');
  const [grade, setGrade] = useState('all');
  const words = WORDS.filter(
    (w) => (chapterId === 'all' || w.chapterId === chapterId) && (grade === 'all' || w.grade === grade)
  );
  const sentences = [...SENTENCES, ...EXTRA_LOW_SENTENCES];

  return (
    <div className="admin-stack">
      <div className="admin-card">
        <h3>數量統計</h3>
        <table className="admin-table">
          <thead>
            <tr>
              <th>章節</th>
              <th>單字</th>
              <th>低年級 / 高年級</th>
              <th>句型題</th>
              <th>分類</th>
            </tr>
          </thead>
          <tbody>
            {CHAPTERS.map((c) => {
              const cw = WORDS.filter((w) => w.chapterId === c.id);
              return (
                <tr key={c.id}>
                  <td>
                    Ch.{c.order} {c.name}
                  </td>
                  <td>{cw.length}</td>
                  <td>
                    {cw.filter((w) => w.grade === 'low').length} / {cw.filter((w) => w.grade === 'high').length}
                  </td>
                  <td>{sentences.filter((s) => s.chapterId === c.id).length}</td>
                  <td>{[...new Set(cw.map((w) => w.categoryZh))].join('、')}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="admin-meta">
          共 {WORDS.length} 字、{sentences.length} 題句型題、{ULTIMATE_SCRAMBLE_SENTENCES.length} 題大絕招造句。
        </p>
      </div>
      <div className="admin-card">
        <div className="admin-toolbar">
          <ChapterSelect value={chapterId} onChange={setChapterId} />
          <select className="admin-select" value={grade} onChange={(e) => setGrade(e.target.value)}>
            <option value="all">全部年級</option>
            <option value="low">低年級</option>
            <option value="high">高年級</option>
          </select>
          <span className="admin-meta">{words.length} 字</span>
        </div>
        <div className="admin-table-scroll">
          <table className="admin-table">
            <thead>
              <tr>
                <th>單字</th>
                <th>音節</th>
                <th>中文</th>
                <th>分類</th>
                <th>年級</th>
                <th>例句</th>
              </tr>
            </thead>
            <tbody>
              {words.map((w) => (
                <tr key={w.id}>
                  <td>
                    <button type="button" className="admin-link" onClick={() => speakEnglish(w.word)}>
                      {w.word}
                    </button>
                  </td>
                  <td>{w.syllables}</td>
                  <td>{w.zh}</td>
                  <td>{w.categoryZh}</td>
                  <td>{w.grade === 'low' ? '低' : '高'}</td>
                  <td>
                    {w.example}
                    <br />
                    <small>{w.exampleZh}</small>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// Story text marks teaching words as {{wordId}}; show them as 【word】.
const plain = (text) => text.replace(/\{\{(\w+)\}\}/g, (_, id) => `【${id}】`);

function Lines({ pages }) {
  return (
    <ol className="admin-lines">
      {pages.map((p, i) => (
        <li key={i}>
          <strong>{p.speakerName || '旁白'}</strong>
          {p.low && <p>低：{plain(p.low)}</p>}
          {p.high && <p>高：{plain(p.high)}</p>}
        </li>
      ))}
    </ol>
  );
}

export function StoryTab() {
  const [chapterId, setChapterId] = useState(CHAPTERS[0].id);
  const chapter = CHAPTERS.find((c) => c.id === chapterId);
  const story = CHAPTER_STORIES[chapterId] || {};
  const quips = Object.entries(story.monsterQuips || {});

  return (
    <div className="admin-stack">
      <div className="admin-toolbar">
        <ChapterSelect value={chapterId} onChange={setChapterId} allowAll={false} />
      </div>
      <div className="admin-grid-2">
        <div className="admin-card">
          <h3>章節開場</h3>
          <Lines pages={story.intro || []} />
          <h3>魔王戰前</h3>
          <Lines pages={story.bossPreBattle || []} />
          <h3>魔王淨化後</h3>
          <Lines pages={story.bossPostPurify || []} />
          {story.easterEgg && (
            <>
              <h3>彩蛋</h3>
              <Lines pages={[story.easterEgg]} />
            </>
          )}
        </div>
        <div className="admin-card">
          <h3>NPC：{chapter.npc?.name}</h3>
          <p className="admin-meta">低年級</p>
          <ul className="admin-lines">{(story.npcByGrade?.low || []).map((t) => <li key={t}>{plain(t)}</li>)}</ul>
          <p className="admin-meta">高年級</p>
          <ul className="admin-lines">{(story.npcByGrade?.high || []).map((t) => <li key={t}>{plain(t)}</li>)}</ul>
          <h3>NPC：魔王打倒後</h3>
          <ul className="admin-lines">
            {[...(story.npcPostBoss?.low || []), ...(story.npcPostBoss?.high || [])].map((t) => (
              <li key={t}>{plain(t)}</li>
            ))}
          </ul>
          <h3>怪物台詞</h3>
          <ul className="admin-lines">
            {quips.map(([id, q]) => (
              <li key={id}>
                <strong>{[...chapter.monsters, chapter.boss].find((m) => m.id === id)?.name || id}</strong>
                <p>低：{plain(q.low)}</p>
                <p>高：{plain(q.high)}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="admin-grid-2">
        <div className="admin-card">
          <h3>序章</h3>
          <Lines pages={PROLOGUE_SCRIPT} />
        </div>
        <div className="admin-card">
          <h3>終章：{EPILOGUE_SCRIPT.title}</h3>
          <Lines pages={EPILOGUE_SCRIPT.pages || []} />
        </div>
      </div>
    </div>
  );
}

function bonusText(bonus = {}) {
  return [bonus.maxHp && `生命 +${bonus.maxHp}`, bonus.atk && `攻擊 +${bonus.atk}`, bonus.goldBonus && `金幣 +${bonus.goldBonus}`]
    .filter(Boolean)
    .join('、') || '—';
}

export function GearPetsTab() {
  const achievementItems = new Map(
    ACHIEVEMENTS.filter((a) => a.reward?.itemId).map((a) => [a.reward.itemId, a.name])
  );
  return (
    <div className="admin-stack">
      <div className="admin-card">
        <h3>裝備（{WARDROBE_ITEMS.length} 件）</h3>
        <div className="admin-table-scroll">
          <table className="admin-table">
            <thead>
              <tr>
                <th>部位</th>
                <th>名稱</th>
                <th>價格</th>
                <th>加成</th>
                <th>取得方式</th>
              </tr>
            </thead>
            <tbody>
              {[...WARDROBE_ITEMS]
                .sort((a, b) => a.slot.localeCompare(b.slot) || a.price - b.price)
                .map((i) => (
                  <tr key={i.id}>
                    <td>{i.slot}</td>
                    <td>{i.name}</td>
                    <td>{i.price}</td>
                    <td>{bonusText(i.bonus)}</td>
                    <td>
                      {achievementItems.has(i.id)
                        ? `成就：${achievementItems.get(i.id)}`
                        : i.price > 0
                          ? '商店購買'
                          : '初始／免費'}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="admin-card">
        <h3>精靈（{PETS.length} 隻）</h3>
        <div className="admin-table-scroll">
          <table className="admin-table">
            <thead>
              <tr>
                <th>名稱</th>
                <th>章節</th>
                <th>蛋價</th>
                <th>支援技</th>
                <th>三階段</th>
              </tr>
            </thead>
            <tbody>
              {PETS.map((p) => (
                <tr key={p.id}>
                  <td>{p.name}</td>
                  <td>{CHAPTERS.find((c) => c.id === p.chapterId)?.name}</td>
                  <td>{p.eggPrice}</td>
                  <td>
                    <strong>{p.skillName}</strong>（{p.skillType}）
                    <br />
                    <small>{p.skillDesc}</small>
                  </td>
                  <td>{p.stages.join(' → ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function AssetsTab({ manifest }) {
  const groups = useMemo(() => {
    if (!manifest) return [];
    const collect = (node, out = []) => {
      if (typeof node === 'string' && node.endsWith('.png')) out.push(node);
      else if (node && typeof node === 'object') Object.values(node).forEach((v) => collect(v, out));
      return out;
    };
    return Object.entries(manifest)
      .filter(([, v]) => v && typeof v === 'object')
      .map(([key, value]) => {
        const hiBit = Object.entries(value).filter(([, v]) => v?.hiBit).map(([k]) => k);
        return { key, files: [...new Set(collect(value))], hiBit };
      })
      .filter((g) => g.files.length > 0);
  }, [manifest]);

  if (!manifest) return <p className="hint-note">載入圖檔清單中…</p>;
  const total = groups.reduce((s, g) => s + g.files.length, 0);
  return (
    <div className="admin-stack">
      <p className="hint-note">
        讀自 <code>public/assets/manifest.json</code>，共 {total} 個圖檔。Hi-Bit 章節：
        {Object.keys(manifest.hiBitChapters || {}).join('、') || '無'}。
      </p>
      {groups.map((g) => (
        <div className="admin-card" key={g.key}>
          <h3>
            {g.key}（{g.files.length}）
          </h3>
          {g.hiBit.length > 0 && <p className="admin-meta">Hi-Bit：{g.hiBit.join('、')}</p>}
          <div className="admin-asset-grid">
            {g.files.map((f) => (
              <figure key={f} className="admin-asset">
                <img src={f} alt="" loading="lazy" />
                <figcaption>{f.replace('/assets/', '')}</figcaption>
              </figure>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
