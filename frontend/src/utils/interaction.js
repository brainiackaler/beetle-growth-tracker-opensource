// 卡片中含分组文字和状态等块级内容，提供与按钮相同的键盘入口。
export const cardButton = {
    role: 'button',
    tabIndex: 0,
    onKeyDown(event) {
        if (event.target !== event.currentTarget || !['Enter', ' '].includes(event.key)) return;
        event.preventDefault();
        if (!event.repeat) event.currentTarget.click();
    },
};

export function topDialog() {
    return Array.from(document.querySelectorAll('dialog[open]')).at(-1) ?? null;
}
