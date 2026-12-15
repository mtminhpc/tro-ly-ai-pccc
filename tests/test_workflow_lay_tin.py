"""Đọc .github/workflows/lay-tin.yml: lịch 4 lần/ngày, chạy tay, đẩy main; chỉ commit tin.json (ảnh KHÔNG
vào Git); dựng trang + ảnh vừa tải rồi triển khai GitHub Pages bằng Actions (upload-pages-artifact, deploy-pages)."""
from pathlib import Path

import yaml

KHO = Path(__file__).resolve().parents[1]
WF = KHO / ".github" / "workflows" / "lay-tin.yml"


def doc():
    d = yaml.safe_load(WF.read_text(encoding="utf-8"))
    # YAML 1.1 đọc khoá "on" thành True
    return d, d.get("on", d.get(True))


def viec(d, ten_buoc):
    """Việc (job) có bước dùng/chạy `ten_buoc`."""
    for ten, j in d["jobs"].items():
        for b in j["steps"]:
            if ten_buoc in str(b.get("uses", "")) or ten_buoc in str(b.get("run", "")):
                return ten, j
    raise AssertionError(f"không có bước {ten_buoc}")


def chu_chay(job):
    return "\n".join(b.get("run", "") for b in job["steps"])


def test_lich_chay_tay_va_day_main():
    _, on = doc()
    # 06:17, 10:17, 14:17, 18:17 giờ VN; phút lệch khỏi phút 0 (giờ GitHub đông nhất)
    assert on["schedule"] == [{"cron": "17 23,3,7,11 * * *"}]
    assert "workflow_dispatch" in on
    # sửa mã trên main cũng dựng lại Pages (kèm tải ảnh)
    assert on["push"] == {"branches": ["main"]}


def test_quyen_theo_tung_viec():
    d, _ = doc()
    assert d.get("permissions") == {}, "mặc định không quyền; mỗi việc tự khai"
    assert "concurrency" in d
    _, lay = viec(d, "python tools/lay_tin.py")
    assert lay["permissions"] == {"contents": "write"}
    _, trien = viec(d, "actions/deploy-pages")
    assert trien["permissions"] == {"pages": "write", "id-token": "write"}
    assert trien["environment"]["name"] == "github-pages"


def test_cac_buoc_lay_tin():
    d, _ = doc()
    _, job = viec(d, "python tools/lay_tin.py")
    chay = chu_chay(job)
    assert "pip install -r tools/requirements.txt" in chay
    assert "python -m pytest" in chay
    assert "node --test" in chay
    assert "python tools/lay_tin.py" in chay
    assert "git diff --cached --quiet" in chay  # chỉ commit khi có thay đổi
    assert job.get("timeout-minutes", 0) > 0


def test_chi_commit_tin_json_khong_commit_anh():
    d, _ = doc()
    _, job = viec(d, "python tools/lay_tin.py")
    chay = chu_chay(job)
    # danh sách + thân bài (chữ) trong thu/du-lieu/; --all để ghi cả tệp thân bài bị xoá (bài rơi khỏi danh sách)
    assert "git add --all -- thu/du-lieu/\n" in chay + "\n"
    assert "thu/anh" not in "\n".join(l for l in chay.splitlines() if "git add" in l)
    assert "git add -A" not in chay and "git add ." not in chay


def test_anh_giu_qua_cac_luot_bang_cache_khong_vao_git():
    """Ảnh (đại diện + trong bài) không vào Git; giữ qua các lượt bằng actions/cache để chỉ tải ảnh mới
    (lịch sự với trang PC07); lần đầu (chép ~38 bài) chạy lâu nên nới thời gian."""
    d, _ = doc()
    _, job = viec(d, "python tools/lay_tin.py")
    (c,) = [b for b in job["steps"] if str(b.get("uses", "")).startswith("actions/cache@")]
    assert c["with"]["path"] == "thu/anh/tin"
    assert "restore-keys" in c["with"]
    buoc = [str(b.get("run", "")) + str(b.get("uses", "")) for b in job["steps"]]
    assert buoc.index(str(c.get("uses"))) < next(i for i, s in enumerate(buoc) if s.strip() == "python tools/lay_tin.py")
    assert job["timeout-minutes"] >= 40


def test_lay_tin_loi_thi_van_tai_anh_va_trien_khai_roi_bao_do():
    d, _ = doc()
    ten_lay, job = viec(d, "python tools/lay_tin.py")
    (lay,) = [b for b in job["steps"] if b.get("run", "").strip() == "python tools/lay_tin.py"]
    assert lay.get("continue-on-error") is True and lay.get("id")
    (chi_anh,) = [b for b in job["steps"] if "--chi-anh" in b.get("run", "")]
    assert chi_anh["run"].strip() == "python tools/lay_tin.py --chi-anh"
    assert chi_anh["if"].replace(" ", "") == f"steps.{lay['id']}.outcome=='failure'"
    # báo đỏ SAU khi đã triển khai (trang vẫn có ảnh, người trực vẫn thấy lỗi)
    ra = job["outputs"]
    (khoa,) = [k for k, v in ra.items() if f"steps.{lay['id']}.outcome" in v]
    _, trien = viec(d, "actions/deploy-pages")
    assert trien["needs"] == ten_lay or trien["needs"] == [ten_lay]
    cuoi = trien["steps"][-1]
    assert f"needs.{ten_lay}.outputs.{khoa}" in cuoi["if"] and "exit 1" in cuoi["run"]


def test_dung_trang_tu_kho_va_anh_vua_tai():
    d, _ = doc()
    _, job = viec(d, "actions/upload-pages-artifact")
    (up,) = [b for b in job["steps"] if "upload-pages-artifact" in str(b.get("uses", ""))]
    thu_muc = up["with"]["path"]
    (dung,) = [b for b in job["steps"] if thu_muc in b.get("run", "") and "git ls-files" in b.get("run", "")]
    r = dung["run"]
    for bo in ("tests", "tools", ".github"):
        assert f"':!:{bo}'" in r, f"artifact không được chứa {bo}/"
    assert "thu/anh/tin" in r, "artifact phải có ảnh vừa tải"
    # dựng sau bước lấy tin/tải ảnh và sau commit (artifact có tin.json mới nhất)
    buoc = [str(b.get("run", "")) + str(b.get("uses", "")) for b in job["steps"]]
    i_dung = next(i for i, s in enumerate(buoc) if "git ls-files" in s)
    assert i_dung > next(i for i, s in enumerate(buoc) if "--chi-anh" in s)
    assert i_dung > next(i for i, s in enumerate(buoc) if "git push" in s)


def test_ma_thong_bao_chi_o_buoc_day():
    d, _ = doc()
    _, job = viec(d, "python tools/lay_tin.py")
    co = [b for b in job["steps"] if str(b.get("uses", "")).startswith("actions/checkout")]
    assert co and co[0].get("with", {}).get("persist-credentials") is False, "checkout không lưu mã thông báo"
    co_ma = [b for b in job["steps"] if "github.token" in str(b.get("env", {}))]
    assert len(co_ma) == 1, "chỉ một bước nhận mã thông báo"
    buoc = co_ma[0]
    assert "git push" in buoc["run"] and "x-access-token" in buoc["run"]
    assert "pytest" not in buoc["run"] and "pip" not in buoc["run"]
