// Khung phân tích (HUD) trên điện thoại (Board 15/12 khuya): khung gọn ngay dưới ô hỏi, hiện khi đang tra/đã trả lời,
// thu gọn được, không chen trên ô hỏi; máy tính giữ cột trái.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { trangThaiHudDt, taoBoTriHud } from '../thu/js/bo-tri.js';
import { taoDomGia } from './gia-dom.mjs';

test('trangThaiHudDt: chưa hỏi thì ẩn; đang tra thì mở; trả lời xong tự thu gọn trừ khi người dùng đã mở', () => {
  assert.deepEqual(trangThaiHudDt('idle', null), { hien: false, mo: false });
  assert.deepEqual(trangThaiHudDt('search', false), { hien: true, mo: true });
  assert.deepEqual(trangThaiHudDt('answer', null), { hien: true, mo: false });
  assert.deepEqual(trangThaiHudDt('answer', true), { hien: true, mo: true });
  assert.deepEqual(trangThaiHudDt('answer', false), { hien: true, mo: false });
});

function dung(hepBanDau) {
  const document = taoDomGia();
  const khungTrang = document.createElement('div');
  const an = document.createElement('div');
  const qa = document.createElement('main');
  khungTrang.appendChild(an);
  khungTrang.appendChild(qa);
  const khung = document.createElement('div');
  const nut = document.createElement('button');
  const tom = document.createElement('span');
  const than = document.createElement('div');
  khung.appendChild(nut);
  khung.appendChild(than);
  qa.appendChild(khung);
  const nghe = [];
  const hep = { matches: hepBanDau, addEventListener: (_, f) => nghe.push(f) };
  const bt = taoBoTriHud({ an, khung, nut, tom, than, hep });
  const doi = (m) => { hep.matches = m; nghe.forEach((f) => f()); };
  return { an, khungTrang, khung, nut, tom, than, bt, doi };
}

test('taoBoTriHud: điện thoại chuyển HUD vào khung dưới ô hỏi; màn rộng ra thì trả về chỗ cũ', () => {
  const x = dung(true);
  assert.equal(x.an.parentNode, x.than);
  assert.equal(x.khung.hidden, true, 'chưa hỏi: ẩn');
  x.doi(false);
  assert.equal(x.an.parentNode, x.khungTrang);
  assert.equal(x.khungTrang.children[0], x.an, 'đúng vị trí cũ (trước khối hỏi)');
  x.doi(true);
  assert.equal(x.an.parentNode, x.than);
});

test('taoBoTriHud: đang tra mở; trả lời xong thu gọn kèm tóm tắt; chạm thanh mở/đóng; hỏi lại thì ẩn', () => {
  const x = dung(true);
  x.bt.datPha('search', 'Đang tra…');
  assert.equal(x.khung.hidden, false);
  assert.equal(x.than.hidden, false);
  assert.equal(x.nut.getAttribute('aria-expanded'), 'true');
  assert.equal(x.tom.textContent, 'Đang tra…');
  x.bt.datPha('answer', '2 đoạn · NĐ 105/2025');
  assert.equal(x.than.hidden, true);
  assert.equal(x.nut.getAttribute('aria-expanded'), 'false');
  assert.equal(x.tom.textContent, '2 đoạn · NĐ 105/2025');
  x.nut.phat('click');
  assert.equal(x.than.hidden, false);
  assert.equal(x.nut.getAttribute('aria-expanded'), 'true');
  x.bt.datPha('answer', 'x');
  assert.equal(x.than.hidden, false, 'giữ lựa chọn của người dùng');
  x.bt.datPha('idle');
  assert.equal(x.khung.hidden, true);
  x.bt.datPha('search');
  x.bt.datPha('answer', 'y');
  assert.equal(x.than.hidden, true, 'câu hỏi mới: lại tự thu gọn');
});

test('index.html: khung #an-dt nằm ngay sau ô hỏi, trước khung chờ; nút thu gọn có aria-expanded', () => {
  const html = readFileSync(new URL('../thu/index.html', import.meta.url), 'utf8');
  const iHoi = html.indexOf('</form>'), iDt = html.indexOf('id="an-dt"'), iCho = html.indexOf('id="cho"');
  assert.ok(iHoi > 0 && iHoi < iDt && iDt < iCho);
  assert.match(html, /<div class="an-dt" id="an-dt" hidden>/);
  assert.match(html, /<button type="button" class="an-dt-nut" id="an-dt-nut" aria-expanded="false" aria-controls="an-dt-than">/);
  assert.match(html, /<div class="an-dt-than" id="an-dt-than"><\/div>/);
  const css = readFileSync(new URL('../thu/css/trang.css', import.meta.url), 'utf8');
  assert.match(css, /\n\.an-dt\{display:none\}/, 'máy tính không hiện khung điện thoại');
});
