interface PlaceholderCardProps {
  title: string
  description?: string
  children?: React.ReactNode
}

export function PlaceholderCard({ title, description, children }: PlaceholderCardProps) {
  return (
    <div className="bg-white border border-gray-200 rounded-lg p-6 shadow-sm">
      <h1 className="text-lg font-semibold text-gray-900 mb-1">{title}</h1>
      {description && <p className="text-sm text-gray-500">{description}</p>}
      {children}
    </div>
  )
}
