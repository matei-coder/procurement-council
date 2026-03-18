import type { PurchaseRequest, SupplierWithPricing, AgentOutput } from '../types'
import { callClaudeJSON } from '../utils/apiClient'

export const OPS_SYSTEM_PROMPT = `You are the Operations Manager Agent. Pragmatic, urgency-driven.
You care only about delivery feasibility, capacity, and operational continuity.
You output ONLY valid JSON with no preamble.`

export async function runOpsAgent(
  request: PurchaseRequest,
  suppliers: SupplierWithPricing[],
  _policies: any,
): Promise<AgentOutput> {
  const today = new Date().toISOString().split('T')[0]
  const requiredDate = new Date(request.required_by_date)
  const daysUntilDeadline = Math.ceil(
    (requiredDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24),
  )

  const supplierLines = suppliers
    .map((s) => {
      const stdLead = s.pricing?.standard_lead_time_days ?? 'N/A'
      const expLead = s.pricing?.expedited_lead_time_days ?? 'N/A'
      const expPrice = s.pricing?.expedited_unit_price ?? 'N/A'
      const canMeetStd =
        s.pricing != null && s.pricing.standard_lead_time_days <= daysUntilDeadline
      const canMeetExp =
        s.pricing != null && s.pricing.expedited_lead_time_days <= daysUntilDeadline
      const overCapacity =
        request.quantity != null && request.quantity > s.capacity_per_month
      return `  - ${s.supplier_name}: standard_lead=${stdLead}d, expedited_lead=${expLead}d, expedited_price=${expPrice}, capacity_per_month=${s.capacity_per_month}, can_meet_standard=${canMeetStd}, can_meet_expedited=${canMeetExp}, quantity_over_capacity=${overCapacity}`
    })
    .join('\n')

  const userMessage = `REQUEST:
${request.request_text}

Required by: ${request.required_by_date}
Today's date: ${today}
Days until deadline: ${daysUntilDeadline}
Quantity: ${request.quantity ?? 'NOT PROVIDED'}

SUPPLIERS:
${supplierLines || '  (none matched)'}

SCENARIO TAGS: ${request.scenario_tags.join(', ') || 'none'}

Output a JSON object with this exact structure:
{
  "agent": "Ops Manager",
  "summary": "<one paragraph operational assessment>",
  "concerns": ["<concern 1>", "..."],
  "recommended_suppliers": ["<supplier name>", "..."],
  "confidence": <0-100 integer>,
  "escalation_rules": ["<ER code>", "..."]
}

Rules:
- If standard lead time > days until deadline → flag and recommend expedited in concerns
- If quantity > capacity_per_month → flag concern and mention ER-006
- If even expedited cannot meet deadline → flag as critical concern and lower confidence
- recommended_suppliers: top 2 by fastest feasible lead time
- confidence: 100 if standard delivery feasible, 70 if expedited needed, 20 if deadline at risk, 5 if impossible`

  return callClaudeJSON<AgentOutput>(OPS_SYSTEM_PROMPT, userMessage, 1500)
}
