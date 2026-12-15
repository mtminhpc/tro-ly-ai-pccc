import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { docTin, sapXepTin, dongChuChay, ngayGio, gioCapNhat } from '../thu/js/tin.js';

const GOC = 'https://pccc-congan.hochiminhcity.gov.vn/';
const tin = (o) => ({
  ma: 'abcdef012345', tieu_de: 'Tin', ngay: '2026-12-14T10:03:00+07:00', don_vi: 'Đội Chữa cháy và CNCH Khu vực 23',
  tom_tat: 'Tóm tắt', lien_ket: GOC + 'w/tin', anh: 'anh/tin/abcdef012345.webp', khu_vuc_24: false, ...o,
});
const goi = (ds, nguon = { ten: 'Phòng Cảnh sát PCCC và CNCH – Công an TP.HCM', trang: GOC }) =>
  ({ cap_nhat: '2026-12-15T14:00:00+07:00', nguon, tin: ds });

test('docTin: giữ tin hợp lệ', () => {
  const d = docTin(goi([tin()]));
  assert.equal(d.tin.length, 1);
  assert.equal(d.tin[0].tieu_de, 'Tin');
  assert.equal(d.tin[0].anh, 'anh/tin/abcdef012345.webp');
  assert.equal(d.capNhat, '2026-12-15T14:00:00+07:00');
});

test('docTin: bỏ tin có liên kết ngoài trang nguồn hoặc không phải https', () => {
  const d = docTin(goi([
    tin({ ma: 'a00000000001', lien_ket: 'https://trang-la.example.com/w/x' }),
    tin({ ma: 'a00000000002', lien_ket: 'javascript:alert(1)' }),
    tin({ ma: 'a00000000003', lien_ket: GOC.replace('.gov.vn/', '.gov.vn.example.com/') + 'w/x' }),
    tin({ ma: 'a00000000004' }),
  ]));
  assert.deepEqual(d.tin.map((t) => t.ma), ['a00000000004']);
});

test('docTin: nguồn không phải https thì không nhận tin nào', () => {
  assert.equal(docTin(goi([tin()], { ten: 'x', trang: 'http://x.example/' })).tin.length, 0);
  assert.equal(docTin(null).tin.length, 0);
  assert.equal(docTin({ tin: 'x' }).tin.length, 0);
});

test('docTin: ảnh chỉ nhận tệp trong kho (anh/tin/<mã>.webp), khác thì bỏ ảnh', () => {
  const d = docTin(goi([
    tin({ ma: 'b00000000001', anh: GOC + 'image/journal/article?img_id=1' }),
    tin({ ma: 'b00000000002', anh: '//trang-la.example.com/a.webp' }),
    tin({ ma: 'b00000000003', anh: 'anh/tin/../../x.webp' }),
    tin({ ma: 'b00000000004', anh: 'anh/tin/b00000000004.webp' }),
  ]));
  assert.deepEqual(d.tin.map((t) => t.anh), ['', '', '', 'anh/tin/b00000000004.webp']);
});

test('docTin: tóm tắt tối đa 160 ký tự, tiêu đề rỗng bị bỏ', () => {
  const d = docTin(goi([tin({ ma: 'c00000000001', tom_tat: 'a'.repeat(300) }), tin({ ma: 'c00000000002', tieu_de: '  ' })]));
  assert.equal(d.tin.length, 1);
  assert.ok(d.tin[0].tom_tat.length <= 160);
});

test('sapXepTin: Khu vực 24 trước, rồi mới nhất trước', () => {
  const ds = sapXepTin([
    tin({ ma: 'd1', ngay: '2026-12-14T10:00:00+07:00' }),
    tin({ ma: 'd2', ngay: '2026-12-01T10:00:00+07:00', khu_vuc_24: true }),
    tin({ ma: 'd3', ngay: '2026-12-15T09:00:00+07:00' }),
    tin({ ma: 'd4', ngay: '2026-12-10T10:00:00+07:00', khu_vuc_24: true }),
  ]);
  assert.deepEqual(ds.map((t) => t.ma), ['d4', 'd2', 'd3', 'd1']);
});

test('dongChuChay: tiêu đề tin mới nhất (không theo Khu vực 24)', () => {
  const ds = [tin({ ma: 'e1', tieu_de: 'Cũ', ngay: '2026-12-01T10:00:00+07:00', khu_vuc_24: true }), tin({ ma: 'e2', tieu_de: 'Mới', ngay: '2026-12-14T10:00:00+07:00' })];
  assert.deepEqual(dongChuChay(ds, 1), [{ chu: 'Tin mới: Mới', nguon: 'PC07' }]);
  assert.deepEqual(dongChuChay(ds, 0), []);
  assert.equal(dongChuChay(ds, 5).length, 2);
});

test('ngayGio, gioCapNhat: đọc chuỗi ISO giờ Việt Nam, không đổi múi giờ', () => {
  assert.equal(ngayGio('2026-12-14T10:03:00+07:00'), '14/12/2026, 10:03');
  assert.equal(gioCapNhat('2026-12-15T14:00:00+07:00'), 'Cập nhật tự động lúc 14:00 ngày 15/12/2026.');
  assert.equal(ngayGio('x'), '');
});

test('mã JS: không chứa đường dẫn trang PC07, phần tin không dùng innerHTML', () => {
  const thu = new URL('../thu/js/', import.meta.url);
  for (const f of readdirSync(thu)) {
    const s = readFileSync(new URL(f, thu), 'utf8');
    assert.ok(!s.includes('hochiminhcity'), `${f} có đường dẫn PC07`);
  }
  for (const f of ['tin.js', 'dau-trang.js']) {
    const s = readFileSync(new URL(f, thu), 'utf8');
    assert.ok(!/innerHTML|insertAdjacentHTML|outerHTML/.test(s), `${f} dùng innerHTML`);
  }
  const t = readFileSync(new URL('tin.js', thu), 'utf8');
  assert.ok(t.includes("'noopener noreferrer'") && t.includes("'_blank'"), 'nút đọc trên trang gốc');
});

test('tin.json trong kho: đọc được đủ tin, liên kết đúng nguồn, ảnh trong kho', () => {
  const raw = JSON.parse(readFileSync(new URL('../thu/du-lieu/tin.json', import.meta.url), 'utf8'));
  assert.equal(raw.nguon.trang, GOC);
  const d = docTin(raw);
  assert.ok(d.tin.length >= 1 && d.tin.length <= 30);
  assert.equal(d.tin.length, raw.tin.length, 'không tin nào bị lọc bỏ');
  for (const t of d.tin) {
    assert.ok(t.lien_ket.startsWith(GOC + 'w/'));
    assert.ok(t.anh === '' || /^anh\/tin\/[0-9a-f]{12}\.webp$/.test(t.anh));
    assert.ok(t.tom_tat.length <= 160);
  }
});
