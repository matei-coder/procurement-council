import { PlaceholderCard } from '../components/PlaceholderCard'

export function Dashboard() {
  return (
    <div className="space-y-4">
      <PlaceholderCard
        title="Welcome to ProcureAI"
        description="Your AI-powered procurement workspace. Use the sidebar to navigate."
      />
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { label: 'Active Requests', value: '12' },
          { label: 'Pending Review', value: '4' },
          { label: 'Completed This Month', value: '38' },
        ].map((stat) => (
          <div key={stat.label} className="bg-white border border-gray-200 rounded-lg p-6 shadow-sm">
            <p className="text-sm text-gray-500 mb-1">{stat.label}</p>
            <p className="text-3xl font-semibold text-gray-900">{stat.value}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
