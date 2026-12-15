// Mục "Văn bản pháp luật": đọc du-lieu/van-ban.json (tools/xuat_van_ban.py xuất từ bảng phân loại),
// nhóm theo loại, nhãn sắp có hiệu lực + nhãn sửa đổi. Chèn chữ bằng textContent, không chèn HTML.

export const THU_TU_LOAI = ['Luật', 'Nghị định', 'Thông tư', 'QCVN-TCVN', 'Quyết định', 'Văn bản hợp nhất'];
const TRANG_THAI = ['CON-HIEU-LUC', 'SAP-CO-HIEU-LUC'];
const TRUONG = ['so_hieu', 'loai', 'co_quan', 'ngay_ban_hanh', 'ngay_hieu_luc', 'mo_ta', 'trang_thai', 'nhan_canh_bao', 'linh_vuc'];
const chuoi = (x) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim() : '');

/** Đọc và lọc van-ban.json; sai khuôn thì danh sách rỗng. */
export function docVanBan(d) {
  const kq = { capNhat: chuoi(d?.cap_nhat), vanBan: [] };
  if (!Array.isArray(d?.van_ban)) return kq;
  for (const x of d.van_ban.slice(0, 500)) {
    if (!x || typeof x !== 'object') continue;
    const v = Object.fromEntries(TRUONG.map((k) => [k, chuoi(x[k])]));
    if (!v.so_hieu || !v.loai || !TRANG_THAI.includes(v.trang_thai)) continue;
    kq.vanBan.push(v);
  }
  return kq;
}

/** Nhóm theo loại: thứ tự THU_TU_LOAI, loại lạ xếp sau; trong nhóm giữ thứ tự tệp (đã sắp khi xuất). */
export function nhomVanBan(ds) {
  const m = new Map();
  for (const v of ds) {
    if (!m.has(v.loai)) m.set(v.loai, []);
    m.get(v.loai).push(v);
  }
  const hang = (l) => { const i = THU_TU_LOAI.indexOf(l); return i < 0 ? THU_TU_LOAI.length : i; };
  return [...m.keys()].sort((a, b) => hang(a) - hang(b)).map((loai) => ({ loai, ds: m.get(loai) }));
}

function tao(the, lop, chu) {
  const e = document.createElement(the);
  if (lop) e.className = lop;
  if (chu) e.textContent = chu;
  return e;
}

// QCVN-TCVN: số hiệu đã có chữ "QCVN"/"TCVN"; loại khác ghép tên loại: "Luật 55/2024/QH15"
const tenVanBan = (v) => (v.loai === 'QCVN-TCVN' ? v.so_hieu : `${v.loai} ${v.so_hieu}`);

function theVanBan(v) {
  const li = tao('li', 'vb');
  li.appendChild(tao('p', 'vb-so', tenVanBan(v)));
  if (v.trang_thai === 'SAP-CO-HIEU-LUC') {
    li.appendChild(tao('p', 'vb-sap', v.ngay_hieu_luc ? `Sắp có hiệu lực từ ${v.ngay_hieu_luc}` : 'Sắp có hiệu lực'));
  }
  if (v.linh_vuc && v.linh_vuc !== 'PCCC') li.appendChild(tao('p', 'vb-lv', v.linh_vuc));
  if (v.mo_ta) li.appendChild(tao('p', 'vb-mt', v.mo_ta));
  const meta = [v.co_quan, v.ngay_ban_hanh && `Ban hành ${v.ngay_ban_hanh}`,
    v.ngay_hieu_luc && v.trang_thai === 'CON-HIEU-LUC' && `hiệu lực từ ${v.ngay_hieu_luc}`].filter(Boolean);
  if (meta.length) li.appendChild(tao('p', 'vb-meta', meta.join(' · ')));
  if (v.nhan_canh_bao) li.appendChild(tao('p', 'vb-sua', v.nhan_canh_bao));
  return li;
}

/** Vẽ các nhóm vào khung: mỗi nhóm một section, tiêu đề "Loại (số văn bản)". */
export function veVanBan(khung, ds) {
  khung.replaceChildren();
  for (const n of nhomVanBan(ds)) {
    const s = tao('section', 'vb-g');
    s.appendChild(tao('h3', 'vb-gt', `${n.loai} (${n.ds.length})`));
    const ul = tao('ul', 'vb-ds');
    n.ds.forEach((v) => ul.appendChild(theVanBan(v)));
    s.appendChild(ul);
    khung.appendChild(s);
  }
}
