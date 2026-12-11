// バッドエンド：関係値のどれかが閾値（relations.json の bad_ending.threshold）以下になったら、
// トップの背景（このホームページ）の上に、両手をゆっくり出す。
// 一度出したら、このブラウザでは二度と出さない（出し始めた時点で記録する）。
// PHP版の TopController・public/assets/js/ending.js に対応する。

import { hasFlag, addFlag } from './store.js';
import { relationValue } from './story.js';
import { h } from './dom.js';

const DURATION_MS = 9000;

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

export function playBadEnding(content) {
    const root = document.getElementById('ending-bad');
    if (!root) {
        return;
    }
    const hands = root.querySelector('.ending-hands');
    const windowEl = root.querySelector('.ending-window');
    root.querySelector('.ending-label').textContent = content.ending_bad.label;
    root.querySelector('.ending-text').replaceChildren(
        ...content.ending_bad.body.map((text) => h('p', {}, text))
    );

    addFlag('ending_bad_seen', true);
    root.hidden = false;

    const finish = () => {
        hands.style.opacity = '1';
        hands.style.transform = 'none';
        windowEl.hidden = false;
    };

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        finish();
    } else {
        const start = performance.now();
        const step = (now) => {
            const p = Math.min(1, (now - start) / DURATION_MS);
            const eased = p * p * (3 - 2 * p); // 最初はゆっくり、後半で見えるように
            hands.style.opacity = String(eased);
            hands.style.transform = `translateY(${((1 - eased) * 60).toFixed(1)}px)`;
            if (p < 1) {
                requestAnimationFrame(step);
            } else {
                finish();
            }
        };
        requestAnimationFrame(step);
    }

    root.querySelector('.ending-close').addEventListener('click', () => {
        root.hidden = true;
    });
}
