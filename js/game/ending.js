// バッドエンド：関係値のどれかが閾値（relations.json の bad_ending.threshold）以下になったら、
// トップの背景（このホームページ）の上で、次の順に見せる。
//   1. 会話のテキスト（クリック or Enter / Space で次へ）
//   2. 会話が終わると、効果音と同時に中央の両手をゆっくり近づけて見せる
//   3. 目が出ると場面が切り替わって真っ暗になる。2秒後に部屋の画像を出す
//   4. 部屋の画像の上で、会話の続き
//   5. また画面が暗くなり、語りの文章を出す
//   6. 「BAD END」と文章の窓を出す（このとき効果音を止める）
// 閉じたら onClose を呼ぶ（呼び出し側がタイトルへ戻す）。
// 一度出したら、このブラウザでは二度と出さない（出し始めた時点で記録する）。
// PHP版の TopController・public/assets/js/ending.js に対応する。

import { hasFlag, addFlag } from './store.js';
import { relationValue } from './story.js';
import { h } from './dom.js';

const HANDS_MS = 8000; // 両手がゆっくり現れる
const EYES_START = HANDS_MS; // 目が出ると、場面が切り替わって真っ暗になる
const EYES_END = EYES_START + 1000; // 目を消す
const ROOM_AT = EYES_END + 2000; // 真っ暗な画面の2秒後に、部屋の画像を出す
const FADE_MS = 600; // 部屋の画像を出し入れする時間（CSS の transition と合わせる）
const WINDOW_DELAY = 800; // BAD END の文字のあと、文章の窓を出すまでの時間
const CHAR_MS = 45; // 会話の一文字ごとの時間
const SFX_VOLUME = 0.3; // 効果音の音量（0〜1）

export function badEndingDue(content) {
    if (hasFlag('ending_bad_seen')) {
        return false;
    }
    const threshold = content.relations.bad_ending?.threshold;
    if (!Number.isInteger(threshold)) {
        return false;
    }
    return Object.keys(content.relations.values).some((key) => relationValue(key) <= threshold);
}

const ease = (p) => p * p * (3 - 2 * p);
const clamp01 = (x) => Math.max(0, Math.min(1, x));

// 会話のテキストを一行ずつ出す。最後まで進んだら onDone を呼ぶ
function runDialogue(box, lines, onDone) {
    const text = box.querySelector('.ending-dialogue-text');
    const nextMark = box.querySelector('.ending-dialogue-next');
    let index = 0;
    let fullText = '';
    let shown = 0;
    let typing = false;
    let timer = null;

    function tick() {
        if (!typing) {
            return;
        }
        shown += 1;
        text.textContent = fullText.slice(0, shown);
        if (shown < fullText.length) {
            timer = setTimeout(tick, CHAR_MS);
        } else {
            typing = false;
            nextMark.hidden = false;
        }
    }

    function startLine() {
        fullText = lines[index];
        shown = 0;
        typing = true;
        nextMark.hidden = true;
        text.textContent = '';
        tick();
    }

    function finishLine() {
        clearTimeout(timer);
        typing = false;
        text.textContent = fullText;
        nextMark.hidden = false;
    }

    function finish() {
        clearTimeout(timer);
        box.hidden = true;
        box.removeEventListener('click', advance);
        document.removeEventListener('keydown', onKey);
        onDone();
    }

    function advance() {
        if (typing) {
            finishLine();
            return;
        }
        index += 1;
        if (index < lines.length) {
            startLine();
        } else {
            finish();
        }
    }

    function onKey(e) {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            advance();
        }
    }

    box.hidden = false;
    box.addEventListener('click', advance);
    document.addEventListener('keydown', onKey);
    startLine();
}

// 演出中にメニュー（PROFILE・WORKS など）を押されたときに出す、ゲーム内の偽のエラー窓（本物ではない）
function showFakeError(root) {
    if (root.querySelector('.fake-error')) {
        return;
    }
    const x = h('button', { class: 'fake-error-x', type: 'button', 'aria-label': '閉じる' }, '×');
    const ok = h('button', { class: 'fake-error-ok', type: 'button' }, 'OK');
    const box = h('div', { class: 'fake-error', role: 'alertdialog', 'aria-label': '無駄な足掻き' },
        h('div', { class: 'fake-error-title' }, h('span', {}, '無駄な足掻き'), x),
        h('div', { class: 'fake-error-body' }, h('p', {}, '受け入れてください。')),
        h('div', { class: 'fake-error-foot' }, ok)
    );
    x.addEventListener('click', () => box.remove());
    ok.addEventListener('click', () => box.remove());
    root.appendChild(box);
}

// 閉じるボタンを押したら、hidden にして onClose を呼ぶ（呼び出し側がタイトルへ戻す）
export function playBadEnding(content, onClose) {
    const root = document.getElementById('ending-bad');
    if (!root) {
        return;
    }
    const hands = root.querySelector('.ending-hands');
    const img = root.querySelector('.ending-hands-img');
    const eyes = root.querySelector('.ending-eyes');
    const dark = root.querySelector('.ending-dark');
    const room = root.querySelector('.ending-room');
    const title = root.querySelector('.ending-title');
    const windowEl = root.querySelector('.ending-window');
    const dialogue = root.querySelector('.ending-dialogue');
    const sfx = root.querySelector('.ending-sfx');

    title.textContent = content.ending_bad.label;
    root.querySelector('.ending-text').replaceChildren(
        ...content.ending_bad.body.map((text) => h('p', {}, text))
    );
    const lines = content.ending_bad.dialogue;
    const afterRoomLines = content.ending_bad.dialogue_after_room;
    const narrationLines = content.ending_bad.narration;

    addFlag('ending_bad_seen', true);
    root.hidden = false;

    // 演出中は、メニューやリンクを押しても画面は動かない。代わりに偽のエラー窓を出す
    // （root 自体は操作を通すので、会話・窓・閉じるボタンだけが押せる）
    const onBlockedClick = (e) => {
        if (root.contains(e.target) || !(e.target instanceof Element)) {
            return;
        }
        if (!e.target.closest('a, button, input, select, textarea, label, [role="button"], nav')) {
            return;
        }
        e.preventDefault();
        e.stopPropagation();
        showFakeError(root);
    };
    document.addEventListener('click', onBlockedClick, true);

    // 部屋の画像の上で、会話の続き
    const startRoom = () => {
        room.style.opacity = '1';
        runDialogue(dialogue, afterRoomLines, startNarration);
    };

    // また画面が暗くなり、語りの文章を出す
    const startNarration = () => {
        room.style.opacity = '0';
        setTimeout(() => runDialogue(dialogue, narrationLines, startEnd), FADE_MS);
    };

    // BAD END を出す。効果音はここで止める
    const startEnd = () => {
        if (sfx) {
            sfx.pause();
        }
        title.hidden = false;
        void title.offsetWidth; // 表示を一度確定させてから、ふわっと出す
        title.style.opacity = '1';
        setTimeout(() => {
            windowEl.hidden = false;
        }, WINDOW_DELAY);
    };

    // t は両手が現れ始めてからのミリ秒。目が出ると場面が切り替わり、真っ暗になる
    const show = (t) => {
        const cut = t >= EYES_START;
        if (cut && sfx) {
            sfx.pause(); // 両目が出たら効果音を止める
        }
        const handsP = ease(clamp01(t / HANDS_MS));
        hands.style.opacity = cut ? '0' : String(handsP);
        hands.style.transform = `translateY(${((1 - handsP) * 60).toFixed(1)}px)`;
        img.style.transform = `translate(-50%, -50%) scale(${(0.85 + 0.15 * handsP).toFixed(3)})`;
        eyes.style.opacity = t >= EYES_START && t < EYES_END ? '1' : '0';
        dark.style.opacity = cut ? '1' : '0';
    };

    // 会話が終わったら、効果音と同時に両手を出す。クリックの流れの中で鳴らすので、ブラウザに止められにくい
    const playHands = () => {
        sfx.currentTime = 0;
        sfx.volume = SFX_VOLUME;
        sfx.play().catch(() => {});
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            show(ROOM_AT);
            startRoom();
            return;
        }
        const start = performance.now();
        const step = (now) => {
            const t = now - start;
            if (t < ROOM_AT) {
                show(t);
                requestAnimationFrame(step);
            } else {
                show(ROOM_AT);
                startRoom();
            }
        };
        requestAnimationFrame(step);
    };

    runDialogue(dialogue, lines, playHands);

    root.querySelector('.ending-close').addEventListener('click', () => {
        // 効果音を止めて先頭に戻す（タイトルへ戻ったあとも鳴り続けないように）
        sfx.pause();
        sfx.currentTime = 0;
        room.style.opacity = '0';
        root.hidden = true;
        document.removeEventListener('click', onBlockedClick, true);
        onClose?.();
    }, { once: true });
}
