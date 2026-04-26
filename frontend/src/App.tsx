import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";

import ProtectedRoute from "./components/ProtectedRoute";
import ARIMAXForecasts from "./pages/ARIMAXForecasts";
import DataUpload from "./pages/DataUpload";
import Dashboard from "./pages/Dashboard";
import FarmerSurvey from "./pages/FarmerSurvey";
import InsurancePerformance from "./pages/InsurancePerformance";
import Login from "./pages/Login";
import PolicySimulator from "./pages/PolicySimulator";
import Reports from "./pages/Reports";
import YieldModelling from "./pages/YieldModelling";
import ZoneAnalysis from "./pages/ZoneAnalysis";

export default function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
        />
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/zones" element={<ProtectedRoute><ZoneAnalysis /></ProtectedRoute>} />
        <Route path="/yield-modelling" element={<ProtectedRoute><YieldModelling /></ProtectedRoute>} />
        <Route path="/insurance-performance" element={<ProtectedRoute><InsurancePerformance /></ProtectedRoute>} />
        <Route path="/arimax-forecasts" element={<ProtectedRoute><ARIMAXForecasts /></ProtectedRoute>} />
        <Route path="/farmer-survey" element={<ProtectedRoute><FarmerSurvey /></ProtectedRoute>} />
        <Route path="/policy-simulator" element={<ProtectedRoute><PolicySimulator /></ProtectedRoute>} />
        <Route path="/data-upload" element={<ProtectedRoute><DataUpload /></ProtectedRoute>} />
        <Route path="/reports" element={<ProtectedRoute><Reports /></ProtectedRoute>} />
      </Routes>
    </BrowserRouter>
  );
}
