import type { Agent } from './Building'

interface FloorProps {
  agent: Agent
  isActive: boolean
  isTop: boolean
  isBottom: boolean
  onClick: () => void
}

function Window({ active, agentWindow }: { active: boolean; agentWindow: string }) {
  const [activeBg, activeBorder] = agentWindow.split(' ')
  return (
    <div
      className={`relative w-7 h-10 border-2 rounded-sm overflow-hidden transition-all duration-300 ${
        active ? `${activeBg} ${activeBorder}` : 'bg-slate-100 border-slate-300'
      }`}
    >
      {/* Horizontal transom */}
      <div
        className={`absolute top-[30%] left-0 right-0 h-0.5 ${
          active ? 'bg-amber-300/70' : 'bg-slate-300'
        }`}
      />
      {/* Vertical centre rail */}
      <div
        className={`absolute inset-y-0 left-1/2 -translate-x-1/2 w-0.5 ${
          active ? 'bg-amber-300/70' : 'bg-slate-300'
        }`}
      />
      {/* Warm glow overlay */}
      {active && <div className="absolute inset-0 bg-yellow-100/40" />}
    </div>
  )
}

export function Floor({ agent, isActive, isTop, onClick }: FloorProps) {
  return (
    <div
      onClick={onClick}
      className={`
        ${agent.floorWidth} mx-auto h-[82px] cursor-pointer select-none
        flex overflow-hidden border-b border-stone-200
        transition-colors duration-200
        ${isTop ? 'rounded-t-sm' : ''}
        ${isActive ? `${agent.accentBg} border ${agent.accentBorder}` : 'bg-stone-50 hover:bg-stone-100'}
      `}
    >
      {/* Coloured accent strip — floor level label */}
      <div
        className={`w-10 shrink-0 ${agent.accentStrip} flex flex-col items-center justify-center gap-0.5 transition-opacity duration-200`}
      >
        <span className="text-white text-[11px] font-black tracking-tight leading-none">
          {agent.floorLevel}
        </span>
      </div>

      {/* Thin separator shadow */}
      <div className="w-px bg-black/10 shrink-0" />

      {/* Main floor content */}
      <div className="flex items-center flex-1 px-4 gap-3 min-w-0">
        {/* Department icon */}
        <span className="text-2xl leading-none shrink-0 select-none">{agent.emoji}</span>

        {/* Name + role */}
        <div className="flex-1 min-w-0">
          <p
            className={`text-sm font-bold leading-tight truncate transition-colors duration-200 ${
              isActive ? 'text-stone-900' : 'text-stone-700'
            }`}
          >
            {agent.name}
          </p>
          <p className="text-[10px] text-stone-400 leading-snug mt-0.5 truncate">{agent.role}</p>
        </div>

        {/* Windows row */}
        <div className="flex items-center gap-1.5 shrink-0">
          <Window active={isActive} agentWindow={agent.accentWindow} />
          <Window active={isActive} agentWindow={agent.accentWindow} />
          <Window active={isActive} agentWindow={agent.accentWindow} />
        </div>
      </div>
    </div>
  )
}
