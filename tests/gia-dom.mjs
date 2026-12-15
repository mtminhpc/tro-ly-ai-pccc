// DOM giả tối thiểu cho test node (không cần thư viện): đủ cho tin.js (createElement, appendChild,
// replaceWith, setAttribute, querySelector theo tên thẻ hoặc .lớp).

class PhanTu {
  constructor(the) {
    this.tagName = the.toUpperCase();
    this.children = [];
    this.parentNode = null;
    this.attrs = {};
    this.className = '';
    this.textContent = '';
    this.hidden = false;
  }
  appendChild(c) { c.parentNode = this; this.children.push(c); return c; }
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
  focus() { PhanTu.dangFocus = this; }
  khop(chon) {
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
  const document = { createElement: (t) => new PhanTu(t) };
  globalThis.document = document;
  return document;
}
