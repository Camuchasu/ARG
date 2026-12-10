// 合言葉の照合と、第1章の解放。
// 注意：この版は公開されたファイルだけで判定するため、PHP版（サーバーで判定し、試行回数も制限する）より弱い。
// ソースを読めばハッシュは見える。合言葉は、推測されにくいものにすること。

import { addFlag, hasFlag, getProgress } from './store.js';
import { tryAutosave } from './saves.js';
import { advanceStage } from './story.js';

const ATTEMPT_KEY = 'arg.unlock.attempts';
const MAX_ATTEMPTS = 5;
const WINDOW_MS = 10 * 60 * 1000; // 10分

export const isUnlocked = () => hasFlag('secret_unlocked');
export const hasClue = () => hasFlag('clue_1_found');

function recentFailures() {
    const now = Date.now();
    try {
        const list = JSON.parse(sessionStorage.getItem(ATTEMPT_KEY) ?? '[]');
        return Array.isArray(list) ? list.filter((t) => Number.isFinite(t) && now - t < WINDOW_MS) : [];
    } catch (error) {
        return [];
    }
}

function recordFailure() {
    const list = recentFailures();
    list.push(Date.now());
    sessionStorage.setItem(ATTEMPT_KEY, JSON.stringify(list));
}

async function digestHex(text) {
    if (!crypto?.subtle) {
        throw new Error('このブラウザでは合言葉を確認できません（https で開いてください）。');
    }
    const buffer = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * 合言葉を試す。成功したら解放し、段階を進め、オートセーブする。
 * 戻り値：{ ok: boolean, message?: string }
 */
export async function tryUnlock(content, password) {
    const config = content.unlock;
    if (!config?.hash) {
        return { ok: false, message: 'この版では、まだ合言葉が設定されていません。' };
    }

    if (recentFailures().length >= MAX_ATTEMPTS) {
        return { ok: false, message: 'しばらく時間をおいてから、もう一度お試しください。' };
    }

    const input = String(password).slice(0, 200);
    const hex = await digestHex(config.salt + input);
    if (hex !== config.hash) {
        recordFailure();
        return { ok: false, message: 'パスワードが違います。' };
    }

    sessionStorage.removeItem(ATTEMPT_KEY);
    addFlag('secret_unlocked', true);
    tryAutosave(); // 解放のできごと
    advanceStage();
    return { ok: true, stage: getProgress().current_stage };
}
