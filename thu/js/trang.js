// Nối DOM cho trang tra cứu: tải dữ liệu, câu hỏi thường gặp, ô hỏi (đang nâng cấp, trả lời bằng câu mẫu; có giấy mời thì hỏi AI), góp ý, lưu ảnh.
import { lamSach, coSoCaNhan, locFaq, timMinhHoa, docTrangThai, dongLich, dongTinhTrang, dongLienHeDoi } from './loi.js';
import { taoHud } from './hud.js';
import { taoBoTriHud } from './bo-tri.js';
import { taoCongAI, ganHopDLCN, datLienHe, docDongY, KHOA_DLCN, PHIEN_BAN_DLCN } from './dong-y.js';
import { docGiayMoi, luuGiayMoi, quenGiayMoi, hoiAI, gopYAI, doiKetQua, dongHieuLuc, canhBaoCanCu, CHU_LOAI } from './goi-ai.js';
import { maMay, donMaMay } from './ma-may.js';
import { chuanHoaCau, homNayVN, ngayNen, theoDoiDoiNgay } from './hieu-luc.js';

const CHU_DE = [
  ['nha-tro', 'Nhà trọ'],
  ['quan-an', 'Quán ăn'],
  ['cua-hang', 'Cửa hàng'],
  ['chung-cu', 'Chung cư'],
  ['kho-xuong', 'Kho, xưởng'],
  ['tham-duyet', 'Thẩm định, hồ sơ'],
  ['xu-phat', 'Xử phạt'],
  ['thiet-bi', 'Thiết bị PCCC'],
  ['khac', 'Khác'],
];
const TEN_CD = Object.fromEntries(CHU_DE);
const ICON = {
  'nha-tro': '<path d="M10 42V9h28v33"/><path d="M5 42h38"/><path d="M16 15h4M28 15h4M16 22h4M28 22h4M16 29h4M28 29h4"/><path d="M21 42v-7h6v7"/>',
  'quan-an': '<path d="M7 25h34c0 9-7.5 15-17 15S7 34 7 25z"/><path d="M17 19c-2-3 2-5 0-8M24 19c-2-3 2-5 0-8M31 19c-2-3 2-5 0-8"/>',
  'cua-hang': '<path d="M9 22v20h30V22"/><path d="M5 22l5-13h28l5 13z"/><path d="M20 42V31h8v11"/>',
  'chung-cu': '<path d="M14 42V6h20v36"/><path d="M6 42h36"/><path d="M19 12h3M26 12h3M19 18h3M26 18h3M19 24h3M26 24h3M19 30h3M26 30h3"/><path d="M22 42v-6h4v6"/>',
  'kho-xuong': '<path d="M6 42V18l18-10 18 10v24"/><path d="M3 42h42"/><path d="M14 42V26h20v16"/><path d="M14 32h20M14 37h20"/>',
  'tham-duyet': '<path d="M12 5h17l9 9v29H12z"/><path d="M29 5v9h9"/><path d="M18 21h14M18 27h14M18 33h6"/><circle cx="32" cy="35" r="4.5"/>',
  'xu-phat': '<path d="M17 9l10 10-6 6-10-10z"/><path d="M24 22l14 14"/><path d="M8 42h18"/>',
  'thiet-bi': '<rect x="16" y="14" width="14" height="28" rx="4"/><path d="M20 14v-4h6v4"/><path d="M26 10h8l4 4"/><path d="M30 20h4"/>',
  khac: '<circle cx="24" cy="24" r="17"/><path d="M19 19c0-3 2.3-5 5-5s5 2 5 4.6c0 3.8-5 4.4-5 8.4"/><path d="M24 33v1"/>',
};
// Board 16/12: chữ báo dữ liệu chỉ còn ở nhãn tình trạng (trang-thai.json, mặc định trong index.html); gợi ý ô hỏi nằm trong chữ mờ
// Bước "Kiểm trích dẫn" trong nhật ký: chưa có bước kiểm thật nên ghi "chưa kiểm", không ghi số câu khớp
const KIEM_MAU = 'chưa kiểm';
// Tên trang (Board 15/12 khuya), dùng cho tiêu đề, ảnh "Lưu ảnh", chữ "Sao chép"
const TEN_TRANG = 'Trợ lý AI tư vấn kiến thức pháp luật về PCCC và CNCH';
const ORG = 'PHÒNG CẢNH SÁT PCCC VÀ CNCH - ĐỘI CHỮA CHÁY VÀ CỨU NẠN, CỨU HỘ KHU VỰC 24';
const DONG_DUOI = 'Công cụ tham khảo thử nghiệm, không phải văn bản trả lời của cơ quan';
const DISC_NGAN = 'Nội dung do hệ thống trí tuệ nhân tạo tổng hợp từ văn bản quy phạm pháp luật, chỉ có giá trị tham khảo, không phải ý kiến trả lời hay hướng dẫn chính thức của cơ quan nhà nước. Đề nghị đối chiếu văn bản gốc.';
// Dòng ngắn về dữ liệu cá nhân (bản nháp (a), Cách 1 Board chốt 15/12), dưới miễn trừ; chi tiết ở hộp #dlcn
const DONG_DLCN = 'Dữ liệu thu thập, kể cả địa chỉ IP, mã trình duyệt, chỉ dùng để trả lời, nâng cấp trang và chống tấn công mạng, chống lạm dụng. Địa chỉ IP, mã trình duyệt được lưu trữ nội bộ, tự động xoá sau 24 giờ. Chi tiết hiện khi anh/chị dùng Trợ lý AI.';
const BAO_KHONG_KHOP = 'Trợ lý AI đang thử nghiệm, mời xem câu hỏi thường gặp';
const CAM_ON_GY = 'Cảm ơn. Trang đang nâng cấp nên góp ý chưa được ghi nhận.';
const CAM_ON_GY_AI = 'Cảm ơn. Góp ý đã được ghi nhận.';
// Nhãn ở đầu trang và trên ảnh khi câu trả lời do AI thật soạn; câu mẫu vẫn theo tinh_trang của trang-thai.json
const NHAN_AI = 'Thử nghiệm kín, câu trả lời do AI soạn, cần đối chiếu văn bản gốc';
const LOI_GY = 'Chưa gửi được góp ý. Thử lại sau ít phút.';
const HET_LUOT_GY = 'Anh/chị đã hết lượt góp ý hôm nay (lượt hỏi tính riêng). Mời gửi góp ý lại vào ngày mai.'; // câu het-luot của CHU_LOAI nói về lượt hỏi
// Cùng khuôn với máy (_EMAIL trong tra_loi/may_chu.py): nhận rộng hơn thì máy bỏ cả góp ý mà người gửi không biết vì sao
const KHUON_EMAIL = /^[\p{L}\p{N}_.+-]{1,64}@[\p{L}\p{N}_-]{1,63}(?:\.[\p{L}\p{N}_-]{1,63}){1,4}$/u;
// Bước máy báo về -> [vị trí trong khung chờ, khoá nhật ký]
const BUOC_AI = { tim: [0, 'tim'], soan: [1, 'soan'], soat: [2, 'kiem'] };
const CHECK = '<svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M4.5 10.5l3.8 3.8 7.2-8.3"/></svg>';

const $ = (s) => document.querySelector(s);
const RM = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
const muot = () => (RM.matches ? 'auto' : 'smooth');
const HEP = window.matchMedia ? window.matchMedia('(max-width: 760px)') : { matches: false };
const laDt = () => HEP.matches && el.anDt && !el.anDt.hidden;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const pad = (n, k = 2) => String(n).padStart(k, '0');
const icon = (cd, cls) => `<svg class="${cls}" viewBox="0 0 48 48" aria-hidden="true" focusable="false">${ICON[cd] || ICON.khac}</svg>`;

const el = {
  khung: $('#khung'),
  canvas: $('.stage canvas'),
  form: $('#o-hoi'), ta: $('#cau-hoi'), gui: $('#gui'), guiChu: $('#gui-chu'), dem: $('#dem'), loi: $('#loi-hoi'), goiY: $('#goi-y-faq'),
  cho: $('#cho'), choQ: $('#cho-q'), choT: $('#cho-t'), buoc: document.querySelectorAll('#cho .steps li'),
  kq: $('#ket-qua'), moTa: $('#mo-ta'),
  tamNgung: $('#tam-ngung'), tnT: $('#tn-t'),
  stNhan: $('#st-nhan'), stLich: $('#st-lich'), stKho: $('#st-kho'), chLich: $('#ch-lich-v'),
  faq: $('#faq'), faqSub: $('#faq-sub'), loc: $('#loc'), ftabs: $('.ftabs'), demFaq: $('#dem-faq'), xemHet: $('#xem-het'),
  dsFaq: $('#ds-faq'), faqLoi: $('#faq-loi'), thuLai: $('#thu-lai'), faqTrong: $('#faq-trong'), hoiCauNay: $('#hoi-cau-nay'),
  chDoi: $('#ch-doi'), denFaq: $('#den-faq'),
  anh: $('#anh'), anhXem: $('#anh-xem'), anhTai: $('#anh-tai'), anhDong: $('#anh-dong'),
  dlcn: $('#dlcn'),
  anDt: $('#an-dt'),
};

let faq = [];
let faqMau = false;
let faqDaTai = false;
let mh = [];
let mhDaTai = false;
let mhMau = false;
let henDoc = 0;
let tt = docTrangThai(null);
let chuDe = '';
let hud = null;
/** Lượt tải dữ liệu đầu (faq, câu mẫu, trạng thái); gửi câu hỏi sớm thì chờ lượt này. */
let daTai = Promise.resolve();
let boTri = null; // điện thoại: HUD trong khung gọn dưới ô hỏi (js/bo-tri.js)
let dangHoi = false;
let choDongY = false;
// Hộp dữ liệu cá nhân chỉ mở khi gửi câu hỏi (xem js/dong-y.js); trình duyệt chặn localStorage thì hỏi mỗi lần
const luu = (() => { try { return window.localStorage; } catch { return null; } })();
const congAI = taoCongAI({ luu, moHop: ganHopDLCN(el.dlcn) });
let maMoi = null; // giấy mời; chỉ đọc khi trang đã có địa chỉ Worker và khoá Turnstile
let cauFaq = ''; // câu vừa được gợi ý câu thường gặp, để gửi lại khi "Không phải"
let hen = [];
let traLoi = null; // { kq, q, ma, gio, ai }
let anhUrl = '';
const canCuTheo = new Map();
let soThe = 0;

/* ---------- Tải dữ liệu ---------- */
async function taiJson(url) {
  const r = await fetch(url, { cache: 'no-cache' });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}
async function taiFaq() {
  const d = await taiJson('du-lieu/faq.json');
  if (!d || !Array.isArray(d.cau)) throw new Error('faq.json sai khuôn');
  d.cau = chuanHoaCau(d.cau, ngayNen(homNayVN(), d.cap_nhat));
  return d;
}
async function taiMinhHoa() {
  const d = await taiJson('du-lieu/minh-hoa.json');
  if (!d || !Array.isArray(d.cau)) throw new Error('minh-hoa.json sai khuôn');
  d.cau = chuanHoaCau(d.cau, ngayNen(homNayVN(), d.cap_nhat));
  return d;
}

function dsVanBan() {
  const m = new Map();
  for (const c of [...faq, ...mh]) {
    for (const k of c.can_cu || []) {
      if (k && k.ma_van_ban && !m.has(k.ma_van_ban)) m.set(k.ma_van_ban, { ma_van_ban: k.ma_van_ban, nhan: k.van_ban || k.ma_van_ban });
    }
  }
  return [...m.values()];
}

/* ---------- Trạng thái ---------- */
function ngayVN(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : s;
}
function apDungTrangThai() {
  el.khung.classList.toggle('is-paused', tt.tamDung);
  el.stNhan.textContent = dongTinhTrang(tt);
  el.stLich.textContent = dongLich(tt);
  el.chLich.textContent = dongLich(tt); // điện thoại: lịch nằm trong khối "Cần hỏi ngay?"
  if (tt.khoCapNhatDen) { el.stKho.textContent = `Kho cập nhật đến ngày ${ngayVN(tt.khoCapNhatDen)}`; el.stKho.hidden = false; }
  else el.stKho.hidden = true;

  // Khối "Cần hỏi ngay?": không công bố số điện thoại Đội (Board 15/12)
  el.chDoi.querySelector('.off-v').textContent = dongLienHeDoi(tt);

  // Tạm ngưng: ẩn ô hỏi, câu hỏi thường gặp vẫn dùng được
  el.form.hidden = tt.tamDung;
  el.tamNgung.hidden = !tt.tamDung;
  el.tnT.textContent = tt.thongBao || 'Tạm ngưng';
  if (tt.tamDung) el.moTa.hidden = true;
  datLienHe(el.dlcn, tt.lienHeDuLieu);
}
function datPha(p, tomTat) {
  for (const x of ['idle', 'search', 'answer']) el.khung.classList.toggle('is-' + x, x === p);
  // dòng đọc trong khung: trả lời xong thì ghi các văn bản làm căn cứ
  const nhanVb = document.querySelector('.an .ro dt');
  if (nhanVb) nhanVb.textContent = p === 'answer' ? 'Căn cứ' : 'Đang tra';
  boTri?.datPha(p, tomTat);
}

/* ---------- Lưới chủ đề câu hỏi thường gặp ---------- */
function veTabs() {
  const dem = (cd) => faq.filter((c) => c.chu_de === cd).length;
  el.ftabs.innerHTML = `<button type="button" class="ft-all" data-cd="" aria-pressed="true"><span class="ft-l">Tất cả</span><span class="n">${faq.length} câu</span></button>` +
    CHU_DE.map(([cd, ten]) => `<button type="button" data-cd="${cd}" aria-pressed="false">${icon(cd, 'ill')}<span class="ft-l">${esc(ten)}</span><span class="n">${dem(cd)} câu</span></button>`).join('');
}
function dongBoNut() {
  el.ftabs.querySelectorAll('[data-cd]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cd === chuDe)));
}
function chonChuDe(cd) {
  chuDe = cd;
  el.loc.value = '';
  veFaq();
}

/* ---------- Thẻ câu trả lời và câu hỏi thường gặp ---------- */
function chipsHTML(canCu, uid) {
  if (!canCu || !canCu.length) return '<p class="c-body">Chưa có căn cứ.</p>';
  canCuTheo.set(uid, canCu);
  const cb = uid === 'kq' ? canhBaoCanCu(canCu) : null; // chỉ câu trả lời AI có ghi chú; chữ do dienCanhBao điền
  return '<div class="chips">' + canCu.map((k, i) =>
    `<button type="button" class="chip" data-uid="${uid}" data-k="${i}" aria-expanded="false" aria-controls="${uid}-ex">${esc(k.vi_tri)} · ${esc(k.van_ban)}${cb && dongHieuLuc(k).length ? '<span class="chip-gc">có ghi chú</span>' : ''}<span class="chev" aria-hidden="true"></span></button>`
  ).join('') + `</div>${cb ? `<p class="vb-sua${cb.nang ? '' : ' sap'}" id="kq-cb"></p>` : ''}<div class="excerpt" id="${uid}-ex" hidden></div>`;
}
function theFaqHTML(c, uidAI) {
  const uid = uidAI || 'f' + (++soThe);
  let h = '<div class="card flat">';
  h += `<h4 class="c-h">Căn cứ</h4>${chipsHTML(c.can_cu, uid)}`;
  h += `<h4 class="c-h">Nội dung</h4><p class="c-body">${esc(c.tra_loi)}</p>`;
  if (c.luu_y) h += `<div class="c-note"><h4 class="c-h">Lưu ý</h4><p>${esc(c.luu_y)}</p></div>`;
  h += `<p class="c-faqmeta">${!faqDaTai ? '' : faqMau ? '<span class="badge mau">Dữ liệu mẫu, chưa duyệt</span>' : `<span class="badge">${CHECK}Đã duyệt</span>`}${uidAI ? '' : '<span>Xem không cần gửi câu hỏi.</span>'}</p>`;
  return h + '</div>';
}
function cauHTML(c) {
  return `<details data-ma="${esc(c.ma)}" id="faq-${esc(c.ma)}"><summary>${esc(c.hoi)}</summary>${theFaqHTML(c)}</details>`;
}
function veFaq() {
  dongBoNut();
  if (!faqDaTai) return;
  const q = el.loc.value.trim();
  const ds = locFaq(q, faq, chuDe || undefined);
  for (const k of [...canCuTheo.keys()]) if (k !== 'kq') canCuTheo.delete(k);
  let h = '';
  if (q) {
    h = ds.map(cauHTML).join('');
  } else {
    for (const [cd, ten] of CHU_DE) {
      const nhom = ds.filter((c) => c.chu_de === cd);
      if (!nhom.length) continue;
      h += `<section class="fg"><h3>${icon(cd, 'ill-s')}${esc(ten)}</h3>${nhom.map(cauHTML).join('')}</section>`;
    }
    if (!ds.length && chuDe) h = '<p class="f-load">Chưa có câu hỏi thường gặp cho chủ đề này. Có thể gõ câu hỏi vào ô hỏi phía trên.</p>';
  }
  el.dsFaq.innerHTML = h;
  el.demFaq.textContent = q ? `Tìm thấy ${ds.length} câu` : chuDe ? `${ds.length} câu về “${TEN_CD[chuDe]}”` : `Tất cả ${ds.length} câu`;
  clearTimeout(henDoc);
  henDoc = setTimeout(() => { $('#dem-faq-doc').textContent = el.demFaq.textContent; }, 700);
  el.xemHet.hidden = !q && !chuDe;
  el.faqTrong.hidden = !(q && ds.length === 0);
  el.faqTrong.querySelector('span').textContent = q;
}
function moFaq(ma) {
  chuDe = '';
  el.loc.value = '';
  veFaq();
  const d = document.getElementById('faq-' + ma);
  if (!d) return;
  d.open = true;
  d.scrollIntoView({ behavior: muot(), block: 'center' });
  d.querySelector('summary').focus({ preventScroll: true });
}
function nhanFaq(d) {
  faq = d.cau;
  faqMau = d.mau === true;
  faqDaTai = true;
  el.faqLoi.hidden = true;
  el.faqSub.innerHTML = (faqMau ? '<span class="badge mau">Dữ liệu mẫu, chưa duyệt</span>' : `<span class="badge">${CHECK}Đã duyệt</span>`) + '<span>Trả lời sẵn, xem không cần gửi câu hỏi.</span>';
  veTabs();
  veFaq();
}
function hienLoiFaq() {
  faqDaTai = false;
  el.dsFaq.innerHTML = '';
  el.demFaq.textContent = '';
  el.xemHet.hidden = true;
  el.faqTrong.hidden = true;
  el.faqLoi.hidden = false;
}

/* ---------- Ô hỏi ---------- */
function baoLoi(msg) { el.loi.textContent = msg; el.loi.hidden = false; }
function anLoi() { el.loi.hidden = true; }
function khiGo() {
  const v = el.ta.value;
  const s = lamSach(v);
  if (s !== v) el.ta.value = s;
  el.dem.textContent = `${s.length}/400 ký tự`;
  el.dem.classList.toggle('near', s.length >= 360);
  el.dem.classList.toggle('trong', s.length === 0); // chỉ hiện bộ đếm khi đang gõ (máy tính và điện thoại)
  el.ta.style.height = 'auto';
  el.ta.style.height = Math.min(el.ta.scrollHeight + 3, 320) + 'px';
  if (coSoCaNhan(s)) baoLoi('Câu hỏi có dãy số giống số CCCD hoặc số điện thoại. Hãy xoá dãy số đó rồi gửi; trợ lý không cần thông tin cá nhân.');
  else anLoi();
  // gợi ý câu hỏi thường gặp, xem không cần gửi
  const goGon = s.replace(/\s+/g, '');
  const m = goGon.length >= 3 && faqDaTai ? locFaq(s, faq).slice(0, 3) : [];
  el.goiY.innerHTML = m.length
    ? '<p class="fm-t">Đã có trả lời sẵn, xem không cần gửi:</p><ul class="fm-l">' + m.map((c) => `<li><button type="button" data-mo="${esc(c.ma)}">${esc(c.hoi)}</button></li>`).join('') + '</ul>'
    : '';
}
function sau(ms, fn) { hen.push(setTimeout(fn, ms)); }
function xoaHen() { hen.forEach(clearTimeout); hen = []; }
function datBuoc(i, n) {
  const chu = [`Đang tìm trong ${n} văn bản…`, 'Đang soạn câu trả lời dễ hiểu…', 'Đang đối chiếu câu trả lời với văn bản gốc…'];
  el.buoc.forEach((li, j) => {
    const st = j < i ? 'done' : j === i ? 'now' : '';
    li.className = st;
    if (st === 'now') li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
    li.querySelector('.s-n').innerHTML = st === 'done' ? CHECK : String(j + 1);
    li.querySelector('.s-st').textContent = st === 'done' ? ' (xong)' : st === 'now' ? ' (đang làm)' : ' (chưa tới)';
  });
  el.choT.textContent = chu[i];
}
function maCau(stt) {
  const d = new Date();
  return {
    ma: `KV24-${pad(d.getDate())}${pad(d.getMonth() + 1)}${String(d.getFullYear()).slice(2)}-${pad(stt, 4)}`,
    gio: `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}, ${pad(d.getHours())}:${pad(d.getMinutes())}`,
  };
}
const cheDoAI = () => Boolean(tt.diaChiAI && tt.khoaTurnstile && maMoi);
function nhanGiayMoi() {
  if (!tt.diaChiAI || !tt.khoaTurnstile) return;
  const xoaHash = () => { try { history.replaceState(null, '', location.pathname + location.search); } catch { /* bỏ qua */ } };
  maMoi = docGiayMoi(location.href, luu, xoaHash) ?? maMoi;
  if (cheDoAI() && !tt.tamDung) el.stNhan.textContent = NHAN_AI;
}
/** Bản đồng ý gửi kèm câu hỏi; trình duyệt chặn lưu thì dùng giờ vừa bấm "Tôi đã hiểu". */
function banDongY(luc) {
  const d = docDongY(luu);
  return d?.ban === PHIEN_BAN_DLCN ? d : { ban: PHIEN_BAN_DLCN, luc };
}
function ketThucCho() {
  dangHoi = false;
  el.gui.disabled = false;
  el.guiChu.textContent = 'Gửi câu hỏi';
  el.cho.hidden = true;
}
// máy tính: đưa khung chờ vào màn; điện thoại: khung trình diễn đã nằm ngay dưới ô hỏi (màn đầu), chỉ cuộn khi
// người dùng đang ở chỗ khác
function cuonToiCho() {
  if (laDt()) {
    const r = el.anDt.getBoundingClientRect();
    if (r.top < 0 || r.top > window.innerHeight * 0.6) el.anDt.scrollIntoView({ behavior: muot(), block: 'start' });
  } else {
    const r = el.cho.getBoundingClientRect();
    if (r.top < 60 || r.bottom > window.innerHeight) el.cho.scrollIntoView({ behavior: muot(), block: 'center' });
  }
}
async function gui(e, boQuaFaq = false, guiLai = false) {
  if (e) e.preventDefault();
  if (tt.tamDung || dangHoi || choDongY) return;
  const q = lamSach(el.ta.value).trim();
  if (!q) { baoLoi('Hãy gõ câu hỏi, hoặc xem câu hỏi thường gặp theo chủ đề bên dưới.'); el.ta.focus(); return; }
  if (coSoCaNhan(q)) { baoLoi('Câu hỏi có dãy số giống số CCCD hoặc số điện thoại. Hãy xoá dãy số đó rồi gửi; trợ lý không cần thông tin cá nhân.'); el.ta.focus(); return; }
  // Lần đầu (hoặc hộp đổi phiên bản): hiện "Thông báo về dữ liệu cá nhân"; chưa bấm "Tôi đã hiểu" thì không gửi gì,
  // câu hỏi vẫn nằm trong ô.
  choDongY = true;
  let dongY = false;
  try { dongY = await congAI.truocKhiGui(); } finally { choDongY = false; }
  if (!dongY) { el.ta.focus(); return; }
  const lucDongY = new Date().toISOString();
  if (tt.tamDung || dangHoi) return;
  dangHoi = true;
  // gửi sớm (dữ liệu câu mẫu chưa về): chờ tải xong rồi mới tra, để nhật ký và kết quả khớp nhau
  await daTai;
  if (tt.tamDung) { dangHoi = false; return; }
  el.gui.disabled = true;
  el.guiChu.textContent = 'Đang trả lời…';
  anLoi();
  el.goiY.innerHTML = '';
  el.ta.value = '';
  khiGo();
  xoaHen();
  el.kq.hidden = true; el.kq.innerHTML = '';
  el.moTa.hidden = true;
  el.choQ.textContent = q;
  el.cho.hidden = false;
  datPha('search', 'Đang tra…');
  const n = dsVanBan().length;
  datBuoc(0, n);
  hud?.bat();
  // Chế độ AI: các bước theo máy báo về, không chạy hẹn giờ của câu mẫu
  if (cheDoAI()) {
    cuonToiCho();
    await chayAI(q, boQuaFaq, banDongY(lucDongY), n, guiLai);
    return;
  }
  // Nhật ký (chỉ để xem): kể từng bước, từ trên xuống
  const du = timMinhHoa(q, mh);
  const soDoan = du ? (du.can_cu || []).length : 0;
  const tenVb = du ? [...new Set((du.can_cu || []).map((k) => k.van_ban))].join(', ') : '';
  const nk = hud?.nhatKy;
  nk?.moi(q);
  nk?.buoc('nhan', `${q.length} ký tự`);
  sau(220, () => nk?.buoc('bodau'));
  sau(440, () => nk?.buoc('loc', 'không có'));
  sau(660, () => nk?.buoc('tim', `${n} văn bản`));
  sau(830, () => {
    datBuoc(1, n);
    if (du) nk?.buoc('khop', `${soDoan} đoạn, ${tenVb}`, 'nong');
    else nk?.buoc('khop', 'chưa thấy đoạn khớp', 'bo');
  });
  sau(1150, () => nk?.buoc('soan', du ? '' : 'bỏ qua', du ? '' : 'bo'));
  sau(1660, () => datBuoc(2, n));
  sau(2150, () => nk?.buoc('kiem', du ? KIEM_MAU : 'bỏ qua', du ? '' : 'bo'));
  sau(2500, () => xongHoi(q));
  cuonToiCho();
}
function xongHoi(q) {
  ketThucCho();
  const kq = timMinhHoa(q, mh);
  if (!kq) {
    traLoi = null;
    hud?.tat([], true);
    hud?.nhatKy.buoc('xong', 'mời xem câu hỏi thường gặp', 'bo');
    datPha('idle');
    el.kq.innerHTML = `<div class="miss" role="status"><p>${esc(BAO_KHONG_KHOP)}</p><button type="button" class="btn pri" data-act="den-faq">Xem câu hỏi thường gặp</button></div>`;
    el.kq.hidden = false;
    sau(RM.matches ? 0 : 900, () => el.faq.scrollIntoView({ behavior: muot(), block: 'start' }));
    return;
  }
  const { ma, gio } = maCau(mh.indexOf(kq) + 1);
  traLoi = { kq, q, ma, gio };
  hienTraLoi();
}
function hienTraLoi() {
  const { kq, ma, ai } = traLoi;
  const dsMa = (kq.can_cu || []).map((k) => k.ma_van_ban).filter(Boolean);
  if (ai) hud?.tatAI(dsMa); else hud?.tat(dsMa);
  hud?.nhatKy.buoc('xong', `mã câu ${ma}`, 'nong');
  const soDoan = (kq.can_cu || []).length;
  datPha('answer', ai && !soDoan ? 'không có căn cứ' : `${soDoan} ${ai ? 'căn cứ' : 'đoạn'}, ${new Set((kq.can_cu || []).map((k) => k.van_ban)).size} văn bản`);
  el.kq.innerHTML = theTraLoiHTML(traLoi);
  dienCanhBao(kq.can_cu);
  if (kq.ngay_kho) el.kq.querySelector('#kq-kho').textContent = dongKho(kq);
  el.kq.hidden = false;
  denKetQua('.c-h');
}
/** Đưa tiêu điểm vào `chon` trong khung kết quả rồi cuộn tới. */
function denKetQua(chon, coDai = true) {
  el.kq.querySelector(chon).focus({ preventScroll: true });
  sau(RM.matches ? 0 : 460, () => {
    // điện thoại: khung thu thành dải ngay dưới dải 114, câu trả lời hiện liền bên dưới
    if (coDai && laDt()) { el.anDt.scrollIntoView({ behavior: muot(), block: 'start' }); return; }
    const rr = el.kq.getBoundingClientRect();
    if (rr.top < 60 || rr.top > window.innerHeight * 0.7) el.kq.scrollIntoView({ behavior: muot(), block: 'start' });
  });
}

/* ---------- Hỏi AI (chỉ khi có đủ địa chỉ, khoá, giấy mời) ---------- */
function traCauLai(q) {
  if (el.ta.value.trim()) return; // người hỏi đã gõ câu khác trong lúc chờ
  el.ta.value = q;
  khiGo();
}
async function chayAI(q, boQuaFaq, dongY, n, guiLai) {
  const nk = hud?.nhatKy;
  nk?.moi(q);
  nk?.buoc('nhan', `${q.length} ký tự`);
  let buocCu = '';
  const khiBuoc = (b) => {
    if (b === buocCu || !Object.hasOwn(BUOC_AI, b)) return; // dòng nhịp lặp lại bước đang làm: không có gì mới để hiện
    buocCu = b;
    const [i, khoa] = BUOC_AI[b];
    datBuoc(i, n);
    nk?.buoc(khoa);
  };
  let r = await hoiAI({ diaChi: tt.diaChiAI, sitekey: tt.khoaTurnstile, ma: maMoi, may: maMay(luu), cau: q, boQuaFaq, dongY, khiBuoc });
  if (r.loai === 'can-dong-y') {
    if (!guiLai) {
      // máy không nhận bản đồng ý: xoá cờ rồi gửi lại đúng một lần, gui() sẽ mở lại hộp
      try { luu?.removeItem(KHOA_DLCN); } catch { /* chặn lưu thì hộp vẫn tự mở */ }
      ketThucCho();
      hud?.tat([]);
      datPha('idle');
      el.ta.value = q;
      khiGo();
      await gui(undefined, boQuaFaq, true);
      return;
    }
    r = { loai: 'khong-lien-lac' };
  }
  hienKetQuaAI(r, q);
}
function hienKetQuaAI(r, q) {
  ketThucCho();
  const nk = hud?.nhatKy;
  // giấy mời sai: chỉ xoá khỏi trình duyệt, giữ trong lần mở này để gửi lại vẫn hỏi máy, không rơi về câu mẫu;
  // máy nhận lại (danh sách mời tới Worker chậm một phút) thì lưu lại
  if (r.loai === 'giay-moi-sai') quenGiayMoi(luu);
  else if (r.loai === 'tra-loi' || r.loai === 'faq') luuGiayMoi(luu, maMoi);
  if (r.loai === 'tra-loi') {
    traLoi = { kq: doiKetQua(r), q, ma: String(r.ma_cau ?? ''), gio: maCau(0).gio, ai: true };
    hienTraLoi();
    return;
  }
  traLoi = null;
  const conLai = Number.isInteger(r.con_lai) ? `<p class="c-meta">Còn ${r.con_lai} câu hôm nay</p>` : '';
  const laFaq = Boolean(r.loai === 'faq' && r.faq);
  if (laFaq) {
    cauFaq = q;
    nk?.buoc('xong', 'câu hỏi thường gặp', 'nong');
    datPha('answer', 'câu hỏi thường gặp');
    const c = doiKetQua({ ...r.faq, noi_dung: r.faq.tra_loi });
    hud?.tatAI(c.can_cu.map((k) => k.ma_van_ban).filter(Boolean));
    el.kq.innerHTML = '<h2 class="c-h" tabindex="-1">Có phải ý anh/chị là câu này?</h2>' +
      `<p class="c-q">${esc(r.faq.hoi)}</p>${theFaqHTML(c, 'kq')}` +
      `<div class="btn-row"><button type="button" class="btn pri" data-act="bo-qua-faq">Không phải, trả lời câu của tôi</button></div>${conLai}`;
    dienCanhBao(c.can_cu);
  } else {
    hud?.tat([], true);
    nk?.buoc('xong', 'chưa có câu trả lời', 'bo');
    datPha('idle');
    if (r.loai !== 'chao') traCauLai(q);
    const chu = Object.hasOwn(CHU_LOAI, r.loai) ? CHU_LOAI[r.loai] : String(r.noi_dung || CHU_LOAI['khong-lien-lac']);
    el.kq.innerHTML = `<div class="miss" role="status"><p tabindex="-1">${esc(chu)}</p><button type="button" class="btn pri" data-act="den-faq">Xem câu hỏi thường gặp</button></div>${conLai}`;
  }
  el.kq.hidden = false;
  // câu báo: khung trình diễn trên điện thoại còn mở đủ (không thu thành dải), nên cuộn tới chính câu báo
  denKetQua(laFaq ? '.c-h' : '.miss p', laFaq);
}
/** Chữ cảnh báo điền sau khi dựng thẻ, chỉ bằng textContent. */
function dienCanhBao(canCu) {
  const cb = canhBaoCanCu(canCu);
  if (cb) el.kq.querySelector('#kq-cb').textContent = cb.chu;
}
const dongKho = (k) => `Kho văn bản cập nhật đến ngày ${ngayVN(k.ngay_kho)}.`;
function thamKhaoHTML(t) {
  const ngay = t.ngay.split('-').reverse().join('/');
  const link = t.link.startsWith('https://') ? ` <a href="${esc(t.link)}" target="_blank" rel="noopener noreferrer">Xem bản gốc</a>` : '';
  return `<p class="c-body">${esc(t.nguon)}, ${esc(t.ten)}, ngày ${esc(ngay)}.${link}</p>`;
}

function theTraLoiHTML({ kq, q, ma, gio, ai }) {
  canCuTheo.delete('kq');
  let h = '<article class="card" aria-labelledby="kq-h">';
  h += `<div class="c-top"><p class="c-meta"><span>${esc(gio)}</span><span>Mã câu <b>${esc(ma)}</b></span>${mhMau && !ai ? '<span class="badge mau">Dữ liệu mẫu, chưa duyệt</span>' : ''}</p>`;
  h += `<p class="c-q"><span class="c-ql">Câu bạn hỏi</span>${esc(q)}</p>`;
  if (kq.hoi) h += `<p class="c-q"><span class="c-ql">Câu mẫu gần nhất</span>${esc(kq.hoi)}</p>`;
  h += '</div>';
  h += `<h2 class="c-h" id="kq-h" tabindex="-1">Căn cứ</h2>${chipsHTML(kq.can_cu, 'kq')}`;
  h += `<h2 class="c-h">Nội dung</h2><p class="c-body">${esc(kq.tra_loi)}</p>`;
  if (kq.luu_y) h += `<div class="c-note"><h2 class="c-h">Lưu ý</h2><p>${esc(kq.luu_y)}</p></div>`;
  if (kq.tham_khao?.length) h += `<h2 class="c-h">Hướng dẫn để tham khảo, không phải căn cứ pháp lý</h2>${kq.tham_khao.map(thamKhaoHTML).join('')}`;
  if (Number.isInteger(kq.con_lai)) h += `<p class="c-meta">Còn ${kq.con_lai} câu hôm nay</p>`;
  if (kq.ngay_kho) h += '<p class="c-meta" id="kq-kho"></p>'; // chữ do hienTraLoi điền
  h += `<div class="c-foot"><p class="c-disc">${DISC_NGAN}</p><p class="c-disc c-dlcn">${DONG_DLCN}</p></div>`;
  h += '<div class="c-act">' +
    '<button type="button" data-act="anh">Lưu ảnh</button>' +
    '<button type="button" data-act="chep">Sao chép</button>' +
    '<span class="fbk" role="group" aria-label="Câu trả lời này có đúng không?"><button type="button" data-act="huu-ich" aria-pressed="false">Hữu ích</button><button type="button" data-act="chua-dung" aria-expanded="false" aria-controls="gop-y">Chưa đúng</button></span>' +
    '<button type="button" data-act="hoi-tiep" class="c-more">Hỏi câu khác</button>' +
    '</div><div id="gop-y"></div><p class="c-msg" role="status"></p>';
  return h + '</article>';
}

/* ---------- Góp ý (chỉ câu trả lời AI mới gửi đi; câu mẫu thì không gửi) ---------- */
/** Trả '' khi máy đã ghi, ngược lại là câu báo lỗi. */
async function guiGopY(t, than) {
  const r = await gopYAI({ diaChi: tt.diaChiAI, sitekey: tt.khoaTurnstile, ma: maMoi, may: maMay(luu), than: { ma_cau: t.ma, ...than } });
  if (r.ok) return '';
  if (r.loai === 'giay-moi-sai') quenGiayMoi(luu);
  if (r.loai === 'het-luot') return HET_LUOT_GY;
  return r.loai !== 'khong-lien-lac' && Object.hasOwn(CHU_LOAI, r.loai) ? CHU_LOAI[r.loai] : LOI_GY;
}
function moGopY(nut) {
  const o = $('#gop-y');
  if (o.firstChild) { o.innerHTML = ''; nut.setAttribute('aria-expanded', 'false'); return; }
  nut.setAttribute('aria-expanded', 'true');
  o.innerHTML = '<form class="gy" novalidate>' +
    '<label for="gy-nd">Chỗ nào chưa đúng? (bắt buộc)</label>' +
    '<textarea id="gy-nd" maxlength="500" required aria-describedby="gy-dem"></textarea>' +
    '<p class="gy-n" id="gy-dem">0/500 ký tự</p>' +
    '<div class="gy-f"><label for="gy-em">Email để nhóm vận hành phản hồi (không bắt buộc)</label>' +
    '<input id="gy-em" type="email" inputmode="email" autocomplete="email" aria-describedby="gy-xoa">' +
    '<label class="gy-ok"><input type="checkbox" id="gy-dy"><span>Tôi đồng ý cho nhóm vận hành dùng email này để trả lời góp ý.</span></label>' +
    '<p class="gy-n" id="gy-xoa">Email chỉ dùng để trả lời góp ý này, xoá sau 30 ngày. Muốn xoá sớm thì gửi góp ý mới kèm mã câu, ghi “xoá email”.</p></div>' +
    '<p class="gy-e" role="alert" hidden></p>' +
    '<div class="btn-row"><button type="submit" class="btn pri">Gửi góp ý</button><button type="button" class="btn" data-act="huy-gy">Huỷ</button></div>' +
    '</form>';
  const f = o.querySelector('form'), nd = f.querySelector('#gy-nd');
  nd.addEventListener('input', () => {
    const s = lamSach(nd.value, 500);
    if (s !== nd.value) nd.value = s;
    f.querySelector('#gy-dem').textContent = `${s.length}/500 ký tự`;
  });
  let dangGui = false;
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const loi = f.querySelector('.gy-e');
    const noiDung = nd.value.trim();
    const em = f.querySelector('#gy-em').value.trim();
    const dongY = f.querySelector('#gy-dy').checked;
    let m = '';
    if (!noiDung) m = 'Hãy ghi chỗ nào chưa đúng.';
    else if (em && !KHUON_EMAIL.test(em)) m = 'Email chưa đúng dạng. Sửa lại hoặc để trống.';
    else if (em && !dongY) m = 'Muốn để lại email thì đánh dấu ô đồng ý, hoặc xoá email.';
    if (m) { loi.textContent = m; loi.hidden = false; return; }
    baoThe(''); // dòng cảm ơn của lần gửi trước
    const t = traLoi;
    if (t?.ai) {
      if (dangGui) return;
      dangGui = true;
      loi.hidden = true;
      const hong = await guiGopY(t, { loai: 'chua-dung', chu: noiDung, email: em, dong_y_email: Boolean(em && dongY) });
      dangGui = false;
      if (traLoi !== t) return;
      if (hong) { loi.textContent = hong; loi.hidden = false; return; } // giữ nguyên chữ đã gõ
    }
    // câu mẫu: đang nâng cấp, không gửi đi đâu, không lưu
    o.innerHTML = '';
    nut.setAttribute('aria-expanded', 'false');
    baoThe(t?.ai ? CAM_ON_GY_AI : CAM_ON_GY);
  });
  nd.focus();
}
function baoThe(msg) { const m = el.kq.querySelector('.c-msg'); if (m) m.textContent = msg; }

/* ---------- Sao chép và Lưu ảnh ---------- */
function chuThuong(t) {
  const k = t.kq;
  const cb = canhBaoCanCu(k.can_cu);
  return `${TEN_TRANG}\n${ORG}\n${DONG_DUOI}\n\n${t.gio} | Mã câu ${t.ma}\n\nCâu hỏi: ${t.q}\n${k.hoi ? `Câu mẫu gần nhất: ${k.hoi}\n` : ''}\n` +
    `Căn cứ:\n${(k.can_cu || []).map((c) => `- ${c.vi_tri} · ${c.van_ban}: “${c.trich}”${dongHieuLuc(c).map((d) => `\n  ${d}`).join('')}`).join('\n')}${cb ? `\n\n${cb.chuIn}` : ''}\n\nNội dung: ${k.tra_loi}\n` +
    (k.luu_y ? `\nLưu ý: ${k.luu_y}\n` : '') + (k.ngay_kho ? `\n${dongKho(k)}\n` : '') + `\n${DISC_NGAN}\nKhi có cháy, gọi ngay 114.`;
}
function chep(t) {
  const txt = chuThuong(t);
  const xong = () => baoThe('Đã sao chép câu trả lời, kèm mã câu và lời miễn trừ.');
  const duPhong = () => {
    const a = document.createElement('textarea');
    a.value = txt; a.style.position = 'fixed'; a.style.opacity = '0';
    document.body.appendChild(a); a.select();
    try { document.execCommand('copy'); xong(); } catch { baoThe('Chưa sao chép được trên trình duyệt này.'); }
    a.remove();
  };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(xong, duPhong);
  else duPhong();
}
function xuongDong(ctx, chu, rong) {
  const ra = [];
  for (const doan of String(chu).split('\n')) {
    let dong = '';
    for (const tu of doan.split(/\s+/).filter(Boolean)) {
      const thu = dong ? dong + ' ' + tu : tu;
      if (ctx.measureText(thu).width <= rong) { dong = thu; continue; }
      if (dong) ra.push(dong);
      // từ quá dài: cắt theo ký tự
      let w = tu;
      while (ctx.measureText(w).width > rong && w.length > 1) {
        let i = w.length - 1;
        while (i > 1 && ctx.measureText(w.slice(0, i)).width > rong) i--;
        ra.push(w.slice(0, i)); w = w.slice(i);
      }
      dong = w;
    }
    ra.push(dong);
  }
  return ra;
}
// Vẽ lại thẻ trả lời lên canvas (không dùng thư viện), nền sáng, ra PNG
async function taoAnh(t) {
  const SERIF = "'Source Serif 4', Georgia, serif";
  const RONG = 1080, LE = 64, ND = RONG - LE * 2;
  const k = t.kq;
  const khoi = [
    { f: '600 24px', c: '#111816', t: ORG, lh: 34 },
    { f: 'italic 400 24px', c: '#46534F', t: DONG_DUOI, lh: 34, sau: 18 },
    { gach: true },
    { f: '700 40px', c: '#111816', t: TEN_TRANG, lh: 52 },
    // Board 16/12: ảnh ghi nhãn tình trạng (trang-thai.json) dưới tên trang
    { f: '400 26px', c: '#46534F', t: t.ai ? NHAN_AI : dongTinhTrang(tt), lh: 36, sau: 14 },
    { f: '400 24px', c: '#46534F', t: `${t.gio} · Mã câu ${t.ma}`, lh: 34, sau: 18 },
    { gach: true },
    { f: '600 24px', c: '#0B5550', t: 'Câu bạn hỏi', lh: 34 },
    { f: '400 28px', c: '#111816', t: t.q, lh: 40, sau: k.hoi ? 14 : 22 },
    ...(k.hoi ? [{ f: '600 24px', c: '#0B5550', t: 'Câu mẫu gần nhất', lh: 34 }, { f: '400 28px', c: '#111816', t: k.hoi, lh: 40, sau: 22 }] : []),
    { f: '600 26px', c: '#0B5550', t: 'Căn cứ', lh: 38 },
  ];
  for (const c of k.can_cu || []) {
    khoi.push({ f: '600 26px', c: '#111816', t: `${c.vi_tri} · ${c.van_ban}`, lh: 38 });
    khoi.push({ f: 'italic 400 25px', c: '#34413E', t: `“${c.trich}”`, lh: 38, lui: 24, sau: 10 });
    for (const d of dongHieuLuc(c)) khoi.push({ f: '600 24px', c: '#8A2E05', t: d, lh: 34, lui: 24, sau: 10 });
  }
  const cb = canhBaoCanCu(k.can_cu);
  if (cb) khoi.push({ f: '600 26px', c: cb.nang ? '#7F1D1D' : '#4A3408', t: cb.chuIn, lh: 38, truoc: 6, sau: 8 });
  khoi.push({ f: '600 26px', c: '#0B5550', t: 'Nội dung', lh: 38, truoc: 12 });
  khoi.push({ f: '400 28px', c: '#111816', t: k.tra_loi, lh: 42, sau: 12 });
  if (k.luu_y) {
    khoi.push({ f: '600 26px', c: '#8A2E05', t: 'Lưu ý', lh: 38, truoc: 10 });
    khoi.push({ f: '400 27px', c: '#111816', t: k.luu_y, lh: 40, sau: 12 });
  }
  if (k.ngay_kho) khoi.push({ f: '400 24px', c: '#46534F', t: dongKho(k), lh: 34, sau: 12 });
  khoi.push({ gach: true });
  khoi.push({ f: 'italic 400 23px', c: '#46534F', t: DISC_NGAN, lh: 34, sau: 12 });
  khoi.push({ f: '700 27px', c: '#8A2E05', t: 'Khi có cháy, gọi ngay 114.', lh: 38 });

  // Phông chỉ dùng trong ảnh nên phải tự gọi tải, kèm chữ để có cả phần tiếng Việt; hỏng hoặc quá 3 giây thì vẽ bằng phông dự phòng
  if (document.fonts && document.fonts.load) {
    let het;
    await Promise.race([
      Promise.allSettled(khoi.filter((b) => b.f).map(async (b) => document.fonts.load(`${b.f} ${SERIF}`, b.t))),
      new Promise((r) => { het = setTimeout(r, 3000); }),
    ]);
    clearTimeout(het);
  }
  const cv = document.createElement('canvas');
  const ctx = cv.getContext('2d');
  const chay = (ve) => {
    let y = LE;
    for (const b of khoi) {
      if (b.gach) { if (ve) { ctx.fillStyle = '#C4CCC6'; ctx.fillRect(LE, y, ND, 2); } y += 22; continue; }
      y += b.truoc || 0;
      ctx.font = `${b.f} ${SERIF}`;
      const lui = b.lui || 0;
      for (const d of xuongDong(ctx, b.t, ND - lui)) {
        if (ve) { ctx.fillStyle = b.c; ctx.fillText(d, LE + lui, y); }
        y += b.lh;
      }
      y += b.sau || 0;
    }
    return y + LE - 20;
  };
  ctx.textBaseline = 'top';
  const cao = Math.ceil(chay(false));
  cv.width = RONG; cv.height = cao;
  ctx.fillStyle = '#FCFCFA'; ctx.fillRect(0, 0, RONG, cao);
  ctx.fillStyle = '#0B5550'; ctx.fillRect(0, 0, RONG, 8);
  ctx.textBaseline = 'top';
  chay(true);
  return new Promise((res) => cv.toBlob(res, 'image/png'));
}
async function luuAnh(t, nut) {
  nut.disabled = true;
  nut.textContent = 'Đang tạo ảnh…';
  try {
    const blob = await taoAnh(t);
    if (traLoi !== t) return; // đã sang câu khác: không bật ảnh của câu cũ lên
    if (!blob) throw new Error('không tạo được ảnh');
    if (anhUrl) URL.revokeObjectURL(anhUrl);
    anhUrl = URL.createObjectURL(blob);
    el.anhXem.src = anhUrl;
    el.anhTai.href = anhUrl;
    el.anhTai.download = `${t.ma}.png`;
    el.anh.traVe = nut;
    if (el.anh.showModal) el.anh.showModal(); else el.anh.setAttribute('open', '');
  } catch {
    if (traLoi === t) baoThe('Chưa tạo được ảnh trên trình duyệt này. Có thể dùng nút Sao chép.');
  } finally {
    nut.disabled = false;
    nut.textContent = 'Lưu ảnh';
  }
}

/* ---------- Bấm trong trang ---------- */
function khiBam(e) {
  const t = e.target;
  const mo = t.closest('[data-mo]');
  if (mo) { moFaq(mo.dataset.mo); return; }
  const cdBtn = t.closest('[data-cd]');
  if (cdBtn && cdBtn.closest('.ftabs')) { chonChuDe(cdBtn.dataset.cd); return; }
  const chip = t.closest('.chip');
  if (chip) {
    const ds = canCuTheo.get(chip.dataset.uid) || [];
    const k = ds[+chip.dataset.k];
    const ex = document.getElementById(chip.dataset.uid + '-ex');
    const dangMo = chip.getAttribute('aria-expanded') === 'true';
    chip.parentNode.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-expanded', 'false'));
    if (dangMo || !k || !ex) { if (ex) ex.hidden = true; return; }
    chip.setAttribute('aria-expanded', 'true');
    ex.innerHTML = `<p class="ex-n">${esc(k.van_ban)}</p><p class="ex-w">${esc(k.vi_tri)}</p><p class="ex-t">“${esc(k.trich)}”</p>`;
    for (const d of dongHieuLuc(k)) {
      const p = document.createElement('p');
      p.className = d === k.dieu_kien ? 'ex-w' : 'vb-sua'; // vb-sua: khung cảnh báo của danh sách văn bản
      p.textContent = d;
      ex.appendChild(p);
    }
    ex.hidden = false;
    hud?.chieuSang(k.ma_van_ban);
    return;
  }
  const b = t.closest('[data-act]');
  if (!b) return;
  const act = b.dataset.act;
  if (act === 'den-faq') { el.faq.scrollIntoView({ behavior: muot(), block: 'start' }); el.loc.focus({ preventScroll: true }); return; }
  if (act === 'bo-qua-faq') {
    if (dangHoi || choDongY) return;
    el.ta.value = cauFaq;
    khiGo();
    gui(undefined, true);
    return;
  }
  if (!traLoi && act !== 'huy-gy') return;
  if (act === 'anh') luuAnh(traLoi, b);
  else if (act === 'chep') chep(traLoi);
  else if (act === 'huu-ich') {
    if (traLoi.ai && b.getAttribute('aria-pressed') === 'true') return; // đang gửi hoặc đã gửi
    b.setAttribute('aria-pressed', 'true');
    b.textContent = 'Cảm ơn';
    const o = $('#gop-y'); if (o) o.innerHTML = '';
    el.kq.querySelector('[data-act="chua-dung"]')?.setAttribute('aria-expanded', 'false');
    if (!traLoi.ai) baoThe(CAM_ON_GY);
    else {
      const t = traLoi;
      baoThe('');
      guiGopY(t, { loai: 'huu-ich', chu: '', email: '', dong_y_email: false }).then((hong) => {
        if (traLoi !== t) return;
        if (hong) { b.setAttribute('aria-pressed', 'false'); b.textContent = 'Hữu ích'; }
        baoThe(hong || CAM_ON_GY_AI);
      });
    }
  } else if (act === 'chua-dung') moGopY(b);
  else if (act === 'huy-gy') {
    $('#gop-y').innerHTML = '';
    const n = el.kq.querySelector('[data-act="chua-dung"]');
    if (n) { n.setAttribute('aria-expanded', 'false'); n.focus(); }
  } else if (act === 'hoi-tiep') {
    traLoi = null;
    el.kq.hidden = true; el.kq.innerHTML = '';
    hud?.tat([]);
    datPha('idle');
    if (window.innerWidth > 760) el.moTa.hidden = false;
    el.ta.scrollIntoView({ behavior: muot(), block: 'center' });
    el.ta.focus({ preventScroll: true });
  }
}

/* ---------- Khởi động ---------- */
async function khoiDong() {
  // câu hỏi và văn bản tính theo ngày lúc nạp; trang mở qua đêm thì tải lại khi tab hiện lại, trừ khi đang gõ dở
  theoDoiDoiNgay(homNayVN(), { banRon: () => Boolean(dangHoi || el.ta.value.trim() || $('#gy-nd')?.value.trim() || $('#gy-em')?.value.trim()) });
  el.ta.addEventListener('input', khiGo);
  el.ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) gui(e); });
  el.form.addEventListener('submit', gui);
  el.loc.addEventListener('input', veFaq);
  el.xemHet.addEventListener('click', () => { chuDe = ''; el.loc.value = ''; veFaq(); });
  el.hoiCauNay.addEventListener('click', () => {
    if (tt.tamDung) return;
    el.ta.value = el.loc.value; khiGo();
    el.ta.scrollIntoView({ behavior: muot(), block: 'center' });
    el.ta.focus({ preventScroll: true });
  });
  el.denFaq.addEventListener('click', () => { el.faq.scrollIntoView({ behavior: muot(), block: 'start' }); el.loc.focus({ preventScroll: true }); });
  el.thuLai.addEventListener('click', async () => {
    el.thuLai.disabled = true;
    el.faqLoi.hidden = true;
    el.dsFaq.innerHTML = '<p class="f-load">Đang tải câu hỏi thường gặp…</p>';
    try {
      nhanFaq(await taiFaq());
      if (!mhDaTai) { try { const d = await taiMinhHoa(); mh = d.cau; mhMau = d.mau === true; mhDaTai = true; } catch { /* vẫn dùng được câu hỏi thường gặp */ } }
    } catch { hienLoiFaq(); }
    el.thuLai.disabled = false;
  });
  el.anhDong.addEventListener('click', () => el.anh.close());
  el.anh.addEventListener('close', () => { if (el.anh.traVe) el.anh.traVe.focus(); });
  document.addEventListener('click', khiBam);
  window.addEventListener('hashchange', nhanGiayMoi); // mở liên kết mời khi trang đang mở sẵn
  try {
    boTri = taoBoTriHud({
      an: $('.an'), khung: el.anDt, nut: $('#an-dt-nut'), tom: $('#an-dt-tom'), than: $('#an-dt-than'),
      hep: HEP,
    });
  } catch { boTri = null; /* lớp trang trí, lỗi thì bỏ qua */ }
  donMaMay(luu);
  apDungTrangThai();
  datPha('idle');
  khiGo();

  // Khung trình diễn dựng NGAY (không chờ tải dữ liệu), danh sách văn bản nạp sau khi tải xong
  try { hud = taoHud(el.canvas, []); } catch { hud = null; /* lớp trang trí, lỗi thì bỏ qua */ }
  daTai = Promise.allSettled([taiFaq(), taiMinhHoa(), taiJson('../trang-thai.json')]);
  const [rf, rm, rt] = await daTai;
  tt = docTrangThai(rt.status === 'fulfilled' ? rt.value : null);
  apDungTrangThai();
  nhanGiayMoi();
  if (rm.status === 'fulfilled') { mh = rm.value.cau; mhMau = rm.value.mau === true; mhDaTai = true; }
  if (rf.status === 'fulfilled') nhanFaq(rf.value); else hienLoiFaq();
  try { hud?.datVanBan(dsVanBan()); } catch { /* lớp trang trí, lỗi thì bỏ qua */ }
}

khoiDong();
