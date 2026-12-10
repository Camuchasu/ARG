// SECRET（secret.html）：解放されていれば本文を出す。未解放なら、本文は読み込まずに「まだ見られません」を出す。

import { h } from '../dom.js';
import { isUnlocked } from '../unlock.js';

export function renderSecret(content) {
    const app = document.getElementById('app');
    const title = document.querySelector('.page-title');

    if (!isUnlocked()) {
        title.textContent = 'まだ見られません';
        app.replaceChildren(h('section', { class: 'section' },
            h('p', {}, 'このページは、まだ解放されていません。'),
            h('p', {}, h('a', { href: 'unlock.html' }, 'パスワードを入力する'))));
        return;
    }

    title.textContent = content.secret.title;
    app.replaceChildren(h('section', { class: 'section' },
        ...content.secret.body.map((text) => h('p', {}, text))));
}
