// DIARY（diary.html）：日記の一覧。第1章の手がかりは日記の中にあるため、開くと「手がかりを見つけた」を記録する。

import { hasFlag, addFlag } from '../store.js';
import * as story from '../story.js';
import { h } from '../dom.js';
import {
    tryAutosave, commentsFor, addComment, COMMENT_MAX_LENGTH, COMMENT_MAX_PER_ENTRY,
} from '../saves.js';

const DRIPS = [
    ['6%', '46px', '.33s'],
    ['19%', '92px', '1.2s'],
    ['37%', '60px', '2.1s'],
    ['58%', '130px', '.6s'],
    ['73%', '75px', '3.1s'],
    ['90%', '40px', '1.6s'],
];

export function renderDiary() {
    if (!hasFlag('clue_1_found')) {
        addFlag('clue_1_found', true);
        tryAutosave();
        story.advanceStage();
    }

    renderList();
    window.ArgDecaySound?.init();
}

function renderList() {
    const stage = story.currentStage();
    document.body.className = `tone-${story.toneFor(stage)}`;

    // 日付の新しい順（YYYY-MM-DD の文字列比較で足りる）
    const entries = story.visibleEntries(stage).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
    document.getElementById('diary-list').replaceChildren(
        ...entries.map((entry) => renderEntry(entry, story.levelFor(entry.id ?? '', stage)))
    );
}

function renderEntry(entry, level) {
    const children = [];
    if (level === 4) {
        children.push(inkDrips());
    }
    children.push(h('time', { class: 'diary-date', datetime: entry.date }, entry.date));
    children.push(h('h2', { class: 'diary-title' }, entry.title));
    for (const paragraph of entry.body) {
        children.push(h('p', {}, paragraph));
    }
    if (entry.id) {
        children.push(commentsSection(entry.id, level));
    }
    return h('article', {
        class: `diary-entry decay-${level}`,
        id: entry.id ? `entry-${entry.id}` : null,
    }, ...children);
}

function inkDrips() {
    return h('span', { class: 'ink-drips', 'aria-hidden': 'true' },
        ...DRIPS.map(([x, len, delay]) => h('span', {
            class: 'ink-drip',
            style: { '--x': x, '--len': len, '--delay': delay },
        })));
}

function commentsSection(diaryId, level) {
    const mine = commentsFor(diaryId);
    const children = [];

    if (mine.length > 0) {
        children.push(h('ul', { class: 'comment-list' },
            ...mine.map((c) => h('li', {}, h('p', {}, c.body), h('time', { class: 'comment-date' }, c.created_at)))));
    }

    if (level > 0) {
        children.push(h('p', { class: 'comment-note' }, 'この日記は腐敗しているため、コメントできません。'));
    } else if (mine.length < COMMENT_MAX_PER_ENTRY) {
        children.push(commentForm(diaryId));
    } else {
        children.push(h('p', { class: 'comment-note' }, 'この日記へのコメントは上限に達しています。'));
    }

    return h('section', { class: 'diary-comments', 'aria-label': 'コメント', 'data-entry': diaryId }, ...children);
}

function commentForm(diaryId) {
    const input = h('input', { type: 'text', name: 'body', maxlength: COMMENT_MAX_LENGTH, required: true });
    const form = h('form', { class: 'comment-form' },
        h('label', {}, 'コメント', input),
        h('button', { type: 'submit' }, 'コメントする'));

    form.addEventListener('submit', (event) => {
        event.preventDefault();
        const notice = document.getElementById('diary-notice');
        try {
            addComment(diaryId, input.value);
            notice.textContent = 'コメントを残しました。';
        } catch (error) {
            notice.textContent = error.message;
        }
        notice.hidden = false;

        // 日記の全体は描き直さない（腐敗の演出が途中で戻らないように、コメントの欄だけ描き直す）
        document.querySelector(`[data-entry="${diaryId}"]`)?.replaceWith(commentsSection(diaryId, 0));
        notice.scrollIntoView({ block: 'nearest' });
    });

    return form;
}
