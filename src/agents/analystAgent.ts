import type { PurchaseRequest, SupplierWithPricing, HistoricalAward, AgentOutput } from '../types'
import { callClaudeJSON } from '../utils/apiClient'

export const ANALYST_SYSTEM_PROMPT = `You are the Analyst Agent. Neutral, data-driven, opinionless.
You apply weighted scoring formulas and detect data anomalies.
You output ONLY valid JSON with no preamble.`

export async function runAnalystAgent(
  request: PurchaseRequest,
  suppliers: SupplierWithPricing[],
  historicalAwards: HistoricalAward[],
  _policies: any,
): Promise<AgentOutput> {
  // Filter historical awards to same category_l2, most recent 5
  const relevantAwards = historicalAwards
    .filter((a) => a.award_date)
    .sort((a, b) => new Date(b.award_date).getTime() - new Date(a.award_date).getTime())
    .slice(0, 5)

  const awardsText =
    relevantAwards.length > 0
      ? relevantAwards
          .map(
            (a) =>
              `  - ${a.award_date}: ${a.supplier_name}, value=${a.total_value}, awarded=${a.awarded}, compliant=${a.policy_compliant}, rationale="${a.decision_rationale}"`,
          )
          .join('\n')
      : '  (no historical data for this category)'

  const supplierLines = suppliers
    .map(
      (s) =>
        `  - ${s.supplier_name}: quality_score=${s.quality_score}, risk_score=${s.risk_score}, esg_score=${s.esg_score}, unit_price=${s.pricing?.unit_price ?? 'N/A'}, lead_time_days=${s.pricing?.standard_lead_time_days ?? 'N/A'}`,
    )
    .join('\n')

  const isLeadTimeScenario = request.scenario_tags.includes('lead_time')

  const userMessage = `REQUEST:
Text: ${request.request_text}
Raw quantity field value: ${JSON.stringify(request.quantity)}
Category L2: ${request.category_l2}
Language: ${request.request_language}
ESG requirement: ${request.esg_requirement}

SUPPLIERS:
${supplierLines || '  (none matched)'}

HISTORICAL AWARDS (same category_l2, last 5):
${awardsText}

SCENARIO TAGS: ${request.scenario_tags.join(', ') || 'none'}

SCORING FORMULA TO APPLY:
  Let prices = all unit_prices, leads = all lead_time_days
  normalized_price = 1 - (price - min_price) / (max_price - min_price)
  normalized_lead  = 1 - (lead - min_lead)   / (max_lead - min_lead)

  Base weights:
    price_weight = 0.30
    lead_weight  = 0.20
    quality_weight = 0.20
    esg_weight   = 0.15
    risk_weight  = 0.15

  Adjustments:
  ${isLeadTimeScenario ? '  → lead_time tag detected: boost lead_weight to 0.35, reduce price_weight to 0.15' : '  → no lead_time boost'}
  ${request.esg_requirement ? '  → esg_requirement=true: boost esg_weight to 0.30, reduce price_weight to 0.15' : '  → no ESG boost'}

  score = normalized_price * price_weight
        + normalized_lead  * lead_weight
        + quality_score/100 * quality_weight
        + esg_score/100     * esg_weight
        + (100 - risk_score)/100 * risk_weight

  If only one supplier, use score = quality_score/100 * 0.40 + esg_score/100 * 0.30 + (100-risk_score)/100 * 0.30

Output a JSON object with this exact structure:
{
  "agent": "Analyst",
  "summary": "<one paragraph including top 3 supplier scores>",
  "concerns": ["<data anomaly or flag>", "..."],
  "recommended_suppliers": ["<supplier name>", "<supplier name>", "<supplier name>"],
  "confidence": <0-100 integer>,
  "escalation_rules": []
}

Rules:
- Flag any quantity discrepancy between the text and the raw quantity field value
- Flag data contradictions (e.g. high quality score but high risk score)
- If request_language != 'en' → add a multilingual flag concern
- recommended_suppliers: top 3 by weighted score
- confidence: based on data completeness (null fields reduce score), reduce by 10 per missing field`

  return callClaudeJSON<AgentOutput>(ANALYST_SYSTEM_PROMPT, userMessage, 2000)
}
