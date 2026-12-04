// Test-only switches set from the admin panel. They live in sessionStorage so
// they never leak into a save file and vanish when the tab is closed.

const KEY = 'wordia_quest_admin_cheats';

export const CHEAT_DEFS = [
  { id: 'oneHitKill', label: '一擊秒殺', desc: '戰鬥中答對一題就把怪物（含魔王）打到 0 HP' },
  { id: 'fullUltimate', label: '大絕能量全滿', desc: '每場戰鬥開始時彩虹終結技能量直接 3/3' },
];

export function getAdminCheats() {
  try {
    return JSON.parse(sessionStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
}

export function setAdminCheat(id, enabled) {
  const next = { ...getAdminCheats(), [id]: enabled };
  try {
    sessionStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Private mode: cheats simply stay off.
  }
  return next;
}

export function isAdminUrl() {
  try {
    return new URLSearchParams(window.location.search).get('admin') === '1';
  } catch {
    return false;
  }
}
