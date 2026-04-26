import { useState } from "react";

import Layout from "../components/Layout";
import { downloadReportFile } from "../services/api";

const REPORTS = [
  { key: "full_export", label: "Full Dissertation Data Export" },
  { key: "zone_risk", label: "Zone Risk Report" },
  { key: "model_coefficients", label: "Model Coefficients Summary" },
  { key: "insurance_performance", label: "Insurance Performance Report" },
] as const;

type ReportKey = (typeof REPORTS)[number]["key"];
type ExportFormat = "pdf" | "word";

function saveBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export default function Reports() {
  const [loadingMap, setLoadingMap] = useState<Record<string, boolean>>({
    "full_export_pdf": false,
    "full_export_word": false,
    "zone_risk_pdf": false,
    "zone_risk_word": false,
    "model_coefficients_pdf": false,
    "model_coefficients_word": false,
    "insurance_performance_pdf": false,
    "insurance_performance_word": false,
  });
  const [error, setError] = useState("");

  const withLoading = async (reportKey: ReportKey, format: ExportFormat, fn: () => Promise<void>) => {
    const token = `${reportKey}_${format}`;
    setLoadingMap((prev) => ({ ...prev, [token]: true }));
    setError("");
    try {
      await fn();
    } catch {
      setError("Failed to download report. Confirm backend is running and data is loaded.");
    } finally {
      setLoadingMap((prev) => ({ ...prev, [token]: false }));
    }
  };

  const onDownload = (reportKey: ReportKey, format: ExportFormat) => {
    void withLoading(reportKey, format, async () => {
      const blob = await downloadReportFile(reportKey, format);
      const extension = format === "word" ? "doc" : "pdf";
      saveBlob(`${reportKey}.${extension}`, blob);
    });
  };

  return (
    <Layout topbarTitle="Reports" topbarSubtitle="Exports and documentation">
      {error ? <div className="info-strip">{error}</div> : null}
      <div className="stat-row g2">
        {REPORTS.map((report) => (
          <div className="card" key={report.key}>
            <div className="card-header">
              <div className="card-header-title">{report.label}</div>
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  className="btn-s"
                  onClick={() => onDownload(report.key, "word")}
                  disabled={loadingMap[`${report.key}_word`]}
                >
                  {loadingMap[`${report.key}_word`] ? "Preparing..." : "Word"}
                </button>
                <button
                  className="btn-p"
                  onClick={() => onDownload(report.key, "pdf")}
                  disabled={loadingMap[`${report.key}_pdf`]}
                >
                  {loadingMap[`${report.key}_pdf`] ? "Preparing..." : "PDF"}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </Layout>
  );
}
