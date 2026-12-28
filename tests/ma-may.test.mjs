import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { maMay, donMaMay } from '../thu/js/ma-may.js';
import { quenGiayMoi } from '../thu/js/goi-ai.js';
import { homNayVN } from '../thu/js/hieu-luc.js';

const KHUON = /^[0-9a-f]{32}$/;
const MAU = '0f'.repeat(16);
const N1 = '2026-12-28';
const N2 = '2026-12-29';
const kho = (dau = {}) => {
  const m = new Map(Object.entries(dau));
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k), m };
};
const nem = () => { throw new Error('bị chặn'); };
const khoChan = { getItem: nem, setItem: nem, removeItem: nem };

test('maMay: trong ngày dùng lại một mã, quên giấy mời vẫn giữ; sang ngày thì mã mới', () => {
  const luu = kho({ giay_moi: 'x' });
  const may = maMay(luu, N1);
  assert.match(may, KHUON);
  assert.equal(luu.m.get('ma_may'), `${N1} ${may}`);
  quenGiayMoi(luu);
  assert.equal(maMay(luu, N1), may);
  const sau = maMay(luu, N2);
  assert.match(sau, KHUON);
  assert.notEqual(sau, may);
  assert.equal(luu.m.get('ma_may'), `${N2} ${sau}`);
  assert.equal(maMay(kho({ ma_may: `${N1} ${MAU}` }), N1), MAU, 'mã lưu từ lần mở trước trong ngày');
});

test('maMay: ngày đổi lúc 0 giờ Việt Nam', () => {
  assert.equal(homNayVN(Date.parse('2026-12-28T16:59:59Z')), N1);
  assert.equal(homNayVN(Date.parse('2026-12-28T17:00:00Z')), N2);
  const luu = kho();
  maMay(luu);
  assert.equal(luu.m.get('ma_may').slice(0, 10), homNayVN());
});

test('maMay: trình duyệt chặn lưu thì giữ một mã trong ngày của lần mở trang, không ném', () => {
  const may = maMay(khoChan, N1);
  assert.match(may, KHUON);
  assert.equal(maMay(khoChan, N1), may);
  assert.equal(maMay(null, N1), may);
  assert.notEqual(maMay(khoChan, N2), may);
});

test('mã đã lưu khác ngày hoặc hỏng khuôn: maMay thay, donMaMay xoá; mã hôm nay thì giữ', () => {
  for (const x of ['', 'sai', MAU, `${N1} ${MAU}`, `${N2} ${MAU.toUpperCase()}`, `${N2} ${MAU}0`]) {
    const luu = kho({ ma_may: x });
    donMaMay(luu, N2);
    assert.equal(luu.m.has('ma_may'), false, x);
    const hong = kho({ ma_may: x });
    const may = maMay(hong, N2);
    assert.match(may, KHUON);
    assert.notEqual(may, MAU);
    assert.equal(hong.m.get('ma_may'), `${N2} ${may}`);
  }
  const luu = kho({ ma_may: `${N2} ${MAU}` });
  donMaMay(luu, N2);
  assert.equal(luu.m.get('ma_may'), `${N2} ${MAU}`);
  assert.doesNotThrow(() => { donMaMay(khoChan, N2); donMaMay(null, N2); });
});

test('trang.js mới chạy được với goi-ai.js cũ còn trong bộ nhớ đệm: chỉ lấy những tên bản cũ đã có', () => {
  const js = readFileSync(new URL('../thu/js/trang.js', import.meta.url), 'utf8');
  const ten = js.match(/import \{([^}]+)\} from '\.\/goi-ai\.js'/)[1].split(',').map((x) => x.trim());
  const banCu = ['docGiayMoi', 'luuGiayMoi', 'quenGiayMoi', 'hoiAI', 'gopYAI', 'doiKetQua', 'dongHieuLuc', 'canhBaoCanCu', 'CHU_LOAI'];
  assert.deepEqual(ten.filter((x) => !banCu.includes(x)), []);
});
