// Bảng ca biên thiết kế HL-THEO-NGAY mục 10 (cùng bảng với cong-cu/tests/test_hieu_luc.py ở kho riêng tư).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { laNgayISO, homNayVN, ngayNen, trongKhoang, trangThaiNgay, thamKhaoNgay, theoDoiDoiNgay } from '../thu/js/hieu-luc.js';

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
