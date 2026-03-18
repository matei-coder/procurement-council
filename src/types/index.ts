export interface PurchaseRequest {
  request_id: string
  created_at: string
  request_channel: string
  request_language: string
  business_unit: string
  country: string
  category_l1: string
  category_l2: string
  request_text: string
  quantity: number | null
  unit_of_measure: string
  currency: 'EUR' | 'CHF' | 'USD'
  budget_amount: number | null
  required_by_date: string
  preferred_supplier_mentioned: string | null
  incumbent_supplier: string | null
  delivery_countries: string[]
  data_residency_constraint: boolean
  esg_requirement: boolean
  scenario_tags: string[]
}

export interface Supplier {
  supplier_id: string
  supplier_name: string
  category_l1: string
  category_l2: string
  country_hq: string
  service_regions: string[]
  currency: string
  pricing_model: string
  quality_score: number
  risk_score: number
  esg_score: number
  preferred_supplier: boolean
  is_restricted: boolean
  restriction_reason: string
  capacity_per_month: number
}

export interface SupplierWithPricing extends Supplier {
  pricing: PricingRow | null
  total_cost: number | null
  region: string
}

export interface PricingRow {
  pricing_id: string
  supplier_id: string
  category_l1: string
  category_l2: string
  region: 'EU' | 'Americas' | 'APAC' | 'MEA'
  currency: string
  pricing_model: string
  min_quantity: number
  max_quantity: number
  unit_price: number
  moq: number
  standard_lead_time_days: number
  expedited_lead_time_days: number
  expedited_unit_price: number
  valid_from: string
  valid_to: string
}

export interface Category {
  category_l1: string
  category_l2: string
  category_description: string
  typical_unit: string
  pricing_model: string
}

export interface HistoricalAward {
  award_id: string
  request_id: string
  award_date: string
  supplier_id: string
  supplier_name: string
  total_value: number
  awarded: boolean
  award_rank: number
  decision_rationale: string
  policy_compliant: boolean
  preferred_supplier_used: boolean
  escalation_required: boolean
  escalated_to: string
  savings_pct: number
  lead_time_days: number
}

export interface AgentOutput {
  agent: string
  summary: string
  concerns: string[]
  recommended_suppliers: string[]
  confidence: number
  escalation_rules: string[]
  raw?: string
}

export interface CouncilDecision {
  request_id: string
  timestamp: string
  recommended_supplier: string
  total_price: number
  lead_time_days: number
  compliance_status: 'COMPLIANT' | 'ESCALATE' | 'BLOCKED'
  escalation_rules_triggered: string[]
  escalation_targets: string[]
  confidence_score: number
  audit_rationale: string
  agent_outputs: AgentOutput[]
  agent_consensus: Record<string, boolean>
}

export interface AllData {
  requests: PurchaseRequest[]
  suppliers: Supplier[]
  pricing: PricingRow[]
  categories: Category[]
  policies: any
  historicalAwards: HistoricalAward[]
}
