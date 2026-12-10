// SAVE DATA（save.html）：オートセーブ1枠・手動セーブ10枠。上書きとロードの前には確認を挟む。

import { h, actionButton } from '../dom.js';
import { listSlots, readSlot, saveManual, loadSlot, isManualSlot } from '../saves.js';

let notice = null; // 直前の操作の結果（一度だけ表示する）

export function renderSave() {
    render(null);
}

function render(confirm) {
    const app = document.getElementById('app');
    const shown = notice;
    notice = null;

    const slots = listSlots();
    const [auto, ...manual] = slots;

    app.replaceChildren(
        shown ? h('p', { class: 'dev-notice' + (shown.ok ? '' : ' save-error'), role: 'status' }, shown.text) : null,
        confirm ? confirmPanel(confirm) : h('div', {},
            autoPanel(auto),
            manualPanel(manual))
    );
}

function autoPanel(auto) {
    return h('section', { class: 'section', 'aria-labelledby': 'save-auto-title' },
        h('h2', { class: 'section-title', id: 'save-auto-title' }, 'オートセーブ'),
        h('p', { class: 'save-note' }, '重要なできごとのとき、自動で1枠に上書きされます。'),
        h('div', { class: 'save-grid' }, slotCard(auto, true)));
}

function manualPanel(manual) {
    return h('section', { class: 'section', 'aria-labelledby': 'save-manual-title' },
        h('h2', { class: 'section-title', id: 'save-manual-title' }, '手動セーブ'),
        h('p', { class: 'save-note' }, '好きなタイミングで保存できます。保存済みの枠に保存すると、前の内容は消えます。'),
        h('div', { class: 'save-grid' }, ...manual.map((slot) => slotCard(slot, false))));
}

function slotCard(slot, isAuto) {
    const date = slot.savedAt
        ? h('p', { class: 'save-date' }, '保存日時：', h('time', {}, slot.savedAt))
        : h('p', { class: 'save-date' }, isAuto ? 'まだ保存されていません' : '空き');

    const actions = [];
    if (!isAuto) {
        actions.push(actionButton(slot.savedAt ? '上書き保存' : '保存', () => onSave(slot)));
    }
    if (slot.savedAt) {
        actions.push(actionButton('ロード', () => render({ action: 'load', slot: slot.key })));
    }

    return h('article', { class: 'save-slot' },
        h('h3', { class: 'save-slot-title' }, slot.label),
        date,
        h('div', { class: 'save-actions' }, ...actions));
}

// 空きの枠は、そのまま保存する。保存済みの枠は、確認画面を挟む
function onSave(slot) {
    if (slot.savedAt) {
        render({ action: 'save', slot: slot.key });
        return;
    }
    perform('save', slot.key);
}

function confirmPanel({ action, slot }) {
    const isLoad = action === 'load';
    const existing = readSlot(slot);
    const label = listSlots().find((s) => s.key === slot)?.label ?? slot;

    const children = [h('h2', { class: 'section-title' }, isLoad ? 'ロードの確認' : '上書き保存の確認')];
    if (isLoad) {
        children.push(h('p', {}, `${label}の時点の進行状況に戻します。`));
        children.push(h('p', {}, 'いまの進行状況は、オートセーブに退避してから戻ります。'));
    } else {
        children.push(h('p', {}, `${label}に、いまの進行状況を保存します。`));
        if (existing) {
            children.push(h('p', {}, `以前の保存内容（${existing.saved_at}）は消えます。`));
        }
    }

    children.push(h('div', { class: 'save-actions' },
        actionButton(isLoad ? 'ロードする' : '上書き保存する', () => perform(action, slot)),
        actionButton('やめる', () => render(null))));

    return h('section', { class: 'section' }, ...children);
}

function perform(action, slot) {
    try {
        if (action === 'load') {
            loadSlot(slot);
            notice = { ok: true, text: 'セーブデータを読み込みました。' };
        } else {
            if (!isManualSlot(slot)) {
                throw new Error('手動セーブの枠ではありません。');
            }
            saveManual(slot);
            notice = { ok: true, text: 'セーブしました。' };
        }
    } catch (error) {
        notice = { ok: false, text: error.message };
    }
    render(null);
}
