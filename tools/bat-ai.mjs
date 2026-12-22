// Bật hoặc tắt trợ lý AI trên trang: sửa cùng lúc CSP trong thu/index.html và hai trường của trang-thai.json.
//   node tools/bat-ai.mjs --dia-chi <url> --khoa <sitekey> [--goc <thư mục>]
//   node tools/bat-ai.mjs --tat [--goc <thư mục>]
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { docTrangThai } from '../thu/js/loi.js';

const CSP_GOC = "default-src 'self'; img-src 'self' data: blob:";
const csp = (diaChi) => (diaChi
  ? `${CSP_GOC}; script-src 'self' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; connect-src 'self' ${diaChi}`
  : CSP_GOC);
const THE_CSP = /(<meta http-equiv="Content-Security-Policy" content=")[^"]*(">)/;

function datTruong(json, ten, gia) {
  const cu = new RegExp(`("${ten}"\\s*:\\s*)(null|"[^"\\\\]*")`);
  const moi = JSON.stringify(gia);
  return cu.test(json) ? json.replace(cu, (_, dau) => dau + moi) : json.replace(/\s*\}(\s*)$/, (_, duoi) => `, "${ten}": ${moi}}${duoi}`);
}

const { values: ts } = parseArgs({
  options: { 'dia-chi': { type: 'string' }, khoa: { type: 'string' }, goc: { type: 'string' }, tat: { type: 'boolean' } },
});
const diaChi = ts.tat ? null : ts['dia-chi'];
const khoa = ts.tat ? null : ts.khoa;
if (!ts.tat) {
  if (!diaChi || docTrangThai({ dia_chi_ai: diaChi }).diaChiAI !== diaChi || !/^[A-Za-z0-9_-]+$/.test(khoa ?? '')) {
    console.error('Cách dùng: bat-ai.mjs --dia-chi https://<worker> --khoa <sitekey> [--goc <thư mục>], hoặc --tat');
    process.exit(2);
  }
}

const goc = ts.goc ?? fileURLToPath(new URL('..', import.meta.url));
const tepHtml = join(goc, 'thu', 'index.html');
const tepTt = join(goc, 'trang-thai.json');
const html = readFileSync(tepHtml, 'utf8');
if (!THE_CSP.test(html)) throw new Error('không thấy thẻ CSP trong thu/index.html');
const tt = datTruong(datTruong(readFileSync(tepTt, 'utf8'), 'dia_chi_ai', diaChi), 'khoa_turnstile', khoa);
JSON.parse(tt); // hỏng khuôn thì dừng trước khi ghi tệp nào
writeFileSync(tepHtml, html.replace(THE_CSP, (_, dau, duoi) => dau + csp(diaChi) + duoi));
writeFileSync(tepTt, tt);
console.log(diaChi ? 'Đã bật trợ lý AI.' : 'Đã tắt trợ lý AI.');
