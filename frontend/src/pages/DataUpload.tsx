import { useState } from "react";

import Layout from "../components/Layout";
import { resetAllResults, uploadClimateCsv, uploadFarmersCsv, uploadPoliciesCsv } from "../services/api";

export default function DataUpload() {
  const [climateFile, setClimateFile] = useState<File | null>(null);
  const [farmersFile, setFarmersFile] = useState<File | null>(null);
  const [policiesFile, setPoliciesFile] = useState<File | null>(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [resetting, setResetting] = useState(false);

  const upload = async (kind: "climate" | "farmers" | "policies") => {
    setLoading(true);
    setMessage("");
    try {
      if (kind === "climate" && climateFile) {
        const res = await uploadClimateCsv(climateFile);
        const missing = Array.isArray(res.missing_required_columns) ? res.missing_required_columns : [];
        const suffix = missing.length ? ` Missing required columns: ${missing.join(", ")}` : "";
        setMessage(`${res.message} (${res.rows} rows).${suffix}`);
      }
      if (kind === "farmers" && farmersFile) {
        const res = await uploadFarmersCsv(farmersFile);
        setMessage(`${res.message} (${res.rows} rows)`);
      }
      if (kind === "policies" && policiesFile) {
        const res = await uploadPoliciesCsv(policiesFile);
        setMessage(`${res.message} (${res.rows} rows)`);
      }
    } catch (error) {
      const err = error as {
        response?: { data?: { detail?: string } };
        message?: string;
      };
      setMessage(err.response?.data?.detail || err.message || "Upload failed");
    } finally {
      setLoading(false);
    }
  };

  const resetAll = async () => {
    const ok = window.confirm("Reset all uploaded data back to seeded baseline?");
    if (!ok) return;

    setResetting(true);
    setMessage("");
    try {
      const res = await resetAllResults();
      setMessage(res?.message ?? "Reset completed.");
      window.setTimeout(() => window.location.reload(), 150);
    } catch (error) {
      const err = error as {
        response?: { data?: { detail?: string } };
        message?: string;
      };
      setMessage(err.response?.data?.detail || err.message || "Reset failed");
    } finally {
      setResetting(false);
    }
  };

  return (
    <Layout
      topbarTitle="Data Upload"
      topbarSubtitle="Import CSV datasets for testing"
      topbarRight={
        <button className="btn-s" disabled={resetting} onClick={resetAll}>
          {resetting ? "Resetting..." : "Reset all results"}
        </button>
      }
    >
      <div className="card">
        <div className="card-title">CSV IMPORTS</div>
        <div className="frow fc2">
          <div className="fl">
            <label>Climate records CSV</label>
            <input className="fi" type="file" accept=".csv" onChange={(e) => setClimateFile(e.target.files?.[0] ?? null)} />
            <button className="btn-p" style={{ marginTop: 8 }} disabled={!climateFile || loading} onClick={() => upload("climate")}>
              Upload climate data
            </button>
          </div>
          <div className="fl">
            <label>Farmers CSV</label>
            <input className="fi" type="file" accept=".csv" onChange={(e) => setFarmersFile(e.target.files?.[0] ?? null)} />
            <button className="btn-p" style={{ marginTop: 8 }} disabled={!farmersFile || loading} onClick={() => upload("farmers")}>
              Upload farmers data
            </button>
          </div>
        </div>
        <div className="frow fc2">
          <div className="fl">
            <label>Policies CSV</label>
            <input className="fi" type="file" accept=".csv" onChange={(e) => setPoliciesFile(e.target.files?.[0] ?? null)} />
            <button className="btn-p" style={{ marginTop: 8 }} disabled={!policiesFile || loading} onClick={() => upload("policies")}>
              Upload policies data
            </button>
          </div>
        </div>
        <div className="info-strip" style={{ marginTop: 12 }}>
          Required files: climate CSV, farmers CSV, insurance policies CSV. Uploading replaces existing records for that table.
        </div>
        {message ? <div className="info-strip">{message}</div> : null}
      </div>
    </Layout>
  );
}
