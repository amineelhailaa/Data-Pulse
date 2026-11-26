export interface KpiItem {
  key: string;
  label: string;
  value: number | null;
  unit: string;
  period: string;
  source: string;
  data_origin: string;
  delta?: number | null;
}

export interface OverviewResponse {
  kpis: KpiItem[];
  latest_quality_score: number | null;
  last_updated: string | null;
  sources_count: number;
}

export interface Indicator {
  source: string;
  indicator_code: string;
  indicator_name: string;
  category: string;
  period: string;
  period_type: string;
  value: number;
  unit: string;
  data_origin: string;
  collected_at: string;
}

export interface FxRate {
  rate_date: string;
  currency: string;
  buy_rate: number;
  sell_rate: number;
  mid_rate: number;
  source: string;
  data_origin: string;
}

export interface MarketIndex {
  trade_date: string;
  index_code: string;
  index_name: string;
  value: number;
  change_pct: number;
  volume_mad: number | null;
  source: string;
  data_origin: string;
}

export interface CkanDataset {
  dataset_id: string;
  title: string;
  organization: string;
  category: string;
  resource_count: number;
  formats: string;
  last_modified: string;
  url: string;
  data_origin: string;
}

export interface PipelineRun {
  run_id: string;
  trigger_type: string;
  started_at: string;
  finished_at: string | null;
  status: string;
  records_extracted: number;
  records_cleaned: number;
  duplicates_removed: number;
  nulls_fixed: number;
  quality_score: number;
  details: {
    mode?: string;
    sources?: Array<{
      source: string;
      origin: string;
      status: string;
      error?: string | null;
    }>;
    warnings?: string[];
  };
}

export interface ClaimVerification {
  cited_text: string;
  cited_number: number;
  status: "verified" | "rounded_match" | "mismatch" | "unverified";
  matched_metric: string | null;
  matched_source: string | null;
  matched_period: string | null;
  db_value: number | null;
  db_unit: string | null;
  difference: number | null;
}

export interface LlmProviderInfo {
  id: string;
  label: string;
  default_model: string;
}

export interface AiConfigResponse {
  configured: boolean;
  active_provider: string | null;
  active_model: string | null;
  providers: LlmProviderInfo[];
}

export interface AiSummaryResponse {
  id: number;
  topic: string;
  language: string;
  model_name: string;
  provider_mode: string;
  summary_text: string;
  verified_claims: number;
  total_claims: number;
  grounding_score: number;
  verification_status: string;
  claims: ClaimVerification[];
  evidence_used: Array<{
    code: string;
    label: string;
    source: string;
    period: string;
    value: number;
    unit: string;
  }>;
  created_at: string;
}
