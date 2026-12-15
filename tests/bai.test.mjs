// Chép toàn bài, đọc ngay trên trang (Board 15/12 khuya; dùng chung Tin tức PCCC và Hướng dẫn cộng đồng).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { docBai, docHash, tenDonVi, veBai, duongBai } from '../thu/js/bai.js';
import { taoDomGia } from './gia-dom.mjs';

const GOC = 'https://pccc-congan.hochiminhcity.gov.vn/';
const NGUON = 'Phòng Cảnh sát PCCC và CNCH – Công an TP.HCM';
const tin = (o = {}) => ({
  ma: 'abcdef012345', tieu_de: 'Tiêu đề bài', ngay: '2026-12-05T08:21:00+07:00', don_vi: '', tom_tat: '',
  lien_ket: GOC + 'w/bai', anh: 'anh/tin/abcdef012345.webp', khu_vuc_24: false, ...o,
});
const than = (khoi, o = {}) => ({
  ma: 'abcdef012345', tieu_de: 'Tiêu đề bài', ngay: '2026-12-05T08:21:00+07:00', don_vi: '', lien_ket: GOC + 'w/bai',
  cap_nhat: '2026-12-15T14:00:00+07:00', khoi, ...o,
});
const KHOI = [
  { loai: 'doan', chu: 'Câu dẫn in đậm.', dam: true },
  { loai: 'anh', anh: 'anh/tin/abcdef012345-1.webp', anh_goc: GOC + 'documents/d/pc07/x-jpg', chu_thich: 'Chú thích', rong: 960, cao: 640 },
  { loai: 'tieu_de', chu: 'Đối với hộ gia đình:' },
  { loai: 'ds', kieu: 'cham', muc: ['Một', 'Hai'] },
  { loai: 'ds', kieu: 'so', muc: ['Bước 1'] },
  { loai: 'doan', chu: 'Đoạn thường.', dam: false },
];

test('docHash: #<mục>/<mã 12 ký tự hex> mở bài; #<mục> mở danh sách; khác thì bỏ qua', () => {
  assert.deepEqual(docHash('#huong-dan/abcdef012345'), { muc: 'huong-dan', ma: 'abcdef012345' });
  assert.deepEqual(docHash('#tin-pccc/abcdef012345'), { muc: 'tin-pccc', ma: 'abcdef012345' });
  assert.deepEqual(docHash('#tin-pccc'), { muc: 'tin-pccc', ma: '' });
  assert.deepEqual(docHash('#huong-dan/../../x'), { muc: 'huong-dan', ma: '' });
  assert.equal(docHash('#tro-ly'), null);
  assert.equal(docHash(''), null);
  assert.equal(docHash('#van-ban/abcdef012345'), null);
});

test('duongBai: tệp thân bài theo mục, chỉ nhận mã hợp lệ', () => {
  assert.equal(duongBai('huong-dan', 'abcdef012345'), 'du-lieu/huong-dan/abcdef012345.json');
  assert.equal(duongBai('tin-pccc', 'abcdef012345'), 'du-lieu/tin/abcdef012345.json');
  assert.equal(duongBai('tin-pccc', '../x'), '');
  assert.equal(duongBai('van-ban', 'abcdef012345'), '');
});

test('docBai: giữ khối hợp lệ; bỏ loại lạ, chữ không phải chuỗi, ảnh ngoài kho hoặc khác mã bài', () => {
  const b = docBai(than([
    ...KHOI,
    { loai: 'html', chu: '<b>x</b>' },
    { loai: 'doan', chu: { a: 1 }, dam: false },
    { loai: 'anh', anh: 'anh/tin/000000000000-1.webp', chu_thich: '' },
    { loai: 'anh', anh: 'https://trang-la.example.com/a.webp', chu_thich: '' },
    { loai: 'anh', anh: 'anh/tin/abcdef012345-1.webp/../../x.webp', chu_thich: '' },
    { loai: 'ds', kieu: 'cham', muc: 'x' },
    null,
  ]), tin());
  assert.deepEqual(b.khoi.map((k) => k.loai), ['doan', 'anh', 'tieu_de', 'ds', 'ds', 'doan']);
  assert.equal(b.khoi[1].rong, 960);
  assert.equal(docBai(than(KHOI, { ma: '000000000000' }), tin()), null, 'tệp của bài khác');
  assert.equal(docBai(null, tin()), null);
  assert.equal(docBai(than('x'), tin()), null);
  assert.equal(docBai(than([]), tin()), null);
});

test('tenDonVi: đơn vị ở danh sách, không có thì đơn vị trong bài, không có thì tên Phòng', () => {
  assert.equal(tenDonVi(tin({ don_vi: 'Đội Chữa cháy và CNCH Khu vực 24' }), { donVi: 'X' }, NGUON), 'Đội Chữa cháy và CNCH Khu vực 24');
  assert.equal(tenDonVi(tin(), { donVi: 'Đội Chữa cháy và CNCH Khu vực 16' }, NGUON), 'Đội Chữa cháy và CNCH Khu vực 16');
  assert.equal(tenDonVi(tin(), null, NGUON), NGUON);
});

const chuTrong = (n) => [n.textContent, ...n.children.map(chuTrong)].join(' ');

test('veBai: tiêu đề, ngày, thân bài theo khối, nguồn đầy đủ + liên kết bài gốc mở tab mới', () => {
  const document = taoDomGia();
  const khung = document.createElement('article');
  veBai(khung, tin(), docBai(than(KHOI), tin()), NGUON, 'huong-dan');
  const h = khung.querySelector('h3');
  assert.equal(h.textContent, 'Tiêu đề bài');
  assert.equal(h.getAttribute('tabindex'), '-1');
  const ve = khung.querySelectorAll('a').filter((a) => a.className.includes('bai-ve'));
  assert.ok(ve.length >= 1 && ve.every((a) => a.href === '#huong-dan'), 'liên kết quay lại danh sách');
  assert.match(chuTrong(khung.querySelector('.bai-meta')), /05\/12\/2026, 08:21/);
  const p = khung.querySelectorAll('p').filter((x) => x.className.includes('bai-p'));
  assert.deepEqual(p.map((x) => x.textContent), ['Câu dẫn in đậm.', 'Đoạn thường.']);
  assert.ok(p[0].className.includes('dam'));
  assert.equal(khung.querySelector('h4').textContent, 'Đối với hộ gia đình:');
  assert.deepEqual(khung.querySelector('ul').children.map((li) => li.textContent), ['Một', 'Hai']);
  assert.deepEqual(khung.querySelector('ol').children.map((li) => li.textContent), ['Bước 1']);
  const img = khung.querySelector('img');
  assert.equal(img.src, 'anh/tin/abcdef012345-1.webp');
  assert.equal(img.width, 960);
  assert.equal(img.loading, 'lazy');
  assert.equal(khung.querySelector('figcaption').textContent, 'Chú thích');
  assert.ok(typeof img.onerror === 'function', 'ảnh lỗi thì bỏ ảnh');
  const ng = khung.querySelector('.bai-nguon');
  assert.equal(ng.children[0].textContent, `Nguồn: ${NGUON}, `);
  const a = ng.querySelector('a');
  assert.equal(a.href, GOC + 'w/bai');
  assert.equal(a.textContent, GOC + 'w/bai');
  assert.equal(a.target, '_blank');
  assert.equal(a.rel, 'noopener noreferrer');
});

test('veBai: ảnh lỗi tải thì bỏ cả khung ảnh', () => {
  const document = taoDomGia();
  const khung = document.createElement('article');
  veBai(khung, tin(), docBai(than(KHOI), tin()), NGUON, 'tin-pccc');
  const img = khung.querySelector('img');
  img.onerror();
  assert.equal(khung.querySelector('figure'), null);
});

test('veBai: chưa chép được bài thì báo, vẫn ghi nguồn có liên kết bài gốc', () => {
  const document = taoDomGia();
  const khung = document.createElement('article');
  veBai(khung, tin({ don_vi: 'Đội Chữa cháy và CNCH Khu vực 24' }), null, NGUON, 'tin-pccc');
  assert.match(chuTrong(khung), /Bài này chưa chép được về trang/);
  const ng = khung.querySelector('.bai-nguon');
  assert.equal(ng.children[0].textContent, 'Nguồn: Đội Chữa cháy và CNCH Khu vực 24, ');
  assert.equal(ng.querySelector('a').href, GOC + 'w/bai');
  assert.ok(khung.querySelectorAll('a').some((a) => a.href === '#tin-pccc'));
});

test('bai.js: chỉ textContent, không đường dẫn PC07', () => {
  const s = readFileSync(new URL('../thu/js/bai.js', import.meta.url), 'utf8');
  assert.ok(!/innerHTML|insertAdjacentHTML|outerHTML|document\.write/.test(s));
  assert.ok(!s.includes('hochiminhcity'));
  assert.ok(s.includes("'noopener noreferrer'") && s.includes("'_blank'"));
});

test('thân bài trong kho: đọc được đủ khối theo danh sách', () => {
  for (const [muc, tep, thu] of [['tin-pccc', 'tin.json', 'tin'], ['huong-dan', 'huong-dan.json', 'huong-dan']]) {
    const ds = JSON.parse(readFileSync(new URL(`../thu/du-lieu/${tep}`, import.meta.url), 'utf8')).tin;
    const co = new Set(readdirSync(new URL(`../thu/du-lieu/${thu}/`, import.meta.url)));
    for (const t of ds) {
      if (!co.has(`${t.ma}.json`)) continue;
      const raw = JSON.parse(readFileSync(new URL(`../thu/du-lieu/${thu}/${t.ma}.json`, import.meta.url), 'utf8'));
      const b = docBai(raw, t);
      assert.ok(b, `${muc}/${t.ma}`);
      assert.equal(b.khoi.length, raw.khoi.length, `${muc}/${t.ma}: không khối nào bị lọc`);
    }
  }
});
