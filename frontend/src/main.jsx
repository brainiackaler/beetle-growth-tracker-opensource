import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './app-shell.css'
import './workspace.css'
import App from './App.jsx'
import { I18nProvider } from './i18n'

// Restrict this behavior to iOS/iPadOS; desktop trackpads and keyboard zoom are unchanged.
(() => {
  if (typeof navigator === 'undefined' || typeof document === 'undefined') return;
  if (!/iPhone|iPad|iPod/.test(navigator.userAgent)
      && !(navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return;
  document.documentElement.classList.add('ios-app-shell');
  const textEntry = 'input:not([type]),input:is([type=text i],[type=search i],[type=email i],'
    + '[type=url i],[type=tel i],[type=number i],[type=password i],[type=date i],'
    + '[type=datetime-local i],[type=month i],[type=time i],[type=week i]),'
    + 'textarea,select,[contenteditable]:not([contenteditable=false i])';
  const mark = 'data-ios-text-floor';
  // Read every size before writing any style-affecting attributes. In particular,
  // a redraw of SVG/map markers or a list of plain text cells needs no style reads.
  const applyFloor = fields => {
    const small = [];
    for (const el of fields) {
      if (!el.hasAttribute(mark) && parseFloat(getComputedStyle(el).fontSize) < 16) small.push(el);
    }
    for (const el of small) el.setAttribute(mark, '');
  };
  const start = () => {
    applyFloor(document.body.querySelectorAll(textEntry));
    new MutationObserver(records => {
      const fields = new Set();
      for (const rec of records) for (const el of rec.addedNodes) {
        if (!(el instanceof HTMLElement) || !el.isConnected) continue;
        if ((/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) || el.hasAttribute('contenteditable'))
            && el.matches(textEntry)) fields.add(el);
        if (el.firstElementChild) el.querySelectorAll(textEntry).forEach(field => fields.add(field));
      }
      applyFloor(fields);
    }).observe(document.body, { childList: true, subtree: true });
  };
  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start, { once: true });
  let pointerField = null, pointerTime = 0;
  const beforeEntry = event => {
    const field = event.target?.closest?.(textEntry);
    if (!field) return;
    // A tap normally fires both events; one preflight in that sequence is enough.
    if (event.type === 'focus' && pointerField === field && event.timeStamp - pointerTime < 400) {
      pointerField = null;
      return;
    }
    if (event.type === 'pointerdown') { pointerField = field; pointerTime = event.timeStamp; }
    if (field.hasAttribute(mark)) field.removeAttribute(mark); // account for changed theme/text size
    applyFloor([field]);
  };
  document.addEventListener('pointerdown', beforeEntry, { capture: true, passive: true });
  document.addEventListener('focus', beforeEntry, true);
  // 可视区因键盘缩小时保留当前输入框，双指缩放仍由浏览器接管。
  const viewport = window.visualViewport;
  if (viewport) {
    const fitKeyboard = () => {
      const field = document.activeElement;
      if (viewport.scale === 1 && field?.matches(textEntry) && innerHeight - viewport.height > 100) {
        document.documentElement.style.setProperty('--keyboard-height', viewport.height + 'px');
        field.scrollIntoView({ block: 'nearest' });
      } else {
        document.documentElement.style.removeProperty('--keyboard-height');
      }
    };
    viewport.addEventListener('resize', fitKeyboard);
    document.addEventListener('focusout', () => requestAnimationFrame(fitKeyboard));
  }
})();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <I18nProvider>
      <App />
    </I18nProvider>
  </StrictMode>,
)
