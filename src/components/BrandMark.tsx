interface BrandMarkProps {
  title?: string;
  subtitle?: string;
  size?: "sm" | "md" | "lg";
}

/**
 * Logo & ikon resmi PT HGINDO (diambil dari hgindo.com) di dalam bingkai putih
 * membulat agar tetap tajam baik di mode terang maupun mode gelap.
 */
export function BrandMark({
  title = "HGIndo",
  subtitle,
  size = "md",
}: BrandMarkProps) {
  const boxSize = size === "sm" ? 26 : size === "lg" ? 38 : 34;
  const imgSize = size === "sm" ? 18 : size === "lg" ? 26 : 24;

  return (
    <span className="brand-lockup">
      <span
        className="brand-icon-wrap"
        style={{ width: `${boxSize}px`, height: `${boxSize}px` }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/hgindo-icon.png"
          alt="Ikon PT HGINDO"
          width={imgSize}
          height={imgSize}
          style={{ objectFit: "contain", display: "block" }}
        />
      </span>
      <span className="brand-text">
        <span
          className="brand-title"
          style={size === "lg" ? { fontSize: "17px" } : undefined}
        >
          {title}
        </span>
        {subtitle && <small>{subtitle}</small>}
      </span>
    </span>
  );
}
