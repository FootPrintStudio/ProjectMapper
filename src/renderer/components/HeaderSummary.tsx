interface HeaderSummaryProps {
  label: string
  title?: string
}

export function HeaderSummary({ label, title }: HeaderSummaryProps) {
  return (
    <span className="header-summary" title={title}>
      {label}
    </span>
  )
}
