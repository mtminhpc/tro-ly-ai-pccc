// DOM giả tối thiểu (thêm insertBefore, remove, nextSibling cho bố trí HUD điện thoại) cho test node (không cần thư viện): đủ cho tin.js (createElement, appendChild,
// replaceWith, setAttribute, querySelector theo tên thẻ, .lớp hoặc #id) và hộp dialog
// (addEventListener, phat = phát sự kiện, showModal, close).

class PhanTu {
  constructor(the) {
    this.tagName = the.toUpperCase();
    this.children = [];
    this.parentNode = null;
    this.attrs = {};
    this.className = '';
    this.textContent = '';
    this.hidden = false;
    this.id = '';
    this.open = false;
    this.dataset = {};
  }
  // classList tối thiểu (contains, add, remove, toggle) dựa trên className
  get classList() {
    const ds = () => this.className.split(/\s+/).filter(Boolean);
    const ghi = (a) => { this.className = a.join(' '); };
    return {
      contains: (c) => ds().includes(c),
      add: (c) => { if (!ds().includes(c)) ghi([...ds(), c]); },
      remove: (c) => ghi(ds().filter((x) => x !== c)),
      toggle: (c, bat) => { const co = bat === undefined ? !ds().includes(c) : !!bat; if (co) { if (!ds().includes(c)) ghi([...ds(), c]); } else ghi(ds().filter((x) => x !== c)); return co; },
    };
  }
  appendChild(c) { if (c.parentNode) c.remove(); c.parentNode = this; this.children.push(c); return c; }
  insertBefore(c, truoc) {
    if (!truoc) return this.appendChild(c);
    if (c.parentNode) c.remove();
    c.parentNode = this;
    this.children.splice(this.children.indexOf(truoc), 0, c);
    return c;
  }
  remove() {
    const p = this.parentNode;
    if (!p) return;
    p.children.splice(p.children.indexOf(this), 1);
    this.parentNode = null;
  }
  get nextSibling() { const p = this.parentNode; return p ? p.children[p.children.indexOf(this) + 1] || null : null; }
  get firstChild() { return this.children[0] || null; }
  removeAttribute(k) { delete this.attrs[k]; }
  replaceChildren(...ds) { this.children = []; ds.forEach((c) => this.appendChild(c)); }
  replaceWith(moi) {
    const p = this.parentNode;
    const i = p.children.indexOf(this);
    p.children[i] = moi;
    moi.parentNode = p;
    this.parentNode = null;
  }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  focus() { globalThis.document.activeElement = this; }
  addEventListener(ten, f) { (this.nghe ||= {})[ten] = [...(this.nghe?.[ten] || []), f]; }
  phat(ten, ev = {}) {
    const e = { type: ten, target: this, preventDefault() { this.chan = true; }, ...ev };
    for (const f of this.nghe?.[ten] || []) f(e);
    return e;
  }
  showModal() { this.open = true; }
  close() { if (!this.open) return; this.open = false; this.phat('close'); }
  khop(chon) {
    if (chon.startsWith('#')) return this.id === chon.slice(1);
    if (chon.startsWith('.')) return this.className.split(/\s+/).includes(chon.slice(1));
    return this.tagName === chon.toUpperCase();
  }
  querySelectorAll(chon) {
    const kq = [];
    const di = (n) => n.children.forEach((c) => { if (c.khop(chon)) kq.push(c); di(c); });
    di(this);
    return kq;
  }
  querySelector(chon) { return this.querySelectorAll(chon)[0] || null; }
}

export function taoDomGia() {
  const document = { createElement: (t) => new PhanTu(t), activeElement: null };
  globalThis.document = document;
  return document;
}
