// Khung tra cứu (hud.js thật, canvas giả ghi lại chữ vẽ ra): hai dòng đọc và văn bản được làm sáng sau câu trả lời.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { taoHud } from '../thu/js/hud.js';

const MAU = ['NĐ 105/2025/NĐ-CP', 'QCVN 06:2022/BXD (Sửa đổi 1:2023)', 'Luật 55/2024/QH15', 'NĐ 69/2026/NĐ-CP', 'NĐ 106/2025/NĐ-CP',
  'QCVN 10:2025/BCA', 'NĐ 161/2024/NĐ-CP', 'Sửa đổi 01:2026 QCVN 04:2021/BXD'].map((nhan, i) => ({ ma_van_ban: `mau-${i}`, nhan }));

function pt() {
  const lop = new Set(); const con = [pt.la(), pt.la()]; const tim = new Map();
  return { style: {}, hidden: false, textContent: '', offsetWidth: 50, offsetHeight: 20, firstChild: con[0], lastChild: con[1], lop, ds: [],
    get children() { return this.ds; },
    set className(v) { lop.clear(); for (const c of v.split(' ')) if (c) lop.add(c); },
    querySelector(q) { if (!tim.has(q)) tim.set(q, { textContent: q === '.nk-ts' ? '--:--:--' : '' }); return tim.get(q); },
    classList: { add: (c) => lop.add(c), remove: (c) => lop.delete(c), toggle: (c, b) => (b ? lop.add(c) : lop.delete(c)), contains: (c) => lop.has(c) },
    appendChild(c) { this.ds.push(c); c.cha = this; }, remove() { this.cha.ds.splice(this.cha.ds.indexOf(this), 1); }, replaceChildren() { this.ds.length = 0; } };
}
pt.la = () => ({ textContent: '', style: {} });

function dung() {
  let ve = [];
  const ctx = new Proxy({}, { get: (o, k) => (k === 'measureText' ? (s) => ({ width: s.length * 5 }) : k === 'createRadialGradient' ? () => ({ addColorStop() {} })
    : k === 'fillText' ? (s) => ve.push(s) : k in o ? o[k] : () => {}), set: (o, k, v) => { o[k] = v; return true; } });
  globalThis.window = { matchMedia: (q) => ({ matches: q.includes('reduced-motion') }), addEventListener() {} }; // giảm chuyển động: vẽ ngay một hình tĩnh
  globalThis.document = { hidden: false, createElement: pt, addEventListener() {} };
  const tags = pt(); const hang = pt();
  const ro = { vb: pt(), doan: Object.assign(pt(), { parentElement: hang }) };
  const log = pt();
  const an = { querySelector: (s) => ({ '.log': log, '[data-ro="vb"]': ro.vb, '[data-ro="doan"]': ro.doan })[s] ?? null };
  const stage = { clientWidth: 360, clientHeight: 160, querySelector: () => tags, appendChild() {} }; // khung điện thoại: chỉ đủ chỗ cho 6 tên
  const hud = taoHud({ getContext: () => ctx, parentElement: stage, closest: () => an }, []);
  hud.datVanBan(MAU);
  return { hud, log, vb: () => ro.vb.textContent, doan: () => (hang.hidden ? null : ro.doan.textContent),
    sang: () => tags.ds.filter((t) => t.lop.has('on') && t.lastChild.textContent === 'căn cứ').map((t) => t.firstChild.textContent),
    ten: () => ve.slice(-12, -6), ve: () => { ve = []; } };
}

test('câu trả lời AI: ghi số căn cứ, tên văn bản; văn bản ngoài sáu tên mẫu cũng sáng và có tên bên trái', () => {
  const k = dung();
  k.hud.bat();
  k.hud.tatAI(['161/2024/NĐ-CP', '00/2026/THU', '161/2024/NĐ-CP']);
  assert.equal(k.vb(), '3 căn cứ: NĐ 161/2024/NĐ-CP, 00/2026/THU');
  assert.deepEqual(k.sang(), ['NĐ 161/2024/NĐ-CP', '00/2026/THU']);
  assert.deepEqual(k.ten().slice(0, 3), ['NĐ 161/2024/NĐ-CP', '00/2026/THU', 'NĐ 105/2025/NĐ-CP']);
  assert.equal(k.doan(), null, 'máy không gửi số đoạn thì ẩn dòng, không ghi "chưa có"');
  k.hud.chieuSang('00/2026/THU');
  assert.equal(k.vb(), '3 căn cứ: NĐ 161/2024/NĐ-CP, 00/2026/THU');
});

test('chỉ ghép với tên mẫu khi đúng số hiệu: bản sửa đổi không phải bản được sửa', () => {
  const k = dung();
  k.hud.tatAI(['QCVN 04:2021/BXD']);
  assert.deepEqual(k.sang(), ['QCVN 04:2021/BXD']);
});

test('câu trả lời AI không có căn cứ: nói đúng là không có', () => {
  const k = dung();
  k.hud.tatAI([]);
  assert.equal(k.vb(), 'không có căn cứ');
  assert.deepEqual([k.sang(), k.doan()], [[], null]);
});

test('sau câu AI, câu mới và câu mẫu trở lại như cũ', () => {
  const k = dung();
  k.hud.tatAI(['00/2026/THU']);
  k.hud.bat();
  assert.equal(k.doan(), 'đang tìm');
  assert.deepEqual(k.ten()[0], 'NĐ 105/2025/NĐ-CP');
  k.hud.tat(['mau-0', 'mau-2', 'mau-0']);
  assert.deepEqual([k.vb(), k.doan(), k.sang()], ['NĐ 105/2025/NĐ-CP, Luật 55/2024/QH15', '3 đoạn', ['NĐ 105/2025/NĐ-CP', 'Luật 55/2024/QH15']]);
  k.hud.tat([]);
  assert.deepEqual([k.vb(), k.doan()], ['chưa có câu hỏi', 'chưa có']);
});

test('mở căn cứ của câu thường gặp bên dưới: không lẫn vào căn cứ của câu trả lời AI', () => {
  for (const [ma, chu, sang] of [[['161/2024/NĐ-CP'], '1 căn cứ: NĐ 161/2024/NĐ-CP', ['NĐ 161/2024/NĐ-CP']], [[], 'không có căn cứ', []]]) {
    const k = dung();
    k.hud.tatAI(ma);
    k.hud.chieuSang('mau-0');
    assert.deepEqual([k.vb(), k.sang()], [chu, sang]);
  }
});

test('số hiệu thật có phần trong ngoặc: khung ghi gọn, ghép đúng tên mẫu, không hiện hai dòng cùng văn bản', () => {
  const that = ['QCVN 06:2022/BXD (TT 06/2022/TT-BXD)', 'QCVN 10:2025/BCA (kèm TT 103/2025/TT-BCA)',
    'Sửa đổi 1:2023 QCVN 06:2022/BXD (TT 09/2023/TT-BXD)', '95/2026/VBHN-TT-BXD (hợp nhất QCVN 04:2021/BXD)'];
  const danhMuc = readFileSync(new URL('../thu/du-lieu/van-ban.json', import.meta.url), 'utf8');
  for (const s of that) assert.ok(danhMuc.includes(JSON.stringify(s)), `${s} phải có trong danh mục`);
  const gon = ['QCVN 06:2022/BXD', 'QCVN 10:2025/BCA', 'Sửa đổi 1:2023 QCVN 06:2022/BXD', '95/2026/VBHN-TT-BXD'];
  const k = dung();
  k.hud.tatAI(that);
  assert.equal(k.vb(), `4 căn cứ: ${gon.join(', ')}`);
  assert.deepEqual(k.sang(), gon.map((s) => (s.length > 28 ? s.slice(0, 27) + '…' : s))); // thẻ nổi vẫn cắt ở 28 ký tự như cũ
  assert.deepEqual(k.ten(), [...gon.map((s) => (s.length > 20 ? s.slice(0, 19) + '…' : s)), 'NĐ 105/2025/NĐ-CP', 'Luật 55/2024/QH15']);
});

test('câu không được trả lời: khung nói chưa có câu trả lời, không nói chưa có câu hỏi', () => {
  const k = dung();
  k.hud.bat();
  k.hud.tat([], true);
  assert.equal(k.vb(), 'chưa có câu trả lời');
  k.hud.datVanBan(MAU);
  assert.equal(k.vb(), 'chưa có câu trả lời');
  k.hud.tat([]);
  assert.equal(k.vb(), 'chưa có câu hỏi');
  // trang.js: cả câu mẫu không khớp lẫn câu AI không trả lời đều báo như vậy
  const trang = readFileSync(new URL('../thu/js/trang.js', import.meta.url), 'utf8');
  assert.equal(trang.match(/hud\?\.tat\(\[\], true\);\s+(hud|nk)\?\.(nhatKy\.)?buoc\('xong'/g)?.length, 2);
});

test('nhật ký: xong rồi thì bỏ các bước máy không báo, không để bước trống giờ', () => {
  const k = dung();
  k.hud.nhatKy.moi('câu hỏi');
  const buoc = () => k.log.ds.at(-1).ds.at(-1).ds;
  for (const b of ['nhan', 'tim', 'soan']) k.hud.nhatKy.buoc(b);
  assert.equal(buoc().length, 8, 'đang chạy: còn thấy các bước chờ');
  k.hud.nhatKy.buoc('xong', 'mã câu X', 'nong');
  assert.deepEqual(buoc().map((li) => li.querySelector('b').textContent), ['Nhận câu hỏi', 'Tìm trong văn bản', 'Soạn trả lời', 'Xong']);
  assert.ok(buoc().every((li) => /^\d\d:\d\d:\d\d$/.test(li.querySelector('.nk-ts').textContent)));
});
