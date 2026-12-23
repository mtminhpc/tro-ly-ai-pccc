import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../thu/index.html', import.meta.url), 'utf8');
const MIEN_TRU = 'Trang và công cụ tham khảo đang ở giai đoạn thử nghiệm, phục vụ mục đích cộng đồng, không phải trang chính thức hay văn bản trả lời của cơ quan Cảnh sát PCCC và CNCH. Câu hỏi được xử lý bởi dịch vụ trí tuệ nhân tạo và được lưu tối đa 90 ngày để cải thiện chất lượng.';
const LIEN_HE = 'Người dân, tổ chức, doanh nghiệp ở các địa bàn Phường Vũng Tàu, Phường Tam Thắng, Phường Rạch Dừa, Phường Phước Thắng, Xã Long Sơn cần hướng dẫn cụ thể về công tác PCCC và CNCH xin liên hệ trực tiếp tại Đội Chữa cháy và Cứu nạn, Cứu hộ Khu vực 24, số 46 đường 30/4, Phường Tam Thắng, TP.HCM.';

test('trang thử: miễn trừ và liên hệ đúng nguyên văn', () => {
  assert.ok(html.includes(MIEN_TRU), 'miễn trừ');
  assert.ok(html.includes(LIEN_HE), 'liên hệ');
  assert.ok(!html.includes('nước ngoài'), 'không còn "ở nước ngoài"');
});

test('trang thử: CSP chỉ cho tài nguyên của trang (ảnh thêm data:, blob: cho "Lưu ảnh")', () => {
  const m = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/);
  assert.ok(m, 'có CSP');
  // CSP phải khớp trang-thai.json: cả hai cùng tắt, hoặc cùng bật với một địa chỉ (lệnh tools/bat-ai.mjs)
  const tt = JSON.parse(readFileSync(new URL('../trang-thai.json', import.meta.url), 'utf8'));
  assert.ok('dia_chi_ai' in tt && 'khoa_turnstile' in tt, 'có hai trường');
  assert.equal(tt.dia_chi_ai === null, tt.khoa_turnstile === null, 'bật, tắt cùng nhau');
  const goc = "default-src 'self'; img-src 'self' data: blob:";
  assert.equal(m[1], tt.dia_chi_ai === null ? goc
    : `${goc}; script-src 'self' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; connect-src 'self' ${tt.dia_chi_ai}`);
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
  assert.match(nut('Hướng dẫn cộng đồng'), /aria-controls="huong-dan"[^>]*><span>Hướng dẫn<\/span> <span>cộng đồng<\/span><\/button>/);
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

test('Board 15/12: đầu trang chỉ ghi "(Trang trong giai đoạn hoạt động thử nghiệm)" (viết hoa T) chữ nghiêng, nhỏ', () => {
  assert.ok(html.includes('<span class="dau-thu">(Trang trong giai đoạn hoạt động thử nghiệm)</span>'));
  assert.ok(!html.includes('(trang trong giai đoạn'), 'đã viết hoa T');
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
  assert.match(html, /<textarea id="cau-hoi"[^>]*placeholder="[^"]*Ví dụ: nhà trọ 3 tầng, 10 phòng/, 'giữ ví dụ (chữ mờ trong ô)');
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
    assert.match(s, new RegExp(`<article class="bai" id="${tien}-bai" hidden aria-labelledby="${tien}-bai-t"></article>`));
    assert.ok(!/<article class="bai"[^>]*aria-live/.test(s), "khung bài không aria-live (trình đọc không đọc liền cả bài)");
  }
});

/* ---------- Board 15/12: mẫu điện thoại gọn v2 (duyệt "Được, sửa trang thật") ---------- */
const docF = (f) => readFileSync(new URL(f, import.meta.url), 'utf8');
const cssAll = docF('../thu/css/trang.css');
const cssDt = cssAll.slice(cssAll.indexOf('@media (max-width:760px){'), cssAll.indexOf('@media (prefers-reduced-motion'));

test('mẫu gọn v2: không còn chữ "minh hoạ" ở chỗ hiển thị (trang, khung trình diễn, chữ chạy, thẻ trả lời)', () => {
  for (const f of ['../thu/index.html', '../thu/js/hud.js', '../thu/js/trang.js', '../thu/js/bo-tri.js', '../thu/du-lieu/chu-chay.json', '../thu/du-lieu/minh-hoa.json', '../thu/du-lieu/faq.json']) {
    assert.doesNotMatch(docF(f), /minh ho[aạ]/i, f);
  }
  const js = docF('../thu/js/trang.js');
  assert.ok(js.includes('Câu mẫu gần nhất') && !js.includes('Câu minh'), '"Câu mẫu gần nhất"');
  assert.ok(!html.includes('id="nhan-mh"'), 'bỏ khối vàng cũ');
});

test('Board 16/12: nhãn "Đang nâng cấp, dữ liệu mẫu" + lịch hoạt động chung một dòng; bỏ hẳn câu "AI chưa mở, đang dùng dữ liệu mẫu"', () => {
  const st = html.slice(html.indexOf('<p class="status">'), html.indexOf('</p>', html.indexOf('<p class="status">')));
  assert.match(st, /^<p class="status">\s*<span class="st-b" id="st-nhan">[^<]*<\/span>\s*<span class="st-h" id="st-lich">/, 'nhãn rồi tới lịch, không chen dòng nào');
  assert.ok(!st.includes('st-mau'));
  for (const f of ['../thu/index.html', '../thu/js/trang.js']) assert.ok(!docF(f).includes('AI chưa mở, đang dùng dữ liệu mẫu'), f);
  assert.ok(!docF('../thu/js/trang.js').includes('NHAN_MH'), 'thẻ trả lời, "Sao chép", "Lưu ảnh" không còn câu này');
  assert.match(html, /<textarea id="cau-hoi"[^>]*aria-describedby="st-nhan rieng-tu dem"/, 'máy đọc màn hình đọc được nhãn tình trạng');
  assert.match(html, /<p class="nk-h"><span>Nhật ký tra cứu<\/span><\/p>/);
  const luat = cssAll.match(/\n\.status\{[^}]*\}/)?.[0] || '';
  assert.match(luat, /flex-wrap:wrap/, 'khổ hẹp xuống dòng, không cắt');
  assert.ok(!/nowrap|ellipsis/.test(luat));
  assert.match(luat, /font-size:14\.5px/, 'vừa một dòng ở 1280px (cột hỏi 760px)');
});

test('Board 16/12 (máy tính): bỏ "trả lời tự động, có kiểm tra trích dẫn"; "Công cụ tham khảo…" chỉ còn ở chân trang', () => {
  assert.ok(!html.includes('trả lời tự động, có kiểm tra trích dẫn'));
  assert.ok(!html.includes('class="qa-s"') && !html.includes('class="qa-note"'));
  const mt = html.slice(html.indexOf('<section class="mien-tru"'), html.indexOf('</section>', html.indexOf('<section class="mien-tru"')));
  assert.ok(mt.includes(`<p>${MIEN_TRU}</p>`), 'chân trang, hiện cả máy tính và điện thoại');
  assert.equal(html.split('công cụ tham khảo').length, 2, 'chỉ một chỗ');
  assert.match(docF('../thu/js/trang.js'), /<div class="c-foot"><p class="c-disc">\$\{DISC_NGAN\}<\/p>/, 'thẻ trả lời giữ câu miễn trừ');
});

test('mẫu gọn v2: nhật ký không khẳng định đã kiểm trích dẫn khi chưa kiểm thật', () => {
  const js = docF('../thu/js/trang.js');
  assert.match(js, /const KIEM_MAU = 'chưa kiểm';/);
  assert.match(js, /nk\?\.buoc\('kiem', du \? KIEM_MAU : 'bỏ qua'/);
  assert.ok(!js.includes('khớp nguyên văn`'), 'bỏ "n/n khớp nguyên văn"');
});

test('mẫu gọn v2: khung trình diễn chuyển động nhẹ khi nghỉ; chữ bước bên phải trên điện thoại không cắt 12 ký tự', () => {
  const hud = docF('../thu/js/hud.js');
  assert.match(hud, /const needsAnim = \(\) => true;/);
  assert.match(hud, /labL = L\.slice\(0, nL\)\.map\(\(s\) => ngan\(s, mob \? 20 : 22\)\)/);
  assert.match(hud, /labR = R\.slice\(0, nR\)\.map\(\(s\) => ngan\(s, mob \? 20 : 22\)\)/);
  assert.match(hud, /'Chờ câu hỏi\. Kho có ' \+ vb\.length \+ ' văn bản\.'/);
});

test('cột trái hẹp: dòng "Đang tra / Đoạn tìm thấy" xuống dòng được, không cắt chữ', () => {
  const luat = cssAll.match(/\n\.ro dd\{[^}]*\}/)?.[0] || '';
  assert.ok(luat && !/nowrap|ellipsis/.test(luat), luat);
});

test('mẫu gọn v2 (điện thoại): Danh mục hiện thẳng 4 mục, mỗi mục 2 dòng; hàng riêng ngày + chữ chạy', () => {
  const ds = html.slice(html.indexOf('<ul class="menu-ds"'), html.indexOf('</ul>', html.indexOf('<ul class="menu-ds"')));
  for (const [a, b] of [['Trợ lý', 'tra cứu'], ['Tin tức', 'PCCC'], ['Văn bản', 'pháp luật'], ['Hướng dẫn', 'cộng đồng']]) {
    assert.ok(ds.includes(`<span>${a}</span> <span>${b}</span>`), a);
  }
  assert.match(cssDt, /\n  \.menu-mo\{display:none\}/);
  assert.match(cssDt, /\n  \.menu-ds\{display:grid;grid-template-columns:repeat\(4,minmax\(0,1fr\)\)\}/);
  assert.match(cssDt, /\n  \.dau\{display:grid;grid-template-columns:minmax\(0,1fr\);grid-template-areas:"band" "menu" "tin" "sap" "dstin"\}/);
  assert.match(cssAll, /\n\.menu-ds a > span \+ span,\.menu-ds button > span \+ span\{margin-left:\.3em\}/, 'máy tính: tên mục vẫn 1 dòng có cách');
  const dau = docF('../thu/js/dau-trang.js');
  assert.match(dau, /const dungYen = \(\) => RM\.matches;/, 'điện thoại cũng chạy ngang; chỉ đứng yên khi giảm chuyển động');
});

test('mẫu gọn v2 (điện thoại): tiêu đề 15,5px; ô hỏi gọn, gợi ý vào chữ mờ; nút gửi 40px cạnh dòng riêng tư; bộ đếm chỉ hiện khi gõ', () => {
  assert.match(cssDt, /\n  \.qa-t\{font-size:15\.5px;/);
  assert.match(cssDt, /\n  \.status \.st-h\{display:none\}/);
  const send = cssDt.match(/\n  \.send\{[^}]*\}/)?.[0] || '';
  assert.match(send, /min-height:40px/);
  assert.match(send, /grid-column:2;grid-row:2/);
  assert.ok(!/width:100%/.test(send), 'không còn nút rộng hết hàng');
  assert.match(cssDt, /\n  #rieng-tu\{grid-column:1;grid-row:2;/);
  assert.match(cssAll, /\n\.cnt\.trong\{visibility:hidden\}/);
  const js = docF('../thu/js/trang.js');
  assert.match(js, /el\.dem\.classList\.toggle\('trong', s\.length === 0\)/);
  assert.match(html, /<textarea id="cau-hoi"[^>]*placeholder="Hỏi bằng lời thường, nói rõ loại nhà và quy mô\. Ví dụ: nhà trọ 3 tầng, 10 phòng…"/);
  assert.match(html, /<button type="submit" class="send" id="gui"><svg[^>]*aria-hidden="true"[^>]*>[\s\S]*?<\/svg><span id="gui-chu">Gửi câu hỏi<\/span><\/button>/);
});

test('mẫu gọn v2 (điện thoại): lịch hoạt động xuống "Cần hỏi ngay?"', () => {
  const help = html.slice(html.indexOf('<section class="help"'), html.indexOf('</section>', html.indexOf('<section class="help"')));
  assert.match(help, /<li class="chi-dt" id="ch-lich"><span class="off-k">Trợ lý AI<\/span><span class="off-v" id="ch-lich-v">/);
  assert.match(cssAll, /\n\.chi-dt\{display:none\}/, 'máy tính: lịch đã ở dòng nhãn, không lặp');
  assert.match(cssDt, /\n  \.help li\.chi-dt\{display:grid\}/);
  assert.match(docF('../thu/js/trang.js'), /el\.chLich\.textContent = dongLich\(tt\);/);
});

/* ---------- Board 16/12 duyệt 4 điểm (máy tính) + review 0dac6e4 ---------- */
test('Board 16/12 (a): ô hỏi máy tính không còn dòng hướng dẫn trùng; gợi ý vào chữ mờ như điện thoại; bộ đếm chỉ hiện khi gõ', () => {
  const o = html.slice(html.indexOf('<form class="ask"'), html.indexOf('</form>'));
  assert.ok(!o.includes('class="ask-tip"') && !o.includes('Nói rõ loại nhà và quy mô, ví dụ'), 'bỏ dòng "Nói rõ loại nhà…"');
  assert.match(o, /<label class="ask-l" for="cau-hoi">Bạn muốn hỏi gì\?<\/label>/, 'nhãn chỉ cho máy đọc màn hình');
  const ask = cssAll.match(/\n\.ask-l\{[^}]*\}/)?.[0] || '';
  assert.match(ask, /position:absolute;width:1px;height:1px;overflow:hidden;clip:rect\(0 0 0 0\)/, 'máy tính cũng ẩn khỏi mắt');
  assert.match(o, /placeholder="Hỏi bằng lời thường, nói rõ loại nhà và quy mô\. Ví dụ: nhà trọ 3 tầng, 10 phòng…"/);
  const js = docF('../thu/js/trang.js');
  assert.ok(!js.includes('GOI_Y_DT') && !js.includes('datGoiY'), 'một chữ mờ cho mọi khổ màn');
  assert.ok(!cssAll.includes('.ask-tip'), 'bỏ CSS .ask-tip');
});

test('Board 16/12 (b): "dữ liệu mẫu" chỉ còn ở nhãn "Đang nâng cấp, dữ liệu mẫu"', () => {
  for (const f of ['../thu/index.html', '../thu/js/hud.js', '../thu/js/trang.js', '../thu/js/bo-tri.js', '../thu/du-lieu/chu-chay.json']) {
    // "Dữ liệu mẫu, chưa duyệt": huy hiệu chỉ hiện khi faq.json/minh-hoa.json đánh dấu "mau": true (kiểm ngay dưới)
    const s = docF(f).replaceAll('Đang nâng cấp, dữ liệu mẫu', '').replaceAll('Dữ liệu mẫu, chưa duyệt', '');
    assert.doesNotMatch(s, /dữ liệu mẫu/i, f);
  }
  for (const f of ['../thu/du-lieu/faq.json', '../thu/du-lieu/minh-hoa.json']) assert.notEqual(JSON.parse(docF(f)).mau, true, f);
  assert.ok(!html.includes('mau-nhan') && !cssAll.includes('.mau-nhan'), 'bỏ nhãn góc khung trình diễn');
  assert.ok(!docF('../thu/du-lieu/chu-chay.json').includes('AI chưa mở'), 'chữ chạy bỏ câu chạy thử');
});

test('Board 16/12 (c): bỏ lưới 9 nút hoàn cảnh; một dòng liên kết xuống câu hỏi thường gặp theo chủ đề', () => {
  assert.ok(!html.includes('id="tinh-huong"') && !html.includes('Hoặc chọn hoàn cảnh của bạn'));
  const js = docF('../thu/js/trang.js');
  assert.ok(!js.includes('veTinhHuong') && !js.includes('.sg') && !js.includes('chọn một hoàn cảnh'), 'bỏ mã lưới nút');
  assert.ok(!/\n\s*\.sugg|\n\s*\.sg[{ ,:[]/.test(cssAll), 'bỏ CSS lưới nút');
  const iForm = html.indexOf('</form>'), iLk = html.indexOf('class="den-cd"'), iFaq = html.indexOf('<section class="faq"');
  assert.ok(iForm < iLk && iLk < iFaq, 'dưới ô hỏi, trước mục câu hỏi thường gặp');
  assert.equal(html.split('class="den-cd"').length, 2, 'một dòng');
  assert.match(html, /<p class="den-cd"><a href="#faq">Xem câu hỏi thường gặp theo chủ đề ngay bên dưới<\/a><\/p>/);
});

test('Board 16/12 (d): chân trang Miễn trừ gộp 2 câu cùng ý thành một, giữ đủ ý', () => {
  const mt = html.slice(html.indexOf('<section class="mien-tru"'), html.indexOf('</section>', html.indexOf('<section class="mien-tru"')));
  assert.ok(!mt.includes('Công cụ tham khảo thử nghiệm, không phải văn bản trả lời của cơ quan.'));
  assert.ok(!mt.includes('Trang này đang ở giai đoạn thử nghiệm'));
  const cau = mt.match(/<p>([^.]*\.)/)?.[1] || '';
  for (const y of ['tham khảo', 'thử nghiệm', 'cộng đồng', 'không phải trang chính thức', 'văn bản trả lời', 'cơ quan Cảnh sát PCCC và CNCH']) assert.ok(cau.includes(y), y);
});

test('review 0dac6e4: ảnh "Lưu ảnh" không còn "trả lời tự động, có kiểm tra trích dẫn", in nhãn tình trạng', () => {
  const js = docF('../thu/js/trang.js');
  assert.ok(!js.includes('trả lời tự động') && !js.includes('có kiểm tra trích dẫn'));
  const anh = js.slice(js.indexOf('async function taoAnh'), js.indexOf('async function luuAnh'));
  assert.match(anh, /t: t\.ai \? NHAN_AI : dongTinhTrang\(tt\)/);
});

test('review 0dac6e4: bỏ CSS .demo; chú thích không còn "AI chưa mở"; nhãn mặc định "Đang nâng cấp, dữ liệu mẫu"', () => {
  assert.ok(!/\.demo\b/.test(cssAll));
  assert.ok(!/AI chưa mở/.test(cssAll));
  assert.ok(!docF('../thu/js/trang.js').split('\n')[0].includes('AI chưa mở'));
  assert.match(html, /<span class="st-b" id="st-nhan">Đang nâng cấp, dữ liệu mẫu<\/span>/);
});

test('Board 16/12: cau cam on gop y khong con "AI chua mo"; dien thoai an dong lien ket xuong cau hoi thuong gap (sat ngay ben duoi)', () => {
  const js = docF('../thu/js/trang.js');
  assert.ok(!js.includes('AI chưa mở'));
  assert.ok(js.includes('Cảm ơn. Trang đang nâng cấp nên góp ý chưa được ghi nhận.'));
  assert.match(cssAll, /\.den-cd\{display:none\}/);
});

test('trang.js gọi chuanHoaCau đúng 2 chỗ, trong taiFaq và taiMinhHoa', () => {
  const s = readFileSync(new URL('../thu/js/trang.js', import.meta.url), 'utf8');
  assert.equal((s.match(/chuanHoaCau\(/g) || []).length, 2);
  for (const ham of ['taiFaq', 'taiMinhHoa']) {
    const than = s.match(new RegExp(`async function ${ham}\\(\\) \\{[\\s\\S]*?\\n\\}`))?.[0] || '';
    assert.match(than, /chuanHoaCau\(d\.cau, ngayNen\(homNayVN\(\), d\.cap_nhat\)\)/, ham);
  }
});

test('moFaq: không thấy câu thì return im lặng', () => {
  const s = readFileSync(new URL('../thu/js/trang.js', import.meta.url), 'utf8');
  assert.match(s, /function moFaq\(ma\) \{[\s\S]*?if \(!d\) return;/);
});

test('trang.js gọi theoDoiDoiNgay đúng một lần, có banRon; dau-trang.js không gọi', () => {
  const doc = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
  const s = doc('../thu/js/trang.js');
  assert.equal((s.match(/theoDoiDoiNgay\(/g) || []).length, 1);
  const ron = s.match(/theoDoiDoiNgay\(homNayVN\(\), \{ banRon: (.*) \}\);/)?.[1] ?? '';
  for (const x of ['dangHoi', 'el.ta.value', '#gy-nd', '#gy-em']) assert.ok(ron.includes(x), `banRon xét ${x}`);
  assert.ok(s.indexOf('async function khoiDong()') < s.indexOf('theoDoiDoiNgay(homNayVN()'));
  assert.ok(!doc('../thu/js/dau-trang.js').includes('theoDoiDoiNgay'));
  assert.ok(!/(?<![\w.])(?:Date\.now|getTimezoneOffset)/.test(doc('../thu/js/van-ban.js')), 'van-ban.js không tự tính ngày');
});

test('nhãn chủ đề dùng chữ "thẩm định" (Luật 55/2024), không còn "thẩm duyệt"', () => {
  const s = docF('../thu/js/trang.js');
  assert.match(s, /'Thẩm định, hồ sơ'/);
  assert.doesNotMatch(s, /thẩm duyệt/i);
});

test('căn cứ QCVN 06 ghi rõ đã có Sửa đổi 1:2023', () => {
  const ds = JSON.parse(docF('../thu/du-lieu/faq.json')).cau.flatMap((c) => c.can_cu).filter((k) => k.ma_van_ban === 'qcvn-06-2022-bxd');
  assert.ok(ds.length >= 3);
  for (const k of ds) assert.equal(k.van_ban, 'QCVN 06:2022/BXD (Sửa đổi 1:2023)');
});
