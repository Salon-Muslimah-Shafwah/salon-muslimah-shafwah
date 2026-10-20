export function BrandLoader({
  compact = false,
  label = "Sedang menyiapkan halamanmu...",
}: {
  compact?: boolean;
  label?: string;
}) {
  return (
    <div
      className={`brand-loader${compact ? " brand-loader-compact" : ""}`}
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      <div className="loading-emblem" aria-hidden="true">
        <span className="loading-halo" />
        <svg className="loading-flower" viewBox="0 0 160 160" fill="none">
          {Array.from({ length: 8 }, (_, index) => (
            <g key={index} transform={`rotate(${index * 45} 80 80)`}>
              <ellipse
                className="loading-petal"
                cx="80"
                cy="51"
                rx="17"
                ry="29"
                fill={index % 2 === 0 ? "#f2c6d2" : "#d0b9df"}
                style={{ animationDelay: `${index * -0.75}s` }}
              />
            </g>
          ))}
        </svg>
        <svg className="loading-orbit" viewBox="0 0 160 160" fill="none">
          <circle cx="80" cy="80" r="73" stroke="currentColor" strokeOpacity="0.14" />
          <circle
            cx="80"
            cy="80"
            r="73"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeDasharray="76 383"
            transform="rotate(-90 80 80)"
          />
          <circle cx="80" cy="7" r="3" fill="currentColor" />
        </svg>
        <span className="loading-monogram">S</span>
      </div>
      {!compact && (
        <div className="loading-brand" aria-hidden="true">
          <span className="loading-wordmark">
            Shafwah<span>.</span>
          </span>
          <span className="loading-tagline">Salon Muslimah</span>
        </div>
      )}
      <p className="loading-label">{label}</p>
      <div className="loading-track" aria-hidden="true">
        <span />
      </div>
    </div>
  );
}
