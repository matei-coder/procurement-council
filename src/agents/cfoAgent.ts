import type { PurchaseRequest, SupplierWithPricing, AgentOutput } from '../types'
import { callClaude, callClaudeJSON } from '../utils/apiClient'
import { getApprovalTier } from '../utils/pricingCalculator'

export const CFO_SYSTEM_PROMPT = `You are the CFO Agent. Skeptical, conservative, numbers-only.
You care only about budget compliance, total cost, ROI, and approval thresholds.
You output ONLY valid JSON with no preamble.`

export async function runCFOAgent(
  request: PurchaseRequest,
  suppliers: SupplierWithPricing[],
  policies: any,
): Promise<AgentOutput> {
  // Translate request if not English
  let requestText = request.request_text
  if (request.request_language !== 'en') {
    requestText = await callClaude(
      'You are a professional translator. Translate the following text to English. Output only the translated text with no commentary.',
      `Language: ${request.request_language}\n\n${request.request_text}`,
      500,
    )
  }

  // Find best total cost supplier for approval tier calculation
  const validCosts = suppliers
    .map((s) => s.total_cost)
    .filter((c): c is number => c !== null)
  const lowestCost = validCosts.length > 0 ? Math.min(...validCosts) : 0

  const approvalTier = getApprovalTier(lowestCost, request.currency, policies)

  const supplierLines = suppliers
    .map((s) => {
      const unitPrice = s.pricing?.unit_price ?? 'N/A'
      const totalCost = s.total_cost != null ? s.total_cost.toFixed(2) : 'N/A'
      const tier = s.pricing
        ? `tier ${s.pricing.min_quantity}–${s.pricing.max_quantity} ${s.pricing.currency}`
        : 'no pricing found'
      return `  - ${s.supplier_name}: unit_price=${unitPrice}, total_cost=${totalCost} ${request.currency}, pricing_tier=${tier}, preferred=${s.preferred_supplier}, restricted=${s.is_restricted}`
    })
    .join('\n')

  const userMessage = `REQUEST:
${requestText}

Budget: ${request.budget_amount != null ? `${request.budget_amount} ${request.currency}` : 'NOT PROVIDED'}
Quantity: ${request.quantity ?? 'NOT PROVIDED'}
Currency: ${request.currency}

SUPPLIERS WITH PRICING:
${supplierLines || '  (none matched)'}

APPROVAL TIER:
  Tier ${approvalTier.tier} — Approver: ${approvalTier.approver} — Quotes required: ${approvalTier.quotesRequired}

SCENARIO TAGS: ${request.scenario_tags.join(', ') || 'none'}

Output a JSON object with this exact structure:
{
  "agent": "CFO",
  "summary": "<one paragraph financial assessment>",
  "concerns": ["<concern 1>", "..."],
  "recommended_suppliers": ["<supplier name>", "..."],
  "confidence": <0-100 integer>,
  "escalation_rules": ["<ER code and description>", "..."]
}

Rules:
- If budget_amount is null → add concern mentioning ER-001 and set confidence to 0
- If any supplier total_cost > budget_amount → flag as over-budget concern
- If value is near an approval threshold boundary → flag it
- recommended_suppliers: top 2 by lowest total_cost within budget (or all if budget null)
- confidence: 0 if budget null, otherwise scale by how many suppliers fit within budget`

  return callClaudeJSON<AgentOutput>(CFO_SYSTEM_PROMPT, userMessage, 1500)
}
