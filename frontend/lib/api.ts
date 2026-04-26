const BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("token");
}

async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${BASE}${path}`, { ...options, headers });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "Request failed");
  }
  return res.json();
}

// ── Auth ──────────────────────────────────────────────────────────────────────
export async function login(email: string, password: string) {
  const form = new URLSearchParams({ username: email, password });
  const res = await fetch(`${BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: form.toString(),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Login failed");
  }
  return res.json() as Promise<{ access_token: string; token_type: string; user: UserInfo }>;
}

export async function register(data: {
  email: string;
  password: string;
  full_name?: string;
  institution?: string;
}) {
  return apiFetch<{ access_token: string; user: UserInfo }>("/auth/register", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export async function getMe() {
  return apiFetch<UserInfo>("/auth/me");
}

// ── Dashboard ─────────────────────────────────────────────────────────────────
export const getDashboardSummary   = () => apiFetch<any>("/dashboard/summary");
export const getGLMSignificance    = () => apiFetch<any>("/dashboard/glm-significance");
export const getLossRatios         = () => apiFetch<any>("/dashboard/loss-ratios");
export const getARIMAXScenarios    = () => apiFetch<any>("/dashboard/arimax-scenarios");
export const getSurveySummary      = () => apiFetch<any>("/dashboard/survey-summary");
export const getKeyFindings        = () => apiFetch<any>("/dashboard/key-findings");

// ── Zones ─────────────────────────────────────────────────────────────────────
export const getAllZones      = () => apiFetch<any[]>("/zones");
export const getZone         = (name: string) => apiFetch<any>(`/zones/${encodeURIComponent(name)}`);
export const getClimateTrends = () => apiFetch<any>("/zones/climate-trends");

// ── GLM ───────────────────────────────────────────────────────────────────────
export const getGammaGLM        = () => apiFetch<any>("/glm/gamma");
export const getGLMDiagnostics  = () => apiFetch<any>("/glm/diagnostics");
export const getCorrelation     = () => apiFetch<any>("/glm/correlation-matrix");
export const runGLM             = () => apiFetch<any>("/glm/run", { method: "POST" });

// ── ARIMAX ────────────────────────────────────────────────────────────────────
export const getARIMAXResults  = () => apiFetch<any>("/arimax/results");
export const getARIMAXScenariosFull = () => apiFetch<any>("/arimax/scenarios");
export const runARIMAXForecast = (body: any) =>
  apiFetch<any>("/arimax/forecast", { method: "POST", body: JSON.stringify(body) });

// ── Simulator ─────────────────────────────────────────────────────────────────
export const runSimulation      = (body: any) =>
  apiFetch<any>("/simulator/run", { method: "POST", body: JSON.stringify(body) });
export const getSimulationHistory = () => apiFetch<any>("/simulator/history");

// ── Survey ────────────────────────────────────────────────────────────────────
export const getSurveyData    = () => apiFetch<any>("/survey/data");
export const getSurveyFull    = () => apiFetch<any>("/survey/summary");

export interface UserInfo {
  id: string;
  email: string;
  full_name: string | null;
  role: string;
  institution: string | null;
}
