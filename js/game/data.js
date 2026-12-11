// 物語のデータ（data/ の JSON）を読み込み、書き間違いがないか確かめる。
// 一度読んだものは保存しておき、同じページの中で読み直さない。

const cache = new Map();

async function loadJson(path) {
    if (!cache.has(path)) {
        const response = await fetch(`data/${path}.json`);
        if (!response.ok) {
            throw new Error(`データを読み込めませんでした: ${path}`);
        }
        cache.set(path, response.json());
    }
    return cache.get(path);
}

export async function loadContent() {
    const [stages, triggers, decay, relations, intro, secret, unlock, endingBad, diary] = await Promise.all([
        loadJson('story/stages'),
        loadJson('story/triggers'),
        loadJson('story/decay'),
        loadJson('story/relations'),
        loadJson('story/intro'),
        loadJson('story/secret'),
        loadJson('story/unlock'),
        loadJson('story/ending_bad'),
        loadJson('diary'),
    ]);
    const content = { stages, triggers, decay, relations, intro, secret, unlock, ending_bad: endingBad, diary };
    validate(content);
    return content;
}

// 段階の一覧（stages.json）に無い段階IDが書かれていたら、画面で気づけるように例外にする
function validate(c) {
    const ids = c.stages.stages.map((s) => s.id);
    const indexOf = (id) => ids.indexOf(id);

    for (const rule of c.triggers.rules ?? []) {
        const from = indexOf(rule.from);
        const to = indexOf(rule.to);
        if (from < 0 || to < 0 || to <= from || typeof rule.flag !== 'string') {
            throw new Error('triggers.json の書き方が正しくありません: ' + JSON.stringify(rule));
        }
    }

    for (const [key, def] of Object.entries(c.relations.values ?? {})) {
        if (!Number.isInteger(def.min) || !Number.isInteger(def.max) || !Number.isInteger(def.start)
            || def.min > def.start || def.start > def.max) {
            throw new Error(`relations.json の定義が正しくありません: ${key}`);
        }
    }

    for (const entry of c.diary) {
        for (const key of ['show_from', 'hide_from']) {
            if (entry[key] !== undefined && indexOf(entry[key]) < 0) {
                throw new Error(`diary.json に、存在しない段階が書かれています: ${entry[key]}`);
            }
        }
        for (const stageId of Object.keys(entry.variants ?? {})) {
            if (indexOf(stageId) < 0) {
                throw new Error(`diary.json に、存在しない段階が書かれています: ${stageId}`);
            }
        }
    }
}
