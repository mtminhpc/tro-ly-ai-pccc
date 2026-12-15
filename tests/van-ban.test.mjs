// Mục "Văn bản pháp luật" (Board 15/12): đọc du-lieu/van-ban.json (tools/xuat_van_ban.py), nhóm theo loại,
// nhãn sắp có hiệu lực + nhãn sửa đổi, chỉ textContent; giờ cập nhật dữ liệu.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { docVanBan, nhomVanBan, veVanBan, THU_TU_LOAI } from '../thu/js/van-ban.js';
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

test('veVanBan: nhóm có tiêu đề + số văn bản; sắp có hiệu lực có nhãn ngày; nhãn sửa đổi hiện rõ; lĩnh vực khác', () => {
  const document = taoDomGia();
  const khung = document.createElement('div');
  veVanBan(khung, [
    vb({ nhan_canh_bao: 'ĐÃ BỊ SỬA ĐỔI bởi Luật 118/2025/QH15' }),
    vb({ so_hieu: '40/2026/QH16', trang_thai: 'SAP-CO-HIEU-LUC', ngay_hieu_luc: '01/01/2028', nhan_canh_bao: 'SẮP CÓ HIỆU LỰC - chưa áp dụng' }),
    vb({ loai: 'QCVN-TCVN', so_hieu: 'QCVN 17:2018/BXD', linh_vuc: 'Lĩnh vực khác' }),
  ]);
  const nhom = khung.querySelectorAll('section');
  assert.equal(nhom.length, 2);
  assert.equal(nhom[0].querySelector('h3').textContent, 'Luật (2)');
  assert.equal(nhom[1].querySelector('h3').textContent, 'QCVN-TCVN (1)');
  const the = khung.querySelectorAll('li');
  assert.equal(the.length, 3);
  assert.equal(the[0].querySelector('.vb-so').textContent, 'Luật 55/2024/QH15');
  assert.equal(the[0].querySelector('.vb-sua').textContent, 'ĐÃ BỊ SỬA ĐỔI bởi Luật 118/2025/QH15');
  assert.equal(the[0].querySelector('.vb-sap'), null);
  assert.match(chuTrong(the[0]), /Ban hành 29\/11\/2024/);
  assert.match(chuTrong(the[0]), /hiệu lực từ 01\/07\/2025/);
  assert.equal(the[1].querySelector('.vb-sap').textContent, 'Sắp có hiệu lực từ 01/01/2028');
  assert.equal(the[2].querySelector('.vb-so').textContent, 'QCVN 17:2018/BXD', 'QCVN không thêm chữ loại');
  assert.equal(the[2].querySelector('.vb-lv').textContent, 'Lĩnh vực khác');
  assert.equal(the[0].querySelector('.vb-lv'), null, 'PCCC không gắn nhãn lĩnh vực');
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

test('index.html: mục văn bản và script van-ban nạp qua dau-trang.js', () => {
  const html = doc('../thu/index.html');
  assert.match(html, /<div class="vb-nhom" id="vb-ds"><\/div>/);
  assert.match(doc('../thu/js/dau-trang.js'), /from '\.\/van-ban\.js'/);
});
