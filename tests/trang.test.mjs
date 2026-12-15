import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../thu/index.html', import.meta.url), 'utf8');
const MIEN_TRU = 'Trang này đang ở giai đoạn thử nghiệm, phục vụ mục đích cộng đồng, không phải trang chính thức của cơ quan Cảnh sát PCCC và CNCH. Câu hỏi được xử lý bởi dịch vụ trí tuệ nhân tạo và được lưu tối đa 90 ngày để cải thiện chất lượng.';
const LIEN_HE = 'Người dân, tổ chức, doanh nghiệp ở các địa bàn Phường Vũng Tàu, Phường Tam Thắng, Phường Rạch Dừa, Phường Phước Thắng, Xã Long Sơn cần hướng dẫn cụ thể về công tác PCCC và CNCH xin liên hệ trực tiếp tại Đội Chữa cháy và Cứu nạn, Cứu hộ Khu vực 24, số 46 đường 30/4, Phường Tam Thắng, TP.HCM.';

test('trang thử: miễn trừ và liên hệ đúng nguyên văn', () => {
  assert.ok(html.includes(MIEN_TRU), 'miễn trừ');
  assert.ok(html.includes(LIEN_HE), 'liên hệ');
  assert.ok(!html.includes('nước ngoài'), 'không còn "ở nước ngoài"');
});

test('trang thử: CSP chỉ cho tài nguyên của trang (ảnh thêm data:, blob: cho "Lưu ảnh")', () => {
  const m = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/);
  assert.ok(m, 'có CSP');
  assert.equal(m[1], "default-src 'self'; img-src 'self' data: blob:");
  assert.ok(html.indexOf('Content-Security-Policy') < html.indexOf('<link'), 'CSP đứng trước mọi tài nguyên');
  assert.ok(!/\sstyle="/.test(html), 'không có style nội tuyến');
  assert.ok(!/<script(?![^>]*\ssrc=)[^>]*>/.test(html), 'không có script nội tuyến');
});

test('trang thử: menu Tin tức mở danh sách tin, Văn bản pháp luật mở danh sách văn bản, Hướng dẫn vẫn "(sắp có)"', () => {
  const nut = (ten) => html.match(new RegExp(`<button[^>]*data-muc="${ten}"[^>]*>[\\s\\S]*?</button>`))?.[0] || '';
  assert.match(nut('Tin tức PCCC'), /aria-controls="tin-pccc"/);
  assert.ok(!nut('Tin tức PCCC').includes('sắp có'), 'Tin tức không còn "sắp có"');
  assert.match(nut('Văn bản pháp luật'), /aria-controls="van-ban"/);
  assert.ok(!nut('Văn bản pháp luật').includes('sắp có'), 'Board 15/12: Văn bản bỏ "(sắp có)"');
  assert.match(html, /<section class="ds-tin" id="tin-pccc" hidden/);
  assert.match(html, /<section class="ds-tin ds-vb" id="van-ban" hidden aria-labelledby="van-ban-t">/);
});

test('Board 15/12: bước tra cứu ghi "Lọc bỏ dữ liệu nhạy cảm" (không còn "Lọc số cá nhân") ở mọi chỗ hiển thị', () => {
  const doc = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
  const hud = doc('../thu/js/hud.js');
  assert.match(hud, /\['loc', 'Lọc bỏ dữ liệu nhạy cảm'\]/);
  for (const f of ['../thu/index.html', '../thu/js/hud.js', '../thu/js/trang.js', '../thu/js/dau-trang.js']) {
    assert.ok(!doc(f).includes('Lọc số cá nhân'), f);
  }
});

test('Board 15/12: "Hướng dẫn an toàn" đổi thành "Hướng dẫn cộng đồng", bỏ "(sắp có)", mở danh sách từ huong-dan.json', () => {
  const nut = (ten) => html.match(new RegExp(`<button[^>]*data-muc="${ten}"[^>]*>[\\s\\S]*?</button>`))?.[0] || '';
  assert.ok(!html.includes('Hướng dẫn an toàn'), 'bỏ tên cũ');
  assert.match(nut('Hướng dẫn cộng đồng'), /aria-controls="huong-dan"[^>]*>Hướng dẫn cộng đồng<\/button>/);
  assert.ok(!html.includes('(sắp có)'), 'không còn mục "(sắp có)"');
  const muc = html.slice(html.indexOf('id="huong-dan"'), html.indexOf('</section>', html.indexOf('id="huong-dan"')));
  assert.match(html, /<section class="ds-tin" id="huong-dan" hidden aria-labelledby="huong-dan-t">/);
  assert.match(muc, /<h2 class="ds-tin-t" id="huong-dan-t" tabindex="-1">Hướng dẫn cộng đồng<\/h2>/);
  assert.match(muc, /<p class="ds-tin-gio" id="hd-gio">Dữ liệu cập nhật gần nhất lúc: …<\/p>/);
  for (const id of ['hd-tt', 'hd-ds', 'hd-them', 'hd-dong']) assert.ok(muc.includes(`id="${id}"`), id);
  const js = readFileSync(new URL('../thu/js/dau-trang.js', import.meta.url), 'utf8');
  assert.match(js, /du-lieu\/huong-dan\.json/);
  assert.ok(!/hochiminhcity/.test(js), 'đường dẫn PC07 chỉ trong dữ liệu');
});

test('Board 15/12: Tin tức và Văn bản ghi "Dữ liệu cập nhật gần nhất lúc"', () => {
  const muc = (id) => html.slice(html.indexOf(`id="${id}"`), html.indexOf('</section>', html.indexOf(`id="${id}"`)));
  assert.match(muc('tin-pccc'), /<p class="ds-tin-gio" id="tin-gio">Dữ liệu cập nhật gần nhất lúc: …<\/p>/);
  assert.match(muc('van-ban'), /<p class="ds-tin-gio" id="vb-gio">Dữ liệu cập nhật gần nhất lúc: …<\/p>/);
});

test('Board 15/12: đầu trang chỉ ghi "(trang trong giai đoạn hoạt động thử nghiệm)" chữ nghiêng, nhỏ', () => {
  assert.ok(html.includes('<span class="dau-thu">(trang trong giai đoạn hoạt động thử nghiệm)</span>'));
  assert.ok(!html.includes('Trang thử nghiệm tra cứu quy định PCCC'), 'bỏ câu cũ');
  assert.ok(!html.includes('không phải cổng thông tin chính thức'), 'không lặp câu to (chân trang đã có miễn trừ)');
  const css = readFileSync(new URL('../thu/css/trang.css', import.meta.url), 'utf8');
  const luat = css.match(/\n\.dau-thu\{[^}]*\}/)?.[0] || '';
  assert.match(luat, /italic/, 'chữ nghiêng');
  const co = Number(luat.match(/(\d+(?:\.\d+)?)px/)?.[1]);
  assert.ok(co > 0 && co <= 14, `chữ nhỏ (${co}px)`);
});

test('Board 15/12: dòng dưới ô câu hỏi chỉ dặn không nhập thông tin cá nhân, dữ liệu nhạy cảm; giữ ví dụ', () => {
  assert.match(html, /<span id="rieng-tu">Không nhập các thông tin cá nhân, dữ liệu nhạy cảm\.<\/span>/);
  assert.ok(!html.includes('Không nhập họ tên'), 'bỏ câu cũ');
  assert.ok(html.includes('Nói rõ loại nhà và quy mô, ví dụ: nhà trọ 3 tầng, 10 phòng.'), 'giữ ví dụ');
});

test('trang thử: chân trang ghi nguồn tin và giờ cập nhật', () => {
  assert.ok(html.includes('Nguồn tin và ảnh: Phòng Cảnh sát PCCC và CNCH – Công an TP.HCM (pccc-congan.hochiminhcity.gov.vn). <span id="tin-cap-nhat">Cập nhật tự động lúc …</span>'));
  const foot = html.slice(html.indexOf('<footer'), html.indexOf('</footer>'));
  assert.ok(foot.includes('id="tin-cap-nhat"'), 'nằm trong chân trang');
  const ngoai = html.replace(foot, '');
  assert.ok(!ngoai.includes('hochiminhcity'), 'đường dẫn PC07 chỉ ở chân trang');
});

test('trang thử: không có hộp "Trước khi dùng", dải 114 đúng chữ', () => {
  assert.ok(!html.includes('id="lan-dau"'), 'đã bỏ hộp lần đầu');
  // "Tôi đã hiểu" chỉ còn trong hộp dữ liệu cá nhân (hiện khi dùng Trợ lý AI), không phải hộp mở trang
  const hop = html.slice(html.indexOf('<dialog class="dlg dlcn"'), html.indexOf('</dialog>', html.indexOf('id="dlcn"')));
  assert.equal(html.split('Tôi đã hiểu').length, hop.split('Tôi đã hiểu').length, '"Tôi đã hiểu" chỉ trong hộp dlcn');
  assert.match(html, /<a class="sos" href="tel:114">[\s\S]*?Khi có cháy, nổ, CNCH, hãy gọi ngay <b>114<\/b>/);
  assert.ok(html.includes('<meta name="robots" content="noindex">'), 'noindex');
});

test('ô góp ý: bên xử lý email là "nhóm vận hành", không phải Đội (Board 15/12, khớp hộp dữ liệu)', () => {
  const js = readFileSync(new URL('../thu/js/trang.js', import.meta.url), 'utf8');
  assert.match(js, /Email để nhóm vận hành phản hồi \(không bắt buộc\)/);
  assert.match(js, /Tôi đồng ý cho nhóm vận hành dùng email này để trả lời góp ý\./);
  assert.ok(!/Đội phản hồi|cho Đội dùng/.test(js));
});

test('CSS: không còn lớp .dlcn-mh (đã bỏ dòng minh hoạ)', () => {
  const css = readFileSync(new URL('../thu/css/trang.css', import.meta.url), 'utf8');
  assert.ok(!css.includes('dlcn-mh'));
});
test('Board 15/12 khuya: tên "Trợ lý AI tư vấn kiến thức pháp luật về PCCC và CNCH" thay tên cũ; tab ghi gọn "Trợ lý AI"', () => {
  const MOI = 'Trợ lý AI tư vấn kiến thức pháp luật về PCCC và CNCH';
  assert.match(html, /<title>Trợ lý AI<\/title>/);
  assert.match(html, new RegExp(`<h1 class="qa-t" id="tieu-de">${MOI}</h1>`));
  const js = readFileSync(new URL('../thu/js/trang.js', import.meta.url), 'utf8');
  assert.ok(js.includes(`'${MOI}'`), 'ảnh "Lưu ảnh" và chữ "Sao chép" dùng tên mới');
  for (const [ten, s] of [['index.html', html], ['trang.js', js]]) assert.ok(!s.includes('Tra cứu nhanh quy định PCCC'), ten);
});

test('Board 15/12 khuya: trống đồng to hơn, rõ hơn chút; chữ trên dải đỏ vẫn đủ tương phản', () => {
  const css = readFileSync(new URL('../thu/css/trang.css', import.meta.url), 'utf8');
  const luat = css.match(/\n\.dau-band::before\{[^}]*\}/)?.[0] || '';
  const rong = Number(luat.match(/width:(\d+)px/)?.[1]);
  const mo = Number(luat.match(/opacity:([.\d]+)/)?.[1]);
  assert.ok(rong >= 700 && rong <= 760, `to hơn một chút (${rong}px, trước 620px)`);
  assert.ok(mo > 0.17 && mo <= 0.22, `rõ hơn một chút (${mo}, trước 0.17)`);
  // nét trống màu #FFE4AA, alpha 245/255: chỗ nét đậm nhất, chữ vẫn ≥ 4,5:1
  const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const L = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  const a = (245 / 255) * mo;
  const nen = L([[163, 255], [22, 228], [29, 170]].map(([n, t]) => (1 - a) * n + a * t));
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mau = css.match(/\n\.dau-tren\{[^}]*color:(#[0-9A-Fa-f]{6})/)?.[1];
  for (const c of ['#FFFFFF', mau]) assert.ok((L(hex(c)) + 0.05) / (nen + 0.05) >= 4.5, `${c} trên dải đỏ`);
});

test('Tin tức và Hướng dẫn: mỗi mục có khung đọc bài (ẩn), danh sách nằm trong khối riêng', () => {
  for (const [muc, tien] of [['tin-pccc', 'tin'], ['huong-dan', 'hd']]) {
    const s = html.slice(html.indexOf(`id="${muc}"`), html.indexOf('</section>', html.indexOf(`id="${muc}"`)));
    assert.match(s, new RegExp(`<div class="ds-khoi" id="${tien}-khoi">`));
    assert.match(s, new RegExp(`<article class="bai" id="${tien}-bai" hidden aria-live="polite"></article>`));
  }
});
