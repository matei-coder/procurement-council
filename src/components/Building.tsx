import { useState } from 'react'
import { Floor } from './Floor'
import { AgentPanel } from './AgentPanel'

export interface Agent {
  id: number
  emoji: string
  name: string
  role: string
  dotColor: string
  accentStrip: string
  accentBg: string
  accentBorder: string
  accentWindow: string
  floorLevel: string
  status: 'READY' | 'STANDBY'
  responsibilities: [string, string, string]
  floorWidth: string
}

export const AGENTS: Agent[] = [
  {
    id: 1,
    emoji: '💰',
    name: 'CFO',
    role: 'Financial Risk & Budget Control',
    dotColor: 'bg-amber-500',
    accentStrip: 'bg-amber-500',
    accentBg: 'bg-amber-50',
    accentBorder: 'border-amber-300',
    accentWindow: 'bg-yellow-100 border-yellow-300',
    floorLevel: 'G',
    status: 'READY',
    responsibilities: ['Budget compliance check', 'ROI analysis', 'Financial risk flagging'],
    floorWidth: 'w-[400px]',
  },
  {
    id: 2,
    emoji: '⚡',
    name: 'Ops Manager',
    role: 'Speed & Operational Continuity',
    dotColor: 'bg-orange-500',
    accentStrip: 'bg-orange-500',
    accentBg: 'bg-orange-50',
    accentBorder: 'border-orange-300',
    accentWindow: 'bg-orange-100 border-orange-300',
    floorLevel: '2',
    status: 'READY',
    responsibilities: ['Delivery timeline validation', 'Supplier availability', 'Urgency scoring'],
    floorWidth: 'w-[380px]',
  },
  {
    id: 3,
    emoji: '🔒',
    name: 'Compliance Officer',
    role: 'Rules, Policy & Audit',
    dotColor: 'bg-purple-500',
    accentStrip: 'bg-purple-600',
    accentBg: 'bg-purple-50',
    accentBorder: 'border-purple-300',
    accentWindow: 'bg-purple-100 border-purple-300',
    floorLevel: '3',
    status: 'READY',
    responsibilities: ['Policy rule enforcement', 'Regulatory constraints', 'Audit trail generation'],
    floorWidth: 'w-[360px]',
  },
  {
    id: 4,
    emoji: '🌱',
    name: 'Sustainability Lead',
    role: 'Ethics & Environmental Impact',
    dotColor: 'bg-emerald-500',
    accentStrip: 'bg-emerald-600',
    accentBg: 'bg-emerald-50',
    accentBorder: 'border-emerald-300',
    accentWindow: 'bg-emerald-100 border-emerald-300',
    floorLevel: '4',
    status: 'STANDBY',
    responsibilities: ['Supplier ethics rating', 'Carbon footprint estimate', 'ESG compliance'],
    floorWidth: 'w-[340px]',
  },
  {
    id: 5,
    emoji: '🧠',
    name: 'Analyst',
    role: 'Data, Scores & Objectivity',
    dotColor: 'bg-sky-500',
    accentStrip: 'bg-sky-500',
    accentBg: 'bg-sky-50',
    accentBorder: 'border-sky-300',
    accentWindow: 'bg-sky-100 border-sky-300',
    floorLevel: '5',
    status: 'READY',
    responsibilities: ['Supplier scoring matrix', 'Data contradiction detection', 'Confidence scoring'],
    floorWidth: 'w-[320px]',
  },
  {
    id: 6,
    emoji: '🎯',
    name: 'Orchestrator',
    role: 'Synthesis & Final Decision',
    dotColor: 'bg-indigo-600',
    accentStrip: 'bg-indigo-600',
    accentBg: 'bg-indigo-50',
    accentBorder: 'border-indigo-300',
    accentWindow: 'bg-indigo-100 border-indigo-300',
    floorLevel: 'PH',
    status: 'READY',
    responsibilities: ['Agent consensus building', 'Escalation triggering', 'Final decision synthesis'],
    floorWidth: 'w-[300px]',
  },
]

// ─── Scene Elements ────────────────────────────────────────────────────────────

function Cloud({ className = '' }: { className?: string }) {
  return (
    <div className={`pointer-events-none absolute ${className}`}>
      <div className="relative w-36 h-10">
        <div className="absolute inset-0 bg-white rounded-full opacity-75" />
        <div className="absolute -top-4 left-5 w-16 h-14 bg-white rounded-full opacity-75" />
        <div className="absolute -top-3 right-5 w-14 h-12 bg-white rounded-full opacity-75" />
        <div className="absolute -top-1 left-12 w-16 h-8 bg-white rounded-full opacity-75" />
      </div>
    </div>
  )
}

function TreeLarge() {
  return (
    <div className="flex flex-col items-center">
      <div className="w-8 h-8 rounded-full bg-emerald-300 -mb-4 relative z-30" />
      <div className="w-14 h-11 rounded-full bg-emerald-500 -mb-4 relative z-20" />
      <div className="w-18 h-12 rounded-full bg-emerald-700 relative z-10" style={{ width: 72 }} />
      <div className="w-3 h-9 bg-amber-900 rounded-sm" />
    </div>
  )
}

function TreeMedium() {
  return (
    <div className="flex flex-col items-center">
      <div className="w-6 h-6 rounded-full bg-emerald-300 -mb-3 relative z-30" />
      <div className="w-10 h-9 rounded-full bg-emerald-500 -mb-3 relative z-20" />
      <div className="w-14 h-10 rounded-full bg-emerald-700 relative z-10" />
      <div className="w-2.5 h-6 bg-amber-900 rounded-sm" />
    </div>
  )
}

function TreeSmall() {
  return (
    <div className="flex flex-col items-center">
      <div className="w-5 h-5 rounded-full bg-emerald-400 -mb-2.5 relative z-30" />
      <div className="w-8 h-7 rounded-full bg-emerald-500 -mb-2.5 relative z-20" />
      <div className="w-10 h-8 rounded-full bg-emerald-600 relative z-10" />
      <div className="w-2 h-5 bg-amber-800 rounded-sm" />
    </div>
  )
}

function Bush() {
  return (
    <div className="flex flex-col items-center mb-0.5">
      <div className="w-9 h-5 rounded-full bg-emerald-600" />
      <div className="w-12 h-5 rounded-full bg-emerald-700 -mt-2" />
    </div>
  )
}

// ─── Main Component ────────────────────────────────────────────────────────────

export function Building() {
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const selectedAgent = AGENTS.find((a) => a.id === selectedId) ?? null

  function toggle(id: number) {
    setSelectedId((prev) => (prev === id ? null : id))
  }

  return (
    <div className="min-h-[calc(100vh-56px)] w-full bg-gradient-to-b from-sky-400 via-sky-200 to-sky-50 relative overflow-hidden flex flex-col">
      {/* Clouds */}
      <Cloud className="top-6 left-[12%]" />
      <Cloud className="top-14 right-[18%] scale-75 opacity-80" />
      <Cloud className="top-4 left-[45%] scale-50 opacity-60" />

      {/* Scene — pinned to bottom */}
      <div className="flex-1 flex items-end justify-center gap-10 relative z-10">

        {/* ── Building column ── */}
        <div className="flex flex-col items-center">

          {/* Antenna */}
          <div className="flex flex-col items-center">
            <div className="w-1 h-12 bg-stone-500 rounded-full" />
            <div className="w-2.5 h-2.5 rounded-full bg-red-500 -mt-1 shadow-sm" />
          </div>

          {/* Parapet merlons */}
          <div className="w-[300px] flex gap-1.5 px-3 -mb-0.5">
            {Array.from({ length: 7 }).map((_, i) => (
              <div key={i} className="flex-1 h-6 bg-stone-500 rounded-t-sm shadow-sm" />
            ))}
          </div>

          {/* Roof slab */}
          <div className="w-[308px] h-3 bg-stone-400" />

          {/* Floors — top (PH) to bottom (G) */}
          <div
            className="flex flex-col"
            style={{ boxShadow: '0 25px 60px -10px rgba(0,0,0,0.35), 0 10px 20px -5px rgba(0,0,0,0.15)' }}
          >
            {[...AGENTS].reverse().map((agent) => (
              <Floor
                key={agent.id}
                agent={agent}
                isActive={selectedId === agent.id}
                isTop={agent.id === 6}
                isBottom={agent.id === 1}
                onClick={() => toggle(agent.id)}
              />
            ))}
          </div>

          {/* Podium / base ledge */}
          <div className="w-[430px] h-5 bg-stone-400 shadow-md" />

          {/* Entrance: pillars + door */}
          <div className="w-[430px] flex items-end">
            {/* Left ledge */}
            <div className="flex-1 h-3 bg-stone-300" />
            {/* Entrance structure */}
            <div className="flex items-end gap-1.5">
              <div className="w-4 h-14 bg-stone-500 rounded-t-sm" />
              <div className="flex flex-col items-center">
                <div className="w-16 h-14 bg-stone-800 rounded-t-sm flex items-center justify-center pt-2">
                  <div className="w-7 h-11 border-2 border-stone-600 rounded-t-sm bg-stone-700 flex items-end justify-center pb-1">
                    <div className="w-1.5 h-1.5 rounded-full bg-stone-400" />
                  </div>
                </div>
              </div>
              <div className="w-4 h-14 bg-stone-500 rounded-t-sm" />
            </div>
            {/* Right ledge */}
            <div className="flex-1 h-3 bg-stone-300" />
          </div>

          {/* ── Ground landscape ── */}
          <div className="w-[700px]">
            {/* Tree row — items aligned to grass bottom */}
            <div className="flex items-end px-6 gap-2">
              {/* Left grove */}
              <div className="flex items-end gap-2 flex-1">
                <TreeLarge />
                <TreeMedium />
                <Bush />
                <TreeSmall />
              </div>

              {/* Centre path */}
              <div className="w-20 shrink-0 flex flex-col items-center">
                <div className="w-14 h-5 bg-stone-300 border-x-2 border-stone-400" />
              </div>

              {/* Right grove */}
              <div className="flex items-end gap-2 flex-1 justify-end">
                <TreeSmall />
                <Bush />
                <TreeMedium />
                <TreeLarge />
              </div>
            </div>

            {/* Grass strips */}
            <div className="h-7 bg-emerald-500" />
            <div className="h-5 bg-emerald-700" />
          </div>
        </div>

        {/* ── Agent detail panel ── */}
        <div
          className={`self-center mb-28 transition-all duration-300 ease-in-out overflow-hidden ${
            selectedAgent ? 'w-80 opacity-100' : 'w-0 opacity-0'
          }`}
        >
          {selectedAgent && (
            <AgentPanel agent={selectedAgent} onClose={() => setSelectedId(null)} />
          )}
        </div>
      </div>
    </div>
  )
}
