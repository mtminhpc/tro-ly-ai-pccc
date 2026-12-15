// Hộp "Thông báo về dữ liệu cá nhân": chỉ hiện khi dùng Trợ lý AI, chưa bấm "Tôi đã hiểu" thì không gửi.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PHIEN_BAN_DLCN, KHOA_DLCN, taoCongAI, ganHopDLCN, datLienHe } from '../thu/js/dong-y.js';
import { taoDomGia } from './gia-dom.mjs';

const doc = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const html = doc('../thu/index.html');

function khoGia() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m };
}
function hopGia(traLoi) {
  const h = { lan: 0, mo: async () => { h.lan++; return typeof traLoi === 'function' ? traLoi(h.lan) : traLoi; } };
  return h;
}
const LUC = new Date('2026-12-15T20:30:00+07:00');

test('hộp không hiện khi mở trang, xem tin: chỉ trang.js gọi cổng, và chỉ trong lúc gửi câu hỏi', () => {
  const h = hopGia(true);
  taoCongAI({ luu: khoGia(), moHop: h.mo });
  assert.equal(h.lan, 0, 'tạo cổng không mở hộp');
  const the = html.match(/<dialog[^>]*id="dlcn"[^>]*>/)?.[0];
  assert.ok(the, 'có hộp dlcn');
  assert.ok(!/\sopen[\s>=]/.test(the), 'hộp không mở sẵn');
  for (const f of ['dau-trang.js', 'tin.js', 'hud.js', 'loi.js']) {
    assert.ok(!/dong-y|dlcn|truocKhiGui/.test(doc('../thu/js/' + f)), `${f} không đụng hộp`);
  }
  const t = doc('../thu/js/trang.js');
  const goi = [...t.matchAll(/truocKhiGui\(/g)].map((m) => m.index);
  const dau = t.indexOf('async function gui('), cuoi = t.indexOf('function xongHoi(');
  assert.ok(goi.length === 1 && goi[0] > dau && goi[0] < cuoi, 'chỉ gọi trong gui()');
});

test('hiện hộp khi hỏi lần đầu', async () => {
  const h = hopGia(true);
  const cong = taoCongAI({ luu: khoGia(), moHop: h.mo });
  assert.equal(await cong.truocKhiGui(), true);
  assert.equal(h.lan, 1);
});

test('không gửi nếu chưa đồng ý (bấm Đóng hoặc Esc): không ghi gì, lần sau hỏi lại', async () => {
  const kho = khoGia();
  const h = hopGia(false);
  const cong = taoCongAI({ luu: kho, moHop: h.mo });
  assert.equal(await cong.truocKhiGui(), false);
  assert.equal(kho.getItem(KHOA_DLCN), null);
  assert.equal(await cong.truocKhiGui(), false);
  assert.equal(h.lan, 2);
});

test('nhớ đồng ý ở trình duyệt (phiên bản hộp + thời điểm), lần sau không hỏi', async () => {
  const kho = khoGia();
  const h1 = hopGia(true);
  assert.equal(await taoCongAI({ luu: kho, moHop: h1.mo, bayGio: () => LUC }).truocKhiGui(), true);
  assert.deepEqual(JSON.parse(kho.getItem(KHOA_DLCN)), { ban: PHIEN_BAN_DLCN, luc: LUC.toISOString() });
  const h2 = hopGia(false);
  const cong = taoCongAI({ luu: kho, moHop: h2.mo });
  assert.equal(await cong.truocKhiGui(), true);
  assert.equal(await cong.truocKhiGui(), true);
  assert.equal(h2.lan, 0);
});

test('hỏi lại khi hộp đổi phiên bản', async () => {
  const kho = khoGia();
  kho.setItem(KHOA_DLCN, JSON.stringify({ ban: 'DLCN-v1', luc: LUC.toISOString() }));
  const h = hopGia(true);
  const cong = taoCongAI({ luu: kho, moHop: h.mo, ban: 'DLCN-v2', bayGio: () => LUC });
  assert.equal(await cong.truocKhiGui(), true);
  assert.equal(h.lan, 1);
  assert.equal(JSON.parse(kho.getItem(KHOA_DLCN)).ban, 'DLCN-v2');
});

test('cờ hỏng hoặc trình duyệt chặn lưu: vẫn hỏi, không lỗi', async () => {
  const kho = khoGia();
  kho.setItem(KHOA_DLCN, '{hong');
  const h = hopGia(true);
  assert.equal(await taoCongAI({ luu: kho, moHop: h.mo }).truocKhiGui(), true);
  assert.equal(h.lan, 1);
  const chan = { getItem() { throw new Error('chặn'); }, setItem() { throw new Error('chặn'); } };
  const h2 = hopGia(true);
  const cong = taoCongAI({ luu: chan, moHop: h2.mo });
  assert.equal(await cong.truocKhiGui(), true);
  assert.equal(await cong.truocKhiGui(), true);
  assert.equal(h2.lan, 2, 'không nhớ được thì hỏi mỗi lần');
  assert.equal(await taoCongAI({ luu: null, moHop: hopGia(false).mo }).truocKhiGui(), false);
});

test('bấm gửi dồn dập khi hộp đang mở: chỉ một hộp', async () => {
  let mo;
  const h = { lan: 0, mo: () => { h.lan++; return new Promise((r) => { mo = r; }); } };
  const cong = taoCongAI({ luu: khoGia(), moHop: h.mo });
  const a = cong.truocKhiGui(), b = cong.truocKhiGui();
  mo(true);
  assert.deepEqual(await Promise.all([a, b]), [true, true]);
  assert.equal(h.lan, 1);
});

/* ---------- Hộp thật (DOM giả): tiêu điểm, Esc, hai nút ---------- */
function dungHop() {
  const document = taoDomGia();
  const hop = document.createElement('dialog');
  hop.id = 'dlcn';
  const tieuDe = hop.appendChild(document.createElement('h2'));
  tieuDe.id = 'dlcn-t';
  const lh = hop.appendChild(document.createElement('span'));
  lh.id = 'dlcn-lh';
  const hieu = hop.appendChild(document.createElement('button'));
  hieu.id = 'dlcn-hieu';
  const dong = hop.appendChild(document.createElement('button'));
  dong.id = 'dlcn-dong';
  const truoc = document.createElement('textarea');
  truoc.focus();
  return { hop, tieuDe, lh, hieu, dong, truoc, document };
}

test('hộp: mở thì tiêu điểm vào tiêu đề; "Tôi đã hiểu" ra true, "Đóng" ra false; đóng thì trả tiêu điểm', async () => {
  const d = dungHop();
  const moHop = ganHopDLCN(d.hop);
  let p = moHop();
  assert.equal(d.hop.open, true);
  assert.equal(d.document.activeElement, d.tieuDe);
  d.hieu.phat('click');
  assert.equal(await p, true);
  assert.equal(d.hop.open, false);
  assert.equal(d.document.activeElement, d.truoc);
  p = moHop();
  d.dong.phat('click');
  assert.equal(await p, false);
  assert.equal(d.hop.open, false);
  assert.equal(d.document.activeElement, d.truoc);
});

test('hộp: phím Esc (hoặc trình duyệt tự đóng hộp) = Đóng, không đồng ý', async () => {
  const d = dungHop();
  const moHop = ganHopDLCN(d.hop);
  let p = moHop();
  const e = d.hop.phat('keydown', { key: 'Escape' });
  assert.equal(await p, false);
  assert.ok(e.chan, 'chặn hành vi mặc định để không đóng hai lần');
  p = moHop();
  d.hop.close(); // Esc của <dialog> gốc: cancel rồi close
  assert.equal(await p, false);
});

test('kênh liên hệ dữ liệu: rỗng thì "(đang cập nhật)", có thì ghi bằng chữ thuần', () => {
  const d = dungHop();
  datLienHe(d.hop, null);
  assert.equal(d.lh.textContent, '(đang cập nhật)');
  datLienHe(d.hop, '<b>x</b>');
  assert.equal(d.lh.textContent, '<b>x</b>');
});

/* ---------- Nội dung hộp và dòng thông báo ---------- */
const hopHtml = html.slice(html.indexOf('<dialog class="dlg dlcn"'), html.indexOf('</dialog>', html.indexOf('id="dlcn"')));
const chu = hopHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

test('hộp: dưới 190 chữ (bản 2 thêm câu dặn Board 15/12), đủ nội dung Board chốt (Cách 1, nhóm vận hành thử nghiệm), căn cứ kèm ngày hiệu lực', () => {
  const soChu = chu.split(' ').filter((w) => /[\p{L}\d]/u.test(w)).length;
  assert.ok(soChu < 190, `hộp có ${soChu} chữ`);
  for (const s of [
    'Thông báo về dữ liệu cá nhân',
    'Chỉ thu địa chỉ IP', 'lưu nội bộ, không gửi cho AI', 'không chứa thông tin cá nhân',
    'lưu tối đa 30 ngày', 'không kèm địa chỉ IP', 'tự xoá sau 24 giờ',
    'Bên chịu trách nhiệm dữ liệu: nhóm vận hành thử nghiệm',
    'Luật Bảo vệ dữ liệu cá nhân 91/2025/QH15', 'Nghị định 356/2025/NĐ-CP',
    'Luật An ninh dữ liệu 39/2026/QH16 (hiệu lực từ 01/7/2027)',
    'Không đồng ý: bấm “Đóng”', 'Minh hoạ: chưa gửi dữ liệu',
    'Bấm “Tôi đã hiểu” là đồng ý xử lý như trên',
    '(đang cập nhật)',
  ]) assert.ok(chu.includes(s), s);
  assert.ok(!/Đội Chữa cháy|Đội CC/.test(chu), 'bên chịu trách nhiệm không phải Đội');
  assert.ok(!/mã trình duyệt/.test(chu), 'Board 15/12: chỉ thu IP');
  assert.ok(!/<a[\s>]|https?:/.test(hopHtml), 'không liên kết ngoài');
});

test('hộp: aria đúng, hai nút ngang hàng cùng kiểu (không tô nổi nút đồng ý)', () => {
  const the = html.match(/<dialog[^>]*id="dlcn"[^>]*>/)[0];
  assert.match(the, /aria-modal="true"/);
  assert.match(the, /aria-labelledby="dlcn-t"/);
  assert.match(hopHtml, /<h2[^>]*id="dlcn-t"[^>]*tabindex="-1"/);
  const hieu = hopHtml.match(/<button[^>]*id="dlcn-hieu"[^>]*>Tôi đã hiểu<\/button>/)?.[0];
  const dong = hopHtml.match(/<button[^>]*id="dlcn-dong"[^>]*>Đóng<\/button>/)?.[0];
  assert.ok(hieu && dong, 'hai nút');
  const lop = (s) => s.match(/class="([^"]+)"/)[1];
  assert.equal(lop(hieu), lop(dong));
  assert.ok(!lop(hieu).includes('pri'));
});

const DONG_A = 'Dữ liệu thu thập, kể cả địa chỉ IP, chỉ dùng để trả lời, nâng cấp trang và chống tấn công, lạm dụng. Địa chỉ IP chỉ lưu tạm trong 24 giờ rồi tự xoá. Chi tiết hiện khi anh/chị dùng Trợ lý AI.';

test('dòng thông báo ngắn: ngay dưới miễn trừ chân trang và dưới miễn trừ mỗi thẻ trả lời', () => {
  const mt = html.slice(html.indexOf('<section class="mien-tru"'), html.indexOf('</section>', html.indexOf('<section class="mien-tru"')));
  assert.ok(mt.indexOf(DONG_A) > mt.indexOf('lưu tối đa 30 ngày để cải thiện chất lượng.'), 'chân trang');
  const t = doc('../thu/js/trang.js');
  assert.ok(t.includes(DONG_A), 'hằng trong trang.js');
  assert.match(t, /<p class="c-disc">\$\{DISC_NGAN\}<\/p><p class="c-disc c-dlcn">\$\{DONG_DLCN\}<\/p>/);
});

test('mã: ghi chú Giai đoạn 2 phải ghi đồng ý ở máy chủ (NĐ 356 Điều 6)', () => {
  const s = doc('../thu/js/dong-y.js');
  assert.match(s, /Giai đoạn 2/);
  assert.match(s, /Nghị định 356|NĐ 356/);
  assert.match(s, /Điều 6/);
  assert.equal(PHIEN_BAN_DLCN, 'DLCN-v3');
});

test('hộp DLCN bản 2: dặn tuyệt đối không nhập thông tin cá nhân, liên hệ email Board', () => {
  const h = doc('../thu/index.html');
  assert.match(h, /Tuyệt đối không nhập thông tin cá nhân, bảo mật vào câu hỏi\./);
  const t = JSON.parse(doc('../trang-thai.json'));
  assert.equal(t.lien_he_du_lieu, 'mtminhpc@gmail.com');
});
