// セーブ（オートセーブ1枠・手動セーブ10枠）と、日記へのコメント。
// PHP版の App\Models\Save と DiaryComment に対応する。

import { getProgress, saveProgress, getComments, setComments, getSaves, setSaves } from './store.js';

export const AUTO = 'auto';
/** 手動セーブの枠数（この数字を変えるだけで枠が増減する） */
export const MANUAL_COUNT = 10;
export const COMMENT_MAX_LENGTH = 200;
export const COMMENT_MAX_PER_ENTRY = 20;

export const manualSlots = () => Array.from({ length: MANUAL_COUNT }, (_, i) => `manual${i + 1}`);
export const allSlots = () => [AUTO, ...manualSlots()];
export const isValidSlot = (slot) => allSlots().includes(slot);
export const isManualSlot = (slot) => manualSlots().includes(slot);

export function slotLabel(slot) {
    if (slot === AUTO) {
        return 'オートセーブ';
    }
    return `スロット${Number(slot.slice('manual'.length))}`;
}

export function formatDate(date) {
    const p = (n) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())} `
        + `${p(date.getHours())}:${p(date.getMinutes())}:${p(date.getSeconds())}`;
}

/** 全枠の一覧（未保存の枠は savedAt が null） */
export function listSlots() {
    const saves = getSaves();
    return allSlots().map((key) => ({
        key,
        label: slotLabel(key),
        savedAt: saves[key]?.saved_at ?? null,
        isAuto: key === AUTO,
    }));
}

/** 枠の中身。未保存なら null */
export function readSlot(slot) {
    if (!isValidSlot(slot)) {
        throw new Error('不正なセーブ枠です。');
    }
    return getSaves()[slot] ?? null;
}

function writeFromProgress(slot) {
    const progress = getProgress();
    const saves = getSaves();
    saves[slot] = {
        current_stage: progress.current_stage,
        flags: progress.flags,
        comments: getComments(),
        saved_at: formatDate(new Date()),
    };
    setSaves(saves);
}

export function saveManual(slot) {
    if (!isManualSlot(slot)) {
        throw new Error('手動セーブの枠ではありません。');
    }
    writeFromProgress(slot);
}

/** オートセーブ。重要なできごとの後に呼ぶ。失敗しても、本来の処理は止めない */
export function tryAutosave() {
    try {
        writeFromProgress(AUTO);
    } catch (error) {
        console.error('[autosave]', error);
    }
}

/**
 * セーブデータを読み込んで、その時点の進行状況に戻す。
 * 先に中身を取り出し、今の状態をオートセーブに退避してから、取り出した内容に置き換える。
 */
export function loadSlot(slot) {
    const snapshot = readSlot(slot);
    if (!snapshot) {
        throw new Error('この枠にはセーブデータがありません。');
    }
    writeFromProgress(AUTO);
    saveProgress(snapshot.current_stage, snapshot.flags);
    setComments(snapshot.comments);
}

// ---------- コメント ----------

export function commentsFor(diaryId) {
    return getComments().filter((c) => c.diary_id === diaryId);
}

export function addComment(diaryId, text) {
    const body = String(text).trim();

    if (body === '') {
        throw new Error('コメントを入力してください。');
    }
    if ([...body].length > COMMENT_MAX_LENGTH) {
        throw new Error(`コメントは${COMMENT_MAX_LENGTH}文字までです。`);
    }
    if (/[\x00-\x08\x0B-\x1F\x7F]/.test(body)) {
        throw new Error('使えない文字が含まれています。');
    }

    const comments = getComments();
    if (comments.filter((c) => c.diary_id === diaryId).length >= COMMENT_MAX_PER_ENTRY) {
        throw new Error(`この日記へのコメントは${COMMENT_MAX_PER_ENTRY}件までです。`);
    }

    comments.push({ diary_id: diaryId, body, created_at: formatDate(new Date()) });
    setComments(comments);
    tryAutosave(); // コメントは、物語のできごととして保存する
}
