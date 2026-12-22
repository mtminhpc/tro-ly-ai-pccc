import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { docTrangThai } from '../thu/js/loi.js';
import { docGiayMoi, quenGiayMoi, docNDJSON, layTurnstile, hoiAI, gopYAI, doiKetQua, CHU_LOAI } from '../thu/js/goi-ai.js';

const MA = 'ABCDEFGH'.repeat(3); // mã mẫu 24 ký tự
const TRANG = 'https://trang.example/thu/';
const DC = 'https://phuc-vu.example';
const DY = { ban: 'DLCN-v4', luc: '2026-12-23T02:00:00.000Z' };

const kho = (dau = {}) => {
  const m = new Map(Object.entries(dau));
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k), m };
};
const khoChan = () => {
  const nem = () => { throw new Error('bị chặn'); };
  return { getItem: nem, setItem: nem, removeItem: nem };
};
const dong = (...khoi) => new ReadableStream({
  start(c) { for (const k of khoi) c.enqueue(typeof k === 'string' ? new TextEncoder().encode(k) : k); c.close(); },
});

test('docTrangThai: địa chỉ AI chỉ nhận https hoặc 127.0.0.1, lạ thì null', () => {
  for (const u of [DC, 'http://127.0.0.1:8787']) assert.equal(docTrangThai({ dia_chi_ai: u }).diaChiAI, u);
  for (const u of [null, 5, 'http://phuc-vu.example', `${DC}/`, `${DC}/hoi`, 'https://a.example;script-src *', 'http://127.0.0.1', 'javascript:alert(1)']) {
    assert.equal(docTrangThai({ dia_chi_ai: u }).diaChiAI, null, String(u));
  }
  assert.equal(docTrangThai({ khoa_turnstile: 'khoa-mau' }).khoaTurnstile, 'khoa-mau');
  assert.equal(docTrangThai({}).khoaTurnstile, null);
});

test('docGiayMoi: mã đúng thì lưu và xoá khỏi địa chỉ; lần sau đọc từ trình duyệt', () => {
  const luu = kho();
  let xoa = 0;
  assert.equal(docGiayMoi(`${TRANG}#moi=${MA}`, luu, () => xoa++), MA);
  assert.equal(xoa, 1);
  assert.equal(luu.m.get('giay_moi'), MA);
  assert.equal(docGiayMoi(TRANG, luu, () => xoa++), MA);
  assert.equal(xoa, 1);
  quenGiayMoi(luu);
  assert.equal(docGiayMoi(TRANG, luu, () => {}), null);
});

test('docGiayMoi: chữ thường, thiếu ký tự thì từ chối; hash tin tức không đụng; lưu bị chặn vẫn trả mã', () => {
  for (const x of [MA.toLowerCase(), MA.slice(1), `${MA}A`, '']) {
    const luu = kho();
    assert.equal(docGiayMoi(`${TRANG}#moi=${x}`, luu, () => {}), null, x);
    assert.equal(luu.m.size, 0);
  }
  assert.equal(docGiayMoi(TRANG, kho({ giay_moi: 'sai' }), () => {}), null);
  let xoa = 0;
  assert.equal(docGiayMoi(`${TRANG}#tin-pccc`, kho({ giay_moi: MA }), () => xoa++), MA);
  assert.equal(xoa, 0);
  assert.equal(docGiayMoi(`${TRANG}#moi=${MA}`, khoChan(), () => {}), MA);
  assert.equal(docGiayMoi(TRANG, khoChan(), () => {}), null);
  assert.equal(docGiayMoi(TRANG, null, () => {}), null);
  assert.doesNotThrow(() => quenGiayMoi(khoChan()));
});

test('docNDJSON: cắt giữa byte chữ "ệ", hai dòng dính khối, dòng cuối không xuống dòng', async () => {
  const b = new TextEncoder().encode('{"buoc":"tim"}\n{"buoc":"soan"}\n{"loai":"tra-loi","noi_dung":"điện"}');
  const i = b.lastIndexOf(0xe1) + 1; // giữa ba byte của "ệ"
  const thay = [];
  const r = await docNDJSON(dong(b.slice(0, i), b.slice(i)), (x) => thay.push(x.buoc ?? x.loai));
  assert.deepEqual(r, { loai: 'tra-loi', noi_dung: 'điện' });
  assert.deepEqual(thay, ['tim', 'soan', 'tra-loi']);
});

test('docNDJSON: hết dòng sớm, dòng hỏng, đứt mạng hoặc không có thân thì là khong-lien-lac', async () => {
  const kll = { loai: 'khong-lien-lac' };
  assert.deepEqual(await docNDJSON(dong('{"buoc":"tim"}\n{"loai":"tra-'), () => {}), kll);
  assert.deepEqual(await docNDJSON(dong('rác\nnull\n'), () => {}), kll);
  assert.deepEqual(await docNDJSON(null, () => {}), kll);
  assert.deepEqual(await docNDJSON(new ReadableStream({ pull(c) { c.error(new Error('đứt')); } }), () => {}), kll);
});

test('layTurnstile: nạp kịch bản một lần, hỏng thì lần sau nạp lại, quá hạn thì ném', async () => {
  const goc = { document: globalThis.document, turnstile: globalThis.turnstile };
  const go = [];
  globalThis.document = { createElement: () => ({ style: {}, remove() {} }), body: { appendChild() {} } };
  try {
    let lan = 0;
    await assert.rejects(layTurnstile('k', 'hoi', { taiKichBan: async () => { lan++; throw new Error('chặn'); } }));
    await assert.rejects(layTurnstile('k', 'hoi', { taiKichBan: () => { lan++; return new Promise(() => {}); }, han: 20 }));
    const tai = async (src) => {
      lan++;
      assert.equal(src, 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit');
      globalThis.turnstile = { render: (o, c) => { go.push(c.action); queueMicrotask(() => c.callback(`ma-${c.action}`)); return 'w'; }, remove() {} };
    };
    assert.equal(await layTurnstile('k', 'hoi', { taiKichBan: tai }), 'ma-hoi');
    assert.equal(await layTurnstile('k', 'gop-y', { taiKichBan: tai }), 'ma-gop-y');
    assert.equal(lan, 3);
    assert.deepEqual(go, ['hoi', 'gop-y']);
    globalThis.turnstile = { render: (o, c) => { queueMicrotask(() => c['error-callback']()); return 'w'; }, remove() {} };
    await assert.rejects(layTurnstile('k', 'hoi', { taiKichBan: tai }));
  } finally {
    Object.assign(globalThis, goc);
  }
});

const tra = (than, status = 200) => async () => new Response(than, { status });

test('hoiAI: gửi đúng khuôn, báo bước thật', async () => {
  const gui = [];
  const buoc = [];
  const r = await hoiAI({
    diaChi: DC, sitekey: 'k', ma: MA, cau: 'Câu hỏi?', boQuaFaq: false, dongY: DY,
    khiBuoc: (b) => buoc.push(b),
    layTs: async (k, a) => `${k}-${a}`,
    goi: async (u, o) => { gui.push([u, o]); return new Response('{"buoc":"tim"}\n{"loai":"chao","noi_dung":"Chào"}\n'); },
  });
  assert.equal(r.loai, 'chao');
  assert.deepEqual(buoc, ['tim']);
  assert.equal(gui[0][0], `${DC}/hoi`);
  assert.equal(gui[0][1].method, 'POST');
  assert.deepEqual(JSON.parse(gui[0][1].body), { cau: 'Câu hỏi?', ma: MA, dong_y: DY, bo_qua_faq: false, ts: 'k-hoi' });
});

test('hoiAI, gopYAI: chưa đồng ý thì không nạp Turnstile, không gọi; mọi lỗi ra một loai, không ném', async () => {
  let cham = 0;
  const dem = async () => { cham++; return 'x'; };
  assert.deepEqual(await hoiAI({ diaChi: DC, sitekey: 'k', ma: MA, cau: 'c', dongY: null, layTs: dem, goi: dem }), { loai: 'can-dong-y' });
  assert.equal(cham, 0);
  const hoi = (them) => hoiAI({ diaChi: DC, sitekey: 'k', ma: MA, cau: 'c', dongY: DY, layTs: async () => 't', ...them });
  const nem = async () => { throw new Error('hỏng'); };
  assert.equal((await hoi({ layTs: nem, goi: dem })).loai, 'xac-minh-lai');
  assert.equal(cham, 0);
  assert.equal((await hoi({ goi: nem })).loai, 'khong-lien-lac');
  assert.equal((await hoi({ goi: tra('{"loai":"tra-loi"}', 403) })).loai, 'khong-lien-lac');

  const gy = (them) => gopYAI({ diaChi: DC, sitekey: 'k', ma: MA, than: { ma_cau: 'KV24-231226-0001', loai: 'huu-ich' }, layTs: async (k, a) => a, ...them });
  let than;
  assert.deepEqual(await gy({ goi: async (u, o) => { than = [u, JSON.parse(o.body)]; return new Response('{"ok":true}'); } }), { ok: true });
  assert.deepEqual(than, [`${DC}/gop-y`, { ma_cau: 'KV24-231226-0001', loai: 'huu-ich', ma: MA, ts: 'gop-y' }]);
  assert.equal((await gy({ goi: tra('{"loai":"giay-moi-sai"}') })).loai, 'giay-moi-sai');
  assert.equal((await gy({ goi: tra('{"loi":"x"}', 404) })).loai, 'khong-lien-lac');
  assert.equal((await gy({ goi: tra('không phải JSON') })).loai, 'khong-lien-lac');
  assert.equal((await gy({ goi: nem })).loai, 'khong-lien-lac');
  assert.equal((await gy({ layTs: nem })).loai, 'xac-minh-lai');
});

test('doiKetQua: tên văn bản kèm số hiệu khi tên chưa chứa; trường lạ thành rỗng', () => {
  const k = doiKetQua({
    noi_dung: 'N', luu_y: 'L', con_lai: 2,
    can_cu: [
      { so_hieu: '55/2024/QH15', ten: 'Luật PCCC', vi_tri: 'Điều 1', trich: 'T' },
      { so_hieu: '105/2025/NĐ-CP', ten: 'Nghị định 105/2025/NĐ-CP', vi_tri: 'Điều 2', trich: 'U' },
      { van_ban: 'QCVN 06', ma_van_ban: 'qcvn', vi_tri: 'V', trich: 'W' },
    ],
  });
  assert.equal(k.hoi, null);
  assert.equal(k.tra_loi, 'N');
  assert.equal(k.con_lai, 2);
  assert.deepEqual(k.can_cu.map((c) => c.van_ban), ['Luật PCCC (55/2024/QH15)', 'Nghị định 105/2025/NĐ-CP', 'QCVN 06']);
  assert.ok(k.can_cu.every((c) => c.ma_van_ban === ''));
  assert.deepEqual(doiKetQua({}), { hoi: null, tra_loi: '', luu_y: '', can_cu: [], tham_khao: [], con_lai: null });
});

test('CHU_LOAI đúng nguyên văn', () => {
  assert.equal(CHU_LOAI['giay-moi-sai'], 'Mã mời không còn dùng được. Liên hệ người đã gửi mã.');
  assert.equal(CHU_LOAI['khong-lien-lac'], 'Chưa liên lạc được với trợ lý. Câu hỏi vẫn còn trong ô, anh/chị thử lại sau ít phút.');
  assert.deepEqual(Object.keys(CHU_LOAI).sort(), ['giay-moi-sai', 'het-luot', 'khong-lien-lac', 'ngoai-gio', 'qua-nhanh', 'tam-ngung', 'xac-minh-lai']);
});

test('kho công khai: không có địa chỉ máy thật, địa chỉ Worker thật, liên kết mời thật', () => {
  const goc = fileURLToPath(new URL('..', import.meta.url));
  const ds = execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { cwd: goc, encoding: 'utf8' })
    .split('\n').filter((f) => /\.(js|mjs|json|html|md|py|yml|yaml|css)$/.test(f));
  assert.ok(ds.includes('thu/js/goi-ai.js'));
  for (const f of ds) assert.doesNotMatch(readFileSync(`${goc}/${f}`, 'utf8'), /[a-z0-9-]\.ts\.net\b|[a-z0-9-]\.workers\.dev\b|#moi=[A-Z2-7]{24}/, f);
});
