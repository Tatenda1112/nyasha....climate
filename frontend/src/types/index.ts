export interface User {
  id: number;
  email: string;
  name: string;
  role: string;
}

export interface AuthToken {
  access_token: string;
  token_type: string;
  user: User;
}

export interface GLMSummary {
  spei_coeff: number;
  spei_irr: number;
  spei_pvalue: number;
  rainfall_pvalue: number;
  temp_pvalue: number;
  correlation_spei_yield: number;
}

export interface ARIMAXScenarios {
  normal_yield: number;
  drought_yield: number;
  wet_yield: number;
  rmse: number;
  ljung_box_p: number;
  jarque_bera_p: number;
}

export interface ZoneLossRatio {
  zone: string;
  ratio: number;
}

export interface FarmerSummary {
  adopted_pct: number;
  climate_awareness_avg: number;
  trust_avg: number;
  avg_age: number;
}

export interface Alert {
  level: string;
  message: string;
  time: string;
}

export interface DashboardSummary {
  avg_rainfall: number;
  avg_yield: number;
  avg_spei: number;
  adoption_rate: number;
  total_observations?: number;
  total_farmers: number;
  study_period?: string;
  rainfall_sd: number;
  yield_range_min: number;
  yield_range_max: number;
  basis_risk_avg: number;
  glm_results: GLMSummary;
  arimax_scenarios: ARIMAXScenarios;
  scenario_inputs?: {
    normal: { rainfall_mm: number; spei: number };
    drought: { rainfall_mm: number; spei: number };
    wet: { rainfall_mm: number; spei: number };
  };
  uploaded_data_status?: {
    climate_connected: boolean;
    survey_connected: boolean;
    policies_connected: boolean;
    policies_rows: number;
  };
  loss_ratios_by_zone: ZoneLossRatio[];
  farmer_summary: FarmerSummary;
  alerts: Alert[];
}

export interface GLMCoefficient {
  predictor: string;
  coefficient: number;
  std_err: number;
  z_value: number;
  p_value: number;
  irr: number;
  significance: string;
}

export interface ARIMAXParam {
  name: string;
  coeff: number;
  p_value: number | null;
  significance: string;
}

export interface FitDiagnostics {
  rmse: number;
  ljung_box_p: number;
  ljung_box_status: string;
  jarque_bera_p: number;
  jarque_bera_status: string;
  aic?: number | null;
}

export interface Scenarios {
  normal: { yield: number; rainfall: number; spei: number };
  drought: { yield: number; rainfall: number; spei: number };
  wet: { yield: number; rainfall: number; spei: number };
}

export interface ARIMAXResult {
  predicted_yield: number;
  parameters: ARIMAXParam[];
  fit_diagnostics: FitDiagnostics;
  scenarios: Scenarios;
  no_data?: boolean;
  message?: string;
}

export interface SimulationInputs {
  zone: string;
  crop: string;
  rainfall_mm: number;
  temperature_c: number;
  drought_spei: number;
  premium_zwl: number;
  trigger_spei: number;
  max_payout_zwl: number;
  subsidy_pct: number;
}

export interface SimulationResult {
  predicted_yield: number;
  trigger_met: boolean;
  estimated_payout: number;
  loss_ratio: number;
  basis_risk: number;
  loss_ratio_status: string;
  recommendations: string[];
}

export interface ZoneMetrics {
  zone: string;
  avg_premium: number;
  avg_payout: number;
  claim_frequency: number;
  basis_risk: number;
  total_premiums: number;
  total_payouts: number;
  loss_ratio: number;
  status: string;
}

export interface Farmer {
  id: number;
  name: string;
  zone: string;
  age: number;
  education_level: string;
  adopted_insurance: boolean;
  trust_score: number;
  climate_awareness: number;
  farm_size_ha: number;
}

export interface FarmerCreateInput {
  name: string;
  zone: string;
  farm_size_ha: number;
  education_level: string;
  adopted_insurance: boolean;
  trust_score: number;
  climate_awareness: number;
  age: number;
}

export interface ClimateZone {
  name: string;
  rainfall_range: string;
  description: string;
  risk_level: string;
}

export interface ClimatePoint {
  year: number;
  rainfall_mm: number;
  temperature_c: number;
  drought_spei: number;
  yield_tonnes_ha: number;
}

export interface ClimateZoneStat {
  zone: string;
  avg_rainfall_mm: number;
  avg_yield_t_ha: number;
  avg_basis_risk: number;
}

export interface FarmersResponse {
  items: Farmer[];
  total: number;
  page: number;
  size: number;
}
