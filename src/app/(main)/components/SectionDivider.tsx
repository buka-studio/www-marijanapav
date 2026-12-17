// Splits the home grid: work stuff above (bio, work, featured in), playground below.
// "Playground" with a hairline filling the rest of the row.
export default function SectionDivider() {
  return (
    <div className="my-3 flex items-center gap-3">
      <h2 className="text-text-primary font-mono text-xs tracking-[0.2em] uppercase">Playground</h2>
      <div aria-hidden className="bg-text-primary/12 h-px flex-1" />
    </div>
  );
}
