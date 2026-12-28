import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, copyFileSync, mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { docTrangThai } from '../thu/js/loi.js';
import * as goiAI from '../thu/js/goi-ai.js';
import { docGiayMoi, quenGiayMoi, docNDJSON, layTurnstile, hoiAI, gopYAI, doiKetQua, CHU_LOAI } from '../thu/js/goi-ai.js';

const MA = 'ABCDEFGH'.repeat(3); // mã mẫu 24 ký tự
const TRANG = 'https://trang.example/thu/';
const DC = 'https://phuc-vu.example';
const MAY = '0123456789abcdef'.repeat(2);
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
  assert.equal(docGiayMoi(`${TRANG}#moi=${MA.slice(1)}`, kho({ giay_moi: MA }), () => {}), MA, 'liên kết bị cắt đuôi: dùng mã đúng đã lưu');
  assert.equal(docGiayMoi(TRANG, kho({ giay_moi: 'sai' }), () => {}), null);
  let xoa = 0;
  assert.equal(docGiayMoi(`${TRANG}#tin-pccc`, kho({ giay_moi: MA }), () => xoa++), MA);
  assert.equal(xoa, 0);
  assert.equal(docGiayMoi(`${TRANG}#moi=${MA}`, khoChan(), () => {}), MA);
  assert.equal(docGiayMoi(TRANG, khoChan(), () => {}), null);
  assert.equal(docGiayMoi(TRANG, null, () => {}), null);
  assert.doesNotThrow(() => quenGiayMoi(khoChan()));
});

test('maMay: 32 ký tự hex, lưu rồi dùng lại; hỏng khuôn thì thay; quên giấy mời vẫn giữ mã', async () => {
  const KHUON = /^[0-9a-f]{32}$/;
  const luu = kho({ giay_moi: MA });
  const may = goiAI.maMay(luu);
  assert.match(may, KHUON);
  assert.equal(luu.m.get('ma_may'), may);
  quenGiayMoi(luu);
  assert.equal(goiAI.maMay(luu), may);
  const daCo = '0f'.repeat(16);
  assert.equal(goiAI.maMay(kho({ ma_may: daCo })), daCo, 'mã đã lưu từ lần trước');
  for (const x of ['', 'sai', daCo.toUpperCase(), daCo.slice(1), `${daCo}0`]) {
    const hong = kho({ ma_may: x });
    const moi = goiAI.maMay(hong);
    assert.match(moi, KHUON, x);
    assert.equal(hong.m.get('ma_may'), moi);
  }
  const lanMoKhac = await import('../thu/js/goi-ai.js?lan-mo-khac');
  assert.notEqual(lanMoKhac.maMay(kho()), may, 'máy khác thì mã khác');
});

test('maMay: trình duyệt chặn lưu thì giữ một mã trong lần mở trang, không ném', () => {
  const may = goiAI.maMay(khoChan());
  assert.match(may, /^[0-9a-f]{32}$/);
  assert.equal(goiAI.maMay(khoChan()), may);
  assert.equal(goiAI.maMay(null), may);
  assert.equal(goiAI.maMay({ ...kho(), setItem: khoChan().setItem }), may, 'đọc được mà không ghi được');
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
    diaChi: DC, sitekey: 'k', ma: MA, may: MAY, cau: 'Câu hỏi?', boQuaFaq: false, dongY: DY,
    khiBuoc: (b) => buoc.push(b),
    layTs: async (k, a) => `${k}-${a}`,
    goi: async (u, o) => { gui.push([u, o]); return new Response('{"buoc":"tim"}\n{"loai":"chao","noi_dung":"Chào"}\n'); },
  });
  assert.equal(r.loai, 'chao');
  assert.deepEqual(buoc, ['tim']);
  assert.equal(gui[0][0], `${DC}/hoi`);
  assert.equal(gui[0][1].method, 'POST');
  assert.deepEqual(JSON.parse(gui[0][1].body), { cau: 'Câu hỏi?', ma: MA, may: MAY, dong_y: DY, bo_qua_faq: false, ts: 'k-hoi' });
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

  const gy = (them) => gopYAI({ diaChi: DC, sitekey: 'k', ma: MA, may: MAY, than: { ma_cau: 'KV24-231226-0001', loai: 'huu-ich' }, layTs: async (k, a) => a, ...them });
  let than;
  assert.deepEqual(await gy({ goi: async (u, o) => { than = [u, JSON.parse(o.body)]; return new Response('{"ok":true}'); } }), { ok: true });
  assert.deepEqual(than, [`${DC}/gop-y`, { ma_cau: 'KV24-231226-0001', loai: 'huu-ich', ma: MA, may: MAY, ts: 'gop-y' }]);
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
  assert.deepEqual(k.can_cu.map((c) => c.ma_van_ban), ['55/2024/QH15', '105/2025/NĐ-CP', 'QCVN 06'], 'mã là số hiệu, không có thì tên văn bản');
  assert.deepEqual(doiKetQua({}), { hoi: null, tra_loi: '', luu_y: '', can_cu: [], tham_khao: [], con_lai: null, ngay_kho: '' });
});

test('doiKetQua: giữ nhãn hiệu lực, điều kiện áp dụng của căn cứ và ngày kho; sai kiểu thì bỏ', () => {
  const k = doiKetQua({
    ngay_kho: '2026-12-16',
    can_cu: [{ ten: 'A', nhan: ['khoản 1 được sửa', '', 5, null], dieu_kien: 'Chỉ ở TP.HCM' }, { ten: 'B', nhan: 'chuỗi', dieu_kien: 7 }],
  });
  assert.equal(k.ngay_kho, '2026-12-16');
  assert.deepEqual(k.can_cu.map((c) => [c.nhan, c.dieu_kien]), [[['khoản 1 được sửa'], 'Chỉ ở TP.HCM'], [[], '']]);
});

// Máy chủ giả im lặng: chỉ nhả ra khi trang huỷ, như fetch thật
const treoDau = (u, o) => new Promise((_, hong) => o.signal?.addEventListener('abort', () => hong(o.signal.reason)));
const treoThan = (...dau) => async (u, o) => new Response(new ReadableStream({
  start(c) {
    for (const k of dau) c.enqueue(new TextEncoder().encode(k));
    o.signal?.addEventListener('abort', () => c.error(o.signal.reason));
  },
}));

test('hạn chờ mặc định: header 20 giây, im lặng 45 giây, góp ý 20 giây', () => {
  assert.deepEqual(goiAI.HAN, { dau: 20000, im: 45000, gopY: 20000 });
});

test('hoiAI: không có header, hoặc im lặng quá hạn giữa hai dòng, thì huỷ và ra khong-lien-lac', { timeout: 5000 }, async () => {
  const hoi = (goi, han) => hoiAI({ diaChi: DC, sitekey: 'k', ma: MA, cau: 'c', dongY: DY, layTs: async () => 't', goi, han });
  assert.deepEqual(await hoi(treoDau, { dau: 30, im: 9000 }), { loai: 'khong-lien-lac' });
  assert.deepEqual(await hoi(treoThan('{"buoc":"tim"}\n'), { dau: 9000, im: 30 }), { loai: 'khong-lien-lac' });
});

test('hoiAI: máy còn gửi dòng nhịp thì chờ tiếp, dù tổng thời gian dài hơn cả hai hạn', { timeout: 5000 }, async () => {
  const goi = async (u, o) => new Response(new ReadableStream({
    async start(c) {
      o.signal?.addEventListener('abort', () => c.error(o.signal.reason));
      const gui = (s) => c.enqueue(new TextEncoder().encode(s));
      try {
        for (let i = 0; i < 6; i++) { gui('{"buoc":"soan"}\n'); await new Promise((r) => setTimeout(r, 100)); }
        gui('{"loai":"chao","noi_dung":"Chào"}\n');
        c.close();
      } catch { /* đã bị huỷ */ }
    },
  }));
  const r = await hoiAI({ diaChi: DC, sitekey: 'k', ma: MA, cau: 'c', dongY: DY, layTs: async () => 't', goi, han: { dau: 300, im: 400 } });
  assert.equal(r.loai, 'chao');
});

test('gopYAI: máy không trả lời, hoặc trả nửa chừng rồi im, thì quá hạn ra khong-lien-lac', { timeout: 5000 }, async () => {
  for (const goi of [treoDau, treoThan('{"ok":')]) {
    const r = await gopYAI({ diaChi: DC, sitekey: 'k', ma: MA, than: {}, layTs: async () => 't', goi, han: { gopY: 30 } });
    assert.deepEqual(r, { loai: 'khong-lien-lac' });
  }
});

test('CHU_LOAI đúng nguyên văn', () => {
  assert.equal(CHU_LOAI['giay-moi-sai'], 'Mã mời không còn dùng được. Liên hệ người đã gửi mã.');
  assert.equal(CHU_LOAI['khong-lien-lac'], 'Chưa liên lạc được với trợ lý. Câu hỏi vẫn còn trong ô, anh/chị thử lại sau ít phút.');
  assert.deepEqual(Object.keys(CHU_LOAI).sort(), ['giay-moi-sai', 'het-luot', 'khong-lien-lac', 'ngoai-gio', 'qua-nhanh', 'tam-ngung', 'xac-minh-lai']);
});

// Địa chỉ Worker đang khai ở trang-thai.json là công khai (nằm trong CSP), nhưng chỉ được có ở hai tệp lệnh bật ghi vào.
const TEP_DIA_CHI = ['trang-thai.json', 'thu/index.html'];
/** Chuỗi cấm đầu tiên trong một tệp của kho; không có thì null. */
function chuoiCam(tep, chu, trangThai) {
  const khai = docTrangThai(trangThai).diaChiAI;
  if (khai?.endsWith('.workers.dev') && TEP_DIA_CHI.includes(tep)) {
    chu = chu.replace(new RegExp(`${khai.replaceAll('.', '\\.')}(?![\\w.:/-])`, 'g'), '');
  }
  return chu.match(/[a-z0-9-]\.ts\.net\b|[a-z0-9-]\.workers\.dev\b|#moi=[A-Z2-7]{24}/)?.[0] ?? null;
}

test('kho công khai: không có địa chỉ máy thật, địa chỉ Worker thật, liên kết mời thật', () => {
  const goc = fileURLToPath(new URL('..', import.meta.url));
  const ds = execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { cwd: goc, encoding: 'utf8' })
    .split('\n').filter((f) => /\.(js|mjs|json|html|md|py|yml|yaml|css)$/.test(f));
  assert.ok(ds.includes('thu/js/goi-ai.js'));
  const tt = JSON.parse(readFileSync(`${goc}/trang-thai.json`, 'utf8'));
  for (const f of ds) assert.equal(chuoiCam(f, readFileSync(`${goc}/${f}`, 'utf8'), tt), null, f);
});

test('kho công khai: bật bằng địa chỉ workers.dev thì chỉ đúng địa chỉ đó, đúng hai tệp đó được qua', () => {
  const that = fileURLToPath(new URL('..', import.meta.url));
  const goc = mkdtempSync(join(tmpdir(), 'bat-ai-'));
  const wd = (ten) => `https://${ten}.workers` + '.dev'; // ghép chuỗi để tệp này không tự vướng luật cấm
  try {
    mkdirSync(join(goc, 'thu'));
    for (const f of TEP_DIA_CHI) copyFileSync(join(that, f), join(goc, f));
    execFileSync(process.execPath, [join(that, 'tools', 'bat-ai.mjs'), '--dia-chi', wd('mau.vi-du'), '--khoa', 'khoa-mau', '--goc', goc]);
    const doc = (f) => readFileSync(join(goc, f), 'utf8');
    const tt = JSON.parse(doc('trang-thai.json'));
    for (const f of TEP_DIA_CHI) {
      assert.ok(doc(f).includes(wd('mau.vi-du')), f);
      assert.equal(chuoiCam(f, doc(f), tt), null, f);
      assert.ok(chuoiCam(f, doc(f), { dia_chi_ai: null }), `${f}: chưa khai thì vẫn đỏ`);
      for (const la of [wd('khac.vi-du'), wd('x.mau.vi-du'), `${wd('mau.vi-du')}/hoi`, `${wd('mau.vi-du')}.example`, 'https://may.ts' + '.net', '#moi=' + MA]) {
        assert.ok(chuoiCam(f, `${doc(f)} ${la}`, tt), `${f}: ${la}`);
      }
    }
    for (const f of ['thu/js/goi-ai.js', 'index.html', 'thu/GHI-CHU-CAP-NHAT.md']) assert.ok(chuoiCam(f, wd('mau.vi-du'), tt), f);
    const funnel = 'https://may.ts' + '.net';
    assert.ok(chuoiCam('trang-thai.json', funnel, { dia_chi_ai: funnel }), 'địa chỉ máy: khai cũng không được qua');
  } finally { rmSync(goc, { recursive: true, force: true }); }
});
