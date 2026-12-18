export function FullPageLoader({ label = "Memuat…" }: { label?: string }) {
  return (
    <div role="status" aria-label={label} className="shafwah-loader">
      <div className="shafwah-loader-emblem" aria-hidden>
        <img
          className="shafwah-loader-ring"
          src="/images/shafwah-logo.png"
          width={168}
          height={168}
          alt=""
        />
        <img
          className="shafwah-loader-core"
          src="/images/shafwah-logo.png"
          width={168}
          height={168}
          alt=""
        />
      </div>
    </div>
  );
}
