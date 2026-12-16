"""Test tools/xuat_van_ban.py — CSV phân loại mẫu tạo trong thư mục tạm, không đọc OneDrive."""
import csv
import json
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

KHO = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(KHO / "tools"))
import xuat_van_ban  # noqa: E402

VN = timezone(timedelta(hours=7))
COT = ["stt", "duong_dan_tuong_doi", "loai", "so_hieu", "co_quan", "ngay_ban_hanh", "ngay_hieu_luc", "mo_ta",
       "bi_thay_the_boi", "trang_thai", "do_chac", "nguon", "trung_voi", "ghi_chu", "phan_bien",
       "thu_muc_de_xuat", "dung_cho_tro_ly", "nhan_canh_bao"]


def dong(stt, **k):
    d = {c: "" for c in COT}
    d.update(stt=str(stt), duong_dan_tuong_doi=f"Thu muc\\tep {stt}.docx", loai="Luật", so_hieu=f"{stt}/2024/QH15",
             co_quan="Quốc hội", ngay_ban_hanh="29/11/2024", ngay_hieu_luc="01/07/2025", mo_ta=f"Mô tả {stt}",
             trang_thai="CON-HIEU-LUC", thu_muc_de_xuat="1 Con hieu luc\\Luat", dung_cho_tro_ly="trich-dan",
             ghi_chu="ghi chú nội bộ", nguon="nguồn nội bộ")
    d.update(k)
    return d


def ghi_csv(tmp_path, ds):
    p = tmp_path / "phan-loai.csv"
    with p.open("w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=COT)
        w.writeheader()
        w.writerows(ds)
    return p


LUC = datetime(2026, 12, 15, 21, 5, 7, tzinfo=VN)


def test_chi_xuat_con_hoac_sap_co_hieu_luc_trich_dan_va_loai_qppl(tmp_path):
    p = ghi_csv(tmp_path, [
        dong(1),
        dong(2, trang_thai="SAP-CO-HIEU-LUC", ngay_hieu_luc="01/01/2028"),
        dong(3, trang_thai="HET-HIEU-LUC"),
        dong(4, trang_thai="KHONG-RO"),
        dong(5, dung_cho_tro_ly="tham-khao"),
        dong(6, dung_cho_tro_ly="noi-bo-khong-dung"),
        dong(7, loai="Tai lieu"),
        dong(8, loai="Hướng dẫn-công văn"),
        dong(9, thu_muc_de_xuat="6 Noi bo - khong dung\\Quyet dinh"),
        dong(10, thu_muc_de_xuat="Du thao\\Luat"),
        dong(11, loai="Nghị định", so_hieu="105/2025/NĐ-CP"),
        dong(12, loai="Thông tư", so_hieu="36/2025/TT-BCA"),
        dong(13, loai="QCVN-TCVN", so_hieu="QCVN 06:2022/BXD"),
        dong(14, loai="Quyết định", so_hieu="728/QĐ-BCA"),
    ])
    d = xuat_van_ban.xuat(p, bay_gio=LUC)
    assert sorted(x["so_hieu"] for x in d["van_ban"]) == sorted(
        ["1/2024/QH15", "2/2024/QH15", "105/2025/NĐ-CP", "36/2025/TT-BCA", "QCVN 06:2022/BXD", "728/QĐ-BCA"])
    assert d["cap_nhat"] == "2026-12-15T21:05:07+07:00"


def test_truong_xuat_dung_va_khong_lo_duong_dan(tmp_path):
    p = ghi_csv(tmp_path, [dong(1, nhan_canh_bao="ĐÃ BỊ SỬA ĐỔI bởi Luật 118/2025/QH15")])
    x = xuat_van_ban.xuat(p, bay_gio=LUC)["van_ban"][0]
    assert x == {
        "so_hieu": "1/2024/QH15", "loai": "Luật", "co_quan": "Quốc hội", "ngay_ban_hanh": "29/11/2024",
        "ngay_hieu_luc": "01/07/2025", "mo_ta": "Mô tả 1", "trang_thai": "CON-HIEU-LUC",
        "nhan_canh_bao": "ĐÃ BỊ SỬA ĐỔI bởi Luật 118/2025/QH15", "linh_vuc": "PCCC",
    }


def test_linh_vuc_khac_theo_thu_muc_de_xuat(tmp_path):
    p = ghi_csv(tmp_path, [dong(1, thu_muc_de_xuat="1 Con hieu luc\\Linh vuc khac"), dong(2)])
    ds = {x["so_hieu"]: x for x in xuat_van_ban.xuat(p, bay_gio=LUC)["van_ban"]}
    assert ds["1/2024/QH15"]["linh_vuc"] == "Lĩnh vực khác"
    assert ds["2/2024/QH15"]["linh_vuc"] == "PCCC"


def test_gop_tep_trung_theo_trung_voi_lay_dong_mo_ta_day_du(tmp_path):
    p = ghi_csv(tmp_path, [
        dong(38, loai="QCVN-TCVN", so_hieu="QCVN 10:2025/BCA", duong_dan_tuong_doi="QC\\2- QCVN10.docx",
             mo_ta="Bản PDF của QCVN 10:2025/BCA", trung_voi="2- QC10.pdf"),
        dong(41, loai="QCVN-TCVN", so_hieu="QCVN 10:2025/BCA (kèm TT 103/2025/TT-BCA)",
             duong_dan_tuong_doi="QC\\2- QC10.pdf", mo_ta="Quy chuẩn trang bị phương tiện PCCC",
             trung_voi="2- QCVN10.docx", nhan_canh_bao="QUY ĐỊNH BẮT BUỘC"),
        # ba tệp một văn bản, nối vòng qua trung_voi (A->B, B->C)
        dong(3, loai="Thông tư", so_hieu="37/2025/TT-BCA", duong_dan_tuong_doi="a.docx", trung_voi="b.pdf; c.doc"),
        dong(28, loai="Thông tư", so_hieu="37/2025/TT-BCA", duong_dan_tuong_doi="x\\b.pdf", mo_ta="Bản PDF quét"),
        dong(71, loai="Thông tư", so_hieu="37/2025/TT-BCA", duong_dan_tuong_doi="y\\c.doc", mo_ta="Bản .doc"),
    ])
    ds = xuat_van_ban.xuat(p, bay_gio=LUC)["van_ban"]
    assert len(ds) == 2
    qc = next(x for x in ds if x["loai"] == "QCVN-TCVN")
    assert qc["mo_ta"] == "Quy chuẩn trang bị phương tiện PCCC"
    assert qc["so_hieu"] == "QCVN 10:2025/BCA (kèm TT 103/2025/TT-BCA)"
    assert qc["nhan_canh_bao"] == "QUY ĐỊNH BẮT BUỘC"
    tt = next(x for x in ds if x["loai"] == "Thông tư")
    assert tt["mo_ta"] == "Mô tả 3"


def test_gop_dong_trung_con_lai_thieu_truong_thi_lay_tu_ban_kia(tmp_path):
    p = ghi_csv(tmp_path, [
        dong(1, duong_dan_tuong_doi="a.docx", trung_voi="b.pdf", nhan_canh_bao="", ngay_hieu_luc=""),
        dong(2, duong_dan_tuong_doi="b.pdf", trung_voi="a.docx", nhan_canh_bao="ĐÃ BỊ SỬA ĐỔI bởi X",
             ngay_hieu_luc="01/07/2025", mo_ta="Bản PDF"),
    ])
    (x,) = xuat_van_ban.xuat(p, bay_gio=LUC)["van_ban"]
    assert x["mo_ta"] == "Mô tả 1"
    assert x["nhan_canh_bao"] == "ĐÃ BỊ SỬA ĐỔI bởi X"
    assert x["ngay_hieu_luc"] == "01/07/2025"


def test_bo_so_dong_noi_bo_cua_bang_phan_loai(tmp_path):
    p = ghi_csv(tmp_path, [dong(1,
        nhan_canh_bao="ĐÃ BỊ SỬA ĐỔI bởi NĐ 68/2025/NĐ-CP (dòng 23, 92) và NĐ 190/2025/NĐ-CP (dòng 91) — đối chiếu",
        mo_ta="Thông tư ban hành QCVN 10 (tệp chỉ gồm phần Thông tư; QCVN 10 ở dòng 38, 41)"),
        dong(2, nhan_canh_bao="ĐÃ BỊ SỬA ĐỔI bởi Sửa đổi 1:2023 (TT 09/2023/TT-BXD; dòng 39, 40); chưa thấy Sửa đổi 2"),
        dong(3, nhan_canh_bao="Luật 42/2026/QH16 (từ 01/03/2027; xem dòng 60) — đối chiếu"),
    ])
    ds = {x["so_hieu"]: x for x in xuat_van_ban.xuat(p, bay_gio=LUC)["van_ban"]}
    assert ds["1/2024/QH15"]["nhan_canh_bao"] == "ĐÃ BỊ SỬA ĐỔI bởi NĐ 68/2025/NĐ-CP và NĐ 190/2025/NĐ-CP — đối chiếu"
    assert ds["1/2024/QH15"]["mo_ta"] == "Thông tư ban hành QCVN 10"
    assert ds["2/2024/QH15"]["nhan_canh_bao"] == "ĐÃ BỊ SỬA ĐỔI bởi Sửa đổi 1:2023 (TT 09/2023/TT-BXD); chưa thấy Sửa đổi 2"
    assert ds["3/2024/QH15"]["nhan_canh_bao"] == "Luật 42/2026/QH16 (từ 01/03/2027) — đối chiếu"


def test_bo_so_dong_noi_bo_dang_khoang(tmp_path):
    # v10 stt QĐ 1609: "(thuộc QĐ 1074/QĐ-BXD, dòng 255-256)"
    assert xuat_van_ban.bo_dong_noi_bo("nhà trọ (thuộc QĐ 1074/QĐ-BXD, dòng 255-256); hạn") == "nhà trọ (thuộc QĐ 1074/QĐ-BXD); hạn"
    assert xuat_van_ban.bo_dong_noi_bo("X (dòng 12–14, 20)") == "X"
    # v10 stt 236 (không có tệp trong cây): câu nội bộ không hiện cho người dân
    assert xuat_van_ban.bo_dong_noi_bo("Được thay bằng QCVN 01:2026/BXD từ 01/01/2027; chưa có tệp (chỉ dẫn mốc chuyển).") \
        == "Được thay bằng QCVN 01:2026/BXD từ 01/01/2027."


def test_bo_so_dong_noi_bo_dang_phay_va_o_dong_ngoai_ngoac(tmp_path):
    p = ghi_csv(tmp_path, [
        dong(1, nhan_canh_bao="Có VB HỢP NHẤT 02/2026/VBHN-NĐ-BTP (21/08/2026, dòng 231): trợ lý ưu tiên trích bản hợp nhất"),
        dong(2, nhan_canh_bao="Bản chính thức — dùng để trích dẫn; bản chưa điền số ở dòng 101 chỉ tham khảo"),
    ])
    ds = {x["so_hieu"]: x for x in xuat_van_ban.xuat(p, bay_gio=LUC)["van_ban"]}
    assert ds["1/2024/QH15"]["nhan_canh_bao"] == "Có VB HỢP NHẤT 02/2026/VBHN-NĐ-BTP (21/08/2026)"
    assert ds["2/2024/QH15"]["nhan_canh_bao"] == "Bản chính thức — dùng để trích dẫn"
    for x in ds.values():
        assert "dòng" not in x["nhan_canh_bao"]


def test_van_ban_hop_nhat_duoc_xuat_xep_sau_quyet_dinh(tmp_path):
    """V1: VBHN 02/2026 bị bỏ âm thầm vì loại 'Văn bản hợp nhất' không nằm trong LOAI."""
    p = ghi_csv(tmp_path, [
        dong(231, loai="Văn bản hợp nhất", so_hieu="02/2026/VBHN-NĐ-BTP (hợp nhất NĐ 189/2025/NĐ-CP)",
             thu_muc_de_xuat="1 Con hieu luc\\Nghi dinh"),
        dong(14, loai="Quyết định", so_hieu="728/QĐ-BCA"),
    ])
    ds = xuat_van_ban.xuat(p, bay_gio=LUC)["van_ban"]
    assert [x["loai"] for x in ds] == ["Quyết định", "Văn bản hợp nhất"]
    assert ds[1]["so_hieu"] == "02/2026/VBHN-NĐ-BTP (hợp nhất NĐ 189/2025/NĐ-CP)"


def test_nghi_quyet_hdnd_chi_xuat_khi_co_tep(tmp_path):
    """Board 16/12: NQ 57/2026 TP.HCM (có tệp) lên trang; NQ 23/2017 (không tệp) không lên trang."""
    p = ghi_csv(tmp_path, [
        dong(258, loai="Nghị quyết", so_hieu="57/2026/NQ-HĐND (TP.HCM)", duong_dan_tuong_doi="bo sung\\nq57.pdf"),
        dong(263, loai="Nghị quyết", so_hieu="23/2017/NQ-HĐND (TP.HCM)", duong_dan_tuong_doi=""),
        dong(14, loai="Quyết định", so_hieu="728/QĐ-BCA"),
    ])
    ds = xuat_van_ban.xuat(p, bay_gio=LUC)["van_ban"]
    assert [x["so_hieu"] for x in ds] == ["728/QĐ-BCA", "57/2026/NQ-HĐND (TP.HCM)"]


def test_dong_con_hieu_luc_trich_dan_loai_la_thi_in_canh_bao(tmp_path, capsys):
    """Mọi dòng còn/sắp hiệu lực + trích dẫn đều được xuất, hoặc in cảnh báo (không bỏ âm thầm)."""
    p = ghi_csv(tmp_path, [
        dong(1),
        dong(7, loai="Loại lạ", so_hieu="X-7"),
        dong(8, loai="Loại lạ", so_hieu="X-8", trang_thai="SAP-CO-HIEU-LUC"),
        dong(9, loai="Loại lạ", so_hieu="X-9", trang_thai="HET-HIEU-LUC"),  # hết hiệu lực: bỏ, không cần báo
    ])
    ds = xuat_van_ban.xuat(p, bay_gio=LUC)["van_ban"]
    assert [x["so_hieu"] for x in ds] == ["1/2024/QH15"]
    loi = capsys.readouterr().err
    assert "2 dòng" in loi and "Loại lạ" in loi and "X-7" in loi and "X-8" in loi and "X-9" not in loi


def test_bo_ghi_chu_ve_tep_noi_bo_trong_mo_ta_va_nhan(tmp_path):
    """V3: người dân không thấy tệp; bỏ 'tên tệp ghi CŨ', 'tệp kèm công văn', 'tệp chỉ gồm…', 'bản chưa điền số'."""
    p = ghi_csv(tmp_path, [
        dong(1, nhan_canh_bao="ĐÃ BỊ SỬA ĐỔI bởi Luật 54/2014 (tên tệp ghi CŨ nhưng VẪN CÒN HIỆU LỰC đến hết "
                              "31/12/2027; hết hiệu lực từ 01/01/2028) — đối chiếu VB sửa đổi trước khi trích"),
        dong(2, mo_ta="Quy định về cưỡng chế thi hành quyết định xử phạt VPHC (thay NĐ 166/2013); tệp kèm công văn "
                      "triển khai của Phòng PC07 Công an TP. HCM"),
        dong(3, mo_ta="Thông tư ban hành QCVN 10:2025/BCA (tệp chỉ gồm phần Thông tư)",
             nhan_canh_bao="Kèm QCVN 10:2025/BCA (quy định BẮT BUỘC); tệp này chỉ gồm phần Thông tư"),
        dong(4, nhan_canh_bao="Bản chính thức QCVN 01:2019/BCA — dùng để trích dẫn; bản chưa điền số chỉ tham khảo"),
    ])
    ds = {x["so_hieu"]: x for x in xuat_van_ban.xuat(p, bay_gio=LUC)["van_ban"]}
    assert ds["1/2024/QH15"]["nhan_canh_bao"] == (
        "ĐÃ BỊ SỬA ĐỔI bởi Luật 54/2014 (VẪN CÒN HIỆU LỰC đến hết 31/12/2027; hết hiệu lực từ 01/01/2028)"
        " — đối chiếu VB sửa đổi trước khi trích")
    assert ds["2/2024/QH15"]["mo_ta"] == "Quy định về cưỡng chế thi hành quyết định xử phạt VPHC (thay NĐ 166/2013)"
    assert ds["3/2024/QH15"]["mo_ta"] == "Thông tư ban hành QCVN 10:2025/BCA"
    assert ds["3/2024/QH15"]["nhan_canh_bao"] == "Kèm QCVN 10:2025/BCA (quy định BẮT BUỘC)"
    assert ds["4/2024/QH15"]["nhan_canh_bao"] == "Bản chính thức QCVN 01:2019/BCA — dùng để trích dẫn"
    for x in ds.values():
        for k in ("mo_ta", "nhan_canh_bao"):
            assert "tệp" not in x[k] and "công văn" not in x[k] and "chưa điền số" not in x[k]


def test_gop_cung_so_hieu_goc_phu_luc_mau_thanh_ghi_chu(tmp_path):
    """V8: NĐ 118/2021 và '118/2021/NĐ-CP (phụ lục mẫu)' là một văn bản: một mục, phụ lục ghi vào mô tả."""
    p = ghi_csv(tmp_path, [
        dong(19, loai="Nghị định", so_hieu="118/2021/NĐ-CP", duong_dan_tuong_doi="a.docx",
             mo_ta="Quy định chi tiết Luật XLVPHC (bản gốc)", nhan_canh_bao="ĐÃ BỊ SỬA ĐỔI bởi NĐ 68/2025/NĐ-CP"),
        dong(20, loai="Nghị định", so_hieu="118/2021/NĐ-CP (phụ lục mẫu)", duong_dan_tuong_doi="b.docx",
             mo_ta="Một số biểu mẫu", nhan_canh_bao="ĐÃ BỊ SỬA ĐỔI (có thể thay đổi mẫu phụ lục)"),
        # cùng số hiệu gốc nhưng khác loại: không gộp
        dong(21, loai="Thông tư", so_hieu="118/2021/NĐ-CP (phụ lục mẫu)", duong_dan_tuong_doi="c.docx"),
    ])
    ds = xuat_van_ban.xuat(p, bay_gio=LUC)["van_ban"]
    nd = [x for x in ds if x["loai"] == "Nghị định"]
    assert len(nd) == 1 and len(ds) == 2
    assert nd[0]["so_hieu"] == "118/2021/NĐ-CP"
    assert nd[0]["mo_ta"] == "Quy định chi tiết Luật XLVPHC (bản gốc); kèm phụ lục mẫu"
    assert nd[0]["nhan_canh_bao"] == "ĐÃ BỊ SỬA ĐỔI bởi NĐ 68/2025/NĐ-CP"


def test_sap_xep_theo_loai_roi_ngay_ban_hanh_moi_truoc(tmp_path):
    p = ghi_csv(tmp_path, [
        dong(1, loai="Thông tư", so_hieu="T-cu", ngay_ban_hanh="01/01/2020"),
        dong(2, loai="Thông tư", so_hieu="T-moi", ngay_ban_hanh="15/05/2025"),
        dong(3, loai="Luật", so_hieu="L", ngay_ban_hanh="2019"),
        dong(4, loai="QCVN-TCVN", so_hieu="Q", ngay_ban_hanh=""),
    ])
    assert [x["so_hieu"] for x in xuat_van_ban.xuat(p, bay_gio=LUC)["van_ban"]] == ["L", "T-moi", "T-cu", "Q"]


def test_cli_ghi_tep_utf8_va_khong_viet_cung_duong_onedrive(tmp_path):
    p = ghi_csv(tmp_path, [dong(1)])
    ra = tmp_path / "ra" / "van-ban.json"
    assert xuat_van_ban.main([str(p), "--ra", str(ra)]) == 0
    d = json.loads(ra.read_text(encoding="utf-8"))
    assert d["van_ban"][0]["so_hieu"] == "1/2024/QH15"
    assert "Mô tả" in ra.read_text(encoding="utf-8"), "giữ chữ Việt, không \\u"
    src = (KHO / "tools" / "xuat_van_ban.py").read_text(encoding="utf-8")
    assert "OneDrive" not in src and "C:\\" not in src and "Users" not in src


def test_cli_khong_co_van_ban_nao_thi_bao_loi_khong_ghi_tep(tmp_path):
    p = ghi_csv(tmp_path, [dong(1, trang_thai="HET-HIEU-LUC")])
    ra = tmp_path / "van-ban.json"
    assert xuat_van_ban.main([str(p), "--ra", str(ra)]) != 0
    assert not ra.exists()


def test_dau_nhay_thang_doi_thanh_nhay_cong_de_json_khong_co_dau_gach_cheo(tmp_path):
    p = ghi_csv(tmp_path, [dong(1, nhan_canh_bao='Chỉ trích Mục 2.1.5 "An toàn cháy"')])
    x = xuat_van_ban.xuat(p, bay_gio=LUC)["van_ban"][0]
    assert x["nhan_canh_bao"] == "Chỉ trích Mục 2.1.5 “An toàn cháy”"
    assert "\\" not in json.dumps(x, ensure_ascii=False)


def test_bo_cau_dan_noi_bo_cho_tro_ly_va_cay_thu_muc(tmp_path):
    p = ghi_csv(tmp_path, [dong(1, nhan_canh_bao=(
        "CÓ VĂN BẢN HỢP NHẤT 02/2026/VBHN-NĐ-BTP (21/08/2026): trợ lý ưu tiên trích bản hợp nhất nhưng ghi số hiệu gốc "
        "NĐ 189/2025/NĐ-CP (kèm số VBHN); bản gốc trong cây chưa hợp nhất"))])
    x = xuat_van_ban.xuat(p, bay_gio=LUC)["van_ban"][0]
    assert x["nhan_canh_bao"] == "CÓ VĂN BẢN HỢP NHẤT 02/2026/VBHN-NĐ-BTP (21/08/2026)"


# ---------- HL-THEO-NGAY Đợt 1: trường ngày ISO, ma_van_ban, sua_doi (không tính trạng thái, P11) ----------
COT_V10 = COT + ["muc_lien_quan", "ngay_hieu_luc_iso", "ngay_het_hieu_luc_iso", "sua_doi_boi_iso", "ma_van_ban"]
V9_STT7 = ("NĐ 217/2026/NĐ-CP (Điều 74, sau đó bị NĐ 347 bãi bỏ)@2026-07-01; NĐ 347/2026/NĐ-CP@2026-09-15; "
           "NĐ 347/2026/NĐ-CP (khoản 2 Điều 10 và khoản 2 Điều 26 NĐ 347, Điều 23, khoản 17 Điều 1, khoản 8 Điều 40, "
           "bãi bỏ khoản 5 Điều 6, khoản 2 Điều 7, khoản 9 Điều 39, điểm d, e khoản 3 Điều 41, khoản 3 Điều 44, "
           "khoản 5 Điều 46, Phụ lục IV, Phụ lục V, mẫu PC24)@2027-03-01")
V9_STT251 = ("NĐ 105/2025/NĐ-CP (Điều 44)@2025-07-01; NĐ 220/2026/NĐ-CP (phần bảo hiểm xây dựng)@2026-07-01; "
             "NĐ 347/2026/NĐ-CP (Điều 28 sửa Điều 44 NĐ 105)@2026-09-15; NĐ 347/2026/NĐ-CP (Điều 30 khoản 2 bãi bỏ "
             "khoản 3 Điều 44 NĐ 105)@2027-03-01")


def ghi_v10(tmp_path, ds):
    p = tmp_path / "v10.csv"
    with p.open("w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=COT_V10, quoting=csv.QUOTE_ALL)
        w.writeheader()
        w.writerows([{c: d.get(c, "") for c in COT_V10} for d in ds])
    return p


def test_xuat_truong_ngay_iso_ma_va_sua_doi(tmp_path):
    p = ghi_v10(tmp_path, [dong(15, so_hieu="55/2024/QH15", ma_van_ban="luat-55-2024", ngay_hieu_luc_iso="2025-07-01",
                                sua_doi_boi_iso="Luật 42/2026/QH16@2027-03-01; Luật 118/2025/QH15@2026-07-01"),
                           dong(12, so_hieu="15/2012/QH13", ma_van_ban="luat-15-2012", ngay_hieu_luc_iso="2013-07-01",
                                ngay_het_hieu_luc_iso="2027-12-31")])
    ds = {x["so_hieu"]: x for x in xuat_van_ban.xuat(p, bay_gio=LUC)["van_ban"]}
    a = ds["55/2024/QH15"]
    assert a["ma_van_ban"] == "luat-55-2024" and a["ngay_hieu_luc_iso"] == "2025-07-01"
    assert "ngay_het_hieu_luc_iso" not in a
    assert a["sua_doi"] == [{"boi": "Luật 118/2025/QH15", "tu_ngay": "2026-07-01"},
                            {"boi": "Luật 42/2026/QH16", "tu_ngay": "2027-03-01"}]
    assert ds["15/2012/QH13"]["ngay_het_hieu_luc_iso"] == "2027-12-31" and "sua_doi" not in ds["15/2012/QH13"]


def test_sua_doi_chuoi_that_tach_at_cuoi(tmp_path):
    p = ghi_v10(tmp_path, [dong(7, loai="Nghị định", so_hieu="105/2025/NĐ-CP", ma_van_ban="nd-105-2025",
                                sua_doi_boi_iso=V9_STT7),
                           dong(251, loai="Nghị định", so_hieu="67/2023/NĐ-CP", ma_van_ban="nd-67-2023",
                                sua_doi_boi_iso=V9_STT251)])
    ds = {x["so_hieu"]: x for x in xuat_van_ban.xuat(p, bay_gio=LUC)["van_ban"]}
    s7 = ds["105/2025/NĐ-CP"]["sua_doi"]
    assert [x["tu_ngay"] for x in s7] == ["2026-07-01", "2026-09-15", "2027-03-01"]
    assert s7[2]["boi"].endswith("mẫu PC24)") and "@" not in s7[2]["boi"]
    assert len(ds["67/2023/NĐ-CP"]["sua_doi"]) == 4


def test_sua_doi_gop_moi_dong_cung_van_ban_bo_trung(tmp_path):
    p = ghi_v10(tmp_path, [
        dong(233, loai="Nghị định", so_hieu="161/2024/NĐ-CP", duong_dan_tuong_doi="a.docx", ma_van_ban="nd-161-2024",
             sua_doi_boi_iso="NĐ 105/2025/NĐ-CP (Điều 44 khoản 4)@2025-07-01"),
        dong(249, loai="Nghị định", so_hieu="161/2024/NĐ-CP (phần 2)", duong_dan_tuong_doi="b.pdf", ma_van_ban="nd-161-2024",
             mo_ta="Bản PDF phần 2", sua_doi_boi_iso="NĐ 105/2025/NĐ-CP (Điều 44 khoản 4)@2025-07-01; X@2027-01-01")])
    x = xuat_van_ban.xuat(p, bay_gio=LUC)["van_ban"]
    assert len(x) == 1 and [s["tu_ngay"] for s in x[0]["sua_doi"]] == ["2025-07-01", "2027-01-01"]


def test_sua_doi_bo_tham_chieu_noi_bo(tmp_path):
    p = ghi_v10(tmp_path, [dong(1, ma_van_ban="a", sua_doi_boi_iso="Luật 42/2026/QH16 (xem dòng 60)@2027-03-01")])
    assert xuat_van_ban.xuat(p, bay_gio=LUC)["van_ban"][0]["sua_doi"] == [{"boi": "Luật 42/2026/QH16", "tu_ngay": "2027-03-01"}]


def test_ngay_sai_khuon_khong_ghi_tep(tmp_path, capsys):
    import pytest
    for k, v in [("ngay_hieu_luc_iso", "2027-02-30"), ("ngay_het_hieu_luc_iso", "31/12/2026"),
                 ("sua_doi_boi_iso", "Luật 42@01/03/2027"), ("ma_van_ban", "Luat 55"),
                 ("ngay_het_hieu_luc_iso", "2020-01-01")]:
        p = ghi_v10(tmp_path, [dong(1, **{"ma_van_ban": "a", "ngay_hieu_luc_iso": "2025-07-01", k: v})])
        with pytest.raises(ValueError):
            xuat_van_ban.xuat(p, bay_gio=LUC)
        ra = tmp_path / "van-ban.json"
        assert xuat_van_ban.main([str(p), "--ra", str(ra)]) == 1 and not ra.exists()
    assert "stt 1" in capsys.readouterr().err


def test_khong_ghi_khoa_rong(tmp_path):
    p = ghi_v10(tmp_path, [dong(1)])
    x = xuat_van_ban.xuat(p, bay_gio=LUC)["van_ban"][0]
    assert not {"ma_van_ban", "ngay_hieu_luc_iso", "ngay_het_hieu_luc_iso", "sua_doi"} & set(x)


def test_khong_tinh_trang_thai_theo_ngay(tmp_path):
    p = ghi_v10(tmp_path, [dong(236, loai="QCVN-TCVN", so_hieu="QCVN 01:2021/BXD", ma_van_ban="qcvn-01-2021-bxd",
                                ngay_hieu_luc_iso="2021-07-05", ngay_het_hieu_luc_iso="2026-12-31"),
                           dong(234, loai="QCVN-TCVN", so_hieu="QCVN 01:2026/BXD", ma_van_ban="qcvn-01-2026-bxd",
                                trang_thai="SAP-CO-HIEU-LUC", ngay_hieu_luc_iso="2027-01-01")])
    ds = xuat_van_ban.xuat(p, bay_gio=datetime(2030, 1, 1, tzinfo=VN))["van_ban"]
    assert {x["so_hieu"]: x["trang_thai"] for x in ds} == {"QCVN 01:2021/BXD": "CON-HIEU-LUC",
                                                            "QCVN 01:2026/BXD": "SAP-CO-HIEU-LUC"}
