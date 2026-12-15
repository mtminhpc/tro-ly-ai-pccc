// Tin PCCC lấy tự động (tools/lay_tin.py ghi du-lieu/tin.json).
// - Đường dẫn trang nguồn chỉ nằm trong tin.json (nguon.trang), không viết cứng ở đây.
// - Chỉ nhận liên kết bắt đầu bằng nguon.trang (https); ảnh chỉ nhận tệp trong kho anh/tin/<mã>.webp.
// - Chèn chữ bằng textContent, không bao giờ chèn chuỗi HTML.

const ANH = /^anh\/tin\/([0-9a-f]{12})\.webp$/;
const ISO = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/;
const TOM_TAT = 160;
const MOI_LAN = 8; // số tin hiện mỗi lần (vừa 4 cột máy tính, 2 cột máy tính bảng), bấm "Xem thêm" hiện tiếp
const TIN_MOI_NGAY = 7; // chữ chạy chỉ ghi "Tin mới" cho tin đăng trong 7 ngày

const chuoi = (x) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim() : '');
const rutGon = (s, n) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s);

/** Đọc và lọc tin.json; sai khuôn thì trả danh sách rỗng. */
export function docTin(d) {
  const trang = chuoi(d?.nguon?.trang);
  const kq = { capNhat: chuoi(d?.cap_nhat), tenNguon: rutGon(chuoi(d?.nguon?.ten), 120), tin: [] };
  if (!/^https:\/\/[^/\s]+\/$/.test(trang) || !Array.isArray(d?.tin)) return kq;
  for (const t of d.tin.slice(0, 30)) {
    const tieuDe = chuoi(t?.tieu_de);
    const lienKet = chuoi(t?.lien_ket);
    if (!tieuDe || !lienKet.startsWith(trang) || /["'<>\\\s]/.test(lienKet) || !ISO.test(chuoi(t?.ngay))) continue;
    const anh = chuoi(t?.anh);
    const m = ANH.exec(anh);
    kq.tin.push({
      ma: chuoi(t.ma),
      tieu_de: tieuDe,
      ngay: chuoi(t.ngay),
      don_vi: chuoi(t.don_vi),
      tom_tat: rutGon(chuoi(t.tom_tat), TOM_TAT),
      lien_ket: lienKet,
      anh: m && m[1] === chuoi(t.ma) ? anh : '',
      khu_vuc_24: t.khu_vuc_24 === true,
    });
  }
  return kq;
}

const moiTruoc = (a, b) => (a.ngay < b.ngay ? 1 : a.ngay > b.ngay ? -1 : 0);

/** Tin của Khu vực 24 trước, rồi mới nhất trước. */
export function sapXepTin(ds) {
  return [...ds].sort((a, b) => (b.khu_vuc_24 - a.khu_vuc_24) || moiTruoc(a, b));
}

/** n tiêu đề tin mới nhất cho chữ chạy; chỉ tin đăng trong TIN_MOI_NGAY ngày (tin cũ hơn không gọi là "Tin mới"). */
export function dongChuChay(ds, n, bayGio = new Date()) {
  const moc = bayGio.getTime() - TIN_MOI_NGAY * 86400000;
  return [...ds].filter((t) => Date.parse(t.ngay) >= moc).sort(moiTruoc).slice(0, Math.max(0, n | 0))
    .map((t) => ({ chu: `Tin mới: ${t.tieu_de}`, nguon: 'PC07' }));
}

export function ngayGio(s) {
  const m = ISO.exec(chuoi(s));
  return m ? `${m[3]}/${m[2]}/${m[1]}, ${m[4]}:${m[5]}` : '';
}

export function gioCapNhat(s) {
  const m = ISO.exec(chuoi(s));
  return m ? `Cập nhật tự động lúc ${m[4]}:${m[5]} ngày ${m[3]}/${m[2]}/${m[1]}.` : 'Chưa tải được giờ cập nhật.';
}

/** Dòng giờ dữ liệu trong mục Tin tức, Văn bản (Board 15/12). cap_nhat là giờ Việt Nam (+07:00). */
export function gioDuLieu(s) {
  const m = ISO.exec(chuoi(s));
  return `Dữ liệu cập nhật gần nhất lúc: ${m ? `${m[4]}:${m[5]} ngày ${m[3]}/${m[2]}/${m[1]}` : 'chưa rõ'}`;
}

/* ---------- Vẽ danh sách (chỉ chạy trong trình duyệt) ---------- */
function tao(the, lop, chu) {
  const e = document.createElement(the);
  if (lop) e.className = lop;
  if (chu) e.textContent = chu;
  return e;
}

function oTrong() {
  const o = tao('div', 'tt-anh trong');
  o.setAttribute('aria-hidden', 'true');
  return o;
}

let soTieuDe = 0;
function theTin(t, tenNguon) {
  const li = tao('li', 'tt');
  const bai = tao('article', 'tt-in');
  if (t.anh) {
    const img = tao('img', 'tt-anh');
    // ảnh lỗi tải (vd. tin.json cũ còn trong bộ đệm trỏ tới ảnh đã xoá): thay bằng ô trống, không hiện ảnh vỡ
    img.onerror = () => { img.onerror = null; img.replaceWith(oTrong()); };
    img.src = t.anh;
    img.alt = '';
    img.width = 480;
    img.height = 320;
    img.loading = 'lazy';
    img.decoding = 'async';
    bai.appendChild(img);
  } else {
    bai.appendChild(oTrong());
  }
  const noi = tao('div', 'tt-noi');
  if (t.khu_vuc_24) noi.appendChild(tao('p', 'tt-nhan', 'Khu vực 24'));
  const h = tao('h3', 'tt-t', t.tieu_de);
  h.id = `tt-t-${++soTieuDe}`;
  noi.appendChild(h);
  const meta = tao('p', 'tt-meta');
  const gio = tao('time', '', ngayGio(t.ngay));
  gio.dateTime = t.ngay;
  meta.appendChild(gio);
  if (t.don_vi) meta.appendChild(tao('span', 'tt-dv', t.don_vi));
  noi.appendChild(meta);
  if (t.tom_tat) noi.appendChild(tao('p', 'tt-tom', t.tom_tat));
  const a = tao('a', 'btn tt-doc', 'Đọc trên trang gốc');
  a.href = t.lien_ket;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  a.setAttribute('aria-describedby', h.id); // 30 nút cùng tên: trình đọc màn hình đọc kèm tiêu đề tin
  a.appendChild(tao('span', 'sr', ' (mở tab mới)'));
  noi.appendChild(a);
  // Nguồn từng tin: liên kết bài gốc + đơn vị đăng (không có thì tên trang nguồn trong tin.json)
  const ng = tao('p', 'tt-nguon');
  ng.appendChild(tao('span', '', 'Nguồn: '));
  const l = tao('a', '', t.lien_ket);
  l.href = t.lien_ket;
  l.target = '_blank';
  l.rel = 'noopener noreferrer';
  ng.appendChild(l);
  ng.appendChild(tao('span', '', `, ${t.don_vi || tenNguon}`));
  noi.appendChild(ng);
  bai.appendChild(noi);
  li.appendChild(bai);
  return li;
}

/** Vẽ danh sách vào ul; nút "Xem thêm" hiện tiếp MOI_LAN tin. */
export function veDanhSach(ul, nutThem, ds, tenNguon = '') {
  const xep = sapXepTin(ds);
  let da = 0;
  const them = () => {
    const tiep = xep.slice(da, da + MOI_LAN);
    tiep.forEach((t) => ul.appendChild(theTin(t, tenNguon)));
    da += tiep.length;
    nutThem.hidden = da >= xep.length;
    if (!nutThem.hidden) nutThem.textContent = `Xem thêm tin (còn ${xep.length - da})`;
    return tiep.length;
  };
  ul.replaceChildren();
  // hiện thêm thì đưa tiêu điểm tới tin đầu tiên vừa hiện (người dùng bàn phím, đọc màn hình)
  nutThem.onclick = () => {
    const dau = ul.children.length;
    if (!them()) return;
    const h = ul.children[dau].querySelector('h3');
    h.tabIndex = -1;
    h.focus();
  };
  them();
}
