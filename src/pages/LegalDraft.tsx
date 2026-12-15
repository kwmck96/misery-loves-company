export default function LegalDraft({ title }: { title: string }) {
  return (
    <section className="card">
      <h1>{title}</h1>
      <p className="muted">
        This document is being finalized and will be published here before the app opens to runners.
      </p>
    </section>
  )
}
