// Gọi trợ lý AI qua Worker Phục vụ: giấy mời, Turnstile, đọc NDJSON, đổi khuôn kết quả (không đụng nội dung trang).
// Mọi lỗi ra một `loai`, không ném ra ngoài.

const KHOA_MOI = 'giay_moi';
const KHUON_MOI = /^[A-Z2-7]{24}$/;
const KHOA_MAY = 'ma_may';
const KHUON_MAY = /^[0-9a-f]{32}$/;
const KICH_BAN = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

// Hạn chờ (mili giây): header của /hoi; im lặng giữa hai dòng (máy gửi dòng nhịp mỗi 15 giây); cả lượt góp ý
export const HAN = { dau: 20000, im: 45000, gopY: 20000 };

export const CHU_LOAI = {
  'giay-moi-sai': 'Mã mời không còn dùng được. Liên hệ người đã gửi mã.',
  'ngoai-gio': 'Trợ lý đang ngoài giờ hoạt động. Mời xem câu hỏi thường gặp.',
  'tam-ngung': 'Trợ lý đang tạm ngưng. Mời xem câu hỏi thường gặp.',
  'khong-lien-lac': 'Chưa liên lạc được với trợ lý. Câu hỏi vẫn còn trong ô, anh/chị thử lại sau ít phút.',
  'qua-nhanh': 'Anh/chị gửi hơi nhanh. Chờ một phút rồi thử lại.',
  'xac-minh-lai': 'Chưa xác minh được trình duyệt. Anh/chị tải lại trang rồi gửi lại.',
  'het-luot': 'Anh/chị đã dùng hết lượt hỏi hôm nay. Mời quay lại ngày mai.',
};

export function luuGiayMoi(luu, ma) {
  try { luu?.setItem(KHOA_MOI, ma); } catch { /* trình duyệt chặn lưu: chỉ dùng được trong lần mở này */ }
}

/** '#moi=<mã>' thì lưu rồi gọi xoaHash(); không có hoặc sai khuôn (liên kết bị cắt) thì đọc mã đã lưu, không thì null. */
export function docGiayMoi(diaChiTrang, luu, xoaHash) {
  const dia = String(diaChiTrang);
  const i = dia.indexOf('#moi=');
  if (i >= 0) {
    const ma = dia.slice(i + 5);
    xoaHash?.();
    if (KHUON_MOI.test(ma)) { luuGiayMoi(luu, ma); return ma; }
  }
  try {
    const ma = luu?.getItem(KHOA_MOI) ?? '';
    return KHUON_MOI.test(ma) ? ma : null;
  } catch {
    return null;
  }
}

export function quenGiayMoi(luu) {
  try { luu?.removeItem(KHOA_MOI); } catch { /* không lưu được thì cũng không có gì để quên */ }
}

let mayNho = null; // mã thiết bị của lần mở trang này, dùng khi trình duyệt chặn lưu

/** Mã thiết bị ngẫu nhiên để tính lượt riêng từng máy; quên giấy mời KHÔNG xoá mã này, nếu không là có thêm lượt. */
export function maMay(luu) {
  try {
    const ma = luu?.getItem(KHOA_MAY) ?? '';
    if (KHUON_MAY.test(ma)) return ma;
  } catch { /* không đọc được: dùng mã trong bộ nhớ */ }
  mayNho ??= Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
  try { luu?.setItem(KHOA_MAY, mayNho); } catch { /* trình duyệt chặn lưu: chỉ dùng được trong lần mở này */ }
  return mayNho;
}

/** Đọc từng dòng NDJSON, gọi khiDong cho mỗi dòng, khiNhan mỗi lần có dữ liệu về; trả đối tượng cuối có `loai`. */
export async function docNDJSON(body, khiDong, khiNhan) {
  let cuoi = null;
  let du = '';
  const xet = (dong) => {
    let o;
    try { o = JSON.parse(dong); } catch { return; }
    if (!o || typeof o !== 'object') return;
    if (typeof o.loai === 'string') cuoi = o;
    khiDong?.(o);
  };
  try {
    const doc = body.getReader();
    const giai = new TextDecoder();
    for (;;) {
      const { done, value } = await doc.read();
      khiNhan?.();
      du += done ? giai.decode() : giai.decode(value, { stream: true });
      const ds = du.split('\n');
      du = ds.pop();
      ds.forEach(xet);
      if (done) break;
    }
    xet(du);
  } catch { /* đứt giữa chừng: dùng những gì đã nhận đủ */ }
  return cuoi ?? { loai: 'khong-lien-lac' };
}

let daNap = null; // lời hứa nạp api.js, dùng chung; hỏng thì bỏ để lần sau nạp lại

function napKichBan(src) {
  return new Promise((ok, hong) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = () => ok();
    s.onerror = () => { s.remove(); hong(new Error('không tải được Turnstile')); };
    document.head.appendChild(s);
  });
}

/** Xin một mã Turnstile mới. Ném lỗi khi không tải được, bị từ chối hoặc quá hạn. */
export async function layTurnstile(sitekey, action, { taiKichBan = napKichBan, han = 20000 } = {}) {
  let hen;
  let khung = null;
  let so;
  let het = false;
  let daTaiXong = false;
  const quaHan = new Promise((_, hong) => { hen = setTimeout(() => hong(new Error('Turnstile quá hạn')), han); });
  const viec = (async () => {
    daNap ||= Promise.resolve().then(() => taiKichBan(KICH_BAN));
    await daNap;
    daTaiXong = true;
    if (het) return null;
    khung = document.createElement('div');
    // nổi ở góc dưới, chỉ hiện khi Turnstile cần người dùng bấm; không đổi bố cục trang
    Object.assign(khung.style, { position: 'fixed', right: '12px', bottom: '12px', zIndex: '1000' });
    document.body.appendChild(khung);
    return new Promise((ok, hong) => {
      const loi = () => { hong(new Error('Turnstile từ chối')); return true; };
      so = globalThis.turnstile.render(khung, {
        sitekey, action, appearance: 'interaction-only', callback: ok, 'error-callback': loi, 'timeout-callback': loi,
      });
    });
  })();
  try {
    return await Promise.race([viec, quaHan]);
  } catch (e) {
    if (!daTaiXong) daNap = null;
    throw e;
  } finally {
    het = true;
    clearTimeout(hen);
    if (so !== undefined) try { globalThis.turnstile.remove(so); } catch { /* đã tự gỡ */ }
    khung?.remove();
  }
}

const guiJSON = (goi, url, than, signal) => goi(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(than), signal });

/** Đồng hồ hạn chờ của một lần gọi: quá hạn thì huỷ, fetch và việc đọc thân đang dở tự báo lỗi. */
function henHuy() {
  const huy = new AbortController();
  let hen;
  const tha = () => clearTimeout(hen);
  return { signal: huy.signal, tha, dat(ms) { tha(); hen = setTimeout(() => huy.abort(), ms); } };
}

export async function hoiAI({ diaChi, sitekey, ma, may, cau, boQuaFaq, dongY, khiBuoc, layTs = layTurnstile, goi = fetch, han = HAN }) {
  if (!dongY) return { loai: 'can-dong-y' }; // chưa đồng ý: không nạp Turnstile, không gửi gì
  let ts;
  try { ts = await layTs(sitekey, 'hoi'); } catch { return { loai: 'xac-minh-lai' }; }
  const hen = henHuy();
  try {
    hen.dat(han.dau);
    const r = await guiJSON(goi, `${diaChi}/hoi`, { cau, ma, may, dong_y: dongY, bo_qua_faq: boQuaFaq === true, ts }, hen.signal);
    if (r.status !== 200) return { loai: 'khong-lien-lac' };
    hen.dat(han.im);
    return await docNDJSON(r.body, (o) => { if (typeof o.buoc === 'string') khiBuoc?.(o.buoc); }, () => hen.dat(han.im));
  } catch {
    return { loai: 'khong-lien-lac' };
  } finally {
    hen.tha();
  }
}

/** Thành công: {ok:true}; còn lại: {loai}. */
export async function gopYAI({ diaChi, sitekey, ma, may, than, layTs = layTurnstile, goi = fetch, han = HAN }) {
  let ts;
  try { ts = await layTs(sitekey, 'gop-y'); } catch { return { loai: 'xac-minh-lai' }; }
  const hen = henHuy();
  try {
    hen.dat(han.gopY);
    const r = await guiJSON(goi, `${diaChi}/gop-y`, { ...than, ma, may, ts }, hen.signal);
    const j = await r.json();
    if (r.status === 200 && j?.ok === true) return { ok: true };
    return { loai: r.status === 200 && typeof j?.loai === 'string' ? j.loai : 'khong-lien-lac' };
  } catch {
    return { loai: 'khong-lien-lac' };
  } finally {
    hen.tha();
  }
}

const chuoi = (v) => (typeof v === 'string' ? v : '');
const mang = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);

function tenVanBan(c) {
  if (chuoi(c.van_ban)) return c.van_ban;
  const ten = chuoi(c.ten);
  const so = chuoi(c.so_hieu);
  if (!so || ten.includes(so)) return ten;
  return ten ? `${ten} (${so})` : so;
}

/** Đổi kết quả của máy sang khuôn mà thẻ trả lời đang dùng. */
export function doiKetQua(r) {
  return {
    hoi: null,
    tra_loi: chuoi(r?.noi_dung),
    luu_y: chuoi(r?.luu_y),
    can_cu: mang(r?.can_cu).map((c) => ({
      ma_van_ban: chuoi(c.so_hieu) || tenVanBan(c), van_ban: tenVanBan(c), vi_tri: chuoi(c.vi_tri), trich: chuoi(c.trich),
      dieu_kien: chuoi(c.dieu_kien), nhan: Array.isArray(c.nhan) ? c.nhan.filter(chuoi) : [], // điều kiện áp dụng, cảnh báo sửa đổi
    })),
    tham_khao: mang(r?.tham_khao).map((t) => ({ nguon: chuoi(t.nguon), ten: chuoi(t.ten), ngay: chuoi(t.ngay), link: chuoi(t.link) })),
    con_lai: Number.isInteger(r?.con_lai) ? r.con_lai : null,
    ngay_kho: chuoi(r?.ngay_kho),
  };
}

/** Điều kiện áp dụng và cảnh báo sửa đổi, bổ sung mà máy gửi kèm một căn cứ; câu mẫu không có. */
export const dongHieuLuc = (c) => [c.dieu_kien, ...(c.nhan || [])].filter(Boolean);

// Cụm này do máy đặt trong nhãn (kho/tim.py của cầu nối). Đổi chữ ở đó thì phải đổi ở đây, nếu không khung đỏ thành khung vàng.
const CHU_CU = 'có thể không còn đúng';
/** Một dòng cảnh báo dưới các căn cứ, mức nặng thắng; không căn cứ nào có ghi chú thì null. chuIn: cho bản sao chép và ảnh, nơi không bấm được. */
export function canhBaoCanCu(canCu) {
  const ds = canCu || [];
  const cau = (nang, dau, cuoi) => ({ nang, chu: `${dau} Bấm vào căn cứ để xem${cuoi}`, chuIn: `${dau} Xem ghi chú ở phần căn cứ${cuoi}` });
  if (ds.some((c) => (c.nhan || []).some((n) => n.includes(CHU_CU)))) {
    return cau(true, 'Có căn cứ đã được sửa đổi nhưng kho chưa có nội dung mới.', ', và đối chiếu văn bản đang có hiệu lực trước khi áp dụng.');
  }
  if (ds.some((c) => dongHieuLuc(c).length)) {
    return cau(false, 'Có căn cứ kèm ghi chú sửa đổi hoặc điều kiện áp dụng.', '.');
  }
  return null;
}
