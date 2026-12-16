import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { laNgayISO, homNayVN, chuanHoaCau, trongKhoang } from '../thu/js/hieu-luc.js';

const CHU_DE = ['nha-tro', 'quan-an', 'cua-hang', 'chung-cu', 'kho-xuong', 'tham-duyet', 'xu-phat', 'thiet-bi', 'khac'];
const doc = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));

const KHOA_CAU = ['ma', 'chu_de', 'hoi', 'tra_loi', 'can_cu', 'luu_y', 'goi_y', 'cau_tu_ngay', 'cau_den_ngay'];
const KHOA_CC = ['ma_van_ban', 'van_ban', 'vi_tri', 'trich', 'tu_ngay', 'den_ngay'];

/** Trường ngày nếu có phải là ngày ISO thật, đầu không sau cuối (trang coi rác là mở nên phải chặn ở đây). */
function kiemKhoang(nhan, x, tu, den) {
  for (const k of [tu, den]) if (k in x) assert.ok(laNgayISO(x[k]), `${nhan}: ${k} = ${x[k]}`);
  if (x[tu] && x[den]) assert.ok(x[tu] <= x[den], `${nhan}: ${tu} sau ${den}`);
}

function kiemDs(ten, ds, tienTo) {
  const ma = new Set();
  // bản đã rút hoặc đã bị bản sau thay tính tới ngày xuất: không còn hiện nên không cần căn cứ còn hiệu lực
  const daQua = (c) => c.cau_den_ngay < ds.cap_nhat
    || ds.cau.some((x) => x.ma === c.ma && x.cau_tu_ngay <= ds.cap_nhat && x.cau_tu_ngay > (c.cau_tu_ngay || ''));
  assert.ok(Array.isArray(ds.cau) && ds.cau.length > 0, `${ten}: có câu`);
  for (const c of ds.cau) {
    assert.ok(c.ma?.startsWith(tienTo), `${ten}: mã ${c.ma}`);
    const ban = `${c.ma}@${c.cau_tu_ngay || ''}`;
    assert.ok(!ma.has(ban), `${ten}: bản câu trùng ${ban}`);
    ma.add(ban);
    assert.deepEqual(Object.keys(c).filter((k) => !KHOA_CAU.includes(k)), [], `${ten} ${ban}: khoá lạ`);
    kiemKhoang(`${ten} ${ban}`, c, 'cau_tu_ngay', 'cau_den_ngay');
    assert.ok(c.hoi?.trim() && c.tra_loi?.trim(), `${ten} ${c.ma}: hỏi/trả lời`);
    assert.ok(CHU_DE.includes(c.chu_de), `${ten} ${c.ma}: chủ đề ${c.chu_de}`);
    assert.ok(c.can_cu?.length >= 1, `${ten} ${c.ma}: căn cứ`);
    for (const k of c.can_cu) {
      assert.ok(k.trich?.trim() && k.ma_van_ban && k.van_ban && k.vi_tri, `${ten} ${c.ma}: căn cứ đủ trường`);
      assert.deepEqual(Object.keys(k).filter((x) => !KHOA_CC.includes(x)), [], `${ten} ${ban}: khoá căn cứ lạ`);
      kiemKhoang(`${ten} ${ban} ${k.ma_van_ban}`, k, 'tu_ngay', 'den_ngay');
    }
    assert.doesNotMatch(JSON.stringify(c), /\bBoard\b|\bClaude\b|OneDrive|[A-Z]:\\\\/, `${ten} ${ban}: chữ nội bộ hoặc đường dẫn máy`);
    if (daQua(c)) continue;
    const dau = c.cau_tu_ngay || ds.cap_nhat;
    assert.ok(c.can_cu.some((k) => trongKhoang(k.tu_ngay, k.den_ngay, dau)), `${ten} ${ban}: hết căn cứ ngay ngày đầu`);
  }
  const hien = new Set(chuanHoaCau(ds.cau, ds.cap_nhat).map((c) => c.ma));
  for (const c of ds.cau) if (!daQua(c) && !(c.cau_tu_ngay > ds.cap_nhat)) assert.ok(hien.has(c.ma), `${ten} ${c.ma}: không hiện ngày xuất`);
}

test('kiemDs: rác làm test đỏ, hai bản khác ngày thì qua', () => {
  const k = { ma_van_ban: 'a', van_ban: 'A', vi_tri: 'Điều 1', trich: 'x' };
  const c = { ma: 'F01', chu_de: 'khac', hoi: '?', tra_loi: '!', luu_y: '', can_cu: [k] };
  const ds = (...cau) => ({ cap_nhat: '2026-12-16', cau });
  kiemDs('thử', ds(c, { ...c, cau_tu_ngay: '2027-03-01' }), 'F');
  // xuất lại sau ngày mốc: bản cũ đã bị thay hết căn cứ, câu đã rút
  const cu = { ...c, can_cu: [{ ...k, den_ngay: '2027-02-28' }] };
  kiemDs('thử', { cap_nhat: '2027-03-10', cau: [cu, { ...c, cau_tu_ngay: '2027-03-01' }] }, 'F');
  kiemDs('thử', { cap_nhat: '2027-04-10', cau: [{ ...cu, cau_den_ngay: '2027-03-31' }] }, 'F');
  assert.throws(() => kiemDs('thử', { cap_nhat: '2027-03-10', cau: [cu, { ...c, cau_tu_ngay: '2027-04-01' }] }, 'F'));
  for (const rac of [
    ds(c, c), ds({ ...c, cau_tu_ngay: '2027-13-01' }), ds({ ...c, la: 1 }), ds({ ...c, can_cu: [{ ...k, la: 1 }] }),
    ds({ ...c, can_cu: [{ ...k, tu_ngay: '2027-03-01', den_ngay: '2027-02-28' }] }),
    ds({ ...c, can_cu: [{ ...k, den_ngay: '2026-12-01' }] }),
    ds({ ...c, cau_tu_ngay: '2027-03-01', can_cu: [{ ...k, den_ngay: '2027-02-28' }] }),
    ds({ ...c, luu_y: 'Board duyệt' }), ds({ ...c, luu_y: 'theo Claude' }), ds({ ...c, tra_loi: 'C:\\Users\\a' }),
    ds({ ...c, can_cu: [{ ...k, trich: 'OneDrive' }] }),
  ]) assert.throws(() => kiemDs('thử', rac, 'F'), JSON.stringify(rac));
});

test('cap_nhat của dữ liệu không ở tương lai (ngày nền của trang lấy theo cap_nhat)', () => {
  const mai = homNayVN(Date.now() + 24 * 3600 * 1000);
  for (const t of ['faq', 'minh-hoa', 'van-ban']) {
    const n = doc(`../thu/du-lieu/${t}.json`).cap_nhat.slice(0, 10);
    assert.ok(laNgayISO(n) && n <= mai, `${t}.json cap_nhat ${n}`);
  }
});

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
