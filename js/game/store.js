// 進行状況・コメント・セーブデータの保存先（このブラウザの localStorage）。
// PHP版の progress・diary_comments・save_slots にあたる。ほかのサイトとは混ざらない（同じ場所からのみ見える）。

const PROGRESS_KEY = 'arg.progress.v1';
const COMMENTS_KEY = 'arg.comments.v1';
const SAVES_KEY = 'arg.saves.v1';

function readJson(key, fallback) {
    try {
        const raw = localStorage.getItem(key);
        return raw === null ? fallback : JSON.parse(raw);
    } catch (error) {
        console.error(`[storage] ${key} を読み込めませんでした`, error);
        return fallback;
    }
}

function writeJson(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
        throw new Error('ブラウザの保存領域に書き込めませんでした。');
    }
}

// ---------- 進行状況（段階とフラグ） ----------

export function getProgress() {
    const saved = readJson(PROGRESS_KEY, null);
    if (saved && typeof saved.current_stage === 'string' && saved.flags && typeof saved.flags === 'object') {
        return saved;
    }
    return { current_stage: 'start', flags: {} };
}

export function saveProgress(stage, flags) {
    writeJson(PROGRESS_KEY, { current_stage: stage, flags });
}

export function hasFlag(name) {
    return getProgress().flags[name] === true;
}

export function addFlag(name, value = true) {
    const progress = getProgress();
    progress.flags[name] = value;
    saveProgress(progress.current_stage, progress.flags);
}

// ---------- 日記へのコメント ----------

export function getComments() {
    const list = readJson(COMMENTS_KEY, []);
    return Array.isArray(list) ? list : [];
}

export function setComments(list) {
    writeJson(COMMENTS_KEY, list);
}

// ---------- セーブデータ（枠ごと） ----------

export function getSaves() {
    const saves = readJson(SAVES_KEY, {});
    return saves && typeof saves === 'object' ? saves : {};
}

export function setSaves(saves) {
    writeJson(SAVES_KEY, saves);
}
