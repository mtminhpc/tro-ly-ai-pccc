// Bảng ca biên thiết kế HL-THEO-NGAY mục 10 (cùng bảng với cong-cu/tests/test_hieu_luc.py ở kho riêng tư).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { laNgayISO, homNayVN, ngayNen, trongKhoang, trangThaiNgay, thamKhaoNgay, theoDoiDoiNgay, chuanHoaCau } from '../thu/js/hieu-luc.js';

const SAP = 'SAP-CO-HIEU-LUC', CON = 'CON-HIEU-LUC', HET = 'HET-HIEU-LUC';

test('homNayVN đổi ngày đúng 00:00 giờ VN (máy đặt giờ nào cũng vậy)', () => {
  assert.equal(homNayVN(Date.UTC(2026, 11, 31, 16, 59, 59)), '2026-12-31');
  assert.equal(homNayVN(Date.UTC(2026, 11, 31, 17, 0, 0)), '2027-01-01');
  assert.match(homNayVN(), /^\d{4}-\d{2}-\d{2}$/);
});

test('trangThaiNgay biên, khoảng đóng', () => {
  // Ruling (tien-do HL Đợt 1): tĩnh SAP cho ca biên trước hiệu lực; tĩnh CON không bị kéo lùi (thiết kế 4.2)
  const t = (h) => trangThaiNgay('2027-01-01', '2027-12-31', h, SAP);
  assert.deepEqual(['2026-12-31', '2027-01-01', '2027-12-31', '2028-01-01'].map(t), [SAP, CON, CON, HET]);
  assert.equal(trangThaiNgay('', '2028-02-28', '2028-02-29', CON), HET);
  assert.equal(trangThaiNgay('', '2028-02-29', '2028-02-29', CON), CON);
  assert.equal(trangThaiNgay('', '2028-02-29', '2028-03-01', CON), HET);
  assert.equal(trangThaiNgay('2027-01-01', '2027-01-01', '2027-01-01', SAP), CON); // HET = HL hợp lệ
  assert.equal(trangThaiNgay('', '', '2030-01-01', SAP), SAP);
  assert.equal(trangThaiNgay('2027-03-01', '', '2026-12-16', CON), CON); // không kéo lùi
  assert.equal(trangThaiNgay('2018-01-01', '', '2026-12-16', HET), HET);
  assert.equal(trangThaiNgay('2020-01-01', '', '2026-12-16', 'KHONG-RO'), 'KHONG-RO');
  assert.equal(trangThaiNgay('', '2027-02-28', '2027-03-01', CON, true), CON); // hợp nhất
});

test('thamKhaoNgay: chỉ bản hợp nhất, hôm sau ngày cuối', () => {
  assert.equal(thamKhaoNgay('2027-02-28', '2027-02-28', true), false);
  assert.equal(thamKhaoNgay('2027-02-28', '2027-03-01', true), true);
  assert.equal(thamKhaoNgay('2027-02-28', '2027-03-01', false), false);
  assert.equal(thamKhaoNgay('', '2027-03-01', true), false);
});

test('trongKhoang khoảng đóng', () => {
  assert.deepEqual(['2027-02-28', '2027-03-01', '2027-03-31', '2027-04-01'].map((h) => trongKhoang('2027-03-01', '2027-03-31', h)),
    [false, true, true, false]);
  assert.ok(trongKhoang('', '', '2026-12-16'));
});

test('laNgayISO chặt', () => {
  assert.ok(laNgayISO('2028-02-29'));
  for (const x of ['2027-02-30', '2027-3-1', '01/03/2027', 20270301, null, undefined, '2027-03-01 ', '2027-13-01']) assert.ok(!laNgayISO(x), String(x));
});

test('trongKhoang_rac_coi_nhu_mo', () => { assert.ok(trongKhoang('2027-13-01', null, '2026-12-16')); });

test('ngayNen: đồng hồ máy chậm hơn cap_nhat thì lấy cap_nhat', () => {
  assert.equal(ngayNen('2026-01-01', '2026-12-16T08:00:00+07:00'), '2026-12-16');
  assert.equal(ngayNen('2027-01-01', '2026-12-16T08:00:00+07:00'), '2027-01-01');
  assert.equal(ngayNen('2027-01-01', 'rác'), '2027-01-01');
});

function giaSuKien() {
  const nghe = {};
  return {
    nghe,
    addEventListener: (ten, f) => { nghe[ten] = f; },
    removeEventListener: (ten) => { delete nghe[ten]; },
  };
}

test('theoDoiDoiNgay: qua ngày thì tải lại một lần, cùng ngày thì không', () => {
  const dich = giaSuKien(), taiLieu = { ...giaSuKien(), visibilityState: 'visible' };
  let hom = '2026-12-31', lan = 0;
  const go = theoDoiDoiNgay('2026-12-31', { homNay: () => hom, taiLai: () => { lan++; }, dich, taiLieu });
  dich.nghe.focus();
  taiLieu.nghe.visibilitychange();
  assert.equal(lan, 0);
  hom = '2027-01-01';
  taiLieu.visibilityState = 'hidden';
  taiLieu.nghe.visibilitychange();
  assert.equal(lan, 0, 'tab ẩn thì chưa tải lại');
  taiLieu.visibilityState = 'visible';
  taiLieu.nghe.visibilitychange();
  dich.nghe.focus();
  assert.equal(lan, 1, 'chỉ một lần');
  go();
  assert.deepEqual(Object.keys(dich.nghe), []);
  assert.deepEqual(Object.keys(taiLieu.nghe), []);
});

test('theoDoiDoiNgay: đang gõ thì không tải lại, hết gõ thì tải', () => {
  const dich = giaSuKien(), taiLieu = { ...giaSuKien(), visibilityState: 'visible' };
  let ban = true, lan = 0;
  theoDoiDoiNgay('2026-12-31', { homNay: () => '2027-01-01', taiLai: () => { lan++; }, dich, taiLieu, banRon: () => ban });
  dich.nghe.focus();
  taiLieu.nghe.visibilitychange();
  assert.equal(lan, 0, 'chữ đang gõ không bị mất');
  ban = false;
  dich.nghe.focus();
  dich.nghe.focus();
  assert.equal(lan, 1);
});

// Bảng ca phiên bản câu (kế hoạch HL Đợt 2), dùng chung với test_chon_cau_bang_ca_chung của nhac_hieu_luc.py
const cc = (ma, x = {}) => ({ ma_van_ban: ma, van_ban: ma, vi_tri: 'Điều 1', trich: 'x', ...x });
const BANG_CA = [
  { ma: 'F21', can_cu: [cc('a', { den_ngay: '2027-02-28' }), cc('b')] },
  { ma: 'F21', can_cu: [cc('c')], cau_tu_ngay: '2027-03-01' },
  { ma: 'F40', can_cu: [cc('a', { den_ngay: '2027-02-28' })] },
  { ma: 'F41', can_cu: [cc('a')], cau_den_ngay: '2027-03-31' },
  { ma: 'F42', can_cu: [cc('d'), cc('e', { tu_ngay: '2027-03-01' })] },
  { ma: 'F43', can_cu: [cc('a')], cau_tu_ngay: '2027-03-01' },
  { ma: 'F44', can_cu: [cc('g')], cau_tu_ngay: '2027-13-01' },
  { ma: 'F44', can_cu: [cc('h')] },
];

test('chuanHoaCau: bảng ca chung', () => {
  const ra = (h) => chuanHoaCau(BANG_CA, h).map((c) => `${c.ma}:${c.can_cu.map((k) => k.ma_van_ban).join('')}`);
  assert.deepEqual(ra('2027-02-28'), ['F21:ab', 'F40:a', 'F41:a', 'F42:d', 'F44:h']);
  assert.deepEqual(ra('2027-03-01'), ['F21:c', 'F41:a', 'F42:de', 'F43:a', 'F44:h']);
  assert.deepEqual(ra('2027-04-01'), ['F21:c', 'F42:de', 'F43:a', 'F44:h']);
});

test('chuanHoaCau không đổi mảng gốc', () => {
  const goc = structuredClone(BANG_CA);
  const kq = chuanHoaCau(BANG_CA, '2027-03-01');
  kq[0].hoi = 'sửa';
  kq[0].can_cu.pop();
  assert.deepEqual(BANG_CA, goc);
});

test('chuanHoaCau: ds không phải mảng thì []', () => {
  for (const x of [null, undefined, {}, 'x']) assert.deepEqual(chuanHoaCau(x, '2027-03-01'), []);
});
