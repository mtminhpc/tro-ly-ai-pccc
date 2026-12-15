import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boDau, lamSach, coSoCaNhan, locFaq, timMinhHoa, docTrangThai } from '../thu/js/loi.js';

const DS = [
  { ma: 'F01', chu_de: 'tham-duyet', hoi: 'Khi nào phải thẩm định thiết kế PCCC?', tra_loi: 'Công trình thuộc danh mục…', can_cu: [] },
  { ma: 'F02', chu_de: 'nha-tro', hoi: 'Nhà trọ cần bao nhiêu bình chữa cháy?', tra_loi: 'Mỗi tầng ít nhất… thẩm định không bắt buộc', can_cu: [] },
  { ma: 'F03', chu_de: 'thiet-bi', hoi: 'Hệ thống điện có phải kiểm tra?', tra_loi: 'Có.', can_cu: [] },
];

test('boDau bỏ dấu và đổi đ', () => {
  assert.equal(boDau('Thẩm ĐỊNH điện'), 'tham dinh dien');
});

test('lamSach bỏ ký tự vô hình và cắt 400', () => {
  assert.equal(lamSach('a​b'), 'ab');
  assert.equal(lamSach('a‮b﻿'), 'ab');
  assert.equal(lamSach('x'.repeat(5000)).length, 400);
});

test('coSoCaNhan bắt CCCD và số điện thoại', () => {
  for (const s of ['079123456789', '0912 345 678', '+84912345678', '0912.345.678', 'NĐ 136/2020 gọi 0912345678'])
    assert.equal(coSoCaNhan(s), true, s);
});

test('coSoCaNhan không nhầm số hiệu văn bản', () => {
  for (const s of ['NĐ 136/2020/NĐ-CP', 'QCVN 06:2022/BXD', 'Điều 12 khoản 3', 'Nhà 300 m2 có 5 tầng'])
    assert.equal(coSoCaNhan(s), false, s);
});

test('locFaq gõ không dấu, rỗng, theo chủ đề, ưu tiên khớp ở hỏi', () => {
  const kq = locFaq('tham dinh', DS);
  assert.deepEqual(kq.map((x) => x.ma), ['F01', 'F02']);
  assert.equal(locFaq('DIEN', DS)[0].ma, 'F03');
  assert.equal(locFaq('', DS).length, 3);
  assert.deepEqual(locFaq('', DS, 'nha-tro').map((x) => x.ma), ['F02']);
});

const MH = [
  { ma: 'M01', hoi: 'Nhà trọ 3 tầng có phải lắp báo cháy không?', goi_y: ['phong tro co can bao chay', 'nha cho thue phai lap bao chay khong'], tra_loi: '…', can_cu: [] },
  { ma: 'M02', hoi: 'Quán ăn cần mấy bình chữa cháy?', goi_y: ['quan nhau can binh chua chay'], tra_loi: '…', can_cu: [] },
];

test('timMinhHoa khớp gợi ý gõ không dấu', () => {
  assert.equal(timMinhHoa('Phòng trọ có cần báo cháy?', MH)?.ma, 'M01');
  assert.equal(timMinhHoa('quan nhau can binh chua chay khong', MH)?.ma, 'M02');
});

test('timMinhHoa trả null khi không liên quan', () => {
  assert.equal(timMinhHoa('viết giúp tôi đoạn code python', MH), null);
  assert.equal(timMinhHoa('', MH), null);
});

test('docTrangThai dữ liệu hỏng thì mặc định', () => {
  for (const raw of [null, 'abc', {}, { tam_dung: 'yes' }, 42]) {
    const t = docTrangThai(raw);
    assert.equal(t.tamDung, false);
    assert.equal(t.dienThoai, null);
    assert.equal(t.gioMo, null);
  }
});

test('docTrangThai giữ giá trị đúng', () => {
  const t = docTrangThai({ tam_dung: true, dien_thoai_doi: '028 0000', dia_chi_doi: 'A', gio_mo: 'T2–CN', thong_bao: 'b', kho_cap_nhat_den: '2026-12-15', lien_he_du_lieu: 'L' });
  assert.deepEqual(t, { tamDung: true, gioMo: 'T2–CN', thongBao: 'b', dienThoai: '028 0000', diaChi: 'A', khoCapNhatDen: '2026-12-15', lienHeDuLieu: 'L' });
  assert.equal(docTrangThai({ lien_he_du_lieu: '' }).lienHeDuLieu, null, 'rỗng = chưa có kênh');
});
