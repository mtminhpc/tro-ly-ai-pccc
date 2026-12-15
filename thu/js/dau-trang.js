// Đầu trang kiểu cơ quan: ngày tháng, thanh mục, dòng chữ chạy.
// Chữ chạy đọc du-lieu/chu-chay.json: {"cap_nhat":"YYYY-MM-DD","dong":[{"chu":"…","nguon":"…"}]}
//   - dừng khi rê chuột, khi chạm, khi có tiêu điểm bàn phím, và có nút dừng (WCAG 2.2.2)
//   - prefers-reduced-motion: đứng yên, hiện lần lượt từng dòng
//   - bước nhảy 30 khung hình/giây; trình duyệt tự dừng khi tab ẩn

const THU = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
const TOC_DO = 55; // điểm ảnh mỗi giây
const DOI_DONG = 6000; // chế độ đứng yên: đổi dòng sau 6 giây
const ICON_DUNG = '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M3 2h3.5v12H3zM9.5 2H13v12H9.5z"/></svg>';
const ICON_CHAY = '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M4 2l10 6-10 6z"/></svg>';
const pad = (n) => String(n).padStart(2, '0');
const $ = (s) => document.querySelector(s);
const RM = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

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
  mo.addEventListener('click', () => datMo(mo.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && mo.getAttribute('aria-expanded') === 'true') { datMo(false); mo.focus(); }
  });

  const nutMuc = ds.querySelectorAll('button[data-muc]');
  const dongSap = (veNut) => {
    sap.hidden = true;
    let nut = null;
    nutMuc.forEach((b) => { if (b.getAttribute('aria-expanded') === 'true') nut = b; b.setAttribute('aria-expanded', 'false'); });
    if (veNut && nut) nut.focus();
  };
  nutMuc.forEach((b) => b.addEventListener('click', () => {
    const dangMo = b.getAttribute('aria-expanded') === 'true';
    dongSap(false);
    if (dangMo) return;
    b.setAttribute('aria-expanded', 'true');
    sapT.textContent = `Mục “${b.dataset.muc}” sắp có.`;
    sap.hidden = false;
    if (hep.matches) datMo(false);
    sapT.focus({ preventScroll: true });
  }));
  $('#sap-co-dong')?.addEventListener('click', () => dongSap(true));
  sap.addEventListener('click', (e) => { if (e.target.closest('[data-act="den-faq"]')) dongSap(false); });
  ds.querySelector('a[aria-current]')?.addEventListener('click', () => { dongSap(false); datMo(false); });
}

/* ---------- Chữ chạy ---------- */
function dongHTML(x) {
  const li = document.createElement('li');
  li.textContent = x.chu;
  if (x.nguon) {
    const n = document.createElement('span');
    n.className = 'tin-ng';
    n.textContent = x.nguon;
    li.append(' ', n);
  }
  return li;
}

function chayChu(dong) {
  const vung = $('#chu-chay'), ray = vung?.querySelector('.tin-ray'), nut = $('#tin-dung');
  if (!vung || !ray || !nut || !dong.length) return;
  const ds = document.createElement('ul');
  ds.className = 'tin-ds';
  dong.forEach((x) => ds.appendChild(dongHTML(x)));
  ray.replaceChildren(ds);

  let dung = false, henDoi = 0, thu = 0;
  const datDung = (d) => {
    dung = d;
    vung.classList.toggle('dung', d);
    nut.innerHTML = (d ? ICON_CHAY : ICON_DUNG) + `<span>${d ? 'Cho chữ chạy' : 'Dừng chữ chạy'}</span>`;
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
    if (li.length > 1) henDoi = setInterval(() => { if (dung || document.hidden) return; thu = (thu + 1) % li.length; hien(); }, DOI_DONG);
  }
  const apDung = () => { clearInterval(henDoi); if (RM.matches) batTinh(); else batChay(); };

  datDung(false);
  nut.hidden = false;
  nut.addEventListener('click', () => datDung(!dung));
  // chạm (điện thoại) hoặc bấm vào dòng chữ: dừng / chạy tiếp
  vung.querySelector('.tin-vung').addEventListener('click', () => datDung(!dung));
  if (RM.addEventListener) RM.addEventListener('change', apDung);
  let henDo = 0;
  window.addEventListener('resize', () => { clearTimeout(henDo); henDo = setTimeout(() => { if (!RM.matches) batChay(); }, 250); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!RM.matches) batChay(); });
  apDung();
}

async function taiChuChay() {
  try {
    const r = await fetch('du-lieu/chu-chay.json', { cache: 'no-cache' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const d = await r.json();
    const dong = (Array.isArray(d?.dong) ? d.dong : [])
      .filter((x) => x && typeof x.chu === 'string' && x.chu.trim())
      .map((x) => ({ chu: x.chu.trim(), nguon: typeof x.nguon === 'string' ? x.nguon.trim() : '' }));
    if (dong.length) chayChu(dong);
  } catch { /* giữ dòng mặc định "Khi có cháy, gọi ngay 114." đứng yên */ }
}

veNgay();
ganMenu();
taiChuChay();
