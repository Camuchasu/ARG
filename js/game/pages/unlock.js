// UNLOCK（unlock.html）：合言葉の入力。解放済みなら SECRET へ移動する。

import { isUnlocked, tryUnlock } from '../unlock.js';

export function renderUnlockPage(content) {
    if (isUnlocked()) {
        location.replace('secret.html');
        return;
    }

    const form = document.getElementById('unlock-form');
    const error = document.getElementById('unlock-error');
    const submit = form.querySelector('button[type="submit"]');

    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        submit.disabled = true;
        try {
            const result = await tryUnlock(content, form.elements.password.value);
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
}
