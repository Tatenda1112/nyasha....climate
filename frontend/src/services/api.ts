import axios from "axios";
import type {
  ARIMAXResult,
  AuthToken,
  ClimatePoint,
  ClimateZoneStat,
  ClimateZone,
  DashboardSummary,
  FarmerCreateInput,
  FarmersResponse,
  SimulationInputs,
  SimulationResult,
  User,
  ZoneMetrics
} from "../types";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "/",
  timeout: 30000
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("agririsk_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("agririsk_token");
      window.location.href = "/login";
    }
    return Promise.reject(error);
  }
);

export const login = async (email: string, password: string): Promise<AuthToken> => {
  const { data } = await api.post<AuthToken>("/api/v1/auth/login", { email, password });
  return data;
};

export const getMe = async (): Promise<User> => {
  const { data } = await api.get<User>("/api/v1/auth/me");
  return data;
};

export const getDashboardSummary = async (): Promise<DashboardSummary> => {
  const { data } = await api.get<DashboardSummary>("/api/v1/dashboard/summary");
  return data;
};

export const getClimateData = async (zone = "III", crop = "", yearFrom = 2000, yearTo = 2024): Promise<ClimatePoint[]> => {
  const params = new URLSearchParams({ zone, year_from: String(yearFrom), year_to: String(yearTo) });
  if (crop) params.append("crop", crop);
  const { data } = await api.get<ClimatePoint[]>(`/api/v1/climate/data?${params.toString()}`);
  return data;
};

export const getZones = async (): Promise<ClimateZone[]> => {
  const { data } = await api.get<ClimateZone[]>("/api/v1/climate/zones");
  return data;
};

export const getZoneStats = async (): Promise<ClimateZoneStat[]> => {
  const { data } = await api.get<ClimateZoneStat[]>("/api/v1/climate/zone-stats");
  return data;
};

export const predictGLM = async (payload: Record<string, unknown>) => {
  const { data } = await api.post("/api/v1/models/glm/predict", payload);
  return data;
};

export const predictPoissonGLM = async (payload: Record<string, unknown>) => {
  const { data } = await api.post("/api/v1/models/glm/poisson", payload);
  return data;
};

export const predictBinomialGLM = async (payload: Record<string, unknown>) => {
  const { data } = await api.post("/api/v1/models/glm/binomial", payload);
  return data;
};

export const forecastARIMAX = async (payload: Record<string, unknown>): Promise<ARIMAXResult> => {
  const { data } = await api.post<ARIMAXResult>("/api/v1/models/arimax/forecast", payload);
  return data;
};

export const getDiagnostics = async (zone = "III", crop = "Maize") => {
  const { data } = await api.get(`/api/v1/models/diagnostics?zone=${zone}&crop=${crop}`);
  return data;
};

export const exportModelResults = async (payload: Record<string, unknown>) => {
  const { data } = await api.post("/api/v1/models/export", payload, { timeout: 120000 });
  return data;
};

export const downloadReportFile = async (reportType: string, format: "pdf" | "word") => {
  const response = await api.get("/api/v1/reports/export", {
    params: { report_type: reportType, format },
    responseType: "blob",
    timeout: 120000
  });
  return response.data as Blob;
};

export const getInsuranceMetrics = async (): Promise<ZoneMetrics[]> => {
  const { data } = await api.get<ZoneMetrics[]>("/api/v1/insurance/metrics");
  return data;
};

export const simulatePolicy = async (payload: SimulationInputs): Promise<SimulationResult> => {
  const { data } = await api.post<SimulationResult>("/api/v1/simulator/run", payload);
  return data;
};

export const getFarmers = async (page = 1, size = 20, zone = "", education = ""): Promise<FarmersResponse> => {
  const params = new URLSearchParams({ page: String(page), size: String(size) });
  if (zone) params.append("zone", zone);
  if (education) params.append("education", education);
  const { data } = await api.get<FarmersResponse>(`/api/v1/farmers?${params.toString()}`);
  return data;
};

export const getAdoptionStats = async () => {
  const { data } = await api.get("/api/v1/farmers/adoption-stats");
  return data;
};

export const createFarmer = async (payload: FarmerCreateInput) => {
  const { data } = await api.post("/api/v1/farmers", payload);
  return data;
};

export const uploadClimateCsv = async (file: File) => {
  const csv_text = await file.text();
  const { data } = await api.post("/api/v1/data/upload/climate", { filename: file.name, csv_text });
  return data;
};

export const uploadFarmersCsv = async (file: File) => {
  const csv_text = await file.text();
  const { data } = await api.post("/api/v1/data/upload/farmers", { filename: file.name, csv_text });
  return data;
};

export const uploadPoliciesCsv = async (file: File) => {
  const csv_text = await file.text();
  const { data } = await api.post("/api/v1/data/upload/policies", { filename: file.name, csv_text });
  return data;
};

export const resetAllResults = async () => {
  const { data } = await api.post("/api/v1/data/reset", {}, { timeout: 120000 });
  return data;
};

export const getFarmerPolicy = async (id: number) => {
  const { data } = await api.get(`/api/v1/farmers/${id}/policy`);
  return data;
};

export const submitClaim = async (id: number, payload: { season: string; reported_yield: number; notes: string }) => {
  const { data } = await api.post(`/api/v1/farmers/${id}/claim`, payload);
  return data;
};

export default api;
