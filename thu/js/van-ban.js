// Mục "Văn bản pháp luật": đọc du-lieu/van-ban.json (tools/xuat_van_ban.py xuất từ bảng phân loại).
// Board 15/12 khuya: dễ lướt — nhóm theo loại, trong nhóm ngày ban hành mới nhất trước; thanh chọn loại; ô lọc nhanh
// gõ không dấu; mỗi văn bản một dòng gọn (số hiệu, tên ngắn, ngày, nhãn ngắn) mở ra thấy đủ.
// Chèn chữ bằng textContent, không chèn HTML.
// HL-THEO-NGAY (TL2): trạng thái, cờ tham khảo, câu đầu nhãn tính MỘT LẦN khi nạp theo ngày giờ VN (quy tắc ở hieu-luc.js).
import { boDau } from './loi.js';
import { homNayVN, laNgayISO, ngayNen, thamKhaoNgay, trangThaiNgay } from './hieu-luc.js';

export const THU_TU_LOAI = ['Luật', 'Nghị định', 'Thông tư', 'QCVN-TCVN', 'Quyết định', 'Nghị quyết', 'Văn bản hợp nhất'];
const TRANG_THAI = ['CON-HIEU-LUC', 'SAP-CO-HIEU-LUC'];
const TRUONG = ['so_hieu', 'loai', 'co_quan', 'ngay_ban_hanh', 'ngay_hieu_luc', 'mo_ta', 'trang_thai', 'nhan_canh_bao', 'linh_vuc',
  'ma_van_ban', 'ngay_hieu_luc_iso', 'ngay_het_hieu_luc_iso'];
const LOAI_HOP_NHAT = 'Văn bản hợp nhất';
const MA = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const TEN_NGAN = 90;
const chuoi = (x) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim() : '');

const dmy = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

function docSuaDoi(x) {
  if (!Array.isArray(x)) return [];
  return x.filter((s) => s && typeof s === 'object' && chuoi(s.boi) && laNgayISO(s.tu_ngay))
    .map((s) => ({ boi: chuoi(s.boi), tu_ngay: s.tu_ngay }));
}

/** Câu đầu nhãn do máy sinh (thiết kế 4.4): mẫu đầu tiên khớp trong M1–M6; không khớp thì ''. */
export function cauDauNhan(v, h) {
  const hl = v.ngay_hieu_luc_iso, het = v.ngay_het_hieu_luc_iso, hopNhat = v.loai === LOAI_HOP_NHAT;
  if (v.trang_thai === 'SAP-CO-HIEU-LUC' && hl) return `SẮP CÓ HIỆU LỰC ${dmy(hl)}, chưa áp dụng.`;
  if (hopNhat && het && h <= het) return `BẢN HỢP NHẤT ĐÚNG ĐẾN ${dmy(het)}.`;
  if (hopNhat && het) return `BẢN HỢP NHẤT CHỈ ĐÚNG ĐẾN ${dmy(het)}, nay chỉ để tham khảo.`;
  if (het && h <= het) return `CÒN HIỆU LỰC ĐẾN HẾT ${dmy(het)}.`;
  if (v.sap_sua) return `SẼ BỊ SỬA ĐỔI từ ${dmy(v.sap_sua)}.`;
  if (v.vua_sua) return `ĐÃ BỊ SỬA ĐỔI từ ${dmy(v.vua_sua)}.`;
  if (v.trang_thai_goc === 'SAP-CO-HIEU-LUC' && v.trang_thai === 'CON-HIEU-LUC' && hl) return `ĐÃ CÓ HIỆU LỰC từ ${dmy(hl)}.`;
  return '';
}

/** Đọc, lọc van-ban.json và tính theo ngày h (mặc định: hôm nay giờ VN, không lùi quá ngày xuất); một vòng O(n).
 *  Văn bản hết hiệu lực theo ngày bị bỏ; bản hợp nhất không bao giờ bị bỏ vì ngày (quá ngày cuối: cờ tham khảo). */
export function docVanBan(d, h = ngayNen(homNayVN(), d?.cap_nhat)) {
  const kq = { capNhat: chuoi(d?.cap_nhat), vanBan: [], h };
  if (!Array.isArray(d?.van_ban)) return kq;
  const capNgay = laNgayISO(kq.capNhat.slice(0, 10)) ? kq.capNhat.slice(0, 10) : '';
  for (const x of d.van_ban.slice(0, 500)) {
    if (!x || typeof x !== 'object') continue;
    const v = Object.fromEntries(TRUONG.map((k) => [k, chuoi(x[k])]));
    if (!v.so_hieu || !v.loai || !TRANG_THAI.includes(v.trang_thai)) continue;
    if (!MA.test(v.ma_van_ban)) v.ma_van_ban = '';
    for (const k of ['ngay_hieu_luc_iso', 'ngay_het_hieu_luc_iso']) if (!laNgayISO(v[k])) v[k] = '';
    v.sua_doi = docSuaDoi(x.sua_doi);
    const hopNhat = v.loai === LOAI_HOP_NHAT;
    v.trang_thai_goc = v.trang_thai;
    v.trang_thai = trangThaiNgay(v.ngay_hieu_luc_iso, v.ngay_het_hieu_luc_iso, h, v.trang_thai, hopNhat);
    if (!TRANG_THAI.includes(v.trang_thai)) continue;
    v.tham_khao = thamKhaoNgay(v.ngay_het_hieu_luc_iso, h, hopNhat);
    const ngay = v.sua_doi.map((s) => s.tu_ngay).sort();
    v.sap_sua = ngay.find((n) => n > h) || '';
    v.vua_sua = capNgay ? (ngay.filter((n) => n > capNgay && n <= h).pop() || '') : '';
    v.nhan_goc = v.nhan_canh_bao;
    v.nhan_canh_bao = [cauDauNhan(v, h), v.nhan_goc].filter(Boolean).join(' ');
    kq.vanBan.push(v);
  }
  return kq;
}

/** Khoá xếp theo ngày ban hành: "dd/mm/yyyy" -> yyyymmdd; chỉ năm -> yyyy0000 (sau ngày đủ cùng năm); không có -> -1. */
export function khoaNgay(s) {
  let m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(chuoi(s));
  if (m) return +m[3] * 10000 + +m[2] * 100 + +m[1];
  m = /^(\d{4})$/.exec(chuoi(s));
  return m ? +m[1] * 10000 : -1;
}

/** Nhóm theo loại: thứ tự THU_TU_LOAI, loại lạ xếp sau; trong nhóm ngày ban hành mới nhất trước (giữ thứ tự khi bằng). */
export function nhomVanBan(ds) {
  const m = new Map();
  for (const v of ds) {
    if (!m.has(v.loai)) m.set(v.loai, []);
    m.get(v.loai).push(v);
  }
  const hang = (l) => { const i = THU_TU_LOAI.indexOf(l); return i < 0 ? THU_TU_LOAI.length : i; };
  return [...m.keys()].sort((a, b) => hang(a) - hang(b))
    .map((loai) => ({ loai, ds: [...m.get(loai)].sort((a, b) => khoaNgay(b.ngay_ban_hanh) - khoaNgay(a.ngay_ban_hanh)) }));
}

/** Nhãn ngắn cho dòng gọn (thiết kế 4.4); lời cảnh báo đầy đủ hiện khi mở dòng. Luật cũ áp lên phần chữ người soạn. */
export function nhanNgan(v) {
  if (v.trang_thai === 'SAP-CO-HIEU-LUC') {
    const ngay = v.ngay_hieu_luc_iso ? dmy(v.ngay_hieu_luc_iso) : v.ngay_hieu_luc;
    return { chu: ngay ? `Sắp hiệu lực ${ngay}` : 'Sắp hiệu lực', kieu: 'sap' };
  }
  if (v.tham_khao) return { chu: 'Tham khảo', kieu: 'khac' };
  if (v.sap_sua) return { chu: `Sắp sửa đổi ${dmy(v.sap_sua)}`, kieu: 'sap' };
  if (v.vua_sua) return { chu: 'Đã sửa đổi', kieu: 'sua' };
  const n = 'nhan_goc' in v ? v.nhan_goc : v.nhan_canh_bao;
  if (!n) return null;
  if (/^ĐÃ BỊ SỬA/.test(n)) return { chu: 'Đã sửa đổi', kieu: 'sua' };
  if (/^VĂN BẢN SỬA ĐỔI/.test(n)) return { chu: 'Văn bản sửa đổi', kieu: 'sdoi' };
  if (/^VĂN BẢN HỢP NHẤT/.test(n)) return { chu: 'Hợp nhất', kieu: 'khac' };
  if (/BẮT BUỘC/.test(n)) return { chu: 'Bắt buộc', kieu: 'khac' };
  return { chu: 'Lưu ý', kieu: 'khac' };
}

/** Tên ngắn: cắt ở ranh giới từ, tối đa n ký tự. */
export function tenNgan(s, n = TEN_NGAN) {
  s = chuoi(s);
  if (s.length <= n) return s;
  let c = s.slice(0, n - 1);
  const k = c.lastIndexOf(' ');
  if (k > n * 0.6) c = c.slice(0, k);
  return c.replace(/[\s,.;:–-]+$/, '') + '…';
}

/** Lọc: mọi từ gõ (không dấu) có trong loại + số hiệu + mô tả; loai rỗng = mọi loại. */
export function locVanBan(ds, q = '', loai = '') {
  const tu = boDau(q).split(/\s+/).filter(Boolean);
  return ds.filter((v) => {
    if (loai && v.loai !== loai) return false;
    if (!tu.length) return true;
    const chu = boDau(`${v.loai} ${v.so_hieu} ${v.mo_ta}`);
    return tu.every((w) => chu.includes(w));
  });
}

function tao(the, lop, chu) {
  const e = document.createElement(the);
  if (lop) e.className = lop;
  if (chu) e.textContent = chu;
  return e;
}

// QCVN-TCVN: số hiệu đã có chữ "QCVN"/"TCVN"; loại khác ghép tên loại: "Luật 55/2024/QH15"
const tenVanBan = (v) => (v.loai === 'QCVN-TCVN' ? v.so_hieu : `${v.loai} ${v.so_hieu}`);

function dongNgay(v) {
  const p = [];
  if (v.ngay_ban_hanh) p.push(`Ban hành ${v.ngay_ban_hanh}`);
  if (v.ngay_hieu_luc && v.trang_thai === 'CON-HIEU-LUC') p.push(`Hiệu lực ${v.ngay_hieu_luc}`);
  return p.join(' · ');
}

function theVanBan(v) {
  const li = tao('li', 'vb');
  const chiTiet = tao('details', 'vb-d');
  const tom = tao('summary', 'vb-dong');
  const dau = tao('span', 'vb-dau');
  dau.appendChild(tao('span', 'vb-so', tenVanBan(v)));
  const nhan = nhanNgan(v);
  if (nhan) dau.appendChild(tao('span', `vb-nhan ${nhan.kieu}`, nhan.chu));
  tom.appendChild(dau);
  if (v.mo_ta) tom.appendChild(tao('span', 'vb-ten', tenNgan(v.mo_ta)));
  const ngay = dongNgay(v);
  if (ngay) tom.appendChild(tao('span', 'vb-ngay', ngay));
  chiTiet.appendChild(tom);
  const than = tao('div', 'vb-chi');
  if (v.mo_ta) than.appendChild(tao('p', 'vb-mt', v.mo_ta));
  if (v.co_quan) than.appendChild(tao('p', 'vb-cq', `Cơ quan ban hành: ${v.co_quan}`));
  if (v.linh_vuc && v.linh_vuc !== 'PCCC') than.appendChild(tao('p', 'vb-lv', v.linh_vuc));
  if (v.nhan_canh_bao) than.appendChild(tao('p', v.trang_thai === 'SAP-CO-HIEU-LUC' ? 'vb-sua sap' : 'vb-sua', v.nhan_canh_bao));
  chiTiet.appendChild(than);
  li.appendChild(chiTiet);
  return li;
}

/** Vẽ các nhóm (đã lọc theo { q, loai }) vào khung; trả số văn bản hiện ra. */
export function veVanBan(khung, ds, { q = '', loai = '' } = {}) {
  khung.replaceChildren();
  const loc = locVanBan(ds, q, loai);
  for (const n of nhomVanBan(loc)) {
    const s = tao('section', 'vb-g');
    s.appendChild(tao('h3', 'vb-gt', `${n.loai} (${n.ds.length})`));
    const ul = tao('ul', 'vb-ds');
    n.ds.forEach((v) => ul.appendChild(theVanBan(v)));
    s.appendChild(ul);
    khung.appendChild(s);
  }
  if (!loc.length) khung.appendChild(tao('p', 'vb-trong', 'Không thấy văn bản khớp. Thử gõ số hiệu khác, hoặc chọn “Tất cả”.'));
  return loc.length;
}

/** Thanh chọn loại: "Tất cả (n)" + từng loại có văn bản, nút aria-pressed. */
export function veThanhLoai(thanh, ds, loaiChon = '') {
  thanh.replaceChildren();
  const nut = (loai, chu) => {
    const b = tao('button', 'vb-loai', chu);
    b.type = 'button';
    b.dataset.loai = loai;
    b.setAttribute('aria-pressed', String(loai === loaiChon));
    thanh.appendChild(b);
  };
  nut('', `Tất cả (${ds.length})`);
  for (const n of nhomVanBan(ds)) nut(n.loai, `${n.loai} (${n.ds.length})`);
}
