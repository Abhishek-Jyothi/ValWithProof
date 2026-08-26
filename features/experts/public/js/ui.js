/* Toast + modal. Two singletons, no state library needed. */

import { el, mount, clear } from './dom.js';

let toastTimer;

export function toast(message) {
  const node = document.getElementById('toast');
  if (!node) return;
  node.textContent = message;
  node.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.classList.remove('show'), 2800);
}

export function openModal(content) {
  const root = document.getElementById('modal-root');
  const wrap = el('div.mwrap', {
    onclick: e => { if (e.target === wrap) closeModal(); }
  }, el('div.modal', content));
  mount(root, wrap);
  document.addEventListener('keydown', escClose);
  return wrap;
}

export function closeModal() {
  clear(document.getElementById('modal-root'));
  document.removeEventListener('keydown', escClose);
}

const escClose = e => { if (e.key === 'Escape') closeModal(); };
