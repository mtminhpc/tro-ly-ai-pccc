// Mục "Văn bản pháp luật" (Board 15/12): đọc du-lieu/van-ban.json (tools/xuat_van_ban.py), nhóm theo loại,
// nhãn sắp có hiệu lực + nhãn sửa đổi, chỉ textContent; giờ cập nhật dữ liệu.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { docVanBan, nhomVanBan, veVanBan, THU_TU_LOAI, nhanNgan, tenNgan, locVanBan, veThanhLoai, khoaNgay } from '../thu/js/van-ban.js';
import { gioDuLieu } from '../thu/js/tin.js';
import { taoDomGia } from './gia-dom.mjs';

const doc = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

const vb = (x = {}) => ({
  so_hieu: '55/2024/QH15', loai: 'Luật', co_quan: 'Quốc hội', ngay_ban_hanh: '29/11/2024', ngay_hieu_luc: '01/07/2025',
  mo_ta: 'Luật Phòng cháy, chữa cháy và cứu nạn, cứu hộ', trang_thai: 'CON-HIEU-LUC', nhan_canh_bao: '', linh_vuc: 'PCCC', ...x,
});

test('gioDuLieu: "Dữ liệu cập nhật gần nhất lúc: HH:MM ngày DD/MM/YYYY"', () => {
  assert.equal(gioDuLieu('2026-12-15T14:05:00+07:00'), 'Dữ liệu cập nhật gần nhất lúc: 14:05 ngày 15/12/2026');
  assert.equal(gioDuLieu(''), 'Dữ liệu cập nhật gần nhất lúc: chưa rõ');
  assert.equal(gioDuLieu(null), 'Dữ liệu cập nhật gần nhất lúc: chưa rõ');
});

test('docVanBan: lọc dòng sai khuôn, chỉ nhận còn/sắp có hiệu lực, chỉ chuỗi', () => {
  const d = docVanBan({
    cap_nhat: '2026-12-15T21:00:00+07:00',
    van_ban: [vb(), vb({ so_hieu: '' }), vb({ trang_thai: 'HET-HIEU-LUC' }), vb({ loai: 7 }), null, 'x',
      vb({ so_hieu: '40/2026/QH16', trang_thai: 'SAP-CO-HIEU-LUC', ngay_hieu_luc: '01/01/2028', mo_ta: { a: 1 } })],
  });
  assert.equal(d.capNhat, '2026-12-15T21:00:00+07:00');
  assert.deepEqual(d.vanBan.map((x) => x.so_hieu), ['55/2024/QH15', '40/2026/QH16']);
  assert.equal(d.vanBan[1].mo_ta, '');
  assert.deepEqual(docVanBan(null), { capNhat: '', vanBan: [] });
  assert.deepEqual(docVanBan({ van_ban: 'x' }).vanBan, []);
});

test('nhomVanBan: Luật, Nghị định, Thông tư, QCVN-TCVN, Quyết định, Văn bản hợp nhất rồi loại khác; giữ thứ tự trong nhóm', () => {
  assert.deepEqual(THU_TU_LOAI, ['Luật', 'Nghị định', 'Thông tư', 'QCVN-TCVN', 'Quyết định', 'Văn bản hợp nhất']);
  const ds = [vb({ loai: 'Quyết định', so_hieu: 'Q' }), vb({ loai: 'Khác', so_hieu: 'K' }), vb({ loai: 'Văn bản hợp nhất', so_hieu: 'H' }), vb({ loai: 'Thông tư', so_hieu: 'T1' }),
    vb({ loai: 'Luật', so_hieu: 'L' }), vb({ loai: 'Thông tư', so_hieu: 'T2' }), vb({ loai: 'QCVN-TCVN', so_hieu: 'Q1' }), vb({ loai: 'Nghị định', so_hieu: 'N' })];
  const n = nhomVanBan(ds);
  assert.deepEqual(n.map((x) => x.loai), ['Luật', 'Nghị định', 'Thông tư', 'QCVN-TCVN', 'Quyết định', 'Văn bản hợp nhất', 'Khác']);
  assert.deepEqual(n[2].ds.map((x) => x.so_hieu), ['T1', 'T2']);
});

const chuTrong = (n) => [n.textContent, ...n.children.map(chuTrong)].join(' ');

test('khoaNgay + nhomVanBan (Board 15/12 khuya): trong nhóm xếp ngày ban hành mới nhất trước; chỉ ghi năm xếp sau ngày đủ cùng năm; không ngày cuối cùng', () => {
  assert.ok(khoaNgay('29/11/2024') > khoaNgay('2024'));
  assert.ok(khoaNgay('2024') > khoaNgay('31/12/2023'));
  assert.equal(khoaNgay(''), -1);
  const n = nhomVanBan([
    vb({ so_hieu: 'A', ngay_ban_hanh: '2019' }), vb({ so_hieu: 'B', ngay_ban_hanh: '20/11/2026' }),
    vb({ so_hieu: 'C', ngay_ban_hanh: '' }), vb({ so_hieu: 'D', ngay_ban_hanh: '21/11/2019' }), vb({ so_hieu: 'E', ngay_ban_hanh: '01/07/2025' }),
  ]);
  assert.deepEqual(n[0].ds.map((x) => x.so_hieu), ['B', 'E', 'D', 'A', 'C']);
});

test('nhanNgan: nhãn ngắn cho dòng gọn', () => {
  assert.deepEqual(nhanNgan(vb({ trang_thai: 'SAP-CO-HIEU-LUC', ngay_hieu_luc: '01/03/2027', nhan_canh_bao: 'SẮP CÓ HIỆU LỰC - chưa áp dụng' })), { chu: 'Sắp hiệu lực 01/03/2027', kieu: 'sap' });
  assert.deepEqual(nhanNgan(vb({ nhan_canh_bao: 'ĐÃ BỊ SỬA ĐỔI bởi Luật 118/2025/QH15 (Điều 10…)' })), { chu: 'Đã sửa đổi', kieu: 'sua' });
  assert.deepEqual(nhanNgan(vb({ nhan_canh_bao: 'ĐÃ BỊ SỬA TIẾP bởi NĐ 58/2026' })), { chu: 'Đã sửa đổi', kieu: 'sua' });
  assert.deepEqual(nhanNgan(vb({ nhan_canh_bao: 'VĂN BẢN SỬA ĐỔI Luật PCCC 55/2024/QH15' })), { chu: 'Văn bản sửa đổi', kieu: 'sdoi' });
  assert.deepEqual(nhanNgan(vb({ nhan_canh_bao: 'VĂN BẢN HỢP NHẤT NĐ 189/2025/NĐ-CP' })), { chu: 'Hợp nhất', kieu: 'khac' });
  assert.deepEqual(nhanNgan(vb({ nhan_canh_bao: 'QUY ĐỊNH BẮT BUỘC (thay vai trò…)' })), { chu: 'Bắt buộc', kieu: 'khac' });
  assert.deepEqual(nhanNgan(vb({ nhan_canh_bao: 'Chỉ thay phần an ninh trật tự…' })), { chu: 'Lưu ý', kieu: 'khac' });
  assert.equal(nhanNgan(vb()), null);
});

test('tenNgan: cắt ở ranh giới từ, tối đa 90 ký tự', () => {
  assert.equal(tenNgan('Luật PCCC'), 'Luật PCCC');
  const t = tenNgan('chữ '.repeat(60));
  assert.ok(t.length <= 90 && t.endsWith('…') && !t.includes('  '));
});

test('locVanBan: gõ không dấu theo số hiệu, tên, loại; lọc theo loại', () => {
  const ds = [vb(), vb({ so_hieu: '105/2025/NĐ-CP', loai: 'Nghị định', mo_ta: 'Quy định chi tiết Luật PCCC và CNCH' }),
    vb({ so_hieu: 'QCVN 06:2022/BXD (TT 06/2022/TT-BXD)', loai: 'QCVN-TCVN', mo_ta: 'An toàn cháy cho nhà và công trình' })];
  const so = (q, l) => locVanBan(ds, q, l).map((x) => x.so_hieu);
  assert.deepEqual(so('nd 105'), ['105/2025/NĐ-CP']);
  assert.deepEqual(so('nghi dinh'), ['105/2025/NĐ-CP']);
  assert.deepEqual(so('an toan chay'), ['QCVN 06:2022/BXD (TT 06/2022/TT-BXD)']);
  assert.deepEqual(so('qcvn 06'), ['QCVN 06:2022/BXD (TT 06/2022/TT-BXD)']);
  assert.deepEqual(so('PHÒNG CHÁY'), ['55/2024/QH15']);
  assert.equal(so('').length, 3);
  assert.deepEqual(so('', 'Luật'), ['55/2024/QH15']);
  assert.deepEqual(so('xyz'), []);
});


test('veVanBan: nhóm "Loại (số)"; mỗi văn bản một dòng gọn mở được (số hiệu, tên ngắn, ngày, nhãn ngắn), mở ra thấy đủ', () => {
  const document = taoDomGia();
  const khung = document.createElement('div');
  const dai = 'Luật sửa đổi, bổ sung một số điều của Luật Quản lý, sử dụng vũ khí, vật liệu nổ và công cụ hỗ trợ, Luật PCCC và CNCH';
  const n = veVanBan(khung, [
    vb({ nhan_canh_bao: 'ĐÃ BỊ SỬA ĐỔI bởi Luật 118/2025/QH15' }),
    vb({ so_hieu: '42/2026/QH16', trang_thai: 'SAP-CO-HIEU-LUC', ngay_ban_hanh: '20/11/2026', ngay_hieu_luc: '01/03/2027', mo_ta: dai, nhan_canh_bao: 'SẮP CÓ HIỆU LỰC - chưa áp dụng' }),
    vb({ loai: 'QCVN-TCVN', so_hieu: 'QCVN 17:2018/BXD', linh_vuc: 'Lĩnh vực khác', ngay_hieu_luc: '' }),
  ]);
  assert.equal(n, 3);
  const nhom = khung.querySelectorAll('section');
  assert.equal(nhom.length, 2);
  assert.equal(nhom[0].querySelector('h3').textContent, 'Luật (2)');
  assert.equal(nhom[1].querySelector('h3').textContent, 'QCVN-TCVN (1)');
  const the = khung.querySelectorAll('li');
  assert.equal(the.length, 3);
  // mới nhất trước: Luật 42/2026 trước Luật 55/2024
  assert.equal(the[0].querySelector('.vb-so').textContent, 'Luật 42/2026/QH16');
  assert.equal(the[0].querySelector('.vb-nhan').textContent, 'Sắp hiệu lực 01/03/2027');
  assert.ok(the[0].querySelector('.vb-ten').textContent.length <= 90);
  assert.equal(the[0].querySelector('.vb-mt').textContent, dai, 'mở dòng thấy đủ mô tả');
  assert.equal(the[0].querySelector('.vb-ngay').textContent, 'Ban hành 20/11/2026');
  assert.ok(the[0].querySelector('details') && the[0].querySelector('summary'));
  assert.equal(the[1].querySelector('.vb-so').textContent, 'Luật 55/2024/QH15');
  assert.equal(the[1].querySelector('.vb-nhan').textContent, 'Đã sửa đổi');
  assert.equal(the[1].querySelector('.vb-sua').textContent, 'ĐÃ BỊ SỬA ĐỔI bởi Luật 118/2025/QH15');
  assert.equal(the[1].querySelector('.vb-ngay').textContent, 'Ban hành 29/11/2024 · Hiệu lực 01/07/2025');
  assert.match(chuTrong(the[1]), /Quốc hội/);
  assert.equal(the[2].querySelector('.vb-so').textContent, 'QCVN 17:2018/BXD', 'QCVN không thêm chữ loại');
  assert.equal(the[2].querySelector('.vb-lv').textContent, 'Lĩnh vực khác');
  assert.equal(the[1].querySelector('.vb-lv'), null, 'PCCC không gắn nhãn lĩnh vực');
  assert.equal(the[2].querySelector('.vb-nhan'), null);
});

test('veVanBan: lọc theo ô gõ và loại; không thấy thì báo', () => {
  const document = taoDomGia();
  const khung = document.createElement('div');
  const ds = [vb(), vb({ so_hieu: '105/2025/NĐ-CP', loai: 'Nghị định' })];
  assert.equal(veVanBan(khung, ds, { q: '105' }), 1);
  assert.equal(khung.querySelectorAll('section').length, 1);
  assert.equal(veVanBan(khung, ds, { loai: 'Luật' }), 1);
  assert.equal(veVanBan(khung, ds, { q: 'khong co' }), 0);
  assert.match(chuTrong(khung), /Không thấy văn bản/);
});

test('veThanhLoai: nút "Tất cả" + từng loại kèm số, đánh dấu loại đang chọn', () => {
  const document = taoDomGia();
  const thanh = document.createElement('div');
  veThanhLoai(thanh, [vb(), vb({ loai: 'Nghị định', so_hieu: 'N1' }), vb({ loai: 'Nghị định', so_hieu: 'N2' })], 'Nghị định');
  const nut = thanh.querySelectorAll('button');
  assert.deepEqual(nut.map((b) => b.textContent), ['Tất cả (3)', 'Luật (1)', 'Nghị định (2)']);
  assert.deepEqual(nut.map((b) => b.getAttribute('aria-pressed')), ['false', 'false', 'true']);
  assert.deepEqual(nut.map((b) => b.dataset.loai), ['', 'Luật', 'Nghị định']);
});

test('veVanBan: chèn chữ thuần, không chèn HTML', () => {
  const document = taoDomGia();
  const khung = document.createElement('div');
  veVanBan(khung, [vb({ mo_ta: '<img src=x onerror=alert(1)>' })]);
  assert.equal(khung.querySelector('.vb-mt').textContent, '<img src=x onerror=alert(1)>');
  const s = doc('../thu/js/van-ban.js');
  assert.ok(!/innerHTML|insertAdjacentHTML|outerHTML/.test(s), 'chỉ textContent');
});

/* ---------- Tệp dữ liệu thật ---------- */
test('van-ban.json: đúng khuôn, có cap_nhat +07:00, không có đường dẫn tệp hay thư mục máy', () => {
  const tho = doc('../thu/du-lieu/van-ban.json');
  const d = JSON.parse(tho);
  assert.match(d.cap_nhat, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+07:00$/);
  assert.ok(Array.isArray(d.van_ban) && d.van_ban.length > 20, 'có danh sách');
  const TRUONG = ['so_hieu', 'loai', 'co_quan', 'ngay_ban_hanh', 'ngay_hieu_luc', 'mo_ta', 'trang_thai', 'nhan_canh_bao', 'linh_vuc'];
  for (const x of d.van_ban) {
    assert.deepEqual(Object.keys(x).sort(), [...TRUONG].sort(), x.so_hieu);
    assert.ok(['CON-HIEU-LUC', 'SAP-CO-HIEU-LUC'].includes(x.trang_thai), x.so_hieu);
    assert.ok(THU_TU_LOAI.includes(x.loai), `${x.so_hieu}: loại ${x.loai}`);
    assert.ok(['PCCC', 'Lĩnh vực khác'].includes(x.linh_vuc), x.so_hieu);
  }
  assert.ok(!/\\|\.docx?\b|\.pdf\b|OneDrive|C:\/|Users\/|Con hieu luc|duong_dan|thu_muc|\bdòng \d/i.test(tho), 'không lộ đường dẫn, tên thư mục, số dòng nội bộ');
  const so = d.van_ban.map((x) => x.so_hieu);
  assert.equal(new Set(so).size, so.length, 'không trùng số hiệu');
  // V1: VBHN 02/2026 (Board duyệt) có mặt; V8: NĐ 118/2021 một mục; V3: không nhắc tệp nội bộ
  assert.ok(d.van_ban.some((x) => x.loai === 'Văn bản hợp nhất' && x.so_hieu.startsWith('02/2026/VBHN-NĐ-BTP')), 'có VBHN 02/2026');
  assert.equal(d.van_ban.filter((x) => x.so_hieu.startsWith('118/2021/NĐ-CP')).length, 1, 'NĐ 118/2021 một mục');
  for (const x of d.van_ban) {
    assert.ok(!/tệp|công văn|chưa điền số/i.test(`${x.mo_ta} ${x.nhan_canh_bao}`), x.so_hieu);
  }
});

test('index.html: mục văn bản có ô lọc nhanh, thanh chọn loại; script van-ban nạp qua dau-trang.js', () => {
  const html = doc('../thu/index.html');
  assert.match(html, /<div class="vb-nhom" id="vb-ds"><\/div>/);
  assert.match(html, /<input id="vb-loc" type="search"/);
  assert.match(html, /<div class="vb-thanh" id="vb-thanh" role="group" aria-label="Chọn loại văn bản"><\/div>/);
  assert.match(doc('../thu/js/dau-trang.js'), /from '\.\/van-ban\.js'/);
});
