// Chạy trang.js thật trên DOM giả: chế độ AI chỉ bật khi đủ địa chỉ, khoá, giấy mời. Không gọi mạng.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const MA = 'ABCDEFGH'.repeat(3);
const DC = 'https://phuc-vu.example';
const AC = '<img src=x onerror=alert(1)>';

function nut() {
  const con = new Map();
  const nghe = {};
  const lop = new Set();
  return {
    value: '', textContent: '', innerHTML: '', hidden: false, disabled: false, open: false, scrollHeight: 0, firstChild: null,
    style: {}, dataset: {},
    classList: {
      contains: (c) => lop.has(c), add: (c) => lop.add(c), remove: (c) => lop.delete(c),
      toggle: (c, b = !lop.has(c)) => { if (b) lop.add(c); else lop.delete(c); return b; },
    },
    querySelector(s) { if (!con.has(s)) con.set(s, nut()); return con.get(s); },
    querySelectorAll: () => [],
    addEventListener(t, f) { (nghe[t] ||= []).push(f); },
    removeEventListener() {},
    phat(t, e = {}) { for (const f of nghe[t] || []) f({ preventDefault() {}, ...e }); },
    setAttribute() {}, getAttribute: () => null, removeAttribute() {},
    focus() {}, select() {}, remove() {}, appendChild() {}, scrollIntoView() {},
    getBoundingClientRect: () => ({ top: 100, bottom: 200 }),
    showModal() { this.open = true; }, close() { this.open = false; },
    closest: () => null,
  };
}

async function cho(dk, ten) {
  for (let i = 0; i < 400; i++) { if (dk()) return; await new Promise((r) => setTimeout(r, 5)); }
  assert.fail(`chờ mãi: ${ten}`);
}

let lanNap = 0;
async function dungTrang({ tt = { dia_chi_ai: DC, khoa_turnstile: 'khoa-mau' }, hash = `#moi=${MA}`, chanLuu = false, tsHong = false, traLoi = [] } = {}) {
  const goc = nut();
  const kho = new Map();
  const nem = () => { throw new Error('bị chặn'); };
  const localStorage = chanLuu
    ? { getItem: nem, setItem: nem, removeItem: nem }
    : { getItem: (k) => kho.get(k) ?? null, setItem: (k, v) => kho.set(k, v), removeItem: (k) => kho.delete(k) };
  const gui = [];
  const nap = [];
  const buoc = [nut(), nut(), nut()];
  const dia = { pathname: '/thu/', search: '', hash, get href() { return `https://trang.example/thu/${this.hash}`; }, reload() {} };
  globalThis.location = dia;
  globalThis.history = { replaceState: (a, b, u) => { dia.hash = u.includes('#') ? u.slice(u.indexOf('#')) : ''; } };
  const ngheCua = nut();
  globalThis.window = { localStorage, innerWidth: 1200, innerHeight: 800, addEventListener: ngheCua.addEventListener, removeEventListener() {} };
  globalThis.document = {
    querySelector: (s) => goc.querySelector(s),
    querySelectorAll: (s) => (s === '#cho .steps li' ? buoc : []),
    getElementById: (id) => goc.querySelector('#' + id),
    createElement: nut,
    addEventListener: goc.addEventListener, removeEventListener() {},
    body: nut(),
    head: { appendChild: (s) => { nap.push(s.src); queueMicrotask(() => (tsHong ? s.onerror() : s.onload())); } },
  };
  globalThis.turnstile = { render: (o, c) => { queueMicrotask(() => c.callback('ts-mau')); return 'w'; }, remove() {} };
  globalThis.fetch = async (u, o) => {
    if (o?.method === 'POST') {
      gui.push([u, JSON.parse(o.body)]);
      if (u.endsWith('/gop-y')) return new Response('{"ok":true}');
      const r = traLoi.length > 1 ? traLoi.shift() : traLoi[0];
      return new Response(`{"buoc":"tim"}\n{"buoc":"soan"}\n{"buoc":"soat"}\n${JSON.stringify(r)}\n`);
    }
    return new Response(JSON.stringify(u.includes('trang-thai') ? tt : { cau: [] }));
  };
  await import(`../thu/js/trang.js?n=${++lanNap}`);
  const $ = (s) => goc.querySelector(s);
  await cho(() => $('#faq-sub').innerHTML, 'tải dữ liệu');
  const hop = $('#dlcn');
  const t = {
    $, gui, nap, buoc, kho, dia, hop,
    async hoi(cau) {
      $('#cau-hoi').value = cau;
      $('#o-hoi').phat('submit');
    },
    async dongY() {
      await cho(() => hop.open, 'mở hộp dữ liệu');
      hop.querySelector('#dlcn-hieu').phat('click');
    },
    bam(act) {
      const b = Object.assign(nut(), { dataset: { act } });
      goc.phat('click', { target: { closest: (s) => (s === '[data-act]' ? b : null) } });
      return b;
    },
    xong: () => cho(() => $('#ket-qua').innerHTML && !$('#gui').disabled, 'có kết quả'),
  };
  return t;
}

const TRA_LOI = {
  loai: 'tra-loi', noi_dung: AC, luu_y: AC, ma_cau: AC, con_lai: 2,
  can_cu: [{ so_hieu: AC, ten: AC, vi_tri: AC, trich: AC }],
  tham_khao: [{ nguon: AC, ten: AC, ngay: AC, link: `https://x.example/"${AC}` }, { nguon: 'n', ten: 't', ngay: '2026-01-02', link: 'javascript:alert(1)' }],
};

test('trang-thai.json để null: trang không gọi AI, không nạp Turnstile, không đụng giấy mời', async () => {
  const t = await dungTrang({ tt: { dia_chi_ai: null, khoa_turnstile: null } });
  await t.hoi('Câu hỏi thử');
  await t.dongY();
  await cho(() => t.$('#gui').disabled, 'bắt đầu trả lời minh hoạ');
  await new Promise((r) => setTimeout(r, 50));
  assert.deepEqual([t.gui.length, t.nap.length, t.kho.has('giay_moi'), t.dia.hash], [0, 0, false, `#moi=${MA}`]);
});

test('Turnstile không tải được: câu hỏi trở lại ô, có câu báo, nút bấm được', async () => {
  const t = await dungTrang({ tsHong: true });
  await t.hoi('Câu hỏi thử');
  assert.equal(t.nap.length, 0, 'chưa đồng ý thì chưa nạp Turnstile');
  await t.dongY();
  await t.xong();
  assert.equal(t.$('#cau-hoi').value, 'Câu hỏi thử');
  assert.match(t.$('#ket-qua').innerHTML, /Chưa xác minh được trình duyệt/);
  assert.equal(t.$('#gui').disabled, false);
  assert.equal(t.$('#cho').hidden, true);
  assert.equal(t.gui.length, 0);
});

test('lưu trữ bị chặn: vẫn hỏi trọn một câu; chữ từ máy không thành thẻ; góp ý gửi đi', async () => {
  const t = await dungTrang({ chanLuu: true, traLoi: [TRA_LOI] });
  assert.equal(t.dia.hash, '', 'mã mời đã xoá khỏi địa chỉ');
  await t.hoi('Câu hỏi thử');
  await t.dongY();
  await t.xong();
  const h = t.$('#ket-qua').innerHTML;
  assert.ok(!h.includes('<img'), h);
  assert.ok(h.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(!h.includes('Câu mẫu gần nhất'));
  assert.ok(!h.includes('href="javascript:'));
  assert.match(h, /Còn 2 câu hôm nay/);
  assert.match(h, /Hướng dẫn để tham khảo, không phải căn cứ pháp lý/);
  assert.deepEqual(t.buoc.map((b) => b.className), ['done', 'done', 'now']);
  assert.equal(t.gui.length, 1);
  assert.equal(t.gui[0][1].dong_y.ban, 'DLCN-v4');
  assert.ok(Date.parse(t.gui[0][1].dong_y.luc));
  assert.equal(t.gui[0][1].ma, MA);

  t.bam('huu-ich');
  await cho(() => t.$('#ket-qua').querySelector('.c-msg').textContent, 'góp ý');
  assert.equal(t.$('#ket-qua').querySelector('.c-msg').textContent, 'Cảm ơn. Góp ý đã được ghi nhận.');
  assert.deepEqual([t.gui[1][0], t.gui[1][1].loai, t.gui[1][1].ma_cau], [`${DC}/gop-y`, 'huu-ich', AC]);

  t.bam('chua-dung');
  const f = t.$('#gop-y').querySelector('form');
  f.querySelector('#gy-nd').value = 'Sai điều khoản';
  t.$('#ket-qua').querySelector('.c-msg').textContent = '';
  f.phat('submit');
  await cho(() => t.$('#ket-qua').querySelector('.c-msg').textContent, 'góp ý chưa đúng');
  assert.deepEqual([t.gui[2][1].loai, t.gui[2][1].chu, t.gui[2][1].email, t.gui[2][1].dong_y_email], ['chua-dung', 'Sai điều khoản', '', false]);
});

test('can-dong-y: mở lại hộp; lần thứ hai liên tiếp thì dừng, không lặp', async () => {
  const t = await dungTrang({ traLoi: [{ loai: 'can-dong-y', noi_dung: '' }] });
  await t.hoi('Câu hỏi thử');
  await t.dongY();
  await cho(() => t.gui.length === 1, 'gửi lần một');
  await t.dongY();
  await t.xong();
  assert.equal(t.gui.length, 2);
  assert.equal(t.hop.open, false);
  assert.match(t.$('#ket-qua').innerHTML, /Chưa liên lạc được với trợ lý/);
  assert.equal(t.$('#cau-hoi').value, 'Câu hỏi thử');
});

test('faq: hiện câu thường gặp, nút "Không phải" gửi lại với bo_qua_faq', async () => {
  const faq = { loai: 'faq', con_lai: 3, ma_cau: 'KV24-231226-0001', faq: { hoi: 'Câu có sẵn?', tra_loi: 'Trả lời sẵn', can_cu: [] } };
  const t = await dungTrang({ traLoi: [faq, { ...TRA_LOI, noi_dung: 'Trả lời mới' }] });
  await t.hoi('Câu hỏi thử');
  await t.dongY();
  await t.xong();
  assert.match(t.$('#ket-qua').innerHTML, /Câu có sẵn\?[\s\S]*Trả lời sẵn[\s\S]*Không phải, trả lời câu của tôi/);
  t.bam('bo-qua-faq');
  await cho(() => t.$('#ket-qua').innerHTML.includes('Trả lời mới'), 'trả lời mới');
  assert.deepEqual(t.gui.map((g) => [g[1].cau, g[1].bo_qua_faq]), [['Câu hỏi thử', false], ['Câu hỏi thử', true]]);
});

test('giay-moi-sai: xoá mã đã lưu, báo đúng câu, câu hỏi còn trong ô', async () => {
  const t = await dungTrang({ traLoi: [{ loai: 'giay-moi-sai', noi_dung: '' }] });
  assert.equal(t.kho.get('giay_moi'), MA);
  await t.hoi('Câu hỏi thử');
  await t.dongY();
  await t.xong();
  assert.equal(t.kho.has('giay_moi'), false);
  assert.match(t.$('#ket-qua').innerHTML, /Mã mời không còn dùng được/);
  assert.equal(t.$('#cau-hoi').value, 'Câu hỏi thử');
});
