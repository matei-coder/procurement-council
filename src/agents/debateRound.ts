import type { PurchaseRequest, AgentOutput, SupplierWithPricing } from '../types'
import { callClaudeJSON } from '../utils/apiClient'
import { CFO_SYSTEM_PROMPT } from './cfoAgent'
import { OPS_SYSTEM_PROMPT } from './opsAgent'
import { COMPLIANCE_SYSTEM_PROMPT } from './complianceAgent'
import { SUSTAINABILITY_SYSTEM_PROMPT } from './sustainabilityAgent'
import { ANALYST_SYSTEM_PROMPT } from './analystAgent'

const DEBATE_AGENTS = [
  { key: 'CFO', systemPrompt: CFO_SYSTEM_PROMPT },
  { key: 'Ops Manager', systemPrompt: OPS_SYSTEM_PROMPT },
  { key: 'Compliance Officer', systemPrompt: COMPLIANCE_SYSTEM_PROMPT },
  { key: 'Sustainability Lead', systemPrompt: SUSTAINABILITY_SYSTEM_PROMPT },
  { key: 'Analyst', systemPrompt: ANALYST_SYSTEM_PROMPT },
]

function buildDebateMessage(
  thisAgent: string,
  round1Outputs: AgentOutput[],
): string {
  const myOutput = round1Outputs.find((o) => o.agent === thisAgent)
  const otherAgents = round1Outputs.filter((o) => o.agent !== thisAgent)

  const otherSummaries = otherAgents
    .map(
      (a) => `${a.agent}:
  Summary: ${a.summary}
  Recommended: ${a.recommended_suppliers.join(', ') || 'none'}
  Concerns: ${a.concerns.join(' | ') || 'none'}
  Confidence: ${a.confidence}`,
    )
    .join('\n\n')

  return `You already gave your Round 1 assessment:
Summary: ${myOutput?.summary ?? '(none)'}
Recommended: ${myOutput?.recommended_suppliers.join(', ') ?? 'none'}
Confidence: ${myOutput?.confidence ?? 0}

OTHER AGENTS' ROUND 1 POSITIONS:
${otherSummaries}

Given what the other agents have said, do you revise your position?
Identify one specific point you disagree with and explain why.

Output a JSON object with the same AgentOutput structure:
{
  "agent": "${thisAgent}",
  "summary": "<revised or reaffirmed summary — mention the specific disagreement>",
  "concerns": ["<concern 1>", "..."],
  "recommended_suppliers": ["<supplier name>", "..."],
  "confidence": <0-100 integer>,
  "escalation_rules": ["<ER code>", "..."]
}`
}

export async function runDebateRound(
  _request: PurchaseRequest,
  round1Outputs: AgentOutput[],
  _suppliers: SupplierWithPricing[],
): Promise<AgentOutput[]> {
  const debatePromises = DEBATE_AGENTS.map(({ key, systemPrompt }) =>
    callClaudeJSON<AgentOutput>(
      systemPrompt,
      buildDebateMessage(key, round1Outputs),
      1500,
    ).catch((err) => {
      console.error(`Debate round failed for ${key}:`, err)
      // Fall back to the round 1 output on error
      return (
        round1Outputs.find((o) => o.agent === key) ?? {
          agent: key,
          summary: 'Debate round unavailable',
          concerns: [],
          recommended_suppliers: [],
          confidence: 0,
          escalation_rules: [],
        }
      )
    }),
  )

  return Promise.all(debatePromises)
}
