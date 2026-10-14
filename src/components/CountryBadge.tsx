/** Country code as a small badge. Flag emoji do not render on Windows, so this looks the same everywhere. */
export function CountryBadge({ code }: { code?: string }) {
  if (!code || !/^[A-Za-z]{2}$/.test(code)) return null
  return (
    <span
      aria-hidden
      className="rounded-md bg-white/15 px-1.5 py-1 text-[10px] leading-none font-bold tracking-wider"
    >
      {code.toUpperCase()}
    </span>
  )
}
