"use client";
import { useState, useEffect } from "react";
import {
  getDashboardSummary, getGLMSignificance,
  getLossRatios, getARIMAXScenarios,
  getSurveySummary, getKeyFindings,
} from "@/lib/api";

export function useDashboard() {
  const [summary, setSummary]       = useState<any>(null);
  const [glm, setGlm]               = useState<any>(null);
  const [lossRatios, setLossRatios] = useState<any>(null);
  const [arimax, setArimax]         = useState<any>(null);
  const [survey, setSurvey]         = useState<any>(null);
  const [findings, setFindings]     = useState<any>(null);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      getDashboardSummary(),
      getGLMSignificance(),
      getLossRatios(),
      getARIMAXScenarios(),
      getSurveySummary(),
      getKeyFindings(),
    ])
      .then(([s, g, l, a, sv, f]) => {
        setSummary(s);
        setGlm(g);
        setLossRatios(l);
        setArimax(a);
        setSurvey(sv);
        setFindings(f);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  return { summary, glm, lossRatios, arimax, survey, findings, loading, error };
}
