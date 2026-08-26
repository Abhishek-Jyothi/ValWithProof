/* Tiny DOM helper. Enough hyperscript to build the app without a framework.

     el('div.card.pad', {onclick: fn}, 'text', el('span', 'child'))

   Tag string supports #id and .class shorthand. Children may be nodes,
   strings, numbers, arrays, or null/false (skipped). Text is set via
   textContent, so nothing here can inject HTML. */

export function el(spec, ...rest) {
  const [, tag = 'div', id, classes] = /^([a-z0-9-]*)(#[\w-]+)?((?:\.[\w-]+)*)$/i.exec(spec) ?? [];
  const node = document.createElement(tag || 'div');
  if (id) node.id = id.slice(1);
  if (classes) node.className = classes.slice(1).split('.').join(' ');

  let children = rest;
  const first = rest[0];
  const isProps = first && typeof first === 'object' && !Array.isArray(first)
    && !(first instanceof Node);
  if (isProps) {
    children = rest.slice(1);
    for (const [k, v] of Object.entries(first)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'style' && typeof v === 'object') Object.assign(node.style, v);
      else if (k === 'dataset') Object.assign(node.dataset, v);
      else if (k.startsWith('on') && typeof v === 'function')
        node.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === 'class') node.className += (node.className ? ' ' : '') + v;
      else if (k === 'html') node.innerHTML = v;                 // trusted markup only
      else if (k in node && k !== 'list') node[k] = v;
      else node.setAttribute(k, v === true ? '' : v);
    }
  }
  append(node, children);
  return node;
}

function append(parent, children) {
  for (const c of children) {
    if (c === null || c === undefined || c === false || c === '') continue;
    if (Array.isArray(c)) append(parent, c);
    else parent.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

/* Namespaced element, for the SVG portraits. */
export function svg(tag, props = {}, ...children) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === null || v === undefined || v === false) continue;
    node.setAttribute(k, v);
  }
  for (const c of children.flat()) if (c) node.append(c);
  return node;
}

export const frag = (...children) => {
  const f = document.createDocumentFragment();
  append(f, children);
  return f;
};

export const clear = node => { while (node.firstChild) node.firstChild.remove(); return node; };

export const mount = (node, ...children) => { clear(node); append(node, children); return node; };

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
