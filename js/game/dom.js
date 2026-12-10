// 画面を組み立てる小さな関数。文字は textContent で入れるので、HTML として解釈されない（安全）。

export function h(tag, attrs = {}, ...children) {
    const el = document.createElement(tag);
    for (const [name, value] of Object.entries(attrs)) {
        if (value === undefined || value === null || value === false) {
            continue;
        }
        if (name === 'class') {
            el.className = value;
        } else if (name === 'style') {
            for (const [prop, val] of Object.entries(value)) {
                el.style.setProperty(prop, val);
            }
        } else {
            el.setAttribute(name, value === true ? '' : String(value));
        }
    }
    for (const child of children.flat()) {
        if (child === null || child === undefined || child === false) {
            continue;
        }
        el.append(child instanceof Node ? child : document.createTextNode(String(child)));
    }
    return el;
}

/** 押すと処理を行うボタン（フォームの中に入れて、見た目を揃える） */
export function actionButton(label, onClick) {
    const button = h('button', { type: 'button' }, label);
    button.addEventListener('click', onClick);
    return h('form', { class: 'save-form' }, button);
}
