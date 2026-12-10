// 共通の入口。body の data-page を見て、そのページの画面を組み立てる。
// 物語の判定と保存は、js/game/ のモジュールで行う（PHP版の App\Story・App\Models に対応）。

import { loadContent } from './game/data.js';
import * as story from './game/story.js';
import { renderTop } from './game/pages/top.js';
import { renderDiary } from './game/pages/diary.js';
import { renderUnlockPage } from './game/pages/unlock.js';
import { renderSecret } from './game/pages/secret.js';
import { renderSave } from './game/pages/save.js';

const pages = {
    top: renderTop,
    diary: renderDiary,
    unlock: renderUnlockPage,
    secret: renderSecret,
    save: renderSave,
};

const name = document.body.dataset.page;
if (name && pages[name]) {
    loadContent()
        .then((content) => {
            story.init(content);
            pages[name](content);
        })
        .catch((error) => {
            console.error(error);
            const notice = document.createElement('p');
            notice.className = 'dev-notice';
            notice.setAttribute('role', 'alert');
            notice.textContent = 'ページを表示できませんでした：' + error.message;
            (document.querySelector('main') ?? document.body).prepend(notice);
        });
}
