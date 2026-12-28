// Mã thiết bị ngẫu nhiên, gửi kèm câu hỏi và góp ý để mỗi máy có lượt riêng. Chỉ sống trong một ngày Việt Nam,
// lưu ở localStorage dạng "YYYY-MM-DD <32 hex>". Quên giấy mời KHÔNG xoá mã này, nếu không là có thêm lượt.
// Để riêng tệp, không gộp vào goi-ai.js: trang.js mới gặp goi-ai.js cũ trong bộ nhớ đệm vẫn chạy.
import { homNayVN } from './hieu-luc.js';

const KHOA_MAY = 'ma_may';
const KHUON_MAY = /^(\d{4}-\d{2}-\d{2}) ([0-9a-f]{32})$/;
let nho = null; // {ngay, ma} của lần mở trang này, dùng khi trình duyệt chặn lưu

function docMa(luu, ngay) {
  try {
    const m = KHUON_MAY.exec(luu?.getItem(KHOA_MAY) ?? '');
    return m?.[1] === ngay ? m[2] : null;
  } catch {
    return null;
  }
}

/** Mã của hôm nay; chưa có, khác ngày hoặc hỏng khuôn thì sinh mã mới. */
export function maMay(luu, ngay = homNayVN()) {
  const ma = docMa(luu, ngay);
  if (ma) return ma;
  if (nho?.ngay !== ngay) {
    nho = { ngay, ma: Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('') };
  }
  try { luu?.setItem(KHOA_MAY, `${ngay} ${nho.ma}`); } catch { /* trình duyệt chặn lưu: chỉ dùng được trong lần mở này */ }
  return nho.ma;
}

/** Lúc mở trang: xoá mã khác ngày hoặc hỏng khuôn. */
export function donMaMay(luu, ngay = homNayVN()) {
  if (docMa(luu, ngay)) return;
  try { luu?.removeItem(KHOA_MAY); } catch { /* không lưu được thì cũng không có gì để xoá */ }
}
