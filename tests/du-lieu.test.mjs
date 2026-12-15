import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const CHU_DE = ['nha-tro', 'quan-an', 'cua-hang', 'chung-cu', 'kho-xuong', 'tham-duyet', 'xu-phat', 'thiet-bi', 'khac'];
const doc = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));

function kiemDs(ten, ds, tienTo) {
  const ma = new Set();
  assert.ok(Array.isArray(ds.cau) && ds.cau.length > 0, `${ten}: có câu`);
  for (const c of ds.cau) {
    assert.ok(c.ma?.startsWith(tienTo), `${ten}: mã ${c.ma}`);
    assert.ok(!ma.has(c.ma), `${ten}: mã trùng ${c.ma}`);
    ma.add(c.ma);
    assert.ok(c.hoi?.trim() && c.tra_loi?.trim(), `${ten} ${c.ma}: hỏi/trả lời`);
    assert.ok(CHU_DE.includes(c.chu_de), `${ten} ${c.ma}: chủ đề ${c.chu_de}`);
    assert.ok(c.can_cu?.length >= 1, `${ten} ${c.ma}: căn cứ`);
    for (const k of c.can_cu) {
      assert.ok(k.trich?.trim() && k.ma_van_ban && k.van_ban && k.vi_tri, `${ten} ${c.ma}: căn cứ đủ trường`);
    }
  }
}

test('faq.json đúng khuôn', () => kiemDs('faq', doc('../thu/du-lieu/faq.json'), 'F'));

test('minh-hoa.json đúng khuôn, có gợi ý', () => {
  const ds = doc('../thu/du-lieu/minh-hoa.json');
  kiemDs('minh-hoa', ds, 'M');
  for (const c of ds.cau) assert.ok(Array.isArray(c.goi_y), `${c.ma}: goi_y`);
});

test('trang-thai.json đủ trường', () => {
  const t = doc('../trang-thai.json');
  for (const k of ['tam_dung', 'gio_mo', 'thong_bao', 'dien_thoai_doi', 'dia_chi_doi', 'kho_cap_nhat_den', 'lien_he_du_lieu']) assert.ok(k in t, k);
  assert.equal(typeof t.tam_dung, 'boolean');
  // kênh nhận yêu cầu xem/sửa/xoá dữ liệu cá nhân: chưa có thì để chuỗi rỗng (hộp ghi "(đang cập nhật)")
  assert.equal(typeof t.lien_he_du_lieu, 'string');
});

test('chu-chay.json đúng khuôn', () => {
  const d = doc('../thu/du-lieu/chu-chay.json');
  assert.match(d.cap_nhat, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(Array.isArray(d.dong) && d.dong.length > 0, 'có dòng');
  for (const x of d.dong) {
    assert.ok(typeof x.chu === 'string' && x.chu.trim(), 'chu');
    assert.ok(typeof x.nguon === 'string' && x.nguon.trim(), 'nguon');
    assert.doesNotMatch(x.chu, /https?:\/\//, 'không có đường dẫn ngoài');
  }
  assert.ok(Number.isInteger(d.tin_moi) && d.tin_moi >= 0 && d.tin_moi <= 3, 'tin_moi: số tiêu đề tin PC07 mới nhất đưa vào chữ chạy (0–3)');
});
