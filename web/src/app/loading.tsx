export default function Loading() {
  return (
    <div className="space-y-8 animate-pulse">
      <div className="h-44 rounded-3xl border border-white/10 bg-[#10101a]/80" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="h-24 rounded-2xl border border-white/10 bg-[#10101a]/70"
          />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
        {Array.from({ length: 12 }).map((_, idx) => (
          <div
            key={idx}
            className="aspect-[194/300] rounded-2xl border border-white/10 bg-[#10101a]/70"
          />
        ))}
      </div>
    </div>
  );
}
