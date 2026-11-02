export function RoomPreview({ color }: { color: string }) {
  const floor = "#c4b090";
  const trim = "#f7f4ee";

  return (
    <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-line bg-indigo">
      <div
        className="absolute inset-x-[8%] top-[10%] bottom-[28%] rounded-t-md"
        style={{ backgroundColor: color }}
      />
      <div
        className="absolute inset-x-[8%] top-[10%] h-3 rounded-t-md"
        style={{ backgroundColor: trim }}
      />
      <div
        className="absolute bottom-[28%] left-[8%] right-[8%] h-2"
        style={{ backgroundColor: trim, opacity: 0.7 }}
      />
      <div
        className="absolute inset-x-0 bottom-0 h-[28%]"
        style={{
          background: `linear-gradient(180deg, ${floor}, color-mix(in srgb, ${floor} 70%, #3a3228))`,
        }}
      />
      <div className="absolute top-[28%] right-[18%] h-[22%] w-[16%] rounded-sm border-4 border-[#efe8dc] bg-[#8bb8d0]/40" />
      <div className="absolute bottom-[28%] left-[16%] h-[18%] w-[14%] rounded-sm bg-[#3a3836]" />
      <div className="absolute bottom-[28%] right-[22%] h-[12%] w-[22%] rounded-sm bg-[#5c5854]" />
    </div>
  );
}
