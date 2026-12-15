"""Đọc .github/workflows/lay-tin.yml: lịch 4 lần/ngày, chạy tay, quyền ghi, chỉ commit khi đổi."""
from pathlib import Path

import yaml

KHO = Path(__file__).resolve().parents[1]
WF = KHO / ".github" / "workflows" / "lay-tin.yml"


def doc():
    d = yaml.safe_load(WF.read_text(encoding="utf-8"))
    # YAML 1.1 đọc khoá "on" thành True
    return d, d.get("on", d.get(True))


def test_lich_va_chay_tay():
    _, on = doc()
    # 06:17, 10:17, 14:17, 18:17 giờ VN; phút lệch khỏi phút 0 (giờ GitHub đông nhất)
    assert on["schedule"] == [{"cron": "17 23,3,7,11 * * *"}]
    assert "workflow_dispatch" in on


def test_quyen_chi_ghi_noi_dung():
    d, _ = doc()
    assert d["permissions"] == {"contents": "write"}
    assert "concurrency" in d


def test_cac_buoc():
    d, _ = doc()
    (job,) = d["jobs"].values()
    chay = "\n".join(b.get("run", "") for b in job["steps"])
    assert "pip install -r tools/requirements.txt" in chay
    assert "python -m pytest" in chay
    assert "python tools/lay_tin.py" in chay
    assert "git diff --cached --quiet" in chay  # chỉ commit khi có thay đổi
    assert "git add thu/du-lieu/tin.json thu/anh/tin" in chay
    assert job.get("timeout-minutes", 0) > 0


def test_ma_thong_bao_chi_o_buoc_day():
    d, _ = doc()
    (job,) = d["jobs"].values()
    co = [b for b in job["steps"] if str(b.get("uses", "")).startswith("actions/checkout")]
    assert co and co[0].get("with", {}).get("persist-credentials") is False, "checkout không lưu mã thông báo"
    co_ma = [b for b in job["steps"] if "github.token" in str(b.get("env", {}))]
    assert len(co_ma) == 1, "chỉ một bước nhận mã thông báo"
    buoc = co_ma[0]
    assert "git push" in buoc["run"] and "x-access-token" in buoc["run"]
    assert "pytest" not in buoc["run"] and "pip" not in buoc["run"]
