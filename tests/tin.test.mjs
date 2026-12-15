import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { docTin, sapXepTin, dongChuChay, ngayGio, gioCapNhat, veDanhSach } from '../thu/js/tin.js';
import { taoDomGia } from './gia-dom.mjs';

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
  const nay = new Date('2026-12-15T12:00:00+07:00');
  const ds = [tin({ ma: 'e1', tieu_de: 'Cũ', ngay: '2026-12-09T10:00:00+07:00', khu_vuc_24: true }), tin({ ma: 'e2', tieu_de: 'Mới', ngay: '2026-12-14T10:00:00+07:00' })];
  assert.deepEqual(dongChuChay(ds, 1, nay), [{ chu: 'Tin mới: Mới', nguon: 'PC07' }]);
  assert.deepEqual(dongChuChay(ds, 0, nay), []);
  assert.equal(dongChuChay(ds, 5, nay).length, 2);
});

test('dongChuChay: chỉ đưa tin đăng trong 7 ngày vào chữ chạy "Tin mới"', () => {
  const nay = new Date('2026-12-15T12:00:00+07:00');
  const ds = [
    tin({ ma: 'g1', tieu_de: 'Tám ngày', ngay: '2026-12-07T11:00:00+07:00' }),
    tin({ ma: 'g2', tieu_de: 'Bảy ngày', ngay: '2026-12-08T12:00:00+07:00' }),
  ];
  assert.deepEqual(dongChuChay(ds, 3, nay).map((x) => x.chu), ['Tin mới: Bảy ngày']);
  assert.deepEqual(dongChuChay([ds[0]], 3, nay), []);
});

test('veDanhSach (Board 15/12 khuya): bấm tiêu đề hoặc ảnh mở bài ngay trên trang (#<mục>/<mã>); bỏ nút "Đọc trên trang gốc"', () => {
  taoDomGia();
  const ul = document.createElement('ul'), nut = document.createElement('button');
  veDanhSach(ul, nut, [tin({ ma: 'h00000000001', tieu_de: 'Một' }), tin({ ma: 'h00000000002', tieu_de: 'Hai', anh: '' })], '', 'huong-dan');
  const [a, b] = ul.children;
  const tdA = a.querySelector('h3').querySelector('a');
  assert.equal(tdA.href, '#huong-dan/h00000000001');
  assert.equal(tdA.textContent, 'Một');
  const anh = a.querySelectorAll('a').find((x) => x.querySelector('img'));
  assert.equal(anh.href, '#huong-dan/h00000000001', 'ảnh bấm được');
  assert.equal(anh.getAttribute('tabindex'), '-1', 'ảnh không thêm một điểm dừng bàn phím');
  assert.equal(anh.getAttribute('aria-hidden'), 'true');
  assert.equal(b.querySelector('h3').querySelector('a').href, '#huong-dan/h00000000002');
  const chu = (n) => [n.textContent, ...n.children.map(chu)].join(' ');
  assert.doesNotMatch(chu(ul), /Đọc trên trang gốc/);
  assert.ok(!ul.querySelectorAll('a').some((x) => x.target === '_blank'), 'danh sách không mở trang ngoài');
  // mặc định là mục Tin tức
  const ul2 = document.createElement('ul');
  veDanhSach(ul2, document.createElement('button'), [tin({ ma: 'h00000000003' })]);
  assert.equal(ul2.querySelector('h3').querySelector('a').href, '#tin-pccc/h00000000003');
});

test('veDanhSach: ảnh tin lỗi tải thì thay bằng ô trống (không hiện ảnh vỡ)', () => {
  taoDomGia();
  const ul = document.createElement('ul'), nut = document.createElement('button');
  veDanhSach(ul, nut, [tin({ ma: 'k00000000001', anh: 'anh/tin/k00000000001.webp' })]);
  const img = ul.querySelector('img');
  assert.ok(img && typeof img.onerror === 'function', 'có xử lý lỗi ảnh');
  img.onerror();
  assert.equal(ul.querySelector('img'), null);
  const o = ul.querySelector('.tt-anh');
  assert.ok(o.className.includes('trong'));
  assert.equal(o.getAttribute('aria-hidden'), 'true');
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
  for (const f of ['tin.js', 'dau-trang.js', 'bai.js']) {
    const s = readFileSync(new URL(f, thu), 'utf8');
    assert.ok(!/innerHTML|insertAdjacentHTML|outerHTML/.test(s), `${f} dùng innerHTML`);
  }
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

test('veDanhSach (Board 15/12 khuya): danh sách ghi nguồn ngắn "Nguồn: <đơn vị>", không có đơn vị thì tên Phòng', () => {
  taoDomGia();
  const ul = document.createElement('ul'), nut = document.createElement('button');
  const NGUON = 'Phòng Cảnh sát PCCC và CNCH – Công an TP.HCM';
  veDanhSach(ul, nut, [
    tin({ ma: 'n00000000001', lien_ket: GOC + 'w/mot', don_vi: 'Đội Chữa cháy và CNCH Khu vực 23' }),
    tin({ ma: 'n00000000002', lien_ket: GOC + 'w/hai', don_vi: '' }),
  ], NGUON);
  const [a, b] = ul.children.map((li) => li.querySelector('.tt-nguon'));
  assert.equal(a.textContent, 'Nguồn: Đội Chữa cháy và CNCH Khu vực 23');
  assert.equal(b.textContent, `Nguồn: ${NGUON}`);
  assert.equal(a.querySelector('a'), null, 'liên kết bài gốc chỉ ghi trong bài');
});

test('index.html: bỏ dòng "Tin và ảnh lấy tự động…" ở đầu danh sách tin', () => {
  const h = readFileSync(new URL('../thu/index.html', import.meta.url), 'utf8');
  assert.doesNotMatch(h, /lấy tự động từ trang/);
});
