"use client";

export function FavoriteButton({
  active,
  labelAdd,
  labelRemove,
  onToggle,
  disabled = false,
}: {
  active: boolean;
  labelAdd: string;
  labelRemove: string;
  onToggle: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        if (disabled) return;
        onToggle();
      }}
      aria-pressed={active}
      aria-label={active ? labelRemove : labelAdd}
      className={`inline-flex h-9 w-9 items-center justify-center rounded-full border transition ${
        disabled
          ? "cursor-not-allowed border-line bg-white/70 text-muted opacity-40"
          : active
          ? "border-orange bg-orange text-white"
          : "border-line bg-white/90 text-muted hover:text-orange"
      }`}
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden
        className="h-4 w-4"
        fill={active ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
      </svg>
    </button>
  );
}
