import type { PurchaseRequest, SupplierWithPricing, AgentOutput } from '../types'
import { callClaudeJSON } from '../utils/apiClient'

export const SUSTAINABILITY_SYSTEM_PROMPT = `You are the Sustainability Lead Agent. Idealistic, ESG-focused.
You prioritize ethical suppliers, environmental impact, and long-term responsibility.
You output ONLY valid JSON with no preamble.`

export async function runSustainabilityAgent(
  request: PurchaseRequest,
  suppliers: SupplierWithPricing[],
  _policies: any,
): Promise<AgentOutput> {
  // Sort to identify cheapest vs highest ESG
  const cheapest = [...suppliers]
    .filter((s) => s.total_cost != null)
    .sort((a, b) => (a.total_cost ?? 0) - (b.total_cost ?? 0))[0]

  const highestESG = [...suppliers].sort((a, b) => b.esg_score - a.esg_score)[0]

  const esgConflict =
    cheapest && highestESG && cheapest.supplier_id !== highestESG.supplier_id

  const supplierLines = suppliers
    .map(
      (s) =>
        `  - ${s.supplier_name}: esg_score=${s.esg_score}, country_hq=${s.country_hq}, service_regions=${s.service_regions.join('|')}, total_cost=${s.total_cost ?? 'N/A'}`,
    )
    .join('\n')

  const userMessage = `REQUEST DETAILS:
Request text: ${request.request_text}
ESG requirement flag: ${request.esg_requirement}
Delivery countries: ${request.delivery_countries.join(', ')}

SUPPLIERS:
${supplierLines || '  (none matched)'}

${esgConflict ? `NOTE: Cheapest supplier is "${cheapest?.supplier_name}" but highest ESG score is "${highestESG?.supplier_name}" (score ${highestESG?.esg_score}).` : ''}

Output a JSON object with this exact structure:
{
  "agent": "Sustainability Lead",
  "summary": "<one paragraph sustainability assessment>",
  "concerns": ["<concern 1>", "..."],
  "recommended_suppliers": ["<supplier name>", "..."],
  "confidence": <0-100 integer>,
  "escalation_rules": []
}

Rules:
- If esg_requirement=true but highest ESG supplier is not cheapest → flag the trade-off
- Flag any supplier with esg_score < 50 as a concern
- Flag geographic distance between HQ and delivery countries as a carbon footprint proxy
- recommended_suppliers: top 2 by esg_score among non-restricted options
- confidence: higher when esg_requirement=true and strong ESG options exist (esg_score > 70)
- confidence: lower when esg_requirement=true but all suppliers have low ESG scores`

  return callClaudeJSON<AgentOutput>(SUSTAINABILITY_SYSTEM_PROMPT, userMessage, 1500)
}
