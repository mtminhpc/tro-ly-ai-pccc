// Đầu trang kiểu cơ quan: ngày tháng, thanh mục, dòng chữ chạy.
// Chữ chạy đọc du-lieu/chu-chay.json: {"cap_nhat":"YYYY-MM-DD","dong":[{"chu":"…","nguon":"…"}]}
//   - dừng khi rê chuột, khi chạm, khi có tiêu điểm bàn phím (vùng chữ chạy tabindex=0) — WCAG 2.2.2
//   - prefers-reduced-motion hoặc màn hẹp (điện thoại): đứng yên, hiện lần lượt từng dòng
//   - trường nguon giữ trong dữ liệu, không hiện ra
//   - bước nhảy 30 khung hình/giây; trình duyệt tự dừng khi tab ẩn
//   - tin_moi: nối thêm tiêu đề tin PC07 mới nhất (du-lieu/tin.json)
// Mục "Tin tức PCCC" mở danh sách tin (js/tin.js); chân trang ghi giờ cập nhật tin.
import { docTin, dongChuChay, gioCapNhat, gioDuLieu, veDanhSach } from './tin.js';
import { docVanBan, veVanBan } from './van-ban.js';

const THU = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
const TOC_DO = 55; // điểm ảnh mỗi giây
const DOI_DONG = 6000; // chế độ đứng yên: đổi dòng sau 6 giây
const pad = (n) => String(n).padStart(2, '0');
const $ = (s) => document.querySelector(s);
const RM = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
const HEP = window.matchMedia ? window.matchMedia('(max-width: 760px)') : { matches: false };
const HOVER = window.matchMedia ? window.matchMedia('(hover: hover)') : { matches: false };

/* ---------- Ngày tháng ---------- */
function veNgay() {
  const t = $('#ngay');
  if (!t) return;
  const d = new Date();
  t.dateTime = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  t.textContent = `${THU[d.getDay()]}, ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

/* ---------- Thanh mục ---------- */
function ganMenu() {
  const mo = $('#menu-mo'), ds = $('#menu-ds'), sap = $('#sap-co'), sapT = $('#sap-co-t');
  if (!mo || !ds || !sap) return;
  const hep = window.matchMedia('(max-width: 760px)');
  const datMo = (m) => { mo.setAttribute('aria-expanded', String(m)); ds.classList.toggle('mo', m); };
  const dangMoMenu = () => mo.getAttribute('aria-expanded') === 'true';
  const nav = mo.closest('nav');
  mo.addEventListener('click', () => datMo(!dangMoMenu()));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && dangMoMenu()) { datMo(false); mo.focus(); }
  });
  // chạm hoặc chuyển tiêu điểm ra ngoài thanh mục thì đóng menu ☰
  document.addEventListener('pointerdown', (e) => { if (dangMoMenu() && !nav.contains(e.target)) datMo(false); });
  document.addEventListener('focusin', (e) => { if (dangMoMenu() && !nav.contains(e.target)) datMo(false); });

  const nutMuc = ds.querySelectorAll('button[data-muc]');
  const dsTin = $('#tin-pccc'), dsTinT = $('#tin-pccc-t');
  const dsVb = $('#van-ban'), dsVbT = $('#van-ban-t');
  const dsHd = $('#huong-dan'), dsHdT = $('#huong-dan-t');
  const dongSap = (veNut) => {
    sap.hidden = true;
    if (dsTin) dsTin.hidden = true;
    if (dsHd) dsHd.hidden = true;
    if (dsVb) dsVb.hidden = true;
    let nut = null;
    nutMuc.forEach((b) => { if (b.getAttribute('aria-expanded') === 'true') nut = b; b.setAttribute('aria-expanded', 'false'); });
    if (veNut && nut) nut.focus();
  };
  nutMuc.forEach((b) => b.addEventListener('click', () => {
    const dangMo = b.getAttribute('aria-expanded') === 'true';
    dongSap(false);
    if (dangMo) return;
    b.setAttribute('aria-expanded', 'true');
    if (hep.matches) datMo(false);
    if (dsTin && b.getAttribute('aria-controls') === 'tin-pccc') {
      moTin();
      dsTin.hidden = false;
      dsTinT.focus({ preventScroll: true });
      return;
    }
    if (dsHd && b.getAttribute('aria-controls') === 'huong-dan') {
      moHuongDan();
      dsHd.hidden = false;
      dsHdT.focus({ preventScroll: true });
      return;
    }
    if (dsVb && b.getAttribute('aria-controls') === 'van-ban') {
      moVanBan();
      dsVb.hidden = false;
      dsVbT.focus({ preventScroll: true });
      return;
    }
    sapT.textContent = `Mục “${b.dataset.muc}” sắp có.`;
    sap.hidden = false;
    sapT.focus({ preventScroll: true });
  }));
  $('#sap-co-dong')?.addEventListener('click', () => dongSap(true));
  $('#tin-dong')?.addEventListener('click', () => dongSap(true));
  $('#vb-dong')?.addEventListener('click', () => dongSap(true));
  $('#hd-dong')?.addEventListener('click', () => dongSap(true));
  sap.addEventListener('click', (e) => { if (e.target.closest('[data-act="den-faq"]')) dongSap(false); });
  ds.querySelector('a[aria-current]')?.addEventListener('click', () => { dongSap(false); datMo(false); });
}

/* ---------- Chữ chạy ---------- */
function dongHTML(x) {
  const li = document.createElement('li');
  li.textContent = x.chu;
  return li;
}

function chayChu(dong) {
  const vung = $('#chu-chay'), ray = vung?.querySelector('.tin-ray');
  if (!vung || !ray || !dong.length) return;
  const ds = document.createElement('ul');
  ds.className = 'tin-ds';
  dong.forEach((x) => ds.appendChild(dongHTML(x)));
  ray.replaceChildren(ds);

  let dung = false, henDoi = 0, thu = 0;
  const datDung = (d) => {
    dung = d;
    vung.classList.toggle('dung', d);
  };

  // Chạy: hai bản giống nhau nối đuôi, trượt nửa chiều dài thì quay về, không thấy chỗ nối
  function batChay() {
    vung.classList.remove('tinh');
    vung.classList.add('chay');
    ray.querySelectorAll('.tin-ds[aria-hidden]').forEach((x) => x.remove());
    ds.querySelectorAll('li').forEach((li) => li.classList.remove('hien'));
    const ban = ds.cloneNode(true);
    ban.setAttribute('aria-hidden', 'true');
    ray.appendChild(ban);
    const dai = ds.getBoundingClientRect().width;
    const giay = Math.max(12, dai / TOC_DO);
    ray.style.setProperty('--tg', giay.toFixed(1) + 's');
    ray.style.setProperty('--buoc', String(Math.round(giay * 30)));
  }
  // Đứng yên: hiện lần lượt từng dòng
  function batTinh() {
    vung.classList.remove('chay');
    vung.classList.add('tinh');
    ray.querySelectorAll('.tin-ds[aria-hidden]').forEach((x) => x.remove());
    const li = ds.querySelectorAll('li');
    const hien = () => li.forEach((x, i) => x.classList.toggle('hien', i === thu));
    hien();
    clearInterval(henDoi);
    if (li.length > 1) henDoi = setInterval(() => { if (dung || dangGiu() || document.hidden) return; thu = (thu + 1) % li.length; hien(); }, DOI_DONG);
  }
  const dungYen = () => RM.matches || HEP.matches;
  const dangGiu = () => vung.matches(':focus-within') || (HOVER.matches && vung.matches(':hover'));
  const apDung = () => { clearInterval(henDoi); if (dungYen()) batTinh(); else batChay(); };

  // Rê chuột, tiêu điểm bàn phím: dừng bằng CSS (:hover, :focus-within).
  // Chạm hoặc bấm vào vùng chữ: dừng; chạm/bấm ra ngoài hoặc rời tiêu điểm thì chạy tiếp.
  vung.addEventListener('pointerdown', () => datDung(true));
  vung.addEventListener('focusout', () => datDung(false));
  document.addEventListener('pointerdown', (e) => { if (dung && !vung.contains(e.target)) datDung(false); });
  if (RM.addEventListener) RM.addEventListener('change', apDung);
  if (HEP.addEventListener) HEP.addEventListener('change', apDung);
  let henDo = 0;
  window.addEventListener('resize', () => { clearTimeout(henDo); henDo = setTimeout(() => { if (!dungYen()) batChay(); }, 250); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!dungYen()) batChay(); });
  apDung();
}

async function taiChuChay() {
  try {
    const r = await fetch('du-lieu/chu-chay.json', { cache: 'no-cache' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const d = await r.json();
    let dong = (Array.isArray(d?.dong) ? d.dong : [])
      .filter((x) => x && typeof x.chu === 'string' && x.chu.trim())
      .map((x) => ({ chu: x.chu.trim(), nguon: typeof x.nguon === 'string' ? x.nguon.trim() : '' }));
    // tin_moi: số tiêu đề tin PC07 mới nhất nối vào cuối chữ chạy (lỗi tải tin thì bỏ qua)
    const soTin = Number.isInteger(d?.tin_moi) ? d.tin_moi : 0;
    if (soTin > 0) dong = dong.concat(await taiTin().then((t) => dongChuChay(t.tin, soTin), () => []));
    if (dong.length) chayChu(dong);
  } catch { /* giữ dòng mặc định trong index.html, đứng yên */ }
}

/* ---------- Tin PCCC (du-lieu/tin.json) ---------- */
let henTin = null;
function taiTin() {
  if (!henTin) {
    henTin = fetch('du-lieu/tin.json', { cache: 'no-cache' })
      .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(docTin)
      .catch((e) => { henTin = null; throw e; }); // lần mở sau thử lại
  }
  return henTin;
}

let daVeTin = false;
function moTin() {
  const tt = $('#tin-tt'), ul = $('#tin-ds'), them = $('#tin-them');
  if (daVeTin || !tt || !ul || !them) return;
  tt.hidden = false;
  tt.textContent = 'Đang tải tin…';
  taiTin().then((d) => {
    if (!d.tin.length) { tt.textContent = 'Chưa có tin. Mời xem lại sau.'; return; }
    tt.hidden = true;
    veDanhSach(ul, them, d.tin, d.tenNguon);
    daVeTin = true;
  }, () => { tt.textContent = 'Chưa tải được tin. Kiểm tra mạng rồi mở lại mục này.'; });
}

function ghiGioCapNhat() {
  const o = $('#tin-cap-nhat'), g = $('#tin-gio');
  taiTin().then((d) => {
    if (o) o.textContent = gioCapNhat(d.capNhat);
    if (g) g.textContent = gioDuLieu(d.capNhat);
  }, () => {
    if (o) o.textContent = gioCapNhat('');
    if (g) g.textContent = gioDuLieu('');
  });
}

/* ---------- Hướng dẫn cộng đồng (du-lieu/huong-dan.json, cùng khuôn tin.json; lay_tin.py ghi) ---------- */
let daVeHd = false, dangTaiHd = false;
function moHuongDan() {
  const tt = $('#hd-tt'), ul = $('#hd-ds'), them = $('#hd-them'), g = $('#hd-gio');
  if (daVeHd || dangTaiHd || !tt || !ul || !them) return;
  dangTaiHd = true;
  tt.hidden = false;
  tt.textContent = 'Đang tải bài hướng dẫn…';
  fetch('du-lieu/huong-dan.json', { cache: 'no-cache' })
    .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(docTin)
    .then((d) => {
      if (g) g.textContent = gioDuLieu(d.capNhat);
      if (!d.tin.length) { tt.textContent = 'Chưa có bài hướng dẫn. Mời xem lại sau.'; return; }
      tt.hidden = true;
      veDanhSach(ul, them, d.tin, d.tenNguon);
      daVeHd = true;
    })
    .catch(() => { tt.textContent = 'Chưa tải được bài hướng dẫn. Kiểm tra mạng rồi mở lại mục này.'; })
    .finally(() => { dangTaiHd = false; });
}

/* ---------- Văn bản pháp luật (du-lieu/van-ban.json) ---------- */
let daVeVb = false, dangTaiVb = false;
function moVanBan() {
  const tt = $('#vb-tt'), khung = $('#vb-ds'), g = $('#vb-gio');
  if (daVeVb || dangTaiVb || !tt || !khung) return;
  dangTaiVb = true;
  tt.hidden = false;
  tt.textContent = 'Đang tải danh sách văn bản…';
  fetch('du-lieu/van-ban.json', { cache: 'no-cache' })
    .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(docVanBan)
    .then((d) => {
      if (g) g.textContent = gioDuLieu(d.capNhat);
      if (!d.vanBan.length) { tt.textContent = 'Chưa có danh sách văn bản. Mời xem lại sau.'; return; }
      tt.hidden = true;
      veVanBan(khung, d.vanBan);
      daVeVb = true;
    })
    .catch(() => { tt.textContent = 'Chưa tải được danh sách văn bản. Kiểm tra mạng rồi mở lại mục này.'; })
    .finally(() => { dangTaiVb = false; });
}

veNgay();
ganMenu();
taiChuChay();
ghiGioCapNhat();
