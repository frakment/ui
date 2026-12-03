export function Grain() {
  const grainFade = {
    maskImage:
      "linear-gradient(to bottom, black 0%, rgba(0, 0, 0, 0.9) 8%, rgba(0, 0, 0, 0.7) 18%, rgba(0, 0, 0, 0.48) 30%, rgba(0, 0, 0, 0.3) 42%, rgba(0, 0, 0, 0.16) 55%, rgba(0, 0, 0, 0.06) 68%, rgba(0, 0, 0, 0.02) 80%, transparent 90%, transparent 100%)",
    WebkitMaskImage:
      "linear-gradient(to bottom, black 0%, rgba(0, 0, 0, 0.9) 8%, rgba(0, 0, 0, 0.7) 18%, rgba(0, 0, 0, 0.48) 30%, rgba(0, 0, 0, 0.3) 42%, rgba(0, 0, 0, 0.16) 55%, rgba(0, 0, 0, 0.06) 68%, rgba(0, 0, 0, 0.02) 80%, transparent 90%, transparent 100%)",
    maskSize: "100% 100%",
    WebkitMaskSize: "100% 100%",
  };

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 z-[-1] h-[50svh] w-full"
      style={{ top: "calc(var(--header-height) * -1)" }}
    >
      <div
        className="absolute inset-0 mix-blend-multiply dark:mix-blend-screen"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n' x='0' y='0' width='100%25' height='100%25' color-interpolation-filters='sRGB'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='1.25' numOctaves='2' seed='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0.805 0.0975 0 0 0 0.805 0.0975 0 0 0 0.805 0.0975 0 0 0 0 1'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
          backgroundSize: "160px 160px",
          opacity: 0.24,
          ...grainFade,
        }}
      />
    </div>
  );
}
