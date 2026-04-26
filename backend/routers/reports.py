from __future__ import annotations

from datetime import datetime
from typing import Any

import pandas as pd
from fastapi import APIRouter, Query, Request, Response

from services.models import run_gamma_glm

router = APIRouter()


def _to_float(value: Any, default: float = 0.0) -> float:
    try:
        cast = float(value)
        if cast != cast:
            return default
        return cast
    except Exception:
        return default


def _pdf_escape(text: str) -> str:
    return text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def _build_simple_pdf(title: str, lines: list[str]) -> bytes:
    limited = [title, ""] + lines[:55]
    content_lines = ["BT", "/F1 11 Tf", "50 780 Td", "14 TL"]
    for i, line in enumerate(limited):
        safe = _pdf_escape(line[:140])
        if i > 0:
            content_lines.append("T*")
        content_lines.append(f"({safe}) Tj")
    content_lines.append("ET")
    stream = "\n".join(content_lines).encode("latin-1", "replace")

    objects: list[bytes] = []

    def add(obj: bytes) -> None:
        objects.append(obj)

    add(b"<< /Type /Catalog /Pages 2 0 R >>")
    add(b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>")
    add(b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>")
    add(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>")
    add(f"<< /Length {len(stream)} >>\nstream\n".encode("latin-1") + stream + b"\nendstream")

    output = b"%PDF-1.4\n"
    offsets = [0]
    for idx, obj in enumerate(objects, start=1):
        offsets.append(len(output))
        output += f"{idx} 0 obj\n".encode("latin-1") + obj + b"\nendobj\n"

    xref_pos = len(output)
    output += f"xref\n0 {len(objects) + 1}\n".encode("latin-1")
    output += b"0000000000 65535 f \n"
    for off in offsets[1:]:
        output += f"{off:010d} 00000 n \n".encode("latin-1")

    output += (
        f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF".encode("latin-1")
    )
    return output


def _build_word_html(title: str, lines: list[str]) -> bytes:
    html_lines = "".join(f"<p>{line}</p>" for line in lines)
    html = f"""
<html>
<head>
  <meta charset=\"utf-8\" />
  <title>{title}</title>
  <style>
    body {{ font-family: Calibri, Arial, sans-serif; font-size: 11pt; color: #111; }}
    h1 {{ font-size: 18pt; margin-bottom: 8px; }}
    .meta {{ color: #555; font-size: 10pt; margin-bottom: 14px; }}
    p {{ margin: 0 0 6px 0; }}
  </style>
</head>
<body>
  <h1>{title}</h1>
  <div class=\"meta\">Generated: {datetime.utcnow().strftime('%Y-%m-%d %H:%M UTC')}</div>
  {html_lines}
</body>
</html>
""".strip()
    return html.encode("utf-8")


def _zone_rows(climate_df: pd.DataFrame) -> list[dict[str, Any]]:
    required = {"zone", "rainfall_mm", "yield_tonnes_ha", "basis_risk", "premium_zwl", "payout_zwl"}
    if climate_df is None or climate_df.empty or not required.issubset(set(climate_df.columns)):
        return []

    grouped = (
        climate_df.groupby("zone")[["rainfall_mm", "yield_tonnes_ha", "basis_risk", "premium_zwl", "payout_zwl"]]
        .mean(numeric_only=True)
        .reset_index()
    )
    sums = climate_df.groupby("zone")[["premium_zwl", "payout_zwl"]].sum(numeric_only=True).reset_index()
    merged = grouped.merge(sums, on="zone", suffixes=("", "_sum"))

    rows = []
    for _, r in merged.iterrows():
        premium_sum = _to_float(r["premium_zwl_sum"])
        payout_sum = _to_float(r["payout_zwl_sum"])
        loss_ratio = 0.0 if premium_sum <= 0 else payout_sum / premium_sum
        rows.append(
            {
                "zone": str(r["zone"]),
                "avg_rainfall": round(_to_float(r["rainfall_mm"]), 2),
                "avg_yield": round(_to_float(r["yield_tonnes_ha"]), 3),
                "avg_basis_risk": round(_to_float(r["basis_risk"]), 3),
                "avg_premium": round(_to_float(r["premium_zwl"]), 2),
                "avg_payout": round(_to_float(r["payout_zwl"]), 2),
                "loss_ratio": round(loss_ratio, 3),
            }
        )
    rows.sort(key=lambda x: x["zone"])
    return rows


def _report_lines(report_type: str, request: Request) -> tuple[str, list[str], str]:
    climate_df = getattr(request.app.state, "climate_df", pd.DataFrame())
    survey_df = getattr(request.app.state, "survey_df", pd.DataFrame())

    if climate_df is None or climate_df.empty:
        title = "Research Report"
        lines = [
            "No climate data loaded.",
            "Upload climate CSV first to generate report results.",
        ]
        return title, lines, "research_report"

    total_rows = len(climate_df)
    crop_count = climate_df["crop"].nunique() if "crop" in climate_df.columns else 0
    crops = sorted(climate_df["crop"].dropna().astype(str).unique().tolist()) if "crop" in climate_df.columns else []
    avg_rain = round(_to_float(pd.to_numeric(climate_df.get("rainfall_mm"), errors="coerce").mean()), 2)
    avg_yield = round(_to_float(pd.to_numeric(climate_df.get("yield_tonnes_ha"), errors="coerce").mean()), 3)

    if report_type == "full_export":
        title = "Full Dissertation Data Export"
        lines = [
            f"Total climate observations: {total_rows}",
            f"Average rainfall (mm): {avg_rain}",
            f"Average yield (t/ha): {avg_yield}",
            f"Survey rows loaded: {len(survey_df) if survey_df is not None else 0}",
            f"Crops covered ({crop_count}): {', '.join(crops)}",
            "",
            "Zone overview:",
        ]
        for row in _zone_rows(climate_df):
            lines.append(
                f"{row['zone']}: yield {row['avg_yield']} t/ha, rainfall {row['avg_rainfall']} mm, loss ratio {row['loss_ratio']}"
            )
        return title, lines, "full_dissertation_export"

    if report_type == "zone_risk":
        title = "Zone Risk Report"
        lines = ["Zone-level risk and insurance performance:"]
        for row in _zone_rows(climate_df):
            lines.append(
                f"{row['zone']} | basis risk {row['avg_basis_risk']} | loss ratio {row['loss_ratio']} | avg yield {row['avg_yield']}"
            )
        return title, lines, "zone_risk_report"

    if report_type == "model_coefficients":
        title = "Model Coefficients Summary"
        lines = [f"Rows used for modelling: {total_rows}"]
        try:
            glm = run_gamma_glm(climate_df)
            lines.append("Gamma GLM coefficients:")
            for p in glm.get("predictors", []):
                lines.append(
                    f"{p.get('name')}: coef={p.get('coefficient')} p={p.get('p_value')} irr={p.get('irr')} sig={p.get('significance')}"
                )
            fit = glm.get("model_fit", {})
            lines.append(f"AIC: {fit.get('aic')} | Deviance: {fit.get('deviance')}")
        except Exception as exc:
            lines.append(f"Model calculation failed: {exc}")
        return title, lines, "model_coefficients_summary"

    title = "Insurance Performance Report"
    lines = ["Insurance metrics by zone:"]
    for row in _zone_rows(climate_df):
        lines.append(
            f"{row['zone']} | avg premium {row['avg_premium']} | avg payout {row['avg_payout']} | loss ratio {row['loss_ratio']}"
        )
    return title, lines, "insurance_performance_report"


@router.get("/export")
def export_report(
    request: Request,
    report_type: str = Query("full_export"),
    format: str = Query("pdf"),
) -> Response:
    report_key = (report_type or "full_export").strip().lower()
    fmt = (format or "pdf").strip().lower()
    title, lines, filename_base = _report_lines(report_key, request)

    if fmt == "word":
        content = _build_word_html(title, lines)
        return Response(
            content=content,
            media_type="application/msword",
            headers={"Content-Disposition": f"attachment; filename={filename_base}.doc"},
        )

    content = _build_simple_pdf(title, lines)
    return Response(
        content=content,
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename={filename_base}.pdf"},
    )
