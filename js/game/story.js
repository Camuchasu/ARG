// 物語の仕組み：段階の自動進行、日記の腐敗と差し替え、関係値。
// PHP版の App\Story（Decay・DiaryStory・StageRules・Relations）に対応する。
// 段階と関係値の判定は、このブラウザの保存（store.js）の値だけで行う。

import { getProgress, saveProgress } from './store.js';
import { tryAutosave } from './saves.js';

const MAX_STEPS = 10; // 1回のできごとで進める段階の上限（無限ループ防止）
const MAX_LEVEL = 4;

let content = null;

export function init(loaded) {
    content = loaded;
}

const stageIds = () => content.stages.stages.map((s) => s.id);
const stageIndex = (id) => stageIds().indexOf(id);
const clampLevel = (n) => Math.max(0, Math.min(MAX_LEVEL, Number(n) || 0));

export function currentStage() {
    return getProgress().current_stage;
}

/** 段階に対応するサイト全体の雰囲気（0〜4） */
export function toneFor(stage) {
    return clampLevel(content.decay.tone?.[stage]);
}

/** 日記（ID）の、段階に対応する腐敗レベル（0〜4）。設定のない日記は 0 */
export function levelFor(entryId, stage) {
    return clampLevel(content.decay.entries?.[entryId]?.[stage]);
}

/** 今の段階で見せる日記だけを返す（title・body は差し替え後のもの） */
export function visibleEntries(stage) {
    const current = stageIndex(stage);
    const visible = [];
    for (const entry of content.diary) {
        if (entry.show_from !== undefined && current < stageIndex(entry.show_from)) {
            continue;
        }
        if (entry.hide_from !== undefined && current >= stageIndex(entry.hide_from)) {
            continue;
        }
        visible.push(applyVariant(entry, current));
    }
    return visible;
}

function applyVariant(entry, current) {
    let best = null;
    let bestIndex = -1;
    for (const [stageId, variant] of Object.entries(entry.variants ?? {})) {
        const index = stageIndex(stageId);
        if (index <= current && index > bestIndex) {
            best = variant;
            bestIndex = index;
        }
    }

    const out = { ...entry };
    if (best) {
        out.title = best.title ?? out.title;
        out.body = best.body ?? out.body;
    }
    delete out.variants;
    delete out.show_from;
    delete out.hide_from;
    return out;
}

/** 条件（フラグ）を満たすあいだ、段階を一段ずつ進める。進んだら保存し、オートセーブする */
export function advanceStage() {
    const progress = getProgress();
    let stage = progress.current_stage;
    const flags = progress.flags;

    let moved = false;
    for (let i = 0; i < MAX_STEPS; i++) {
        const rule = content.triggers.rules.find((r) => r.from === stage && flags[r.flag] === true);
        if (!rule) {
            break;
        }
        stage = rule.to;
        moved = true;
    }

    if (moved) {
        saveProgress(stage, flags);
        tryAutosave();
    }
    return moved;
}

// ---------- 関係値（元の主人公・モニターの主人公） ----------

function relationDef(key) {
    const def = Object.prototype.hasOwnProperty.call(content.relations.values, key)
        ? content.relations.values[key]
        : null;
    if (!def) {
        throw new Error('存在しない関係値です: ' + key);
    }
    return def;
}

const relationFlag = (key) => 'relation_' + key;

export function relationValue(key) {
    const def = relationDef(key);
    const value = getProgress().flags[relationFlag(key)];
    return Number.isInteger(value) ? value : def.start;
}

/** 関係値を増減する（範囲内に収める）。変わったらオートセーブする。新しい値を返す */
export function changeRelation(key, delta) {
    if (!Number.isInteger(delta)) {
        throw new Error('増減は整数で指定してください。');
    }
    const def = relationDef(key);
    const progress = getProgress();
    const flag = relationFlag(key);
    const before = Number.isInteger(progress.flags[flag]) ? progress.flags[flag] : def.start;
    const after = Math.max(def.min, Math.min(def.max, before + delta));

    progress.flags[flag] = after;
    saveProgress(progress.current_stage, progress.flags);
    if (after !== before) {
        tryAutosave();
    }
    return after;
}
