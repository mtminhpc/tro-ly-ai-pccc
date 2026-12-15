// Khung phân tích (HUD) trên điện thoại (Board 15/12 khuya): khung gọn ngay dưới ô hỏi, hiện khi đang tra/đã trả lời,
// thu gọn được, không chen trên ô hỏi; máy tính giữ cột trái.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { trangThaiHudDt, taoBoTriHud } from '../thu/js/bo-tri.js';
import { taoDomGia } from './gia-dom.mjs';

test('trangThaiHudDt (mẫu gọn v2): luôn hiện; chưa hỏi, đang tra mở đủ và không bấm được; trả lời xong thu gọn trừ khi người dùng đã mở', () => {
  assert.deepEqual(trangThaiHudDt('idle', null), { hien: true, mo: true, bam: false });
  assert.deepEqual(trangThaiHudDt('search', false), { hien: true, mo: true, bam: false });
  assert.deepEqual(trangThaiHudDt('answer', null), { hien: true, mo: false, bam: true });
  assert.deepEqual(trangThaiHudDt('answer', true), { hien: true, mo: true, bam: true });
  assert.deepEqual(trangThaiHudDt('answer', false), { hien: true, mo: false, bam: true });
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

test('taoBoTriHud: điện thoại chuyển HUD vào khung dưới ô hỏi (hiện ngay khi chưa hỏi); màn rộng ra thì trả về chỗ cũ', () => {
  const x = dung(true);
  assert.equal(x.an.parentNode, x.than);
  assert.equal(x.khung.hidden, false, 'chưa hỏi: hiện ngay');
  assert.equal(x.than.hidden, false);
  assert.equal(x.khung.classList.contains('gon'), false, 'chưa hỏi: mở đủ');
  assert.equal(x.nut.disabled, true, 'chưa hỏi: thanh tiêu đề không bấm được');
  x.doi(false);
  assert.equal(x.an.parentNode, x.khungTrang);
  assert.equal(x.khungTrang.children[0], x.an, 'đúng vị trí cũ (trước khối hỏi)');
  x.doi(true);
  assert.equal(x.an.parentNode, x.than);
});

test('taoBoTriHud: đang tra mở; trả lời xong thu thành dải kèm tóm tắt; chạm thanh mở/thu; hỏi lại thì về mở đủ', () => {
  const x = dung(true);
  const gon = () => x.khung.classList.contains('gon');
  x.bt.datPha('search', 'Đang tra…');
  assert.equal(x.khung.hidden, false);
  assert.equal(gon(), false);
  assert.equal(x.nut.getAttribute('aria-expanded'), 'true');
  assert.equal(x.tom.textContent, 'Đang tra…');
  x.nut.phat('click');
  assert.equal(gon(), false, 'đang tra: bấm thanh không thu');
  x.bt.datPha('answer', '2 đoạn, 1 văn bản');
  assert.equal(gon(), true, 'trả lời xong: dải gọn');
  assert.equal(x.khung.hidden, false, 'dải vẫn hiện trên câu trả lời');
  assert.equal(x.nut.disabled, false);
  assert.equal(x.nut.getAttribute('aria-expanded'), 'false');
  assert.equal(x.tom.textContent, '2 đoạn, 1 văn bản');
  x.nut.phat('click');
  assert.equal(gon(), false);
  assert.equal(x.nut.getAttribute('aria-expanded'), 'true');
  x.bt.datPha('answer', 'x');
  assert.equal(gon(), false, 'giữ lựa chọn của người dùng');
  x.bt.datPha('idle');
  assert.equal(x.khung.hidden, false);
  assert.equal(gon(), false);
  assert.equal(x.tom.textContent, '', 'chưa hỏi: xoá tóm tắt');
  x.bt.datPha('search');
  x.bt.datPha('answer', 'y');
  assert.equal(gon(), true, 'câu hỏi mới: lại tự thu gọn');
});

test('index.html: khung #an-dt nằm ngay sau ô hỏi, trước khung chờ; nút thu gọn có aria-expanded', () => {
  const html = readFileSync(new URL('../thu/index.html', import.meta.url), 'utf8');
  const iHoi = html.indexOf('</form>'), iDt = html.indexOf('id="an-dt"'), iCho = html.indexOf('id="cho"');
  assert.ok(iHoi > 0 && iHoi < iDt && iDt < iCho);
  assert.match(html, /<div class="an-dt" id="an-dt" hidden>/);
  assert.match(html, /<button type="button" class="an-dt-nut" id="an-dt-nut" aria-expanded="false" aria-controls="an-dt-than">/);
  assert.match(html, /<span class="an-dt-t">Quá trình tra cứu<\/span><span class="an-dt-tom" id="an-dt-tom"><\/span><span class="mau-nhan">dữ liệu mẫu<\/span>/);
  assert.match(html, /<div class="an-dt-than" id="an-dt-than"><\/div>/);
  const css = readFileSync(new URL('../thu/css/trang.css', import.meta.url), 'utf8');
  assert.match(css, /\n\.an-dt\{display:none\}/, 'máy tính không hiện khung điện thoại');
});

test('CSS điện thoại (mẫu gọn v2): khung luôn hiện, khoảng 1/2 dưới màn; trả lời xong thu thành dải; nhật ký không bị cắt', () => {
  const css = readFileSync(new URL('../thu/css/trang.css', import.meta.url), 'utf8');
  const dt = css.slice(css.indexOf('@media (max-width:760px){'), css.indexOf('@media (prefers-reduced-motion'));
  assert.match(dt, /\n  \.an-dt\{display:flex;[^}]*min-height:clamp\(300px,calc\(100svh - \d+px\),440px\)/);
  assert.match(dt, /\n  \.p1 \.an-dt\.gon \.stage\{flex:none;height:90px;min-height:90px\}/);
  assert.match(dt, /\n  \.an-dt\.gon \.nk,\.an-dt\.gon \.tags\{display:none\}/);
  assert.match(dt, /\n  \.an-dt \.log\{flex:none;/, 'nhật ký cao theo nội dung, không cắt dòng');
  assert.ok(!/max-height:1[15][08]px/.test(dt), 'bỏ giới hạn cao cũ của nhật ký');
  assert.match(dt, /\n  \.wait\{position:absolute;width:1px;height:1px;/, 'khối chờ chỉ còn cho máy đọc màn hình');
});
