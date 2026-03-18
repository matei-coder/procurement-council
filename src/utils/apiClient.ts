import Anthropic from '@anthropic-ai/sdk'

const client = new Anthropic({
  apiKey: import.meta.env.VITE_ANTHROPIC_API_KEY,
  dangerouslyAllowBrowser: true,
})

const MODEL = 'claude-sonnet-4-6'

let _abortController: AbortController | null = null

export function setAbortController(controller: AbortController | null) {
  _abortController = controller
}

export async function callClaude(
  systemPrompt: string,
  userMessage: string,
  maxTokens = 1000,
): Promise<string> {
  const response = await client.messages.create(
    {
      model: MODEL,
      max_tokens: maxTokens,
      system: systemPrompt,
      messages: [{ role: 'user', content: userMessage }],
    },
    { signal: _abortController?.signal },
  )

  for (const block of response.content) {
    if (block.type === 'text') return block.text
  }
  return ''
}

export async function callClaudeJSON<T>(
  systemPrompt: string,
  userMessage: string,
  maxTokens = 1000,
): Promise<T> {
  const raw = await callClaude(systemPrompt, userMessage, maxTokens)

  // Strip markdown fences if present
  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```\s*$/, '')
    .trim()

  return JSON.parse(cleaned) as T
}
