// Chạy trang.js thật trên DOM giả: chế độ AI chỉ bật khi đủ địa chỉ, khoá, giấy mời. Không gọi mạng.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as goiAI from '../thu/js/goi-ai.js';

const MA = 'ABCDEFGH'.repeat(3);
const DC = 'https://phuc-vu.example';
const AC = '<img src=x onerror=alert(1)>';

function nut() {
  const con = new Map();
  const nghe = {};
  const lop = new Set();
  const thuoc = new Map();
  return {
    value: '', textContent: '', innerHTML: '', hidden: false, disabled: false, open: false, scrollHeight: 0, firstChild: null,
    style: {}, dataset: {},
    khung: { top: 100, bottom: 200 }, cuon: 0, them: [], // chỗ đứng trong màn, số lần được cuộn tới, phần tử được gắn vào
    classList: {
      contains: (c) => lop.has(c), add: (c) => lop.add(c), remove: (c) => lop.delete(c),
      toggle: (c, b = !lop.has(c)) => { if (b) lop.add(c); else lop.delete(c); return b; },
    },
    querySelector(s) { if (!con.has(s)) con.set(s, nut()); return con.get(s); },
    querySelectorAll: () => [],
    addEventListener(t, f) { (nghe[t] ||= []).push(f); },
    removeEventListener() {},
    phat(t, e = {}) { for (const f of nghe[t] || []) f({ preventDefault() {}, ...e }); },
    setAttribute(k, v) { thuoc.set(k, v); }, getAttribute: (k) => thuoc.get(k) ?? null, removeAttribute(k) { thuoc.delete(k); },
    focus() { document.activeElement = this; }, select() {}, remove() {}, appendChild(c) { this.them.push(c); }, scrollIntoView() { this.cuon++; },
    getBoundingClientRect() { return this.khung; },
    showModal() { this.open = true; }, close() { this.open = false; },
    closest: () => null,
    // canvas của "Lưu ảnh": ghi lại các dòng chữ được vẽ
    getContext: () => ({ measureText: (s) => ({ width: s.length }), fillRect() {}, fillText: (s) => chuVe.push(s) }),
    toBlob: (f) => f(new Blob(['anh'])),
  };
}
let chuVe = [];

async function cho(dk, ten) {
  const han = Date.now() + 15000; // theo giờ, không đếm nhịp: 5 ms ở Linux là 5 ms, ở Windows khoảng 15 ms
  while (Date.now() < han) { if (dk()) return; await new Promise((r) => setTimeout(r, 5)); }
  assert.fail(`chờ mãi: ${ten}`);
}

let lanNap = 0;
async function dungTrang({ tt = { dia_chi_ai: DC, khoa_turnstile: 'khoa-mau' }, hash = `#moi=${MA}`, chanLuu = false, tsHong = false, traLoi = [], mau = [], treo = '', dienThoai = false, khoDau = {} } = {}) {
  chuVe = [];
  const goc = nut();
  const kho = new Map(Object.entries(khoDau));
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
  if (dienThoai) window.matchMedia = (q) => ({ matches: q.includes('max-width') });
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
      if (treo && u.endsWith(treo)) { // máy im lặng giữa chừng, chỉ nhả ra khi trang huỷ
        return new Response(new ReadableStream({
          start(c) {
            c.enqueue(new TextEncoder().encode('{"buoc":"tim"}\n'));
            o.signal?.addEventListener('abort', () => c.error(o.signal.reason));
          },
        }));
      }
      if (u.endsWith('/gop-y')) return new Response('{"ok":true}');
      const r = traLoi.length > 1 ? traLoi.shift() : traLoi[0];
      return new Response(`{"buoc":"tim"}\n{"buoc":"soan"}\n{"buoc":"soat"}\n${JSON.stringify(r)}\n`);
    }
    return new Response(JSON.stringify(u.includes('trang-thai') ? tt : { cau: u.includes('minh-hoa') ? mau : [] }));
  };
  await import(`../thu/js/trang.js?n=${++lanNap}`);
  const $ = (s) => goc.querySelector(s);
  await cho(() => $('#faq-sub').innerHTML, 'tải dữ liệu');
  const hop = $('#dlcn');
  const t = {
    $, gui, nap, buoc, kho, dia, hop, cua: ngheCua,
    moCanCu(k) {
      const b = Object.assign(nut(), { dataset: { uid: 'kq', k: String(k) }, parentNode: nut() });
      goc.phat('click', { target: { closest: (s) => (s === '.chip' ? b : null) } });
    },
    async hoi(cau) {
      $('#cau-hoi').value = cau;
      $('#o-hoi').phat('submit');
    },
    async dongY() {
      await cho(() => hop.open, 'mở hộp dữ liệu');
      hop.querySelector('#dlcn-hieu').phat('click');
    },
    bam(act, b = Object.assign(nut(), { dataset: { act } })) {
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

test('mở trang: mã thiết bị của hôm trước bị xoá ngay, chưa hỏi thì không sinh mã mới', async () => {
  const t = await dungTrang({ khoDau: { ma_may: `2026-01-02 ${'0f'.repeat(16)}` } });
  assert.equal(t.kho.has('ma_may'), false);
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
  assert.match(t.gui[0][1].may, /^[0-9a-f]{32}$/);

  t.bam('huu-ich');
  await cho(() => t.$('#ket-qua').querySelector('.c-msg').textContent, 'góp ý');
  assert.equal(t.$('#ket-qua').querySelector('.c-msg').textContent, 'Cảm ơn. Góp ý đã được ghi nhận.');
  assert.deepEqual([t.gui[1][0], t.gui[1][1].loai, t.gui[1][1].ma_cau], [`${DC}/gop-y`, 'huu-ich', AC]);
  assert.equal(t.gui[1][1].may, t.gui[0][1].may, 'góp ý cùng mã thiết bị với câu hỏi');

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

/** Rút ngắn hạn chờ trong một ca thử rồi trả lại như cũ. */
function rutHan(ca, moi) {
  assert.ok(goiAI.HAN, 'goi-ai.js có hạn chờ');
  const cu = { ...goiAI.HAN };
  Object.assign(goiAI.HAN, moi);
  ca.after(() => Object.assign(goiAI.HAN, cu));
}
const TOT = { ...TRA_LOI, noi_dung: 'Trả lời thật', luu_y: '', ma_cau: 'KV24-231226-0007' };
const thu = async (ts, cau = 'Câu hỏi thử') => { const t = await dungTrang(ts); await t.hoi(cau); await t.dongY(); await t.xong(); return t; };

test('máy im lặng giữa chừng: quá hạn thì câu hỏi trở lại ô, có câu báo, nút bấm lại được', async (ca) => {
  rutHan(ca, { im: 40 });
  const t = await thu({ treo: '/hoi' });
  assert.equal(t.$('#cau-hoi').value, 'Câu hỏi thử');
  assert.match(t.$('#ket-qua').innerHTML, /Chưa liên lạc được với trợ lý/);
  assert.equal(t.$('#cho').hidden, true);
  await t.hoi('Câu hỏi thử');
  await cho(() => t.gui.length === 2, 'gửi lại được');
  await t.xong();
});

test('góp ý không được trả lời: quá hạn thì có câu báo, chữ còn nguyên, gửi lại được', async (ca) => {
  rutHan(ca, { gopY: 40 });
  const t = await thu({ traLoi: [TOT], treo: '/gop-y' });
  t.bam('chua-dung');
  const f = t.$('#gop-y').querySelector('form');
  f.querySelector('#gy-nd').value = 'Sai điều khoản';
  f.querySelector('.gy-e').textContent = '';
  f.phat('submit');
  await cho(() => f.querySelector('.gy-e').textContent, 'câu báo góp ý');
  assert.match(f.querySelector('.gy-e').textContent, /Chưa gửi được góp ý/);
  assert.equal(f.querySelector('#gy-nd').value, 'Sai điều khoản');
  f.phat('submit');
  await cho(() => t.gui.filter((g) => g[0].endsWith('/gop-y')).length === 2, 'gửi lại góp ý');
});

test('dòng nhịp lặp lại bước đang làm: không vẽ lại khung chờ', async () => {
  const t = await dungTrang({ traLoi: [{ buoc: 'soat' }] }); // sau tim, soan, soat máy lặp thêm một soat
  let lan = 0;
  Object.defineProperty(t.buoc[2], 'className', { set() { lan++; }, get: () => '' });
  await t.hoi('Câu hỏi thử');
  await t.dongY();
  await t.xong();
  assert.equal(lan, 4, 'bắt đầu, tim, soan, soat: mỗi bước một lần');
});

test('giay-moi-sai rồi gửi lại: vẫn hỏi máy, không rơi về câu mẫu; được trả lời thì lưu lại mã', async () => {
  const t = await thu({ traLoi: [{ loai: 'giay-moi-sai', noi_dung: '' }, { loai: 'giay-moi-sai', noi_dung: '' }, TOT] });
  for (const lan of [2, 3]) {
    assert.equal(t.kho.has('giay_moi'), false);
    await t.hoi('Câu hỏi thử');
    await cho(() => t.gui.length === lan, `lần gọi máy thứ ${lan}`);
    await t.xong();
    if (lan === 2) assert.match(t.$('#ket-qua').innerHTML, /Mã mời không còn dùng được/);
  }
  assert.equal(t.gui[2][1].ma, MA);
  assert.match(t.$('#ket-qua').innerHTML, /Trả lời thật/);
  assert.equal(t.kho.get('giay_moi'), MA);
});

test('góp ý bị báo giay-moi-sai: câu hỏi sau vẫn đi đường AI', async () => {
  const t = await thu({ traLoi: [TOT] });
  const cu = globalThis.fetch;
  globalThis.fetch = async (u, o) => (u.endsWith('/gop-y') ? new Response('{"loai":"giay-moi-sai"}') : cu(u, o));
  t.bam('huu-ich');
  await cho(() => /Mã mời/.test(t.$('#ket-qua').querySelector('.c-msg').textContent), 'câu báo góp ý');
  await t.hoi('Câu hai');
  await cho(() => t.gui.length === 2, 'câu hai gọi máy');
  await t.xong();
});

const NHAN_AI = 'Thử nghiệm kín, câu trả lời do AI soạn, cần đối chiếu văn bản gốc';
const NHAN_CU = 'Đang nâng cấp, dữ liệu mẫu';

test('nhãn: có giấy mời thì đầu trang và ảnh ghi nhãn AI, không ghi "dữ liệu mẫu"', async () => {
  const t = await thu({ traLoi: [TOT] });
  assert.equal(t.$('#st-nhan').textContent, NHAN_AI);
  t.bam('anh');
  await cho(() => t.$('#anh').open, 'mở ảnh');
  assert.ok(chuVe.includes(NHAN_AI));
  assert.ok(!chuVe.includes(NHAN_CU));
});

test('nhãn: không có giấy mời thì giữ nhãn cũ, cả trên ảnh; mở liên kết mời khi trang đang mở thì đổi nhãn', async () => {
  const mau = [{ ma: 'M01', hoi: 'Quán ăn nhỏ', tra_loi: 'Mẫu', can_cu: [{ ma_van_ban: 'v', van_ban: 'V', vi_tri: 'Đ', trich: 'T' }] }];
  const t = await dungTrang({ hash: '', mau });
  assert.equal(t.$('#st-nhan').textContent, NHAN_CU);
  await t.hoi('Quán ăn nhỏ');
  await t.dongY();
  await cho(() => t.$('#ket-qua').innerHTML, 'trả lời mẫu');
  const luuAnh = async () => { chuVe = []; t.$('#anh').open = false; t.bam('anh'); await cho(() => t.$('#anh').open, 'mở ảnh'); };
  await luuAnh();
  assert.ok(chuVe.includes(NHAN_CU));
  assert.equal(t.gui.length, 0);
  t.dia.hash = `#moi=${MA}`;
  t.cua.phat('hashchange');
  assert.equal(t.$('#st-nhan').textContent, NHAN_AI);
  await luuAnh();
  assert.ok(chuVe.includes(NHAN_CU) && !chuVe.includes(NHAN_AI), 'câu mẫu còn trên màn thì ảnh của nó vẫn ghi dữ liệu mẫu');
});

test('nhãn hiệu lực của căn cứ: hiện trong khung trích, bản sao chép và ảnh, kèm ngày kho; chỉ là chữ', async () => {
  const canCu = [{ ten: 'Luật PCCC', vi_tri: 'Điều 1', trich: 'T', nhan: ['khoản 1 được sửa', AC], dieu_kien: 'Chỉ ở TP.HCM' }];
  const t = await thu({ traLoi: [{ ...TOT, can_cu: canCu, ngay_kho: '2026-12-16' }] });
  t.moCanCu(0);
  const ex = t.$('#kq-ex');
  assert.deepEqual(ex.them.map((p) => [p.className, p.textContent]), [['ex-w', 'Chỉ ở TP.HCM'], ['vb-sua', 'khoản 1 được sửa'], ['vb-sua', AC]]);
  assert.ok(!ex.innerHTML.includes('khoản 1 được sửa') && !ex.innerHTML.includes('<img'));
  const NGAY = 'Kho văn bản cập nhật đến ngày 16/12/2026.';
  assert.match(t.$('#ket-qua').innerHTML, /id="kq-kho"/);
  assert.equal(t.$('#ket-qua').querySelector('#kq-kho').textContent, NGAY);
  let chep = '';
  Object.defineProperty(globalThis, 'navigator', { value: { clipboard: { writeText: async (s) => { chep = s; } } }, configurable: true, writable: true });
  t.bam('chep');
  t.bam('anh');
  await cho(() => t.$('#anh').open, 'mở ảnh');
  for (const s of ['Chỉ ở TP.HCM', 'khoản 1 được sửa', NGAY]) {
    assert.ok(chep.includes(s), `sao chép: ${s}`);
    assert.ok(chuVe.includes(s), `ảnh: ${s}`);
  }
});

const DO = 'Có căn cứ đã được sửa đổi nhưng kho chưa có nội dung mới. Bấm vào căn cứ để xem, và đối chiếu văn bản đang có hiệu lực trước khi áp dụng.';
const VANG = 'Có căn cứ kèm ghi chú sửa đổi hoặc điều kiện áp dụng. Bấm vào căn cứ để xem.';
// Bản sao chép và ảnh không bấm được nên dùng câu khác
const DO_IN = 'Có căn cứ đã được sửa đổi nhưng kho chưa có nội dung mới. Xem ghi chú ở phần căn cứ, và đối chiếu văn bản đang có hiệu lực trước khi áp dụng.';
const VANG_IN = 'Có căn cứ kèm ghi chú sửa đổi hoặc điều kiện áp dụng. Xem ghi chú ở phần căn cứ.';
const CU = 'khoản 1 được sửa theo Điều 2, từ 01/07/2026; kho chưa có chữ mới, chữ ở đây có thể không còn đúng';
const cc = (them) => ({ ten: 'Luật PCCC', vi_tri: 'Điều 1', trich: 'T', ...them });
for (const [ten, canCu, lop, chu, coGhiChu] of [
  ['đỏ thắng vàng', [cc({ dieu_kien: 'Chỉ ở TP.HCM' }), cc(), cc({ nhan: ['x', CU] })], 'vb-sua', DO, [0, 2]],
  ['vàng vì điều kiện', [cc(), cc({ dieu_kien: 'Chỉ ở TP.HCM' })], 'vb-sua sap', VANG, [1]],
  ['vàng vì ghi chú sửa đổi', [cc({ nhan: ['khoản 1 được sửa', AC] })], 'vb-sua sap', VANG, [0]],
]) {
  test(`cảnh báo mặt ngoài, ${ten}: một dòng dưới nút căn cứ, trước Nội dung, có trong sao chép và ảnh`, async (ca) => {
    const t = await thu({ traLoi: [{ ...TOT, can_cu: canCu }] });
    const kq = t.$('#ket-qua');
    const h = kq.innerHTML;
    assert.equal(h.split(`<p class="${lop}" id="kq-cb"></p>`).length, 2, h);
    assert.ok(h.lastIndexOf('class="chip"') < h.indexOf('id="kq-cb"') && h.indexOf('id="kq-cb"') < h.indexOf('Nội dung</h2>'));
    assert.equal(kq.querySelector('#kq-cb').textContent, chu);
    assert.deepEqual([...h.matchAll(/<button type="button" class="chip"[^>]*data-k="(\d)"(?:(?!<\/button>).)*<span class="chip-gc">có ghi chú<\/span>/g)].map((m) => +m[1]), coGhiChu);
    assert.ok(!h.includes('được sửa') && !h.includes('<img'), 'chữ của máy không vào innerHTML');
    let chep = '';
    const cu = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
    ca.after(() => Object.defineProperty(globalThis, 'navigator', cu));
    Object.defineProperty(globalThis, 'navigator', { value: { clipboard: { writeText: async (s) => { chep = s; } } }, configurable: true, writable: true });
    t.bam('chep');
    t.bam('anh');
    await cho(() => t.$('#anh').open, 'mở ảnh');
    const chuIn = chu === DO ? DO_IN : VANG_IN;
    assert.equal(chep.split(chuIn).length, 2);
    assert.ok(chep.indexOf('Căn cứ:') < chep.indexOf(chuIn) && chep.indexOf(chuIn) < chep.indexOf('Nội dung:'));
    assert.doesNotMatch(chep + chuVe.join('\n'), /Bấm vào/);
    const dau = chuVe.indexOf(chuIn); // ảnh vẽ một lượt, mỗi dòng một lần
    assert.ok(chuVe.indexOf('Căn cứ') < dau && dau < chuVe.indexOf('Nội dung'));
    assert.equal(chuVe.lastIndexOf(chuIn), dau);
  });
}

test('cảnh báo mặt ngoài: căn cứ không có ghi chú thì không hiện gì; thẻ câu thường gặp của AI cũng cảnh báo', async () => {
  const t = await thu({ traLoi: [{ ...TOT, can_cu: [cc()] }] });
  assert.doesNotMatch(t.$('#ket-qua').innerHTML, /kq-cb|chip-gc|vb-sua/);
  const f = await thu({ traLoi: [{ loai: 'faq', faq: { hoi: 'H', tra_loi: 'T', can_cu: [cc({ nhan: [CU] })] } }] });
  assert.match(f.$('#ket-qua').innerHTML, /<p class="vb-sua" id="kq-cb"><\/p>[\s\S]*Nội dung<\/h4>/);
  assert.equal(f.$('#ket-qua').querySelector('#kq-cb').textContent, DO);
});

test('cảnh báo mặt ngoài: trang tắt thì thẻ câu mẫu không có gì thêm', async () => {
  const mau = [{ ma: 'M01', hoi: 'Quán ăn nhỏ', tra_loi: 'Mẫu', can_cu: [{ ma_van_ban: 'v', van_ban: 'V', vi_tri: 'Đ', trich: 'T' }] }];
  const t = await dungTrang({ tt: { dia_chi_ai: null, khoa_turnstile: null }, mau });
  await t.hoi('Quán ăn nhỏ');
  await t.dongY();
  await cho(() => t.$('#ket-qua').innerHTML, 'trả lời mẫu');
  const h = t.$('#ket-qua').innerHTML;
  assert.doesNotMatch(h, /kq-cb|chip-gc|vb-sua/);
  assert.ok(h.includes('<div class="chips"><button type="button" class="chip" data-uid="kq" data-k="0" aria-expanded="false" aria-controls="kq-ex">Đ · V<span class="chev" aria-hidden="true"></span></button></div><div class="excerpt" id="kq-ex" hidden></div>'));
});

test('ghi chú cập nhật (lên trang công khai) không nhắc phần hỏi AI chưa bật', () => {
  assert.doesNotMatch(readFileSync(new URL('../thu/GHI-CHU-CAP-NHAT.md', import.meta.url), 'utf8'), /chưa bật|dia_chi_ai|bat-ai|liên kết mời/);
});

const FAQ = { loai: 'faq', faq: { hoi: 'Câu có sẵn?', tra_loi: 'Trả lời sẵn', can_cu: [] } };
for (const [ten, tl, chon] of [['câu báo lỗi', { loai: 'tam-ngung' }, '.miss p'], ['câu thường gặp', FAQ, '.c-h']]) {
  for (const dienThoai of [false, true]) {
    test(`${ten} nằm dưới mép màn hình (${dienThoai ? 'điện thoại' : 'máy tính'}): chuyển tiêu điểm và cuộn tới`, async () => {
      const t = await dungTrang({ traLoi: [tl], dienThoai });
      const kq = t.$('#ket-qua');
      kq.khung = { top: 784, bottom: 900 };
      await t.hoi('Câu hỏi thử');
      await t.dongY();
      await t.xong();
      assert.equal(document.activeElement, kq.querySelector(chon));
      assert.match(kq.innerHTML, chon === '.c-h' ? /class="c-h" tabindex="-1"/ : /<p tabindex="-1">/);
      // điện thoại: câu thường gặp thì khung trình diễn đã thu thành dải, cuộn tới dải như câu trả lời;
      // câu báo lỗi thì khung còn mở đủ, phải cuộn tới chính câu báo
      const dai = t.$('#an-dt');
      const truoc = dai.cuon;
      const [toi, kia, kiaTruoc] = dienThoai && tl === FAQ ? [dai, kq, 0] : [kq, dai, truoc];
      const toiTruoc = toi.cuon;
      await cho(() => toi.cuon === toiTruoc + 1, 'cuộn tới kết quả');
      assert.equal(kia.cuon, kiaTruoc);
    });
  }
}

test('bấm "Hữu ích" nhiều lần chỉ gửi một góp ý', async () => {
  const t = await thu({ traLoi: [TOT] });
  const b = t.bam('huu-ich');
  t.bam('huu-ich', b);
  await cho(() => t.$('#ket-qua').querySelector('.c-msg').textContent, 'góp ý');
  t.bam('huu-ich', b);
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(t.gui.filter((g) => g[0].endsWith('/gop-y')).length, 1);
});

test('faq.json không tải được: thẻ câu thường gặp của AI không ghi "Đã duyệt"', async () => {
  const t = await dungTrang({ traLoi: [FAQ] });
  const cu = globalThis.fetch;
  assert.match((await (async () => { await t.hoi('Câu hỏi thử'); await t.dongY(); await t.xong(); return t; })()).$('#ket-qua').innerHTML, /Đã duyệt/);
  globalThis.fetch = async (u, o) => (u.includes('faq.json') ? new Response('', { status: 500 }) : cu(u, o));
  t.$('#ds-faq').innerHTML = 'x';
  t.$('#thu-lai').phat('click');
  await cho(() => t.$('#ds-faq').innerHTML === '', 'faq lỗi');
  await t.hoi('Câu hỏi thử');
  await cho(() => t.gui.length === 2, 'gọi máy');
  await t.xong();
  assert.doesNotMatch(t.$('#ket-qua').innerHTML, /Đã duyệt/);
});

/** Phông tải khi nào ca thử cho phép, để đứng lại ở lúc đang tạo ảnh. */
function giuPhong() {
  let tha;
  const cho = new Promise((r) => { tha = r; });
  document.fonts = { load: () => cho };
  return tha;
}

test('Lưu ảnh: trong lúc chờ phông nút ghi "Đang tạo ảnh…", xong thì trở lại', async () => {
  const t = await thu({ traLoi: [TOT] });
  const tha = giuPhong();
  const b = Object.assign(nut(), { dataset: { act: 'anh' }, textContent: 'Lưu ảnh' });
  t.bam('anh', b);
  assert.deepEqual([b.textContent, b.disabled, t.$('#anh').open], ['Đang tạo ảnh…', true, false]);
  tha();
  await cho(() => t.$('#anh').open, 'mở ảnh');
  assert.deepEqual([b.textContent, b.disabled], ['Lưu ảnh', false]);
});

test('Lưu ảnh: gửi câu khác hoặc bấm "Hỏi câu khác" trong lúc chờ thì ảnh câu cũ không bật lên', async () => {
  for (const doi of [async (t) => { await t.hoi('Câu hai'); await cho(() => t.gui.length === 2, 'gửi câu hai'); }, async (t) => t.bam('hoi-tiep')]) {
    const t = await thu({ traLoi: [TOT] });
    const tha = giuPhong();
    const b = t.bam('anh');
    await doi(t);
    tha();
    await cho(() => !b.disabled, 'tạo ảnh xong');
    assert.equal(t.$('#anh').open, false);
  }
});

const moGopY = (t) => { t.bam('chua-dung'); return t.$('#gop-y').querySelector('form'); };

test('góp ý: gõ được đủ 500 ký tự, bộ đếm đúng, gửi đi nguyên vẹn', async () => {
  const t = await thu({ traLoi: [TOT] });
  const f = moGopY(t);
  const nd = f.querySelector('#gy-nd');
  nd.value = 'ệ'.repeat(520);
  nd.phat('input');
  assert.equal(nd.value.length, 500);
  assert.equal(f.querySelector('#gy-dem').textContent, '500/500 ký tự');
  f.phat('submit');
  await cho(() => t.gui.length === 2, 'gửi góp ý');
  assert.equal(t.gui[1][1].chu, 'ệ'.repeat(500));
});

test('góp ý: email máy không nhận thì báo ngay ở ô, không gửi; email máy nhận thì gửi', async () => {
  const t = await thu({ traLoi: [TOT] });
  const f = moGopY(t);
  f.querySelector('#gy-nd').value = 'Sai điều khoản';
  f.querySelector('#gy-dy').checked = true;
  for (const em of ['a&b@x.com', "o'brien@x.com", 'a@x', 'a@x..com', `${'a'.repeat(65)}@x.com`]) {
    f.querySelector('#gy-em').value = em;
    f.querySelector('.gy-e').textContent = '';
    f.phat('submit');
    assert.match(f.querySelector('.gy-e').textContent, /Email chưa đúng dạng/, em);
  }
  assert.equal(t.gui.length, 1);
  f.querySelector('#gy-em').value = 'nguyen.an+pccc@thu.example.vn';
  f.phat('submit');
  await cho(() => t.gui.length === 2, 'gửi góp ý');
  assert.equal(t.gui[1][1].email, 'nguyen.an+pccc@thu.example.vn');
});

test('góp ý hết lượt: nói rõ là lượt góp ý, chữ còn nguyên', async () => {
  const t = await thu({ traLoi: [TOT] });
  const cu = globalThis.fetch;
  globalThis.fetch = async (u, o) => (u.endsWith('/gop-y') ? new Response('{"loai":"het-luot","noi_dung":""}') : cu(u, o));
  const f = moGopY(t);
  f.querySelector('#gy-nd').value = 'Sai điều khoản';
  f.phat('submit');
  await cho(() => f.querySelector('.gy-e').textContent, 'câu báo góp ý');
  assert.equal(f.querySelector('.gy-e').textContent, 'Anh/chị đã hết lượt góp ý hôm nay (lượt hỏi tính riêng). Mời gửi góp ý lại vào ngày mai.');
  assert.equal(f.querySelector('#gy-nd').value, 'Sai điều khoản');
});

test('gửi góp ý mới: dòng cảm ơn cũ biến ngay lúc gửi, bị từ chối cũng không còn', async () => {
  const t = await thu({ traLoi: [TOT] });
  const msg = t.$('#ket-qua').querySelector('.c-msg');
  t.bam('huu-ich');
  await cho(() => msg.textContent, 'góp ý đầu');
  const cu = globalThis.fetch;
  let tha;
  globalThis.fetch = (u, o) => (u.endsWith('/gop-y') ? new Promise((x) => { tha = () => x(new Response('{"loai":"het-luot"}')); }) : cu(u, o));
  const f = moGopY(t);
  f.querySelector('#gy-nd').value = 'Sai điều khoản';
  f.phat('submit');
  assert.equal(msg.textContent, '');
  await cho(() => tha, 'gửi tới máy');
  tha();
  await cho(() => f.querySelector('.gy-e').textContent, 'câu báo góp ý');
  assert.equal(msg.textContent, '');
  msg.textContent = 'Cảm ơn. Góp ý đã được ghi nhận.';
  t.bam('huu-ich');
  assert.equal(msg.textContent, '');
});
