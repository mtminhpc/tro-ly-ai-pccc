// Bố trí khung phân tích (HUD) trên điện thoại (Board 15/12 khuya, thiết kế 5.7):
// - màn ≤760px: chuyển phần tử .an (HUD, aria-hidden) vào khung gọn #an-dt ngay dưới ô hỏi; màn rộng ra thì trả về
//   chỗ cũ (cột trái máy tính). Không nhân đôi HUD.
// - chưa hỏi: khung ẩn (không chen trên ô hỏi); đang tra: mở; trả lời xong: tự thu gọn thành thanh có tóm tắt,
//   chạm để mở/đóng; người dùng đã tự mở/đóng thì giữ tới câu hỏi sau.

/** Trạng thái khung theo pha ('idle' | 'search' | 'answer') và lựa chọn của người dùng (null = chưa chọn). */
export function trangThaiHudDt(pha, nguoiChon) {
  if (pha === 'search') return { hien: true, mo: true };
  if (pha === 'answer') return { hien: true, mo: nguoiChon === true };
  return { hien: false, mo: false };
}

/** an: phần tử HUD; khung: #an-dt; nut: thanh mở/đóng; tom: chỗ ghi tóm tắt; than: chỗ đặt HUD; hep: MediaQueryList. */
export function taoBoTriHud({ an, khung, nut, tom, than, hep }) {
  const cha = an.parentNode;
  const sau = an.nextSibling;
  let pha = 'idle';
  let nguoiChon = null;

  const datMo = (mo) => {
    than.hidden = !mo;
    nut.setAttribute('aria-expanded', String(mo));
  };
  const apDung = () => {
    const s = trangThaiHudDt(pha, nguoiChon);
    khung.hidden = !s.hien;
    datMo(s.mo);
  };
  const datCho = () => {
    if (hep.matches) { if (an.parentNode !== than) than.appendChild(an); }
    else if (an.parentNode !== cha) cha.insertBefore(an, sau && sau.parentNode === cha ? sau : null);
  };

  nut.addEventListener('click', () => {
    nguoiChon = than.hidden; // đang đóng thì mở, đang mở thì đóng
    datMo(nguoiChon);
  });
  if (hep.addEventListener) hep.addEventListener('change', datCho);
  datCho();
  apDung();

  return {
    /** p: pha mới; chu: tóm tắt trên thanh (bỏ trống thì giữ chữ cũ). */
    datPha(p, chu) {
      if (p === 'search' || p === 'idle') nguoiChon = null;
      pha = p;
      if (chu != null) tom.textContent = chu;
      apDung();
    },
  };
}
