// Bố trí khung phân tích (HUD) trên điện thoại (Board 15/12, mẫu điện thoại gọn v2):
// - màn ≤760px: chuyển phần tử .an (HUD, aria-hidden) vào khung #an-dt ngay dưới ô hỏi; màn rộng ra thì trả về
//   chỗ cũ (cột trái máy tính). Không nhân đôi HUD.
// - khung luôn hiện (kể cả khi chưa hỏi, khoảng 1/2 dưới màn đầu). Chưa hỏi, đang tra: mở đủ (hình + nhật ký).
//   Trả lời xong: tự thu thành dải (hình thấp + một hàng căn cứ, ẩn nhật ký), thanh tiêu đề bấm được để mở/đóng
//   nhật ký; người dùng đã tự mở/đóng thì giữ tới câu hỏi sau. Chưa hỏi, đang tra: thanh tiêu đề không bấm được.

/** Trạng thái khung theo pha ('idle' | 'search' | 'answer') và lựa chọn của người dùng (null = chưa chọn).
 *  hien: khung hiện; mo: đủ nhật ký (false = dải gọn); bam: thanh tiêu đề bấm được. */
export function trangThaiHudDt(pha, nguoiChon) {
  if (pha === 'answer') return { hien: true, mo: nguoiChon === true, bam: true };
  return { hien: true, mo: true, bam: false };
}

/** an: phần tử HUD; khung: #an-dt; nut: thanh tiêu đề; tom: chỗ ghi tóm tắt; than: chỗ đặt HUD; hep: MediaQueryList. */
export function taoBoTriHud({ an, khung, nut, tom, than, hep }) {
  const cha = an.parentNode;
  const sau = an.nextSibling;
  let pha = 'idle';
  let nguoiChon = null;

  const datMo = (mo) => {
    khung.classList.toggle('gon', !mo);
    nut.setAttribute('aria-expanded', String(mo));
  };
  const apDung = () => {
    const s = trangThaiHudDt(pha, nguoiChon);
    khung.hidden = !s.hien;
    nut.disabled = !s.bam;
    datMo(s.mo);
  };
  const datCho = () => {
    if (hep.matches) { if (an.parentNode !== than) than.appendChild(an); }
    else if (an.parentNode !== cha) cha.insertBefore(an, sau && sau.parentNode === cha ? sau : null);
  };

  nut.addEventListener('click', () => {
    if (pha !== 'answer') return;
    nguoiChon = khung.classList.contains('gon'); // đang gọn thì mở, đang mở thì thu
    datMo(nguoiChon);
  });
  if (hep.addEventListener) hep.addEventListener('change', datCho);
  datCho();
  apDung();

  return {
    /** p: pha mới; chu: tóm tắt trên thanh (bỏ trống thì giữ chữ cũ; chưa hỏi thì xoá). */
    datPha(p, chu) {
      if (p === 'search' || p === 'idle') nguoiChon = null;
      pha = p;
      if (chu != null) tom.textContent = chu;
      else if (p === 'idle') tom.textContent = '';
      apDung();
    },
  };
}
