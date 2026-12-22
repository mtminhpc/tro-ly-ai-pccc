import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const LENH = fileURLToPath(new URL('../tools/bat-ai.mjs', import.meta.url));
const CU = "default-src 'self'; img-src 'self' data: blob:";
const MOI = "default-src 'self'; img-src 'self' data: blob:; script-src 'self' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; connect-src 'self' https://phuc-vu.example";
const HTML = `<head>\r\n<meta http-equiv="Content-Security-Policy" content="${CU}">\r\n</head>\r\n`;
const TT = '{"tam_dung": false, "tinh_trang": "X", "dia_chi_ai": null, "khoa_turnstile": null}\r\n';

function dung(tt = TT) {
  const goc = mkdtempSync(join(tmpdir(), 'bat-ai '));
  mkdirSync(join(goc, 'thu'));
  writeFileSync(join(goc, 'thu', 'index.html'), HTML);
  writeFileSync(join(goc, 'trang-thai.json'), tt);
  const doc = () => [readFileSync(join(goc, 'thu', 'index.html'), 'utf8'), readFileSync(join(goc, 'trang-thai.json'), 'utf8')];
  const chay = (...a) => execFileSync(process.execPath, [LENH, ...a, '--goc', goc], { stdio: 'pipe' });
  return { goc, doc, chay };
}

test('bat-ai: bật sửa cùng lúc hai tệp, chạy hai lần như nhau, tắt thì về nguyên', () => {
  const { goc, doc, chay } = dung();
  try {
    const bat = () => chay('--dia-chi', 'https://phuc-vu.example', '--khoa', 'khoa-mau');
    bat();
    const [html, tt] = doc();
    assert.equal(html, HTML.replace(CU, MOI));
    assert.equal(tt, TT.replace('"dia_chi_ai": null', '"dia_chi_ai": "https://phuc-vu.example"').replace('"khoa_turnstile": null', '"khoa_turnstile": "khoa-mau"'));
    bat();
    assert.deepEqual(doc(), [html, tt]);
    chay('--tat');
    assert.deepEqual(doc(), [HTML, TT]);
  } finally { rmSync(goc, { recursive: true, force: true }); }
});

test('bat-ai: tệp chưa có hai trường thì thêm; tham số sai thì không sửa gì', () => {
  const { goc, doc, chay } = dung('{"tam_dung": false}\r\n');
  try {
    for (const a of [[], ['--dia-chi', 'http://phuc-vu.example', '--khoa', 'k'], ['--dia-chi', 'https://a.example"x', '--khoa', 'k'], ['--dia-chi', 'https://a.example', '--khoa', 'k"}'], ['--dia-chi', 'https://a.example']]) {
      assert.throws(() => chay(...a), a.join(' '));
    }
    assert.deepEqual(doc(), [HTML, '{"tam_dung": false}\r\n']);
    chay('--dia-chi', 'http://127.0.0.1:8787', '--khoa', 'khoa-mau');
    assert.deepEqual(JSON.parse(doc()[1]), { tam_dung: false, dia_chi_ai: 'http://127.0.0.1:8787', khoa_turnstile: 'khoa-mau' });
  } finally { rmSync(goc, { recursive: true, force: true }); }
});
