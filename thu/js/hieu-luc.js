// Quy tắc ngày hiệu lực phía trang (thiết kế HL-THEO-NGAY mục 4.2, 5): module thuần DUY NHẤT giữ quy tắc này trong JS.
// Cùng bảng quy tắc và ca biên với cong-cu/hieu_luc.py (kho riêng tư). Ngày là chuỗi 'YYYY-MM-DD', so chuỗi.
// Một quy ước: ngày bắt đầu là ngày đầu tiên; ngày kết thúc (ngay_het_hieu_luc_iso) là NGÀY CUỐI còn hiệu lực.
const SAP = 'SAP-CO-HIEU-LUC', CON = 'CON-HIEU-LUC', HET = 'HET-HIEU-LUC';
const THU_TU = { [SAP]: 0, [CON]: 1, [HET]: 2 };
const VN_MS = 7 * 3600 * 1000; // Việt Nam UTC+7 cố định, không theo múi giờ máy người xem

/** Đúng khuôn YYYY-MM-DD và là ngày có thật. */
export function laNgayISO(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

/** Hôm nay theo giờ Việt Nam. */
export function homNayVN(ms = Date.now()) {
  return new Date(ms + VN_MS).toISOString().slice(0, 10);
}

/** Ngày dùng để tính: lớn hơn của hôm nay và ngày xuất dữ liệu (đồng hồ máy chậm thì không lùi quá ngày xuất). */
export function ngayNen(homNay, capNhat) {
  const c = typeof capNhat === 'string' ? capNhat.slice(0, 10) : '';
  return laNgayISO(c) && c > homNay ? c : homNay;
}

/** tu <= h <= den (khoảng đóng). Mốc không phải ngày ISO coi là mở: rác bị chặn trước khi gộp bởi tests/du-lieu.test.mjs
 *  (câu hỏi) và kiemTruongHL trong tests/van-ban.test.mjs (văn bản), nên ở trang chọn mở để không ẩn nhầm nội dung đã duyệt (L9). */
export function trongKhoang(tu, den, h) {
  if (laNgayISO(tu) && h < tu) return false;
  if (laNgayISO(den) && h > den) return false;
  return true;
}

/** Câu hỏi thường gặp tại ngày h: mỗi mã một bản (cau_tu_ngay lớn nhất đã tới; trống hoặc rác coi là nhỏ nhất; bằng nhau
 *  thì bản đứng sau), chỉ giữ căn cứ đang áp dụng, bỏ câu đã rút hoặc hết căn cứ. Không đổi mảng gốc. */
export function chuanHoaCau(ds, h) {
  if (!Array.isArray(ds)) return [];
  const tu = (c) => (laNgayISO(c.cau_tu_ngay) ? c.cau_tu_ngay : '');
  const ban = new Map(); // mã -> bản đang dùng; khoá giữ thứ tự gặp đầu tiên
  for (const c of ds) {
    const cu = ban.get(c.ma);
    if (!ban.has(c.ma)) ban.set(c.ma, null);
    if (tu(c) <= h && (!cu || tu(c) >= tu(cu))) ban.set(c.ma, c);
  }
  return [...ban.values()]
    .filter((c) => c && trongKhoang('', c.cau_den_ngay, h))
    .map((c) => ({ ...c, can_cu: (c.can_cu || []).filter((k) => trongKhoang(k.tu_ngay, k.den_ngay, h)) }))
    .filter((c) => c.can_cu.length > 0);
}

/** Trạng thái theo ngày; không kéo lùi trạng thái tĩnh; tĩnh ngoài SAP/CON/HET giữ nguyên; hợp nhất không sang HET. */
export function trangThaiNgay(hl, het, h, tinh, hopNhat = false) {
  if (!(tinh in THU_TU)) return tinh;
  const coHl = laNgayISO(hl), coHet = laNgayISO(het);
  let theoNgay;
  if (coHl && h < hl) theoNgay = SAP;
  else if (coHet && h > het && !hopNhat) theoNgay = HET;
  else if (coHl || coHet) theoNgay = CON;
  else return tinh;
  return THU_TU[theoNgay] > THU_TU[tinh] ? theoNgay : tinh;
}

/** Bản hợp nhất quá ngày cuối: hạ xuống tham khảo, không ẩn (Board B-3). */
export function thamKhaoNgay(het, h, hopNhat) {
  return Boolean(hopNhat) && laNgayISO(het) && h > het;
}

/** Trang mở qua đêm: tab hiện lại hoặc được chọn mà đã sang ngày khác thì tải lại đúng một lần.
 *  banRon() đúng (đang gõ dở) thì lần này chưa tải, xét lại ở lần sau. Trả hàm gỡ. */
export function theoDoiDoiNgay(ngayLucNap, { homNay = homNayVN, taiLai = () => location.reload(), dich = window, taiLieu = document, banRon = () => false } = {}) {
  let xong = false;
  const kiem = () => {
    if (xong || taiLieu.visibilityState === 'hidden') return;
    if (homNay() !== ngayLucNap && !banRon()) { xong = true; taiLai(); }
  };
  dich.addEventListener('focus', kiem);
  taiLieu.addEventListener('visibilitychange', kiem);
  return () => {
    dich.removeEventListener('focus', kiem);
    taiLieu.removeEventListener('visibilitychange', kiem);
  };
}
