// "Lưu ảnh" phải tải đủ phông trước khi vẽ: chạy đúng đoạn mã taoAnh của trang.js với canvas và phông giả.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const js = readFileSync(new URL('../thu/js/trang.js', import.meta.url), 'utf8');
const doan = js.slice(js.indexOf('function xuongDong('), js.indexOf('async function luuAnh('));
const T = {
  q: 'Quán ăn nhỏ?', ma: 'M01', gio: '23/12/2026, 08:00',
  kq: { hoi: 'Câu mẫu', tra_loi: 'Nội dung có dấu', luu_y: 'Nhớ kỹ', can_cu: [{ vi_tri: 'Điều 1', van_ban: 'Luật', trich: 'Trích nguyên văn' }] },
};

/** Trả [các lần gọi theo thứ tự, lời hứa ảnh]. */
function ve(fonts) {
  const goi = [];
  const ctx = {
    font: '', measureText: (s) => ({ width: s.length }), fillRect() {},
    fillText(s) { goi.push(['ve', this.font, s]); },
  };
  const document = {
    fonts: fonts && { ready: Promise.resolve(), load: (f, chu) => { goi.push(['tai', f, chu]); return fonts(f, chu, goi); } },
    createElement: () => ({ getContext: () => ctx, toBlob: (f) => f('anh') }),
  };
  const hang = { ORG: 'Đơn vị', DONG_DUOI: 'Dòng dưới', TEN_TRANG: 'Trợ lý tư vấn', NHAN_AI: 'AI', DISC_NGAN: 'Miễn trừ', dongHieuLuc: () => [], canhBaoCanCu: () => null, tt: {}, dongTinhTrang: () => 'Nhãn' };
  const taoAnh = new Function('document', ...Object.keys(hang), `${doan}; return taoAnh;`)(document, ...Object.values(hang));
  return [goi, taoAnh(T)];
}

test('lưu ảnh: mỗi khối chữ được tải phông kèm đúng chữ của nó, tải xong hết mới vẽ', async () => {
  const [goi, anh] = ve((f, chu, g) => new Promise((r) => setTimeout(() => { g.push(['xong']); r([]); }, 5)));
  assert.equal(await anh, 'anh');
  const ten = goi.map((g) => g[0]);
  const daVe = goi.filter((g) => g[0] === 've');
  assert.ok(daVe.length >= 10);
  for (const [, f, chu] of daVe) assert.ok(goi.some((g) => g[0] === 'tai' && g[1] === f && g[2].includes(chu)), `${f}: ${chu}`);
  assert.ok(ten.lastIndexOf('xong') < ten.indexOf('ve'), 'vẽ sau khi tải xong');
});

test('lưu ảnh: phông tải hỏng, hoặc trình duyệt không có document.fonts, thì vẫn vẽ', async () => {
  for (const fonts of [() => Promise.reject(new Error('mất mạng')), () => { throw new Error('sai phông'); }, undefined]) {
    const [goi, anh] = ve(fonts);
    assert.equal(await anh, 'anh');
    assert.ok(goi.some((g) => g[0] === 've'));
  }
});

test('lưu ảnh: phông tải mãi không xong thì vẽ sau 3 giây, không treo', async (ca) => {
  ca.mock.timers.enable({ apis: ['setTimeout'] });
  const [goi, anh] = ve(() => new Promise(() => {}));
  const nhip = () => new Promise((r) => setImmediate(r));
  const daVe = () => goi.some((g) => g[0] === 've');
  await nhip();
  assert.ok(goi.some((g) => g[0] === 'tai'), 'có tải phông');
  ca.mock.timers.tick(2999);
  await nhip();
  assert.equal(daVe(), false, 'chưa đủ 3 giây thì còn chờ');
  ca.mock.timers.tick(1);
  await nhip();
  assert.equal(daVe(), true, 'đủ 3 giây thì vẽ');
  assert.equal(await anh, 'anh');
});
