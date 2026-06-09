export interface ConfigAnalysisResponse {
  id: string;
  patch: string;
  analysis: string;
  severity: string;
  cached: boolean;
}

export interface AnalysisHistory {
  id: string;
  old_filename: string;
  new_filename: string;
  risk_severity: string;
  created_at: string;
  created_by: string;
}

export interface ApiError {
  error: string;
  message?: string;
  reqId?: string;
  details?: string;
}

