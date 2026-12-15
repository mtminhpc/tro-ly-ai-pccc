// Đọc toàn bài ngay trên trang (Board 15/12 khuya), dùng chung "Tin tức PCCC" và "Hướng dẫn cộng đồng".
// - Thân bài: du-lieu/<tin|huong-dan>/<mã>.json do tools/lay_tin.py chép (danh sách khối an toàn, không HTML).
// - Tiêu đề, ngày, liên kết bài gốc lấy từ mục trong danh sách (đã lọc ở tin.js); tệp thân bài phải cùng mã.
// - Dựng bằng createElement/textContent; ảnh chỉ nhận tệp trong kho anh/tin/<mã>-<n>.webp.
// - Nguồn ghi đầy đủ trong bài (trang nguồn yêu cầu ghi rõ nguồn khi dùng lại): "Nguồn: <đơn vị>, <liên kết>".
import { ngayGio } from './tin.js';

export const MUC_BAI = { 'tin-pccc': 'tin', 'huong-dan': 'huong-dan' };
const MA = /^[0-9a-f]{12}$/;
const ANH = /^anh\/tin\/([0-9a-f]{12})-(\d{1,2})\.webp$/;
const KHOI_TOI_DA = 300;
const CHU_TOI_DA = 4000;

const chuoi = (x) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim() : '');
const cat = (s, n) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s);
const so = (x, max) => (Number.isInteger(x) && x > 0 && x <= max ? x : 0);

/** "#<mục>/<mã>" -> { muc, ma }; "#<mục>" -> { muc, ma: '' }; hash khác -> null. */
export function docHash(h) {
  const m = /^#([a-z-]+)(?:\/(.*))?$/.exec(String(h || ''));
  if (!m || !(m[1] in MUC_BAI)) return null;
  return { muc: m[1], ma: MA.test(m[2] || '') ? m[2] : '' };
}

/** Đường tệp thân bài; mã hoặc mục sai thì chuỗi rỗng. */
export function duongBai(muc, ma) {
  return muc in MUC_BAI && MA.test(String(ma)) ? `du-lieu/${MUC_BAI[muc]}/${ma}.json` : '';
}

function docKhoi(k, ma) {
  if (!k || typeof k !== 'object') return null;
  if (k.loai === 'doan' || k.loai === 'tieu_de') {
    const chu = cat(chuoi(k.chu), CHU_TOI_DA);
    if (!chu) return null;
    return k.loai === 'doan' ? { loai: 'doan', chu, dam: k.dam === true } : { loai: 'tieu_de', chu };
  }
  if (k.loai === 'ds') {
    if (!Array.isArray(k.muc) || !['cham', 'so'].includes(k.kieu)) return null;
    const muc = k.muc.slice(0, 60).map((x) => cat(chuoi(x), CHU_TOI_DA)).filter(Boolean);
    return muc.length ? { loai: 'ds', kieu: k.kieu, muc } : null;
  }
  if (k.loai === 'anh') {
    const anh = chuoi(k.anh);
    const m = ANH.exec(anh);
    if (!m || m[1] !== ma) return null;
    return { loai: 'anh', anh, chu_thich: cat(chuoi(k.chu_thich), 300), rong: so(k.rong, 960), cao: so(k.cao, 1600) };
  }
  return null;
}

/** Đọc tệp thân bài cho mục t của danh sách; sai khuôn, khác mã, không còn khối nào thì null. */
export function docBai(d, t) {
  if (!d || typeof d !== 'object' || !t || chuoi(d.ma) !== t.ma || !Array.isArray(d.khoi)) return null;
  const khoi = d.khoi.slice(0, KHOI_TOI_DA).map((k) => docKhoi(k, t.ma)).filter(Boolean);
  return khoi.length ? { donVi: cat(chuoi(d.don_vi), 120), khoi } : null;
}

/** Đơn vị đăng: ô đơn vị ở danh sách, không có thì dòng tác giả trong bài (Đội/Khu vực), không có thì tên Phòng. */
export function tenDonVi(t, bai, tenNguon) {
  return t?.don_vi || bai?.donVi || tenNguon;
}

/* ---------- Dựng khung đọc ---------- */
function tao(the, lop, chu) {
  const e = document.createElement(the);
  if (lop) e.className = lop;
  if (chu) e.textContent = chu;
  return e;
}

function lienKetVe(muc) {
  const a = tao('a', 'bai-ve', muc === 'huong-dan' ? '← Danh sách hướng dẫn' : '← Danh sách tin');
  a.href = `#${muc}`;
  return a;
}

function veKhoi(k) {
  if (k.loai === 'doan') return tao('p', k.dam ? 'bai-p dam' : 'bai-p', k.chu);
  if (k.loai === 'tieu_de') return tao('h4', 'bai-h', k.chu);
  if (k.loai === 'ds') {
    const ds = tao(k.kieu === 'so' ? 'ol' : 'ul', 'bai-ds');
    k.muc.forEach((m) => ds.appendChild(tao('li', '', m)));
    return ds;
  }
  const fig = tao('figure', 'bai-anh');
  const img = tao('img');
  img.onerror = () => { img.onerror = null; fig.remove(); }; // ảnh chưa tải về được: bỏ cả khung, không hiện ảnh vỡ
  img.src = k.anh;
  img.alt = k.chu_thich || '';
  if (k.rong && k.cao) { img.width = k.rong; img.height = k.cao; }
  img.loading = 'lazy';
  img.decoding = 'async';
  fig.appendChild(img);
  if (k.chu_thich) fig.appendChild(tao('figcaption', '', k.chu_thich));
  return fig;
}

/** Vẽ bài vào khung (article). bai = docBai(...) hoặc null (chưa chép được). */
export function veBai(khung, t, bai, tenNguon, muc) {
  khung.replaceChildren();
  khung.appendChild(lienKetVe(muc));
  const h = tao('h3', 'bai-t', t.tieu_de);
  h.id = `${khung.id || 'bai'}-t`;
  h.setAttribute('tabindex', '-1');
  khung.appendChild(h);
  const donVi = tenDonVi(t, bai, tenNguon);
  const meta = tao('p', 'bai-meta');
  const gio = tao('time', '', ngayGio(t.ngay));
  gio.dateTime = t.ngay;
  meta.appendChild(gio);
  meta.appendChild(tao('span', '', donVi));
  khung.appendChild(meta);
  const than = tao('div', 'bai-than');
  if (bai) bai.khoi.forEach((k) => than.appendChild(veKhoi(k)));
  else than.appendChild(tao('p', 'bai-p bai-chua', 'Bài này chưa chép được về trang. Có thể đọc bài gốc theo liên kết nguồn dưới đây.'));
  khung.appendChild(than);
  // Nguồn đầy đủ (bắt buộc): tên đơn vị + liên kết bài gốc, mở tab mới
  const ng = tao('p', 'bai-nguon');
  ng.appendChild(tao('span', '', `Nguồn: ${donVi}, `));
  const a = tao('a', '', t.lien_ket);
  a.href = t.lien_ket;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  a.appendChild(tao('span', 'sr', ' (mở tab mới)'));
  ng.appendChild(a);
  khung.appendChild(ng);
  khung.appendChild(lienKetVe(muc));
}
