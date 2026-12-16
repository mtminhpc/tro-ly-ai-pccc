// Mục "Văn bản pháp luật" (Board 15/12): đọc du-lieu/van-ban.json (tools/xuat_van_ban.py), nhóm theo loại,
// nhãn sắp có hiệu lực + nhãn sửa đổi, chỉ textContent; giờ cập nhật dữ liệu.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { docVanBan, nhomVanBan, veVanBan, THU_TU_LOAI, nhanNgan, tenNgan, locVanBan, veThanhLoai, khoaNgay, cauDauNhan } from '../thu/js/van-ban.js';
import { gioDuLieu } from '../thu/js/tin.js';
import { laNgayISO } from '../thu/js/hieu-luc.js';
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
  const rong = docVanBan(null);
  assert.equal(rong.capNhat, '');
  assert.deepEqual(rong.vanBan, []);
  assert.match(rong.h, /^\d{4}-\d{2}-\d{2}$/);
  assert.deepEqual(docVanBan({ van_ban: 'x' }).vanBan, []);
});

test('nhomVanBan: Luật, Nghị định, Thông tư, QCVN-TCVN, Quyết định, Văn bản hợp nhất rồi loại khác; giữ thứ tự trong nhóm', () => {
  assert.deepEqual(THU_TU_LOAI, ['Luật', 'Nghị định', 'Thông tư', 'QCVN-TCVN', 'Quyết định', 'Nghị quyết', 'Văn bản hợp nhất']);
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
// Trường HL-THEO-NGAY (TL2): tuỳ chọn, có thì phải đúng khuôn. Rác bị chặn ở đây trước khi gộp (trang chọn mở, L9).
const TRUONG_HL = ['ma_van_ban', 'ngay_hieu_luc_iso', 'ngay_het_hieu_luc_iso', 'sua_doi'];
function kiemTruongHL(x) {
  const ten = x.so_hieu;
  if ('ma_van_ban' in x) assert.match(x.ma_van_ban, /^[a-z0-9]+(-[a-z0-9]+)*$/, `${ten}: ma_van_ban`);
  for (const k of ['ngay_hieu_luc_iso', 'ngay_het_hieu_luc_iso']) if (k in x) assert.ok(laNgayISO(x[k]), `${ten}: ${k}`);
  if (x.ngay_hieu_luc_iso && x.ngay_het_hieu_luc_iso) assert.ok(x.ngay_het_hieu_luc_iso >= x.ngay_hieu_luc_iso, `${ten}: HET >= HL`);
  if ('sua_doi' in x) {
    assert.ok(Array.isArray(x.sua_doi) && x.sua_doi.length, `${ten}: sua_doi là mảng không rỗng`);
    for (const s of x.sua_doi) {
      assert.deepEqual(Object.keys(s).sort(), ['boi', 'tu_ngay'], `${ten}: sua_doi {boi, tu_ngay}`);
      assert.ok(typeof s.boi === 'string' && s.boi.trim() && !s.boi.includes('@'), `${ten}: sua_doi.boi`);
      assert.ok(laNgayISO(s.tu_ngay), `${ten}: sua_doi.tu_ngay`);
    }
  }
}
test('kiemTruongHL: rác làm test đỏ', () => {
  const goc = { so_hieu: 'x' };
  for (const rac of [{ ma_van_ban: 'Luat 55' }, { ngay_hieu_luc_iso: '2027-02-30' }, { ngay_het_hieu_luc_iso: '31/12/2026' },
    { ngay_hieu_luc_iso: '2027-01-01', ngay_het_hieu_luc_iso: '2026-12-31' }, { sua_doi: [] }, { sua_doi: 'x' },
    { sua_doi: [{ boi: 'L42@2027-03-01', tu_ngay: '2027-03-01' }] }, { sua_doi: [{ boi: 'L42', tu_ngay: '01/03/2027' }] }]) {
    assert.throws(() => kiemTruongHL({ ...goc, ...rac }), JSON.stringify(rac));
  }
  kiemTruongHL({ ...goc, ma_van_ban: 'luat-55-2024', ngay_hieu_luc_iso: '2025-07-01', sua_doi: [{ boi: 'Luật 42/2026/QH16', tu_ngay: '2027-03-01' }] });
});
test('van-ban.json: đúng khuôn, có cap_nhat +07:00, không có đường dẫn tệp hay thư mục máy', () => {
  const tho = doc('../thu/du-lieu/van-ban.json');
  const d = JSON.parse(tho);
  assert.match(d.cap_nhat, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+07:00$/);
  assert.ok(Array.isArray(d.van_ban) && d.van_ban.length > 20, 'có danh sách');
  const TRUONG = ['so_hieu', 'loai', 'co_quan', 'ngay_ban_hanh', 'ngay_hieu_luc', 'mo_ta', 'trang_thai', 'nhan_canh_bao', 'linh_vuc'];
  for (const x of d.van_ban) {
    assert.deepEqual(Object.keys(x).filter((k) => !TRUONG_HL.includes(k)).sort(), [...TRUONG].sort(), x.so_hieu);
    kiemTruongHL(x);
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

/* ---------- HL-THEO-NGAY Đợt 1: tự chuyển theo ngày giờ VN, câu đầu nhãn M1–M6, bản hợp nhất ---------- */
const CAP = '2026-12-16T20:00:00+07:00';
const QCVN26 = vb({ so_hieu: 'QCVN 01:2026/BXD (kèm TT 46/2026/TT-BXD)', loai: 'QCVN-TCVN', ngay_hieu_luc: '01/01/2027', trang_thai: 'SAP-CO-HIEU-LUC',
  ma_van_ban: 'qcvn-01-2026-bxd', ngay_hieu_luc_iso: '2027-01-01', nhan_canh_bao: 'Đến hết 31/12/2026 áp QCVN 01:2021/BXD; từ 01/01/2027 áp bản này thay cho QCVN 01:2021/BXD.' });
const QCVN21 = vb({ so_hieu: 'QCVN 01:2021/BXD (TT 01/2021/TT-BXD)', loai: 'QCVN-TCVN', ngay_hieu_luc: '05/07/2021', ma_van_ban: 'qcvn-01-2021-bxd',
  ngay_hieu_luc_iso: '2021-07-05', ngay_het_hieu_luc_iso: '2026-12-31', nhan_canh_bao: 'Được thay bằng QCVN 01:2026/BXD từ 01/01/2027.' });
const KHONG_NGAY = vb({ so_hieu: 'TCVN 9385:2012', loai: 'QCVN-TCVN', ngay_hieu_luc: '', nhan_canh_bao: '' });
const VBHN58 = vb({ so_hieu: '58/VBHN-VPQH', loai: 'Văn bản hợp nhất', ma_van_ban: 'vbhn-58-vpqh', ngay_het_hieu_luc_iso: '2027-02-28',
  sua_doi: [{ boi: 'Luật 42/2026/QH16', tu_ngay: '2027-03-01' }], nhan_canh_bao: 'Hợp nhất Luật 55/2024.' });
const L55 = vb({ ma_van_ban: 'luat-55-2024', ngay_hieu_luc_iso: '2025-07-01', nhan_canh_bao: 'ĐÃ BỊ SỬA ĐỔI bởi Luật 118/2025/QH15 …',
  sua_doi: [{ boi: 'Luật 118/2025/QH15', tu_ngay: '2026-07-01' }, { boi: 'Luật 42/2026/QH16', tu_ngay: '2027-03-01' }] });
const doc1 = (ds, h) => docVanBan({ cap_nhat: CAP, van_ban: ds }, h);
const mot = (x, h) => doc1([x], h).vanBan[0];

test('docVanBan theo ngày: QCVN 01:2026 SAP thành CON ngày 2027-01-01, câu đầu M6; QCVN 01:2021 (het 2026-12-31) bị bỏ ngày 2027-01-01; không ngày giữ tĩnh', () => {
  const truoc = doc1([QCVN26, QCVN21, KHONG_NGAY], '2026-12-31');
  assert.equal(truoc.h, '2026-12-31');
  assert.deepEqual(truoc.vanBan.map((v) => v.trang_thai), ['SAP-CO-HIEU-LUC', 'CON-HIEU-LUC', 'CON-HIEU-LUC']);
  assert.equal(truoc.vanBan[0].nhan_canh_bao, 'SẮP CÓ HIỆU LỰC 01/01/2027, chưa áp dụng. ' + QCVN26.nhan_canh_bao);
  assert.equal(truoc.vanBan[1].nhan_canh_bao, 'CÒN HIỆU LỰC ĐẾN HẾT 31/12/2026. ' + QCVN21.nhan_canh_bao);
  const sau = doc1([QCVN26, QCVN21, KHONG_NGAY], '2027-01-01');
  assert.deepEqual(sau.vanBan.map((v) => v.so_hieu), [QCVN26.so_hieu, KHONG_NGAY.so_hieu]);
  assert.equal(sau.vanBan[0].trang_thai, 'CON-HIEU-LUC');
  assert.equal(sau.vanBan[0].nhan_canh_bao, 'ĐÃ CÓ HIỆU LỰC từ 01/01/2027. ' + QCVN26.nhan_canh_bao);
  assert.equal(sau.vanBan[0].nhan_goc, QCVN26.nhan_canh_bao);
  assert.equal(sau.vanBan[1].nhan_canh_bao, '');
  assert.equal(sau.vanBan[1].trang_thai, 'CON-HIEU-LUC');
});

test('VBHN 58: ngày 2027-02-28 câu đầu M2a, không cờ; ngày 2027-03-01 cờ tham_khao, nhãn ngắn Tham khảo, câu đầu M2b, vẫn trong danh sách', () => {
  const a = mot(VBHN58, '2027-02-28');
  assert.equal(a.tham_khao, false);
  assert.equal(a.nhan_canh_bao, 'BẢN HỢP NHẤT ĐÚNG ĐẾN 28/02/2027. Hợp nhất Luật 55/2024.');
  const b = mot(VBHN58, '2027-03-01');
  assert.ok(b, 'vẫn trong danh sách');
  assert.equal(b.tham_khao, true);
  assert.equal(b.trang_thai, 'CON-HIEU-LUC');
  assert.deepEqual(nhanNgan(b), { chu: 'Tham khảo', kieu: 'khac' });
  assert.equal(b.nhan_canh_bao, 'BẢN HỢP NHẤT CHỈ ĐÚNG ĐẾN 28/02/2027, nay chỉ để tham khảo. Hợp nhất Luật 55/2024.');
});

test('cauDauNhan: đủ M1–M6, đúng thứ tự ưu tiên, không mẫu nào thì ""', () => {
  const c = (x, h) => mot(vb({ nhan_canh_bao: '', ...x }), h).nhan_canh_bao;
  // M1 trước M4 (văn bản sắp có hiệu lực cũng có sửa đổi sắp tới)
  assert.equal(c({ trang_thai: 'SAP-CO-HIEU-LUC', ngay_hieu_luc_iso: '2027-03-01', sua_doi: [{ boi: 'X', tu_ngay: '2027-06-01' }] }, '2027-01-01'),
    'SẮP CÓ HIỆU LỰC 01/03/2027, chưa áp dụng.');
  assert.equal(c({ loai: 'Văn bản hợp nhất', ngay_het_hieu_luc_iso: '2027-02-28' }, '2027-02-28'), 'BẢN HỢP NHẤT ĐÚNG ĐẾN 28/02/2027.');
  assert.equal(c({ loai: 'Văn bản hợp nhất', ngay_het_hieu_luc_iso: '2027-02-28' }, '2027-03-01'), 'BẢN HỢP NHẤT CHỈ ĐÚNG ĐẾN 28/02/2027, nay chỉ để tham khảo.');
  // M3 trước M4
  assert.equal(c({ ngay_het_hieu_luc_iso: '2027-12-31', sua_doi: [{ boi: 'X', tu_ngay: '2027-06-01' }] }, '2027-01-01'), 'CÒN HIỆU LỰC ĐẾN HẾT 31/12/2027.');
  // M4: ngày sửa đổi gần nhất > h
  assert.equal(c({ sua_doi: [{ boi: 'X', tu_ngay: '2027-09-01' }, { boi: 'Y', tu_ngay: '2027-03-01' }] }, '2027-01-01'), 'SẼ BỊ SỬA ĐỔI từ 01/03/2027.');
  // M5: muộn nhất trong (cap_nhat, h]; sửa đổi trước ngày xuất không sinh câu
  assert.equal(c({ sua_doi: [{ boi: 'X', tu_ngay: '2027-01-01' }, { boi: 'Y', tu_ngay: '2027-03-01' }] }, '2027-03-05'), 'ĐÃ BỊ SỬA ĐỔI từ 01/03/2027.');
  assert.equal(c({ sua_doi: [{ boi: 'X', tu_ngay: '2026-07-01' }] }, '2027-03-05'), '');
  // M6
  assert.equal(c({ trang_thai: 'SAP-CO-HIEU-LUC', ngay_hieu_luc_iso: '2027-01-01' }, '2027-01-02'), 'ĐÃ CÓ HIỆU LỰC từ 01/01/2027.');
  assert.equal(c({}, '2027-01-02'), '');
  assert.equal(cauDauNhan({ trang_thai: 'CON-HIEU-LUC', loai: 'Luật', sap_sua: '', vua_sua: '' }, '2027-01-01'), '');
});

test('nhanNgan: Luật 55 có nhan_goc "ĐÃ BỊ SỬA ĐỔI…" và sửa đổi 2027-03-01 → "Sắp sửa đổi 01/03/2027" ngày 2027-02-28, "Đã sửa đổi" ngày 2027-03-01; sửa đổi trước cap_nhat không đổi nhãn cũ', () => {
  const a = mot(L55, '2027-02-28');
  assert.deepEqual(nhanNgan(a), { chu: 'Sắp sửa đổi 01/03/2027', kieu: 'sap' });
  assert.equal(a.nhan_canh_bao, 'SẼ BỊ SỬA ĐỔI từ 01/03/2027. ' + L55.nhan_canh_bao);
  const b = mot(L55, '2027-03-01');
  assert.deepEqual(nhanNgan(b), { chu: 'Đã sửa đổi', kieu: 'sua' });
  assert.equal(b.vua_sua, '2027-03-01');
  const c = mot(vb({ nhan_canh_bao: 'QUY ĐỊNH BẮT BUỘC', sua_doi: [{ boi: 'X', tu_ngay: '2026-07-01' }] }), '2027-01-01');
  assert.deepEqual(nhanNgan(c), { chu: 'Bắt buộc', kieu: 'khac' });
  assert.deepEqual(nhanNgan(mot(QCVN26, '2026-12-20')), { chu: 'Sắp hiệu lực 01/01/2027', kieu: 'sap' });
});

test('docVanBan: trường ngày, mã, sửa đổi sai khuôn thì bỏ trường đó (không ném lỗi)', () => {
  const v = mot(vb({ ma_van_ban: 'luat 55', ngay_hieu_luc_iso: '2025-7-1', ngay_het_hieu_luc_iso: 5,
    sua_doi: [{ boi: 'X', tu_ngay: '01/03/2027' }, { boi: '', tu_ngay: '2027-03-01' }, 'rác', { boi: 'Y', tu_ngay: '2027-03-01' }] }), '2027-01-01');
  assert.equal(v.ma_van_ban, '');
  assert.equal(v.ngay_hieu_luc_iso, '');
  assert.equal(v.ngay_het_hieu_luc_iso, '');
  assert.deepEqual(v.sua_doi, [{ boi: 'Y', tu_ngay: '2027-03-01' }]);
  assert.equal(v.sap_sua, '2027-03-01');
});

test('docVanBan: ngày mặc định không lùi quá ngày xuất dữ liệu (đồng hồ máy chậm)', () => {
  const d = docVanBan({ cap_nhat: '2099-01-01T00:00:00+07:00', van_ban: [QCVN21] });
  assert.equal(d.h, '2099-01-01');
  assert.deepEqual(d.vanBan, []);
});

test('docVanBan không gọi mạng; 500 mục vẫn chạy', () => {
  const cu = globalThis.fetch;
  globalThis.fetch = () => { throw new Error('không được gọi mạng'); };
  try {
    const ds = Array.from({ length: 600 }, (_, i) => ({ ...L55, so_hieu: `${i}/2024/QH15` }));
    assert.equal(doc1(ds, '2027-03-01').vanBan.length, 500);
  } finally { globalThis.fetch = cu; }
});

test('veVanBan: nhãn dài lớp "vb-sua sap" theo trạng thái ĐÃ TÍNH', () => {
  const document = taoDomGia();
  const lop = (h) => {
    const khung = document.createElement('div');
    veVanBan(khung, doc1([QCVN26], h).vanBan);
    return khung.querySelector('.vb-sua').className;
  };
  assert.equal(lop('2026-12-20'), 'vb-sua sap');
  assert.equal(lop('2027-01-02'), 'vb-sua');
});

test('dau-trang.js gọi theoDoiDoiNgay đúng một lần, sau docVanBan', () => {
  const s = doc('../thu/js/dau-trang.js');
  assert.equal((s.match(/theoDoiDoiNgay\(/g) || []).length, 1);
  assert.match(s, /from '\.\/hieu-luc\.js'/);
  assert.ok(s.indexOf('.then(docVanBan)') < s.indexOf('theoDoiDoiNgay('));
  assert.ok(!/(?<![\w.])(?:Date\.now|getTimezoneOffset)/.test(doc('../thu/js/van-ban.js')), 'van-ban.js không tự tính ngày');
});
