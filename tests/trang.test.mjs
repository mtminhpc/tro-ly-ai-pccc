import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../thu/index.html', import.meta.url), 'utf8');
const MIEN_TRU = 'Trang này đang ở giai đoạn thử nghiệm, phục vụ mục đích cộng đồng, không phải trang chính thức của cơ quan Cảnh sát PCCC và CNCH. Câu hỏi được xử lý bởi dịch vụ trí tuệ nhân tạo và được lưu tối đa 30 ngày để cải thiện chất lượng.';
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

test('trang thử: menu Tin tức mở danh sách tin, hai mục kia vẫn "(sắp có)"', () => {
  const nut = (ten) => html.match(new RegExp(`<button[^>]*data-muc="${ten}"[^>]*>[\\s\\S]*?</button>`))?.[0] || '';
  assert.match(nut('Tin tức PCCC'), /aria-controls="tin-pccc"/);
  assert.ok(!nut('Tin tức PCCC').includes('sắp có'), 'Tin tức không còn "sắp có"');
  assert.ok(nut('Văn bản pháp luật').includes('(sắp có)'));
  assert.ok(nut('Hướng dẫn an toàn').includes('(sắp có)'));
  assert.match(html, /<section class="ds-tin" id="tin-pccc" hidden/);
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
