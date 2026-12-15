// Hộp "Thông báo về dữ liệu cá nhân" (index.html, <dialog id="dlcn">) cho tính năng Trợ lý AI.
// - Chỉ hiện khi người dân bấm gửi câu hỏi (trang.js gọi truocKhiGui() trong gui()); không hiện khi
//   mở trang, xem tin, văn bản, số 114. Chưa bấm "Tôi đã hiểu" thì không gửi gì.
// - Đồng ý ghi ở trình duyệt (localStorage KHOA_DLCN = {ban, luc}), chỉ để khỏi hỏi lại. Đổi nội dung hộp
//   thì tăng PHIEN_BAN_DLCN để hỏi lại; văn bản từng bản nằm trong lịch sử Git (kho công khai).
// - Giai đoạn 2 (khi gọi AI thật) PHẢI ghi đồng ý ở MÁY CHỦ: Nghị định 356/2025/NĐ-CP Điều 6 khoản 1–2
//   bắt bên kiểm soát lưu và chứng minh được ai đồng ý, lúc nào, nội dung bản thông báo nào. Yêu cầu AI
//   đầu tiên gửi kèm {ban, luc}; cầu nối ghi bảng dong_y (mã trình duyệt hoặc mã băm, bản, giờ trình duyệt,
//   giờ máy chủ; KHÔNG có IP), giữ 30 ngày; thiếu bản hợp lệ thì từ chối để trang hiện lại hộp. Chỉ tải
//   Turnstile và gọi Worker SAU khi đã đồng ý. Bản này chưa làm vì là bản trình diễn, không gọi AI thật,
//   không gửi dữ liệu đi đâu.

export const PHIEN_BAN_DLCN = 'DLCN-v3';
export const KHOA_DLCN = 'dong_y_dlcn';
const CHUA_CO_LIEN_HE = '(đang cập nhật)';

function docDongY(luu) {
  try {
    const d = JSON.parse(luu?.getItem(KHOA_DLCN) ?? 'null');
    return d && typeof d.ban === 'string' && typeof d.luc === 'string' ? d : null;
  } catch {
    return null; // cờ hỏng hoặc trình duyệt chặn lưu: coi như chưa đồng ý
  }
}

function ghiDongY(luu, ban, luc) {
  try { luu?.setItem(KHOA_DLCN, JSON.stringify({ ban, luc: luc.toISOString() })); } catch { /* không nhớ được thì lần sau hỏi lại */ }
}

/** Cổng trước khi gửi câu hỏi tới AI: đã đồng ý đúng bản thì cho qua; chưa thì mở hộp, chờ người dân chọn. */
export function taoCongAI({ luu, moHop, ban = PHIEN_BAN_DLCN, bayGio = () => new Date() }) {
  let dangHoi = null; // hộp đang mở: bấm gửi dồn dập chỉ mở một hộp
  return {
    truocKhiGui() {
      if (docDongY(luu)?.ban === ban) return Promise.resolve(true);
      if (!dangHoi) {
        dangHoi = Promise.resolve(moHop()).then((ok) => {
          dangHoi = null;
          if (ok === true) ghiDongY(luu, ban, bayGio()); // trình duyệt chặn lưu thì lần sau hỏi lại
          return ok === true;
        });
      }
      return dangHoi;
    },
  };
}

/** Nối hộp <dialog>: trả hàm mở hộp -> Promise<boolean> (true = "Tôi đã hiểu"; "Đóng", Esc = false). */
export function ganHopDLCN(hop) {
  const tieuDe = hop.querySelector('#dlcn-t');
  let xong = null;
  let truoc = null;
  const ket = (ok) => {
    if (!xong) return;
    const f = xong;
    xong = null;
    if (hop.open) { if (hop.close) hop.close(); else hop.removeAttribute('open'); }
    if (truoc && truoc.focus) truoc.focus();
    f(ok);
  };
  hop.querySelector('#dlcn-hieu').addEventListener('click', () => ket(true));
  hop.querySelector('#dlcn-dong').addEventListener('click', () => ket(false));
  hop.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); ket(false); } });
  hop.addEventListener('close', () => ket(false)); // Esc của <dialog> gốc, hoặc trình duyệt tự đóng
  return () => new Promise((res) => {
    xong = res;
    truoc = document.activeElement;
    if (hop.showModal) hop.showModal(); else hop.setAttribute('open', '');
    // con trỏ vào tiêu đề để trình đọc màn hình đọc từ đầu; Tab đi tiếp tới hai nút
    if (tieuDe) tieuDe.focus();
  });
}

/** Kênh nhận yêu cầu xem, sửa, xoá dữ liệu (trang-thai.json lien_he_du_lieu); rỗng thì "(đang cập nhật)". */
export function datLienHe(hop, lienHe) {
  const o = hop.querySelector('#dlcn-lh');
  if (o) o.textContent = lienHe || CHUA_CO_LIEN_HE;
}
