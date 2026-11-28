import Image from "next/image";

/**
 * Commently icon. Decorative: it always sits next to the "Commently" name,
 * so screen readers skip it.
 */
export function BrandLogo({
  size = 28,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  return (
    <Image
      src="/brand/commently.png"
      alt=""
      aria-hidden="true"
      width={size}
      height={size}
      className={`shrink-0 ${className}`}
    />
  );
}
