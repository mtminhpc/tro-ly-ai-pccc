// Khung tra cứu (hud.js thật, canvas giả ghi lại chữ vẽ ra): hai dòng đọc và văn bản được làm sáng sau câu trả lời.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { taoHud } from '../thu/js/hud.js';

const MAU = ['NĐ 105/2025/NĐ-CP', 'QCVN 06:2022/BXD (Sửa đổi 1:2023)', 'Luật 55/2024/QH15', 'NĐ 69/2026/NĐ-CP', 'NĐ 106/2025/NĐ-CP',
  'QCVN 10:2025/BCA', 'NĐ 161/2024/NĐ-CP', 'Sửa đổi 01:2026 QCVN 04:2021/BXD'].map((nhan, i) => ({ ma_van_ban: `mau-${i}`, nhan }));

function pt() {
  const lop = new Set(); const con = [pt.la(), pt.la()];
  return { style: {}, hidden: false, textContent: '', offsetWidth: 50, offsetHeight: 20, firstChild: con[0], lastChild: con[1], lop, ds: [],
    classList: { add: (c) => lop.add(c), remove: (c) => lop.delete(c), toggle: (c, b) => (b ? lop.add(c) : lop.delete(c)), contains: (c) => lop.has(c) },
    appendChild(c) { this.ds.push(c); c.cha = this; }, remove() { this.cha.ds.splice(this.cha.ds.indexOf(this), 1); } };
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
  const an = { querySelector: (s) => ({ '[data-ro="vb"]': ro.vb, '[data-ro="doan"]': ro.doan })[s] ?? null };
  const stage = { clientWidth: 360, clientHeight: 160, querySelector: () => tags, appendChild() {} }; // khung điện thoại: chỉ đủ chỗ cho 6 tên
  const hud = taoHud({ getContext: () => ctx, parentElement: stage, closest: () => an }, []);
  hud.datVanBan(MAU);
  return { hud, vb: () => ro.vb.textContent, doan: () => (hang.hidden ? null : ro.doan.textContent),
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
