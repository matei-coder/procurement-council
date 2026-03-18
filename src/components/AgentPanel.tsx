import { X } from 'lucide-react'
import type { Agent } from './Building'

interface AgentPanelProps {
  agent: Agent
  onClose: () => void
}

export function AgentPanel({ agent, onClose }: AgentPanelProps) {
  return (
    <div className="w-80 bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col">
      {/* Coloured header band */}
      <div className={`${agent.accentStrip} px-5 py-4`}>
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <span className="text-4xl leading-none select-none">{agent.emoji}</span>
            <div>
              <h2 className="text-white font-bold text-lg leading-tight">{agent.name}</h2>
              <p className="text-white/70 text-xs mt-0.5">Floor {agent.floorLevel}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-white/70 hover:text-white p-1.5 rounded-lg hover:bg-white/20 transition-colors mt-0.5"
          >
            <X size={16} />
          </button>
        </div>

        {/* Role tag */}
        <div className="mt-3 inline-block bg-white/20 text-white text-xs font-medium px-2.5 py-1 rounded-full">
          {agent.role}
        </div>
      </div>

      {/* Body */}
      <div className="p-5 flex flex-col gap-4">
        {/* Responsibilities */}
        <div>
          <p className="text-[10px] font-bold text-stone-400 uppercase tracking-widest mb-3">
            Responsibilities
          </p>
          <ul className="space-y-2.5">
            {agent.responsibilities.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <div
                  className={`mt-1.5 w-1.5 h-1.5 rounded-full shrink-0 ${agent.accentStrip}`}
                />
                <span className="text-sm text-stone-700 leading-snug">{item}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Divider */}
        <div className="h-px bg-stone-100" />

        {/* Status */}
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">
            Status
          </span>
          <span
            className={`text-xs font-bold px-3 py-1.5 rounded-full flex items-center gap-1.5 ${
              agent.status === 'READY'
                ? 'bg-green-100 text-green-700'
                : 'bg-stone-100 text-stone-500'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                agent.status === 'READY' ? 'bg-green-500' : 'bg-stone-400'
              }`}
            />
            {agent.status}
          </span>
        </div>
      </div>
    </div>
  )
}
