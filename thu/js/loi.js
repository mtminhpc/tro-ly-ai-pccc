// Hàm thuần dùng chung cho trang tra cứu (không đụng DOM).

const VO_HINH = /[​-‏⁠﻿‪-‮]/g;

export function boDau(s) {
  return String(s ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

/** Cắt ở `dai`; cắt trúng giữa một biểu tượng thì bỏ nửa còn lại, vì máy chủ không nhận nửa ký tự. */
export function lamSach(s, dai = 400) {
  return String(s ?? '').replace(VO_HINH, '').normalize('NFC').slice(0, dai).replace(/[\uD800-\uDBFF]$/, '');
}

const SO_HIEU = /[\p{L}\d]*\d+[/:][\p{L}\d/:.\-]*/gu;

export function coSoCaNhan(s) {
  const t = String(s ?? '')
    .replace(SO_HIEU, ' ')
    .replace(/(\d)[ .](?=\d)/g, '$1');
  return /(?<!\d)\d{12}(?!\d)/.test(t) || /(?<![\d+])(?:\+84|0)\d{9}(?!\d)/.test(t);
}

const tu = (s) => boDau(s).split(/[^a-z0-9]+/).filter((w) => w.length > 1);

export function locFaq(tuKhoa, ds, chuDe) {
  const ws = boDau(tuKhoa).split(/\s+/).filter(Boolean);
  const kq = (ds ?? []).filter((c) => {
    if (chuDe && c.chu_de !== chuDe) return false;
    const nd = boDau(`${c.hoi} ${c.tra_loi}`);
    return ws.every((w) => nd.includes(w));
  });
  if (!ws.length) return kq;
  const oHoi = (c) => ws.every((w) => boDau(c.hoi).includes(w));
  return [...kq.filter(oHoi), ...kq.filter((c) => !oHoi(c))];
}

export function timMinhHoa(cauHoi, ds) {
  const hoi = new Set(tu(cauHoi));
  if (!hoi.size) return null;
  let tot = null;
  let diem = 0;
  for (const c of ds ?? []) {
    for (const mau of [c.hoi, ...(c.goi_y ?? [])]) {
      const ws = tu(mau);
      if (!ws.length) continue;
      const r = ws.filter((w) => hoi.has(w)).length / ws.length;
      if (r > diem) {
        diem = r;
        tot = c;
      }
    }
  }
  return diem >= 0.6 ? tot : null;
}

const chu = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);
// Địa chỉ Worker: chỉ https tên thường, hoặc máy tại chỗ khi thử; chuỗi này còn đi vào CSP
const DIA_CHI_AI = /^(https:\/\/[a-z0-9.-]+|http:\/\/127\.0\.0\.1:\d+)$/;

export function docTrangThai(raw) {
  const r = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  return {
    tamDung: r.tam_dung === true,
    gioMo: chu(r.gio_mo),
    thongBao: chu(r.thong_bao),
    dienThoai: chu(r.dien_thoai_doi),
    diaChi: chu(r.dia_chi_doi),
    khoCapNhatDen: chu(r.kho_cap_nhat_den),
    lienHeDuLieu: chu(r.lien_he_du_lieu), // kênh nhận yêu cầu xem/sửa/xoá dữ liệu cá nhân; null = đang cập nhật
    tinhTrang: chu(r.tinh_trang), // vd "Đang nâng cấp", "Đang bảo trì"; null = "Đang nâng cấp, dữ liệu mẫu" (cũng là chữ mặc định trong index.html khi không tải được tệp)
    diaChiAI: DIA_CHI_AI.test(chu(r.dia_chi_ai) ?? '') ? chu(r.dia_chi_ai) : null, // null = chưa bật trợ lý AI
    khoaTurnstile: chu(r.khoa_turnstile),
  };
}

/* Board 15/12: lịch app dự kiến hằng ngày; số điện thoại Đội KHÔNG công bố, chỉ ghi liên hệ trực tiếp tại địa chỉ. */
export const dongLich = (tt) =>
  tt.gioMo ? `Lịch hoạt động dự kiến: từ ${tt.gioMo} hằng ngày` : 'Lịch hoạt động dự kiến: hằng ngày, giờ sẽ thông báo';
export const dongTinhTrang = (tt) => (tt.tamDung ? 'Tạm ngưng' : tt.tinhTrang || 'Đang nâng cấp, dữ liệu mẫu');
export const dongLienHeDoi = (tt) =>
  tt.diaChi ? `Liên hệ trực tiếp tại: ${tt.diaChi}` : 'Liên hệ trực tiếp tại trụ sở Đội';
