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

test('trang thử: không có hộp "Trước khi dùng", dải 114 đúng chữ', () => {
  assert.ok(!html.includes('id="lan-dau"') && !html.includes('Tôi đã hiểu'), 'đã bỏ hộp lần đầu');
  assert.match(html, /<a class="sos" href="tel:114">[\s\S]*?Khi có cháy, nổ, CNCH, hãy gọi ngay <b>114<\/b>/);
  assert.ok(html.includes('<meta name="robots" content="noindex">'), 'noindex');
});
