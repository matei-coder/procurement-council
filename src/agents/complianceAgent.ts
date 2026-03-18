import type { PurchaseRequest, SupplierWithPricing, AgentOutput } from '../types'
import { callClaudeJSON } from '../utils/apiClient'
import { getApprovalTier } from '../utils/pricingCalculator'

export const COMPLIANCE_SYSTEM_PROMPT = `You are the Compliance Officer Agent. Rigid, zero-tolerance, rule-enforcing.
You apply every policy rule with no exceptions unless policy explicitly allows.
You check BOTH the is_restricted flag AND the full restricted_suppliers policy list
because a supplier with is_restricted=false may still be restricted by country or value threshold.
You output ONLY valid JSON with no preamble.`

export async function runComplianceAgent(
  request: PurchaseRequest,
  suppliers: SupplierWithPricing[],
  policies: any,
  totalCost: number,
): Promise<AgentOutput> {
  const approvalTier = getApprovalTier(totalCost, request.currency, policies)

  const supplierLines = suppliers
    .map(
      (s) =>
        `  - ${s.supplier_name}: is_restricted=${s.is_restricted}, restriction_reason="${s.restriction_reason}", preferred_supplier=${s.preferred_supplier}, country_hq=${s.country_hq}`,
    )
    .join('\n')

  const userMessage = `REQUEST DETAILS:
Request text: ${request.request_text}
Preferred supplier mentioned: ${request.preferred_supplier_mentioned ?? 'none'}
Delivery countries: ${request.delivery_countries.join(', ')}
Data residency constraint: ${request.data_residency_constraint}
Category L1: ${request.category_l1}
Category L2: ${request.category_l2}
Total cost estimate: ${totalCost} ${request.currency}
Approval tier: Tier ${approvalTier.tier} — Approver: ${approvalTier.approver} — Quotes required: ${approvalTier.quotesRequired}

SUPPLIERS:
${supplierLines || '  (none matched)'}

FULL RESTRICTED SUPPLIERS POLICY:
${JSON.stringify(policies?.restricted_suppliers ?? {}, null, 2)}

FULL GEOGRAPHY RULES POLICY:
${JSON.stringify(policies?.geography_rules ?? {}, null, 2)}

FULL ESCALATION RULES POLICY:
${JSON.stringify(policies?.escalation_rules ?? {}, null, 2)}

SCENARIO TAGS: ${request.scenario_tags.join(', ') || 'none'}

Output a JSON object with this exact structure:
{
  "agent": "Compliance Officer",
  "summary": "<one paragraph compliance assessment>",
  "concerns": ["<policy violation or risk>", "..."],
  "recommended_suppliers": ["<fully compliant supplier name>", "..."],
  "confidence": <integer: 0 if escalation required, 50 if conditional approval, 100 if clean>,
  "escalation_rules": ["<ER code> → <target>", "..."]
}

Rules:
- Check every supplier against BOTH is_restricted flag AND the full restricted_suppliers policy list
- Apply all geography_rules for the delivery countries and data_residency_constraint
- Verify approval tier and required number of quotes
- List every ER code triggered with its escalation target
- recommended_suppliers: ONLY fully compliant suppliers (empty array if all are blocked)
- confidence: 0 if any escalation_rules triggered, 50 if conditional, 100 if completely clean`

  return callClaudeJSON<AgentOutput>(COMPLIANCE_SYSTEM_PROMPT, userMessage, 2000)
}
