// Đầu trang kiểu cơ quan: ngày tháng, thanh mục, dòng chữ chạy.
// Chữ chạy đọc du-lieu/chu-chay.json: {"cap_nhat":"YYYY-MM-DD","dong":[{"chu":"…","nguon":"…"}]}
//   - dừng khi rê chuột, khi chạm, khi có tiêu điểm bàn phím (vùng chữ chạy tabindex=0) — WCAG 2.2.2
//   - prefers-reduced-motion: đứng yên, hiện lần lượt từng dòng. Điện thoại cũng chạy ngang (Board 15/12, mẫu gọn v2:
//     hàng mỏng ngày + chữ chạy, mờ hai mép)
//   - trường nguon giữ trong dữ liệu, không hiện ra
//   - bước nhảy 30 khung hình/giây; trình duyệt tự dừng khi tab ẩn
//   - tin_moi: nối thêm tiêu đề tin PC07 mới nhất (du-lieu/tin.json)
// Mục "Tin tức PCCC" và "Hướng dẫn cộng đồng" mở danh sách (js/tin.js); bấm ảnh/tiêu đề đọc toàn bài ngay trên
// trang (js/bai.js, địa chỉ #<mục>/<mã> chia sẻ được, nút quay lại trình duyệt dùng được). Chân trang ghi giờ cập nhật tin.
import { docTin, dongChuChay, gioCapNhat, gioDuLieu, veDanhSach } from './tin.js';
import { docVanBan, veVanBan, veThanhLoai } from './van-ban.js';
import { homNayVN, theoDoiDoiNgay } from './hieu-luc.js';
import { docHash, duongBai, docBai, veBai } from './bai.js';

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
let moMuc = () => {};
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

  const nutMuc = [...ds.querySelectorAll('button[data-muc]')];
  const MUC_MO = { 'tin-pccc': () => hienDs('tin-pccc'), 'huong-dan': () => hienDs('huong-dan'), 'van-ban': () => moVanBan() };
  // địa chỉ: mở mục thì #<mục>; đóng thì bỏ # (để bấm lại đúng bài cũ vẫn có sự kiện hashchange)
  const datDiaChi = (h) => { try { history.replaceState(null, '', location.pathname + location.search + h); } catch { /* bỏ qua */ } };
  const dongSap = (veNut) => {
    sap.hidden = true;
    for (const id of Object.keys(MUC_MO)) { const x = document.getElementById(id); if (x) x.hidden = true; }
    let nut = null;
    nutMuc.forEach((b) => { if (b.getAttribute('aria-expanded') === 'true') nut = b; b.setAttribute('aria-expanded', 'false'); });
    if (docHash(location.hash)) datDiaChi('');
    document.title = TIEU_DE_TAB;
    if (veNut && nut) nut.focus();
  };
  moMuc = (id, tieuDiem = true) => {
    const b = nutMuc.find((x) => x.getAttribute('aria-controls') === id);
    const muc = document.getElementById(id);
    if (!b || !muc || !(id in MUC_MO)) return;
    if (b.getAttribute('aria-expanded') !== 'true' || muc.hidden) {
      dongSap(false);
      b.setAttribute('aria-expanded', 'true');
      muc.hidden = false;
    }
    if (hep.matches) datMo(false);
    if (tieuDiem) muc.querySelector('.ds-tin-t')?.focus({ preventScroll: true });
  };
  nutMuc.forEach((b) => b.addEventListener('click', () => {
    const id = b.getAttribute('aria-controls');
    if (b.getAttribute('aria-expanded') === 'true') { dongSap(false); return; }
    if (id in MUC_MO) {
      moMuc(id);
      MUC_MO[id]();
      datDiaChi(id === 'van-ban' ? '' : `#${id}`);
      return;
    }
    dongSap(false);
    b.setAttribute('aria-expanded', 'true');
    if (hep.matches) datMo(false);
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
  const dungYen = () => RM.matches;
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

/* ---------- Tin tức + Hướng dẫn cộng đồng: danh sách và khung đọc bài ---------- */
// huong-dan.json cùng khuôn tin.json (lay_tin.py ghi); thân bài du-lieu/<tin|huong-dan>/<mã>.json
let henHd = null;
function taiHuongDan() {
  if (!henHd) {
    henHd = fetch('du-lieu/huong-dan.json', { cache: 'no-cache' })
      .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(docTin)
      .catch((e) => { henHd = null; throw e; });
  }
  return henHd;
}
const DS = {
  'tin-pccc': { tai: taiTin, tien: 'tin', chu: 'tin', ve: false, dangDoc: '' },
  'huong-dan': { tai: taiHuongDan, tien: 'hd', chu: 'bài hướng dẫn', ve: false, dangDoc: '' },
};
const phan = (muc, ten) => document.getElementById(`${DS[muc].tien}-${ten}`);

/** Hiện danh sách của mục (vẽ lần đầu), ẩn khung đọc; vừa đọc xong bài nào thì đưa tiêu điểm về bài đó. */
function hienDs(muc) {
  const c = DS[muc], tt = phan(muc, 'tt'), ul = phan(muc, 'ds'), them = phan(muc, 'them'), g = phan(muc, 'gio');
  const bai = phan(muc, 'bai'), khoi = phan(muc, 'khoi');
  if (!tt || !ul || !them || !bai || !khoi) return;
  const vuaDoc = !bai.hidden && c.dangDoc;
  bai.hidden = true;
  bai.replaceChildren();
  khoi.hidden = false;
  if (vuaDoc) {
    const a = ul.querySelector(`a.tt-lk[href="#${muc}/${c.dangDoc}"]`);
    if (a) { a.focus({ preventScroll: true }); a.closest('li').scrollIntoView({ block: 'center' }); }
  }
  c.dangDoc = '';
  if (c.ve) return;
  tt.hidden = false;
  tt.textContent = `Đang tải ${c.chu}…`;
  c.tai().then((d) => {
    if (g) g.textContent = gioDuLieu(d.capNhat);
    if (c.ve) return;
    if (!d.tin.length) { tt.textContent = `Chưa có ${c.chu}. Mời xem lại sau.`; return; }
    tt.hidden = true;
    veDanhSach(ul, them, d.tin, d.tenNguon, muc);
    c.ve = true;
  }, () => { tt.textContent = `Chưa tải được ${c.chu}. Kiểm tra mạng rồi mở lại mục này.`; });
}

let phienDoc = 0;
/** Mở bài <mã> của mục trong khung đọc (thay chỗ danh sách). */
function moBai(muc, ma) {
  const c = DS[muc], bai = phan(muc, 'bai'), khoi = phan(muc, 'khoi'), muc_ = document.getElementById(muc);
  if (!bai || !khoi) return;
  const phien = ++phienDoc;
  c.dangDoc = ma;
  khoi.hidden = true;
  bai.hidden = false;
  bai.replaceChildren();
  const cho = document.createElement('p');
  cho.className = 'ds-tin-tt';
  cho.setAttribute('role', 'status'); // khung bài không còn aria-live: chỉ dòng trạng thái được đọc
  cho.tabIndex = -1;
  cho.textContent = 'Đang tải bài…';
  bai.appendChild(cho);
  muc_.scrollIntoView({ block: 'start' });
  c.tai().then((d) => {
    const g = phan(muc, 'gio');
    if (g) g.textContent = gioDuLieu(d.capNhat);
    if (phien !== phienDoc) return;
    const t = d.tin.find((x) => x.ma === ma);
    if (!t) {
      cho.textContent = 'Không thấy bài này (bài cũ đã rời danh sách). ';
      const a = document.createElement('a');
      a.href = `#${muc}`;
      a.textContent = 'Xem danh sách';
      cho.appendChild(a);
      cho.focus({ preventScroll: true });
      return;
    }
    return fetch(duongBai(muc, ma), { cache: 'no-cache' })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null)
      .then((raw) => {
        if (phien !== phienDoc) return;
        veBai(bai, t, raw ? docBai(raw, t) : null, d.tenNguon, muc);
        document.title = `${t.tieu_de} – Trợ lý AI`;
        bai.querySelector('h3')?.focus({ preventScroll: true });
      });
  }, () => { if (phien === phienDoc) cho.textContent = 'Chưa tải được bài. Kiểm tra mạng rồi thử lại.'; });
}

/** Đi theo địa chỉ: #tin-pccc, #huong-dan (danh sách) hoặc #<mục>/<mã> (đọc bài). */
const TIEU_DE_TAB = document.title;
function diTheoHash() {
  const h = docHash(location.hash);
  if (!h) return;
  document.title = TIEU_DE_TAB;
  moMuc(h.muc, !h.ma);
  if (h.ma) moBai(h.muc, h.ma);
  else hienDs(h.muc);
}

/* ---------- Văn bản pháp luật (du-lieu/van-ban.json): thanh chọn loại + ô lọc nhanh ---------- */
let daVeVb = false, dangTaiVb = false;
function moVanBan() {
  const tt = $('#vb-tt'), khung = $('#vb-ds'), g = $('#vb-gio'), cong = $('#vb-cong'), loc = $('#vb-loc'), thanh = $('#vb-thanh'), dem = $('#vb-dem');
  if (daVeVb || dangTaiVb || !tt || !khung) return;
  dangTaiVb = true;
  tt.hidden = false;
  tt.textContent = 'Đang tải danh sách văn bản…';
  fetch('du-lieu/van-ban.json', { cache: 'no-cache' })
    .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(docVanBan)
    .then((d) => {
      // trạng thái đã tính một lần theo ngày lúc nạp; trang mở qua đêm thì tải lại khi tab hiện lại (HL-THEO-NGAY)
      theoDoiDoiNgay(homNayVN());
      if (g) g.textContent = gioDuLieu(d.capNhat);
      if (!d.vanBan.length) { tt.textContent = 'Chưa có danh sách văn bản. Mời xem lại sau.'; return; }
      tt.hidden = true;
      let loai = '';
      let hen = 0;
      const ve = () => {
        const n = veVanBan(khung, d.vanBan, { q: loc ? loc.value : '', loai });
        if (thanh) veThanhLoai(thanh, d.vanBan, loai);
        // #vb-dem là aria-live: chờ ngừng gõ ~300ms mới báo số, tránh trình đọc màn hình nói dồn mỗi phím
        clearTimeout(hen);
        if (dem) hen = setTimeout(() => { dem.textContent = n === d.vanBan.length ? `${n} văn bản` : `Đang hiện ${n}/${d.vanBan.length} văn bản`; }, 300);
      };
      if (cong) cong.hidden = false;
      loc?.addEventListener('input', ve);
      thanh?.addEventListener('click', (e) => {
        const b = e.target.closest('button[data-loai]');
        if (!b) return;
        loai = b.dataset.loai;
        ve();
        thanh.querySelector(`button[aria-pressed="true"]`)?.focus();
      });
      ve();
      daVeVb = true;
    })
    .catch(() => { tt.textContent = 'Chưa tải được danh sách văn bản. Kiểm tra mạng rồi mở lại mục này.'; })
    .finally(() => { dangTaiVb = false; });
}

veNgay();
ganMenu();
window.addEventListener('hashchange', diTheoHash);
diTheoHash();
taiChuChay();
ghiGioCapNhat();
