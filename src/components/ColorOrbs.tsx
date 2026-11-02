export function ColorOrbs() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      <div className="orb absolute -top-24 left-[-10%] h-[420px] w-[420px] rounded-full bg-orange/20 blur-3xl" />
      <div className="orb-alt absolute top-10 right-[-8%] h-[380px] w-[380px] rounded-full bg-cyan/20 blur-3xl" />
      <div className="orb absolute bottom-[-20%] left-[20%] h-[460px] w-[460px] rounded-full bg-lime/20 blur-3xl" />
      <div className="orb-alt absolute top-[35%] left-[38%] h-[280px] w-[280px] rounded-full bg-purple/15 blur-3xl" />
    </div>
  );
}