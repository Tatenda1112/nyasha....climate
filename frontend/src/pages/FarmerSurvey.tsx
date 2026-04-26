import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";

import Badge from "../components/Badge";
import Layout from "../components/Layout";
import LoadingSpinner from "../components/LoadingSpinner";
import { createFarmer, getAdoptionStats, getFarmers } from "../services/api";
import type { FarmerCreateInput } from "../types";

export default function FarmerSurvey() {
  const [page, setPage] = useState(1);
  const [zone, setZone] = useState("");
  const [education, setEducation] = useState("");
  const [message, setMessage] = useState("");
  const queryClient = useQueryClient();

  const { register, handleSubmit, reset } = useForm<FarmerCreateInput>({
    defaultValues: {
      name: "",
      zone: "Zone III",
      farm_size_ha: 1.5,
      education_level: "Secondary",
      adopted_insurance: false,
      trust_score: 2.5,
      climate_awareness: 3.0,
      age: 40
    }
  });

  const farmers = useQuery({ queryKey: ["farmers", page, zone, education], queryFn: () => getFarmers(page, 20, zone, education), retry: 1 });
  const stats = useQuery({ queryKey: ["adoption-stats"], queryFn: getAdoptionStats, retry: 1 });

  const createMutation = useMutation({
    mutationFn: createFarmer,
    onSuccess: () => {
      setMessage("Farmer added successfully.");
      reset();
      queryClient.invalidateQueries({ queryKey: ["farmers"] });
      queryClient.invalidateQueries({ queryKey: ["adoption-stats"] });
    },
    onError: (error) => {
      setMessage(`Failed to add farmer: ${(error as Error).message}`);
    }
  });

  if (farmers.isLoading || stats.isLoading) return <LoadingSpinner />;

  if (farmers.isError || stats.isError || !farmers.data || !stats.data) {
    return (
      <Layout topbarTitle="Farmer Survey" topbarSubtitle="Smallholder profile and adoption insights">
        <div className="card"><div className="info-strip">Failed to load farmer survey data from backend.</div></div>
      </Layout>
    );
  }

  return (
    <Layout topbarTitle="Farmer Survey" topbarSubtitle="Smallholder profile and adoption insights">
      <div className="card">
        <div className="card-title">ADD FARMER ENTRY</div>
        <form onSubmit={handleSubmit((values) => createMutation.mutate(values))}>
          <div className="frow fc3">
            <div className="fl"><label>Name</label><input className="fi" {...register("name", { required: true })} /></div>
            <div className="fl"><label>Zone</label><select className="fi" {...register("zone")}><option>Zone I</option><option>Zone II</option><option>Zone III</option><option>Zone IV</option><option>Zone V</option></select></div>
            <div className="fl"><label>Farm size (ha)</label><input className="fi" type="number" step="0.1" {...register("farm_size_ha", { valueAsNumber: true })} /></div>
          </div>
          <div className="frow fc3">
            <div className="fl"><label>Education</label><select className="fi" {...register("education_level")}><option>Primary</option><option>Secondary</option><option>Tertiary</option></select></div>
            <div className="fl"><label>Trust score (1-4)</label><input className="fi" type="number" step="0.1" {...register("trust_score", { valueAsNumber: true })} /></div>
            <div className="fl"><label>Climate awareness (1-5)</label><input className="fi" type="number" step="0.1" {...register("climate_awareness", { valueAsNumber: true })} /></div>
          </div>
          <div className="frow fc3">
            <div className="fl"><label>Age</label><input className="fi" type="number" {...register("age", { valueAsNumber: true })} /></div>
            <div className="fl"><label>Adopted insurance</label><select className="fi" {...register("adopted_insurance", { setValueAs: (v) => v === "true" })}><option value="false">No</option><option value="true">Yes</option></select></div>
            <div className="fl" style={{ display: "flex", alignItems: "end" }}><button className="btn-p" type="submit" disabled={createMutation.isPending}>Save farmer</button></div>
          </div>
        </form>
        {message ? <div className="info-strip" style={{ marginTop: 10 }}>{message}</div> : null}
      </div>

      <div className="stat-row g2">
        <div className="card">
          <div className="card-title">ADOPTION BY ZONE</div>
          {stats.data.by_zone.map((z: { zone: string; adoption_rate: number }) => (
            <div key={z.zone} className="bar-row"><span className="bar-label">{z.zone}</span><div className="bar-track"><div className="bar-fill" style={{ width: `${z.adoption_rate}%` }} /></div><span className="bar-val">{z.adoption_rate}%</span></div>
          ))}
        </div>
        <div className="card">
          <div className="card-title">ADOPTION BY EDUCATION</div>
          {stats.data.by_education.map((e: { education_level: string; adoption_rate: number }) => (
            <div key={e.education_level} className="bar-row"><span className="bar-label">{e.education_level}</span><div className="bar-track"><div className="bar-fill" style={{ width: `${e.adoption_rate}%` }} /></div><span className="bar-val">{e.adoption_rate}%</span></div>
          ))}
        </div>
      </div>

      <div className="card">
        <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
          <select className="fsel" value={zone} onChange={(e) => setZone(e.target.value)}>
            <option value="">All zones</option><option>Zone I</option><option>Zone II</option><option>Zone III</option><option>Zone IV</option><option>Zone V</option>
          </select>
          <select className="fsel" value={education} onChange={(e) => setEducation(e.target.value)}>
            <option value="">All education</option><option>Primary</option><option>Secondary</option><option>Tertiary</option>
          </select>
        </div>
        <table className="tbl">
          <thead><tr><th>Name</th><th>Zone</th><th>Age</th><th>Education</th><th>Adopted</th><th>Trust Score</th><th>Climate Awareness</th></tr></thead>
          <tbody>
            {farmers.data.items.map((f) => (
              <tr key={f.id}>
                <td>{f.name}</td><td>{f.zone}</td><td>{f.age}</td><td>{f.education_level}</td>
                <td><Badge value={f.adopted_insurance ? "Sustainable" : "NS"} /></td>
                <td>{f.trust_score}</td><td>{f.climate_awareness}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div style={{ marginTop: 10, display: "flex", gap: 8 }}>
          <button className="btn-s" onClick={() => setPage((p) => Math.max(1, p - 1))}>Prev</button>
          <button className="btn-s" onClick={() => setPage((p) => p + 1)}>Next</button>
          <span style={{ fontSize: 11, color: "#777" }}>Page {farmers.data.page} / Total {farmers.data.total}</span>
        </div>
      </div>
    </Layout>
  );
}
