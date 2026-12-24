/** Affiché pendant le chargement de toute page du panneau admin (navigation instantanée, sans écran blanc). */
export default function Loading() {
  return (
    <div aria-busy="true" aria-live="polite" role="status">
      <span className="sr-only">Chargement…</span>
      <div className="h-8 w-48 animate-pulse rounded-lg bg-[#e8e3da]" />
      <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="h-20 animate-pulse rounded-2xl bg-[#e8e3da]" />
        ))}
      </div>
      <div className="mt-5 h-48 animate-pulse rounded-2xl bg-[#e8e3da]" />
    </div>
  );
}
