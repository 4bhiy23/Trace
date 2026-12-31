"use client";

interface TraceLogoProps {
  size?: number;
  showWordmark?: boolean;
  className?: string;
  variant?: "default" | "atelier";
  textColor?: string;
}

export function TraceLogo({
  size = 28,
  showWordmark = true,
  className = "",
  variant,
  textColor,
}: TraceLogoProps = {}) {
  const fontSize = Math.max(15, Math.round(size * 0.92));

  if (variant === "atelier" && !showWordmark) {
    return (
      <span
        className={`inline-flex items-center justify-center tracking-[-0.03em] text-[var(--ink)] select-none ${className}`}
        style={{
          fontFamily: "var(--font-logo), sans-serif",
          width: size,
          height: size,
          fontSize: `${Math.round(size * 0.65)}px`,
          lineHeight: 1,
          ...(textColor ? { color: textColor } : {}),
        }}
        aria-label="TRACE"
      >
        T
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center uppercase tracking-[0.02em] text-[var(--ink)] select-none ${className}`}
      style={{
        fontFamily: "var(--font-logo), sans-serif",
        fontSize: `${fontSize}px`,
        lineHeight: 1,
        ...(textColor ? { color: textColor } : {}),
      }}
    >
      TRACE
    </span>
  );
}
