"""Xuất danh sách văn bản pháp luật cho mục "Văn bản pháp luật" của trang thử (thu/du-lieu/van-ban.json).

Chạy: python tools/xuat_van_ban.py <bảng phân loại .csv> [--ra thu/du-lieu/van-ban.json]
      (đường dẫn bảng phân loại truyền bằng tham số; kho công khai không ghi đường dẫn máy)

- Chỉ xuất dòng trang_thai ∈ {CON-HIEU-LUC, SAP-CO-HIEU-LUC}, dung_cho_tro_ly = trich-dan, loại là văn bản
  QPPL hoặc QCVN-TCVN (Luật, Nghị định, Thông tư, QCVN-TCVN, Quyết định, Nghị quyết, Văn bản hợp nhất); bỏ tài liệu,
  công văn, nội bộ, dự thảo, tham khảo. Dòng còn/sắp hiệu lực + trích dẫn mà loại lạ: in cảnh báo, không bỏ âm thầm.
- Gộp các tệp cùng một văn bản (cột trung_voi ghi tên tệp trùng, hoặc cùng loại + cùng số hiệu gốc trước phần
  ngoặc cuối) thành một mục; mục giữ dòng có mô tả đầy đủ (không phải "Bản PDF…"), trường trống lấy từ dòng
  trùng; dòng "(phụ lục mẫu)" thành ghi chú "kèm phụ lục mẫu" trong mô tả.
- Bỏ ghi chú về tệp trong kho nội bộ ("tên tệp ghi CŨ", "tệp kèm công văn…", "tệp chỉ gồm…", "bản chưa điền số").
- Chỉ xuất: so_hieu, loai, co_quan, ngay_ban_hanh, ngay_hieu_luc, mo_ta, trang_thai, nhan_canh_bao,
  linh_vuc ("PCCC" hoặc "Lĩnh vực khác"). KHÔNG xuất đường dẫn tệp, tên thư mục, ghi chú, nguồn nội bộ;
  bỏ cả tham chiếu "dòng N" của bảng phân loại.
- cap_nhat = thời điểm xuất (ISO, +07:00). Không còn văn bản nào: không ghi tệp, thoát mã khác 0.
- HL-THEO-NGAY (TL2): thêm ma_van_ban, ngay_hieu_luc_iso, ngay_het_hieu_luc_iso và sua_doi [{boi, tu_ngay}]
  (dựng từ sua_doi_boi_iso, gộp mọi dòng cùng văn bản, bỏ trùng, xếp theo ngày). Khoá rỗng không ghi. Khuôn sai
  thì không ghi tệp. KHÔNG tính trạng thái theo ngày ở đây: trang tự tính khi nạp (thu/js/hieu-luc.js).
"""
from __future__ import annotations

import argparse
import csv
import json
import ntpath
import re
import sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

VN = timezone(timedelta(hours=7))
KHO = Path(__file__).resolve().parents[1]
RA_MAC_DINH = KHO / "thu" / "du-lieu" / "van-ban.json"

TRANG_THAI = {"CON-HIEU-LUC", "SAP-CO-HIEU-LUC"}
LOAI = ["Luật", "Nghị định", "Thông tư", "QCVN-TCVN", "Quyết định", "Nghị quyết", "Văn bản hợp nhất"]
# Board 16/12: nghị quyết HĐND chỉ lên trang khi kho có tệp văn bản (NQ 23/2017 TP.HCM không tệp: trợ lý vẫn dùng, trang không hiện)
CAN_TEP = {"Nghị quyết"}
TRUONG = ["so_hieu", "loai", "co_quan", "ngay_ban_hanh", "ngay_hieu_luc", "mo_ta", "trang_thai", "nhan_canh_bao"]
TRUONG_NGAY = ["ma_van_ban", "ngay_hieu_luc_iso", "ngay_het_hieu_luc_iso"]  # V9; rỗng thì không ghi khoá
MA = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")
THU_MUC_LOAI_BO = re.compile(r"noi bo|du thao|tham khao", re.I)
MO_TA_BAN_SAO = re.compile(r"^Bản\b")  # "Bản PDF", "Bản .doc", "Bản PDF quét của…": mô tả tệp, không phải văn bản

_SO = r"\d+(?:\s*[-–]\s*\d+)?"  # "23" hoặc khoảng "255-256"
_DONG = r"(?:xem |ở )?dòng " + _SO + r"(?:, " + _SO + r")*"
_BO_DONG = [
    re.compile(r"\s*\(" + _DONG + r"\)"),             # "(dòng 23, 92)", "(xem dòng 60)"
    re.compile(r";\s*(?:[^;()]*?\s)?" + _DONG + r"(?=\))"),  # "(TT 09/2023; dòng 39, 40)", "(…; QCVN 10 ở dòng 38, 41)"
    re.compile(r",\s*" + _DONG + r"(?=\))"),           # "(21/08/2026, dòng 231)"
    re.compile(r"\s+" + _DONG + r"(?=[\s.,;:)]|$)"),   # "bản chưa điền số ở dòng 101 chỉ tham khảo"
]


# Ghi chú về tệp trong kho nội bộ: người dân không thấy tệp, bỏ đi (phản biện DLCN-v4, V3)
_BO_TEP = [
    re.compile(r"tên tệp ghi CŨ nhưng\s*"),                 # "(tên tệp ghi CŨ nhưng VẪN CÒN HIỆU LỰC …)"
    re.compile(r"\s*\(tệp [^()]*\)"),                       # "(tệp chỉ gồm phần Thông tư)"
    re.compile(r"\s*[;,]\s*tệp [^;()]*"),                   # "; tệp kèm công văn …", "; tệp này chỉ gồm …"
    re.compile(r"\s*[;,]\s*bản chưa điền số[^;()]*"),       # "; bản chưa điền số chỉ tham khảo"
    re.compile(r"\s*[;,]\s*chưa có tệp(?:\s*\([^()]*\))?[^;().]*"),  # "; chưa có tệp (chỉ dẫn mốc chuyển)"
]


# câu dặn nội bộ (cho trợ lý, về cây thư mục) không hiện cho người dân
_BO_DAN = [
    re.compile(r":\s*trợ lý\b[^;]*?(?=;|$)"),
    re.compile(r";?\s*bản gốc trong cây[^;]*?(?=;|$)"),
]


def bo_dong_noi_bo(s: str) -> str:
    for r in _BO_DONG + _BO_TEP + _BO_DAN:
        s = r.sub("", s)
    return re.sub(r"\s+", " ", s).strip()


def so_hieu_goc(s: str) -> str:
    """'118/2021/NĐ-CP (phụ lục mẫu)' -> '118/2021/NĐ-CP'."""
    return re.sub(r"\s*\([^()]*\)\s*$", "", s or "").strip()


def _sach(s) -> str:
    s = re.sub(r"\s+", " ", s or "").strip()
    # nháy thẳng -> nháy cong: JSON không có dấu gạch chéo thoát, chữ hiển thị đẹp hơn
    return re.sub(r'"([^"]*)"', r"“\1”", s).replace('"', "”")


def _nhan(d: dict) -> bool:
    return (d.get("trang_thai") in TRANG_THAI and d.get("dung_cho_tro_ly") == "trich-dan"
            and d.get("loai") in LOAI and not THU_MUC_LOAI_BO.search(d.get("thu_muc_de_xuat") or "")
            and not (d.get("loai") in CAN_TEP and not (d.get("duong_dan_tuong_doi") or "").strip()))


def _gop(ds: list[dict]) -> list[list[dict]]:
    """Nhóm các dòng cùng văn bản theo trung_voi (tên tệp trùng), nối bắc cầu."""
    cha = list(range(len(ds)))

    def goc(i):
        while cha[i] != i:
            cha[i] = cha[cha[i]]
            i = cha[i]
        return i

    theo_ten = {ntpath.basename(d.get("duong_dan_tuong_doi") or "").strip(): i for i, d in enumerate(ds)}
    for i, d in enumerate(ds):
        for ten in (d.get("trung_voi") or "").split(";"):
            j = theo_ten.get(ntpath.basename(ten.strip()))
            if ten.strip() and j is not None:
                cha[goc(i)] = goc(j)
    # cùng loại + cùng số hiệu gốc (bỏ phần ngoặc cuối) là một văn bản, vd NĐ 118/2021 và phụ lục mẫu của nó
    theo_so: dict[tuple, int] = {}
    for i, d in enumerate(ds):
        khoa = (d.get("loai"), so_hieu_goc(_sach(d.get("so_hieu"))))
        if khoa[1]:
            cha[goc(i)] = goc(theo_so.setdefault(khoa, i))
    # cùng ma_van_ban là một văn bản (khoá ổn định của HL-THEO-NGAY, phản biện v10 V7)
    theo_ma: dict[str, int] = {}
    for i, d in enumerate(ds):
        ma = (d.get("ma_van_ban") or "").strip()
        if ma:
            cha[goc(i)] = goc(theo_ma.setdefault(ma, i))
    nhom: dict[int, list[dict]] = {}
    for i, d in enumerate(ds):
        nhom.setdefault(goc(i), []).append(d)
    return list(nhom.values())


def _so_stt(d):
    try:
        return int(d.get("stt") or 0)
    except ValueError:
        return 0


def _mot_muc(nhom: list[dict]) -> dict:
    xep = sorted(nhom, key=_so_stt)
    chinh = next((d for d in xep if not MO_TA_BAN_SAO.match(_sach(d.get("mo_ta")))), xep[0])
    muc = {}
    for k in TRUONG:
        v = _sach(chinh.get(k))
        if not v:
            v = next((_sach(d.get(k)) for d in xep if _sach(d.get(k))), "")
        muc[k] = v
    muc["mo_ta"] = bo_dong_noi_bo(muc["mo_ta"])
    muc["nhan_canh_bao"] = bo_dong_noi_bo(muc["nhan_canh_bao"])
    # dòng phụ lục mẫu gộp vào văn bản chính: ghi chú trong mô tả thay vì một mục riêng
    if any(d is not chinh and re.search(r"\(phụ lục[^()]*\)\s*$", _sach(d.get("so_hieu"))) for d in nhom) \
            and "phụ lục" not in muc["mo_ta"]:
        muc["mo_ta"] = f"{muc['mo_ta']}; kèm phụ lục mẫu" if muc["mo_ta"] else "Kèm phụ lục mẫu"
    khac = any("linh vuc khac" in (d.get("thu_muc_de_xuat") or "").lower() for d in nhom)
    muc["linh_vuc"] = "Lĩnh vực khác" if khac else "PCCC"
    for k in TRUONG_NGAY:
        v = next(((d.get(k) or "").strip() for d in [chinh] + xep if (d.get(k) or "").strip()), "")
        if v:
            muc[k] = v
    sua = {}
    for d in xep:
        for boi, ngay in _doc_sua_doi(d.get("sua_doi_boi_iso")):
            sua.setdefault((ngay, boi), None)
    if sua:
        muc["sua_doi"] = [{"boi": boi, "tu_ngay": ngay} for ngay, boi in sorted(sua)]
    return muc


def _doc_ngay_iso(s: str) -> date:
    """'YYYY-MM-DD' và là ngày có thật; sai thì ValueError."""
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", s):
        raise ValueError(f"ngày sai khuôn YYYY-MM-DD: {s!r}")
    return date.fromisoformat(s)


def _doc_sua_doi(s: str | None) -> list[tuple[str, str]]:
    """'mô tả@YYYY-MM-DD; …' -> [(mô tả đã bỏ tham chiếu nội bộ, ngày)]. Chép từ hieu_luc.doc_sua_doi (kho riêng tư):
    kho công khai không import kho riêng tư. Tách ngày theo @ cuối cùng."""
    if not s or not s.strip():
        return []
    kq = []
    for muc in s.split(";"):
        if "@" not in muc:
            raise ValueError(f"mục sửa đổi thiếu @: {muc.strip()!r}")
        mo_ta, ngay = muc.rsplit("@", 1)
        boi = _sach(bo_dong_noi_bo(mo_ta))
        if not boi:
            raise ValueError(f"mục sửa đổi thiếu mô tả: {muc.strip()!r}")
        kq.append((boi, _doc_ngay_iso(ngay.strip()).isoformat()))
    return kq


def _kiem_khuon(d: dict) -> None:
    """Khuôn trường HL của một dòng sắp xuất; sai thì ValueError kèm stt."""
    try:
        ma = (d.get("ma_van_ban") or "").strip()
        if ma and not MA.fullmatch(ma):
            raise ValueError(f"ma_van_ban sai khuôn: {ma!r}")
        hl, het = ((d.get(k) or "").strip() for k in ("ngay_hieu_luc_iso", "ngay_het_hieu_luc_iso"))
        n_hl = _doc_ngay_iso(hl) if hl else None
        n_het = _doc_ngay_iso(het) if het else None
        if n_hl and n_het and n_het < n_hl:
            raise ValueError(f"ngày hết {het} trước ngày hiệu lực {hl}")
        _doc_sua_doi(d.get("sua_doi_boi_iso"))
    except ValueError as e:
        raise ValueError(f"stt {d.get('stt')}: {e}") from None


def _ngay_so(s: str) -> tuple:
    m = re.fullmatch(r"(\d{2})/(\d{2})/(\d{4})", s)
    if m:
        return (int(m[3]), int(m[2]), int(m[1]))
    m = re.fullmatch(r"(\d{4})", s)
    return (int(m[1]), 0, 0) if m else (0, 0, 0)


def xuat(duong_csv, bay_gio: datetime | None = None) -> dict:
    with open(duong_csv, encoding="utf-8-sig", newline="") as f:
        tat_ca = list(csv.DictReader(f))
    ds = [d for d in tat_ca if _nhan(d)]
    for d in ds:
        _kiem_khuon(d)
    # còn/sắp hiệu lực + trích dẫn mà loại lạ: không bỏ âm thầm, in cảnh báo để sửa LOAI hoặc bảng phân loại
    la = [d for d in tat_ca if d.get("trang_thai") in TRANG_THAI and d.get("dung_cho_tro_ly") == "trich-dan"
          and d.get("loai") not in LOAI and not THU_MUC_LOAI_BO.search(d.get("thu_muc_de_xuat") or "")]
    if la:
        print(f"CẢNH BÁO: bỏ {len(la)} dòng còn/sắp hiệu lực + trích dẫn vì loại không có trong LOAI: "
              + "; ".join(f"{d.get('so_hieu')} [{d.get('loai')}]" for d in la), file=sys.stderr)
    muc = [_mot_muc(n) for n in _gop(ds)]
    # theo loại, rồi ngày ban hành mới trước; cùng ngày giữ thứ tự bảng
    muc.sort(key=lambda m: (LOAI.index(m["loai"]), tuple(-x for x in _ngay_so(m["ngay_ban_hanh"]))))
    bay_gio = (bay_gio or datetime.now(VN)).astimezone(VN).replace(microsecond=0)
    return {"cap_nhat": bay_gio.isoformat(), "van_ban": muc}


def main(argv=None) -> int:
    p = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    p.add_argument("csv", help="bảng phân loại văn bản (.csv)")
    p.add_argument("--ra", default=str(RA_MAC_DINH), help="tệp JSON ghi ra")
    a = p.parse_args(argv)
    try:
        d = xuat(a.csv)
    except ValueError as e:
        print(f"LỖI bảng phân loại, không ghi tệp: {e}", file=sys.stderr)
        return 1
    if not d["van_ban"]:
        print("Không có văn bản nào đạt điều kiện; giữ nguyên tệp cũ.", file=sys.stderr)
        return 1
    ra = Path(a.ra)
    ra.parent.mkdir(parents=True, exist_ok=True)
    ra.write_text(json.dumps(d, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"Đã xuất {len(d['van_ban'])} văn bản -> {ra.name}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
