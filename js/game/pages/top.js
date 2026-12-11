// TOP（index.html）：初回だけタイトルと導入を出す。第1章を解放する入力欄は、手がかりを見つけたあとに出す。

import { hasFlag, addFlag } from '../store.js';
import * as story from '../story.js';
import { h } from '../dom.js';
import { isUnlocked, hasClue, tryUnlock } from '../unlock.js';
import { badEndingDue, playBadEnding } from '../ending.js';

export function renderTop(content) {
    const stage = story.currentStage();
    document.body.className = `tone-${story.toneFor(stage)}`;

    const title = document.getElementById('title-screen');
    const opening = document.getElementById('opening');

    const showingOpening = !hasFlag('opening_seen');
    if (!showingOpening) {
        title?.remove();
        opening?.remove();
    } else {
        addFlag('opening_seen', true);
        fillOpening(content, opening);
        window.ArgIntro.start(opening, title);
    }

    renderUnlockSection(content);

    // 導入と同じ訪問では、バッドエンドを出さない（次の訪問で出る）
    if (!showingOpening && badEndingDue(content)) {
        playBadEnding(content);
    }
}

function fillOpening(content, opening) {
    opening.querySelector('.opening-speaker').textContent = content.intro.title;
    opening.querySelector('.opening-body').replaceChildren(
        ...content.intro.body.map((text) => h('p', { class: 'opening-page' }, text))
    );
}

function renderUnlockSection(content) {
    const section = document.getElementById('unlock-section');
    if (!section) {
        return;
    }
    section.replaceChildren();

    if (isUnlocked()) {
        section.append(h('section', { class: 'section', 'aria-label': '解放' },
            h('p', {}, h('a', { href: 'secret.html' }, '解放されたページを見る'))));
    } else if (hasClue()) {
        section.append(unlockForm(content));
    }
}

function unlockForm(content) {
    const error = h('p', { class: 'dev-notice', role: 'alert', hidden: true });
    const submit = h('button', { type: 'submit' }, '確認する');
    const input = h('input', { type: 'password', name: 'password', autocomplete: 'off', required: true, maxlength: 200 });
    const form = h('form', { class: 'dev-form' }, h('label', {}, 'パスワード', input), submit);

    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        submit.disabled = true;
        try {
            const result = await tryUnlock(content, input.value);
            if (result.ok) {
                location.href = 'secret.html';
                return;
            }
            error.textContent = result.message;
        } catch (err) {
            error.textContent = err.message;
        }
        error.hidden = false;
        submit.disabled = false;
    });

    return h('section', { class: 'section', 'aria-label': 'パスワード入力' }, error, form);
}
