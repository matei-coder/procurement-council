import type {
  PurchaseRequest,
  AgentOutput,
  SupplierWithPricing,
  CouncilDecision,
} from '../types'
import { callClaudeJSON } from '../utils/apiClient'

export const ORCHESTRATOR_SYSTEM_PROMPT = `You are the Orchestrator Agent. You synthesize all agent opinions into a
final audit-ready procurement decision. You identify conflicts, build consensus,
and escalate when required. You output ONLY valid JSON matching CouncilDecision structure.`

export async function runOrchestratorAgent(
  request: PurchaseRequest,
  agentOutputs: AgentOutput[],
  suppliers: SupplierWithPricing[],
  _policies: any,
): Promise<CouncilDecision> {
  // Deduplicate all escalation rules across agents
  const allEscalationRules = [
    ...new Set(agentOutputs.flatMap((a) => a.escalation_rules)),
  ].filter(Boolean)

  const agentSummaries = agentOutputs
    .map(
      (a) => `AGENT: ${a.agent}
  Summary: ${a.summary}
  Concerns: ${a.concerns.join(' | ') || 'none'}
  Recommended suppliers: ${a.recommended_suppliers.join(', ') || 'none'}
  Confidence: ${a.confidence}
  Escalation rules: ${a.escalation_rules.join(', ') || 'none'}`,
    )
    .join('\n\n')

  const supplierScoreHints = suppliers
    .map((s) => `  ${s.supplier_name}: quality=${s.quality_score}, esg=${s.esg_score}`)
    .join('\n')

  const userMessage = `REQUEST SUMMARY:
  ID: ${request.request_id}
  Category: ${request.category_l1} → ${request.category_l2}
  Country: ${request.country}
  Budget: ${request.budget_amount != null ? `${request.budget_amount} ${request.currency}` : 'NOT PROVIDED'}
  Quantity: ${request.quantity ?? 'NOT PROVIDED'}

AGENT OUTPUTS:
${agentSummaries}

ALL ESCALATION RULES TRIGGERED (deduplicated):
${allEscalationRules.join('\n') || 'none'}

SUPPLIER QUALITY + ESG SCORES (for tiebreaking):
${supplierScoreHints || '  (none)'}

DECISION LOGIC:
1. If any escalation_rules were triggered across any agent → compliance_status = "ESCALATE"
2. If compliance agent found no compliant suppliers → compliance_status = "BLOCKED"
3. Otherwise → compliance_status = "COMPLIANT"
4. Count how many agents recommended each supplier → pick the most-recommended
5. On tie → prefer the supplier with highest (quality_score + esg_score)
6. agent_consensus: for each agent name, true if their top recommended_supplier matches the final decision
7. escalation_targets: extract the target role/person from each escalation rule string (e.g. "ER-002 → Procurement Manager" → "Procurement Manager")
8. audit_rationale: one clear paragraph readable by an auditor with zero system context

Output a JSON object with this EXACT structure (all fields required):
{
  "request_id": "${request.request_id}",
  "timestamp": "${new Date().toISOString()}",
  "recommended_supplier": "<supplier name or 'NONE' if blocked>",
  "total_price": <number>,
  "lead_time_days": <number>,
  "compliance_status": "<COMPLIANT|ESCALATE|BLOCKED>",
  "escalation_rules_triggered": ["<ER code>", "..."],
  "escalation_targets": ["<role>", "..."],
  "confidence_score": <0-100 integer, average of agent confidences weighted by their relevance>,
  "audit_rationale": "<one paragraph>",
  "agent_outputs": ${JSON.stringify(agentOutputs)},
  "agent_consensus": {${agentOutputs.map((a) => `"${a.agent}": <true|false>`).join(', ')}}
}`

  return callClaudeJSON<CouncilDecision>(ORCHESTRATOR_SYSTEM_PROMPT, userMessage, 3000)
}
