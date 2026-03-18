import { useState, useEffect, useRef, useCallback } from 'react'
import { useLocation } from 'react-router-dom'
import { CheckCircle2, XCircle, Loader2, Play, ChevronRight, AlertTriangle, Square } from 'lucide-react'
import type { PurchaseRequest, AgentOutput, CouncilDecision, SupplierWithPricing, AllData } from '../types'
import { loadAllData, getSuppliersForRequest } from '../utils/dataLoader'
import { setAbortController } from '../utils/apiClient'
import { runCFOAgent } from '../agents/cfoAgent'
import { runOpsAgent } from '../agents/opsAgent'
import { runComplianceAgent } from '../agents/complianceAgent'
import { runSustainabilityAgent } from '../agents/sustainabilityAgent'
import { runAnalystAgent } from '../agents/analystAgent'
import { runDebateRound } from '../agents/debateRound'
import { runOrchestratorAgent } from '../agents/orchestratorAgent'

// ─── Types ─────────────────────────────────────────────────────────────────────

interface FormData {
  request_text: string
  quantity: string
  budget_amount: string
  currency: 'EUR' | 'CHF' | 'USD'
  category_l1: string
  required_by_date: string
  country: string
  business_unit: string
  request_language: string
  preferred_supplier: string
  delivery_countries: string
  data_residency_constraint: boolean
  esg_requirement: boolean
}

interface SavedRequest {
  id: string
  saved_at: string
  form: FormData
}

type Phase = 'idle' | 'loading-data' | 'round1' | 'debate' | 'final' | 'done' | 'error' | 'stopped'

interface AgentCardState {
  name: string
  emoji: string
  accentBg: string
  accentText: string
  accentBorder: string
  barColor: string
  round: 1 | 2
  status: 'pending' | 'running' | 'done' | 'error'
  output?: AgentOutput
}

// ─── Constants ─────────────────────────────────────────────────────────────────

const AGENT_META: Record<string, { emoji: string; accentBg: string; accentText: string; accentBorder: string; barColor: string }> = {
  'CFO':                 { emoji: '💰', accentBg: 'bg-amber-50',   accentText: 'text-amber-700',   accentBorder: 'border-amber-200',  barColor: '#f59e0b' },
  'Ops Manager':         { emoji: '⚡', accentBg: 'bg-orange-50',  accentText: 'text-orange-700',  accentBorder: 'border-orange-200', barColor: '#f97316' },
  'Compliance Officer':  { emoji: '🔒', accentBg: 'bg-purple-50',  accentText: 'text-purple-700',  accentBorder: 'border-purple-200', barColor: '#a855f7' },
  'Sustainability Lead':  { emoji: '🌱', accentBg: 'bg-emerald-50', accentText: 'text-emerald-700', accentBorder: 'border-emerald-200',barColor: '#10b981' },
  'Analyst':             { emoji: '🧠', accentBg: 'bg-sky-50',     accentText: 'text-sky-700',     accentBorder: 'border-sky-200',    barColor: '#0ea5e9' },
  'Orchestrator':        { emoji: '🎯', accentBg: 'bg-indigo-50',  accentText: 'text-indigo-700',  accentBorder: 'border-indigo-200', barColor: '#6366f1' },
}

const ROUND1_AGENTS = ['CFO', 'Ops Manager', 'Compliance Officer', 'Sustainability Lead', 'Analyst']
const PHASES: { key: Phase; label: string }[] = [
  { key: 'loading-data', label: 'Load Data' },
  { key: 'round1',       label: 'Round 1' },
  { key: 'debate',       label: 'Debate' },
  { key: 'final',        label: 'Decision' },
  { key: 'done',         label: 'Done' },
]

function makeCard(name: string, round: 1 | 2): AgentCardState {
  const meta = AGENT_META[name] ?? { emoji: '🤖', accentBg: 'bg-gray-50', accentText: 'text-gray-700', accentBorder: 'border-gray-200', barColor: '#6b7280' }
  return { name, round, status: 'pending', ...meta }
}

function formToRequest(saved: SavedRequest): PurchaseRequest {
  const { id, saved_at, form } = saved
  return {
    request_id: id,
    created_at: saved_at,
    request_channel: 'web',
    request_language: form.request_language || 'EN',
    business_unit: form.business_unit || 'Unknown',
    country: form.country || 'DE',
    category_l1: form.category_l1 || 'IT',
    category_l2: '',
    request_text: form.request_text,
    quantity: form.quantity ? Number(form.quantity) : null,
    unit_of_measure: 'units',
    currency: form.currency,
    budget_amount: form.budget_amount ? Number(form.budget_amount) : null,
    required_by_date: form.required_by_date || new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
    preferred_supplier_mentioned: form.preferred_supplier || null,
    incumbent_supplier: null,
    delivery_countries: form.delivery_countries
      ? form.delivery_countries.split(',').map((s) => s.trim()).filter(Boolean)
      : [form.country || 'DE'],
    data_residency_constraint: form.data_residency_constraint,
    esg_requirement: form.esg_requirement,
    scenario_tags: [],
  }
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function PhaseBar({ phase }: { phase: Phase }) {
  const activeIdx = PHASES.findIndex((p) => p.key === phase)
  return (
    <div className="flex items-center gap-1 mb-6">
      {PHASES.map((p, i) => {
        const isDone = activeIdx > i
        const isActive = activeIdx === i
        return (
          <div key={p.key} className="flex items-center gap-1">
            <div
              className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium transition-all ${
                isDone
                  ? 'bg-indigo-100 text-indigo-700'
                  : isActive
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-gray-100 text-gray-400'
              }`}
            >
              {isDone && <CheckCircle2 size={11} />}
              {isActive && <Loader2 size={11} className="animate-spin" />}
              {p.label}
            </div>
            {i < PHASES.length - 1 && (
              <ChevronRight size={12} className="text-gray-300 shrink-0" />
            )}
          </div>
        )
      })}
    </div>
  )
}

function ConfidenceBar({ value, accentText, barColor }: { value: number; accentText: string; barColor: string }) {
  return (
    <div className="mt-2">
      <div className="flex justify-between items-center mb-1">
        <span className="text-[10px] text-gray-400 uppercase tracking-wide">Confidence</span>
        <span className={`text-[10px] font-semibold ${accentText}`}>{value}%</span>
      </div>
      <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-700"
          style={{ width: `${value}%`, backgroundColor: barColor }}
        />
      </div>
    </div>
  )
}

function AgentCard({ card }: { card: AgentCardState }) {
  const { name, emoji, accentBg, accentText, accentBorder, barColor, status, output, round } = card

  return (
    <div
      className={`rounded-xl border transition-all duration-300 overflow-hidden ${
        status === 'pending'
          ? 'border-gray-100 bg-gray-50'
          : status === 'running'
            ? `${accentBorder} ${accentBg} shadow-sm`
            : status === 'done'
              ? `${accentBorder} ${accentBg}`
              : 'border-red-200 bg-red-50'
      }`}
    >
      {/* Card header */}
      <div className="flex items-center gap-2.5 px-4 py-3 border-b border-black/5">
        <span className="text-xl leading-none">{emoji}</span>
        <div className="flex-1 min-w-0">
          <p className={`text-sm font-semibold ${status === 'pending' ? 'text-gray-400' : 'text-gray-800'}`}>
            {name}
          </p>
          <p className="text-[10px] text-gray-400 uppercase tracking-wide">
            {round === 1 ? 'Round 1' : 'Debate Round'}
          </p>
        </div>
        <div className="shrink-0">
          {status === 'pending' && <div className="w-2 h-2 rounded-full bg-gray-300" />}
          {status === 'running' && <Loader2 size={16} className={`${accentText} animate-spin`} />}
          {status === 'done' && <CheckCircle2 size={16} className="text-emerald-500" />}
          {status === 'error' && <XCircle size={16} className="text-red-400" />}
        </div>
      </div>

      {/* Card body */}
      <div className="px-4 py-3">
        {status === 'pending' && (
          <div className="space-y-2">
            <div className="h-3 bg-gray-200 rounded animate-pulse w-full" />
            <div className="h-3 bg-gray-200 rounded animate-pulse w-4/5" />
          </div>
        )}

        {status === 'running' && (
          <div className="space-y-2">
            <div className="h-3 rounded animate-pulse w-full bg-gray-200" />
            <div className="h-3 bg-gray-200 rounded animate-pulse w-4/5" />
            <div className="h-3 bg-gray-200 rounded animate-pulse w-3/5" />
            <p className={`text-xs ${accentText} font-medium mt-2`}>Analyzing…</p>
          </div>
        )}

        {status === 'done' && output && (
          <div className="space-y-2.5">
            <p className="text-xs text-gray-700 leading-relaxed">{output.summary}</p>

            {output.concerns.length > 0 && (
              <div>
                <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1">Concerns</p>
                <ul className="space-y-0.5">
                  {output.concerns.slice(0, 3).map((c, i) => (
                    <li key={i} className="flex gap-1.5 text-xs text-gray-600">
                      <span className="text-orange-400 shrink-0 mt-0.5">•</span>
                      <span>{c}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {output.recommended_suppliers.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {output.recommended_suppliers.slice(0, 2).map((s) => (
                  <span
                    key={s}
                    className="text-[10px] font-medium bg-white border border-black/10 text-gray-600 px-2 py-0.5 rounded-full"
                  >
                    {s}
                  </span>
                ))}
              </div>
            )}

            {output.escalation_rules.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {output.escalation_rules.map((r) => (
                  <span key={r} className="text-[10px] font-medium bg-red-100 text-red-600 px-2 py-0.5 rounded-full">
                    {r.split(' ')[0]}
                  </span>
                ))}
              </div>
            )}

            <ConfidenceBar value={output.confidence} accentText={accentText} barColor={barColor} />
          </div>
        )}

        {status === 'error' && (
          <p className="text-xs text-red-500">Agent failed — using fallback</p>
        )}
      </div>
    </div>
  )
}

function FinalDecisionCard({ decision }: { decision: CouncilDecision }) {
  const statusColors = {
    COMPLIANT: { bg: 'bg-emerald-100', text: 'text-emerald-700', border: 'border-emerald-300' },
    ESCALATE:  { bg: 'bg-amber-100',   text: 'text-amber-700',   border: 'border-amber-300'   },
    BLOCKED:   { bg: 'bg-red-100',     text: 'text-red-700',     border: 'border-red-300'     },
  }
  const c = statusColors[decision.compliance_status]

  return (
    <div className="rounded-xl border-2 border-indigo-200 bg-gradient-to-br from-indigo-50 to-white overflow-hidden">
      {/* Header */}
      <div className="flex items-center gap-3 px-5 py-4 bg-indigo-600 text-white">
        <span className="text-2xl">🎯</span>
        <div className="flex-1">
          <p className="text-sm font-bold">Orchestrator — Final Decision</p>
          <p className="text-xs text-indigo-200">{new Date(decision.timestamp).toLocaleString()}</p>
        </div>
        <span
          className={`px-3 py-1 rounded-full text-xs font-bold border ${c.bg} ${c.text} ${c.border}`}
        >
          {decision.compliance_status}
        </span>
      </div>

      <div className="p-5 space-y-4">
        {/* Key facts */}
        <div className="grid grid-cols-3 gap-3">
          <div className="bg-white rounded-lg border border-gray-100 p-3 text-center">
            <p className="text-[10px] text-gray-400 uppercase tracking-wide mb-1">Supplier</p>
            <p className="text-sm font-bold text-gray-800 truncate">{decision.recommended_supplier}</p>
          </div>
          <div className="bg-white rounded-lg border border-gray-100 p-3 text-center">
            <p className="text-[10px] text-gray-400 uppercase tracking-wide mb-1">Total Price</p>
            <p className="text-sm font-bold text-gray-800">
              {decision.total_price?.toLocaleString() ?? '—'}
            </p>
          </div>
          <div className="bg-white rounded-lg border border-gray-100 p-3 text-center">
            <p className="text-[10px] text-gray-400 uppercase tracking-wide mb-1">Lead Time</p>
            <p className="text-sm font-bold text-gray-800">{decision.lead_time_days}d</p>
          </div>
        </div>

        {/* Audit rationale */}
        <div>
          <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1.5">Audit Rationale</p>
          <p className="text-xs text-gray-700 leading-relaxed bg-white border border-gray-100 rounded-lg p-3">
            {decision.audit_rationale}
          </p>
        </div>

        {/* Escalation rules */}
        {decision.escalation_rules_triggered.length > 0 && (
          <div>
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1.5 flex items-center gap-1">
              <AlertTriangle size={10} /> Escalation Rules
            </p>
            <div className="flex flex-wrap gap-1.5">
              {decision.escalation_rules_triggered.map((r) => (
                <span key={r} className="text-xs font-medium bg-red-100 text-red-600 px-2.5 py-1 rounded-full">
                  {r}
                </span>
              ))}
            </div>
            {decision.escalation_targets.length > 0 && (
              <p className="text-xs text-gray-500 mt-1.5">
                Escalate to: <strong>{decision.escalation_targets.join(', ')}</strong>
              </p>
            )}
          </div>
        )}

        {/* Agent consensus */}
        <div>
          <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide mb-1.5">Agent Consensus</p>
          <div className="flex flex-wrap gap-2">
            {Object.entries(decision.agent_consensus).map(([agent, agrees]) => {
              const meta = AGENT_META[agent]
              return (
                <div
                  key={agent}
                  className={`flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border ${
                    agrees ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-gray-100 border-gray-200 text-gray-500'
                  }`}
                >
                  <span>{meta?.emoji ?? '🤖'}</span>
                  <span>{agent}</span>
                  {agrees ? <CheckCircle2 size={10} /> : <XCircle size={10} />}
                </div>
              )
            })}
          </div>
        </div>

        {/* Confidence */}
        <div>
          <div className="flex justify-between mb-1">
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wide">Overall Confidence</p>
            <p className="text-xs font-bold text-indigo-600">{decision.confidence_score}%</p>
          </div>
          <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-indigo-500 rounded-full transition-all duration-1000"
              style={{ width: `${decision.confidence_score}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── Main Component ───────────────────────────────────────────────────────────

export function ActiveRequests() {
  const location = useLocation()
  const [requests, setRequests] = useState<SavedRequest[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [phase, setPhase] = useState<Phase>('idle')
  const [cards, setCards] = useState<AgentCardState[]>([])
  const [decision, setDecision] = useState<CouncilDecision | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const r1Ref = useRef<AgentOutput[]>([])
  const abortRef = useRef<AbortController | null>(null)

  // Load from localStorage on mount
  useEffect(() => {
    const stored = JSON.parse(localStorage.getItem('procureai_requests') ?? '[]') as SavedRequest[]
    setRequests(stored)

    // Auto-select if navigated from NewRequest
    const navId = (location.state as { requestId?: string } | null)?.requestId
    if (navId) setSelectedId(navId)
  }, [location.state])

  function updateCard(name: string, round: 1 | 2, status: AgentCardState['status'], output?: AgentOutput) {
    setCards((prev) =>
      prev.map((c) => (c.name === name && c.round === round ? { ...c, status, output } : c)),
    )
  }

  function handleStop() {
    abortRef.current?.abort()
  }

  const runCouncil = useCallback(async (saved: SavedRequest) => {
    const controller = new AbortController()
    abortRef.current = controller
    setAbortController(controller)

    setPhase('loading-data')
    setDecision(null)
    setErrorMsg(null)
    r1Ref.current = []

    // Init cards
    const initCards = [
      ...ROUND1_AGENTS.map((n) => makeCard(n, 1)),
      ...ROUND1_AGENTS.map((n) => makeCard(n, 2)),
    ]
    setCards(initCards)

    const isAbort = (e: unknown) =>
      e instanceof DOMException && e.name === 'AbortError'

    const request = formToRequest(saved)
    let data: AllData
    let suppliers: SupplierWithPricing[]

    try {
      data = await loadAllData()
      suppliers = getSuppliersForRequest(request, data.suppliers, data.pricing)
    } catch (e) {
      if (isAbort(e)) { setPhase('stopped'); setAbortController(null); return }
      setPhase('error')
      setErrorMsg('Failed to load procurement data.')
      setAbortController(null)
      return
    }

    // ── Round 1 ──────────────────────────────────────────────────────────────
    setPhase('round1')
    ROUND1_AGENTS.forEach((n) => updateCard(n, 1, 'running'))

    const lowestCost = suppliers
      .map((s) => s.total_cost)
      .filter((c): c is number => c !== null)
      .reduce((min, c) => Math.min(min, c), Infinity)
    const totalCostForCompliance = isFinite(lowestCost) ? lowestCost : 0

    const agentFns: Record<string, () => Promise<AgentOutput>> = {
      'CFO':                 () => runCFOAgent(request, suppliers, data.policies),
      'Ops Manager':         () => runOpsAgent(request, suppliers, data.policies),
      'Compliance Officer':  () => runComplianceAgent(request, suppliers, data.policies, totalCostForCompliance),
      'Sustainability Lead': () => runSustainabilityAgent(request, suppliers, data.policies),
      'Analyst':             () => runAnalystAgent(request, suppliers, data.historicalAwards, data.policies),
    }

    let aborted = false
    await Promise.all(
      ROUND1_AGENTS.map(async (name) => {
        try {
          const out = await agentFns[name]()
          r1Ref.current.push(out)
          updateCard(name, 1, 'done', out)
        } catch (e) {
          if (isAbort(e)) { aborted = true; updateCard(name, 1, 'pending'); return }
          updateCard(name, 1, 'error')
          r1Ref.current.push({
            agent: name, summary: 'Error', concerns: [], recommended_suppliers: [],
            confidence: 0, escalation_rules: [],
          })
        }
      }),
    )

    if (aborted) { setPhase('stopped'); setAbortController(null); return }

    // ── Debate Round ─────────────────────────────────────────────────────────
    setPhase('debate')
    ROUND1_AGENTS.forEach((n) => updateCard(n, 2, 'running'))

    let r2outputs: AgentOutput[]
    try {
      r2outputs = await runDebateRound(request, r1Ref.current, suppliers)
      r2outputs.forEach((out) => updateCard(out.agent, 2, 'done', out))
    } catch (e) {
      if (isAbort(e)) { setPhase('stopped'); setAbortController(null); return }
      r2outputs = r1Ref.current
      ROUND1_AGENTS.forEach((n) => updateCard(n, 2, 'error'))
    }

    // ── Final Decision ────────────────────────────────────────────────────────
    setPhase('final')
    try {
      const finalDecision = await runOrchestratorAgent(request, r2outputs!, suppliers, data.policies)
      setDecision(finalDecision)
      setPhase('done')
    } catch (e: unknown) {
      if (isAbort(e)) { setPhase('stopped'); setAbortController(null); return }
      setPhase('error')
      setErrorMsg('Orchestrator failed: ' + (e instanceof Error ? e.message : String(e)))
    }

    setAbortController(null)
  }, [])

  // Auto-run when a request is selected via navigation
  const autoRunRef = useRef<string | null>(null)
  useEffect(() => {
    if (!selectedId || autoRunRef.current === selectedId) return
    const req = requests.find((r) => r.id === selectedId)
    if (!req) return
    autoRunRef.current = selectedId
    runCouncil(req)
  }, [selectedId, requests, runCouncil])

  const selected = requests.find((r) => r.id === selectedId) ?? null
  const isRunning = (['loading-data', 'round1', 'debate', 'final'] as Phase[]).includes(phase)

  const round1Cards = cards.filter((c) => c.round === 1)
  const round2Cards = cards.filter((c) => c.round === 2)

  return (
    <div className="flex gap-0 h-[calc(100vh-56px)] -m-6">

      {/* ── Left: Request list ─────────────────────────────────────────────── */}
      <div className="w-72 shrink-0 border-r border-gray-200 flex flex-col bg-white">
        <div className="px-4 py-4 border-b border-gray-100">
          <h2 className="text-sm font-semibold text-gray-800">Requests</h2>
          <p className="text-xs text-gray-400 mt-0.5">{requests.length} saved</p>
        </div>

        {requests.length === 0 ? (
          <div className="flex-1 flex items-center justify-center p-6 text-center">
            <div>
              <p className="text-sm text-gray-400">No requests yet.</p>
              <p className="text-xs text-gray-300 mt-1">Submit one from New Request.</p>
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto">
            {requests.map((req) => {
              const isSelected = req.id === selectedId
              return (
                <button
                  key={req.id}
                  onClick={() => {
                    if (isRunning) return
                    setSelectedId(req.id)
                    setPhase('idle')
                    setCards([])
                    setDecision(null)
                    setErrorMsg(null)
                    autoRunRef.current = null
                  }}
                  className={`w-full text-left px-4 py-3.5 border-b border-gray-50 transition-colors ${
                    isSelected
                      ? 'bg-indigo-50 border-l-2 border-l-indigo-500'
                      : 'hover:bg-gray-50'
                  }`}
                >
                  <p className="text-xs font-semibold text-gray-500 mb-0.5">{req.id}</p>
                  <p className="text-sm text-gray-800 line-clamp-2 leading-snug">
                    {req.form.request_text || '(no description)'}
                  </p>
                  <div className="flex items-center gap-2 mt-1.5">
                    {req.form.category_l1 && (
                      <span className="text-[10px] bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded-full">
                        {req.form.category_l1}
                      </span>
                    )}
                    <span className="text-[10px] text-gray-400">
                      {new Date(req.saved_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                    </span>
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </div>

      {/* ── Right: Council run panel ───────────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto bg-gray-50 p-6">

        {/* Empty state */}
        {!selected && (
          <div className="h-full flex items-center justify-center">
            <div className="text-center">
              <p className="text-4xl mb-3">🏛️</p>
              <p className="text-sm font-medium text-gray-500">Select a request to run the Agent Council</p>
              <p className="text-xs text-gray-400 mt-1">All 6 AI agents will analyze and debate in real time</p>
            </div>
          </div>
        )}

        {/* Selected + idle */}
        {selected && phase === 'idle' && (
          <div className="max-w-xl mx-auto text-center mt-16">
            <p className="text-4xl mb-4">🏛️</p>
            <h3 className="text-base font-semibold text-gray-800 mb-1">{selected.id}</h3>
            <p className="text-sm text-gray-500 mb-6 line-clamp-3">{selected.form.request_text}</p>
            <button
              onClick={() => runCouncil(selected)}
              className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 rounded-xl text-sm font-medium transition-colors shadow-sm"
            >
              <Play size={14} />
              Run Agent Council
            </button>
          </div>
        )}

        {/* Running / done */}
        {selected && phase !== 'idle' && (
          <div className="max-w-4xl mx-auto space-y-6">

            {/* Request summary strip */}
            <div className="bg-white border border-gray-200 rounded-xl px-5 py-3.5 flex items-center gap-4">
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-gray-400">{selected.id}</p>
                <p className="text-sm text-gray-800 truncate">{selected.form.request_text}</p>
              </div>
              {selected.form.category_l1 && (
                <span className="shrink-0 text-xs bg-gray-100 text-gray-600 px-2.5 py-1 rounded-full">
                  {selected.form.category_l1}
                </span>
              )}
              {selected.form.budget_amount && (
                <span className="shrink-0 text-xs font-semibold text-gray-700">
                  {selected.form.currency} {Number(selected.form.budget_amount).toLocaleString()}
                </span>
              )}
              {isRunning && (
                <button
                  onClick={handleStop}
                  className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-colors"
                >
                  <Square size={11} className="fill-red-500" />
                  Stop
                </button>
              )}
              {(phase === 'done' || phase === 'stopped' || phase === 'error') && (
                <button
                  onClick={() => { setPhase('idle'); setCards([]); setDecision(null); setErrorMsg(null) }}
                  className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-indigo-600 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg transition-colors"
                >
                  <Play size={11} />
                  Re-run
                </button>
              )}
            </div>

            {/* Phase bar */}
            <PhaseBar phase={phase} />

            {/* Stopped state */}
            {phase === 'stopped' && (
              <div className="bg-gray-100 border border-gray-200 rounded-xl p-4 flex items-center gap-3">
                <Square size={14} className="text-gray-400 fill-gray-400 shrink-0" />
                <p className="text-sm text-gray-500">Council run stopped. Partial results shown below.</p>
              </div>
            )}

            {/* Error state */}
            {phase === 'error' && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-600">
                {errorMsg ?? 'An error occurred.'}
              </div>
            )}

            {/* Round 1 cards */}
            {round1Cards.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3">
                  Round 1 — Independent Analysis
                </p>
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
                  {round1Cards.map((card) => (
                    <AgentCard key={card.name + '-r1'} card={card} />
                  ))}
                </div>
              </div>
            )}

            {/* Round 2 cards */}
            {round2Cards.length > 0 && (phase === 'debate' || phase === 'final' || phase === 'done' || phase === 'error' || phase === 'stopped') && (
              <div>
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3">
                  Round 2 — Debate & Revision
                </p>
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
                  {round2Cards.map((card) => (
                    <AgentCard key={card.name + '-r2'} card={card} />
                  ))}
                </div>
              </div>
            )}

            {/* Final Decision */}
            {decision && (
              <div>
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3">
                  Final Decision
                </p>
                <FinalDecisionCard decision={decision} />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
