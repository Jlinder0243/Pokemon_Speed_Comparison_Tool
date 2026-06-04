const BASE = "/sprites";

export function Sprite({ dex, size = "w-6 h-6", className = "" }) {
  if (!dex) return <span className={`${size} ${className} inline-block`} />;
  return (
    <img
      src={`${BASE}/${dex}.png`}
      alt=""
      className={`${size} ${className} object-contain shrink-0`}
      style={{ imageRendering: "pixelated" }}
      onError={(e) => { e.currentTarget.style.visibility = "hidden"; }}
    />
  );
}
