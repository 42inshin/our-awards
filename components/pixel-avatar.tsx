/** A small, original pixel-art portrait with a unique outfit for each roster slot. */
export function PixelAvatar({ index }: { index: number }) {
  const slot = Math.max(0, index);
  const suits = [
    "#273c50",
    "#63323b",
    "#39564b",
    "#706047",
    "#51446b",
    "#32333a",
  ];
  const ties = ["#d8b26c", "#bf7964", "#89b6ab", "#e0d4ba", "#a9a3d3"];
  const skins = ["#ecc399", "#c68e69", "#9c624b", "#f3d4b5", "#d7aa86"];
  const hair = ["#2e2320", "#583a29", "#161d28", "#845135", "#40332d"];
  const suit = suits[slot % suits.length];
  const tie = ties[Math.floor(slot / suits.length) % ties.length];
  const tone = skins[(slot * 3 + Math.floor(slot / 6)) % skins.length];
  const hairstyle = slot % 5;
  const hairColor = hair[(slot * 2 + Math.floor(slot / 5)) % hair.length];
  return (
    <svg
      className="pixelAvatar"
      viewBox="0 0 40 40"
      shapeRendering="crispEdges"
      aria-hidden="true"
      data-avatar={slot}
    >
      <rect width="40" height="40" fill="#211b19" />
      <rect x="3" y="3" width="34" height="34" fill="#302620" />
      <path
        d="M3 10h2V5h5V3H3zm27-7v2h5v5h2V3zM3 30h2v5h5v2H3zm32 0v5h-5v2h7v-7z"
        fill="#826440"
      />
      <path d="M7 40V35h3v-3h4v-3h12v3h4v3h3v5z" fill="#17171b" />
      <path d="M9 40v-5h4v-3h5v-3h4v3h5v3h4v5z" fill={suit} />
      <path d="M17 29h6v3l-3 6-3-6z" fill="#ede2ce" />
      <path d="M18 33h4v2h-1v4h-2v-4h-1z" fill={tie} />
      <path
        d="M13 35h3v3h-2v2h-2zM27 35h-3v3h2v2h2z"
        fill="#17171b"
        opacity=".6"
      />
      <path d="M17 25h6v6h-6z" fill={tone} />
      <path d="M17 26h6v2h-6z" fill="#754b3c" opacity=".42" />
      <path
        d="M12 8h4V6h9v2h4v4h2v11h-3v4h-4v2h-8v-2h-4v-4H9V12h3z"
        fill="#171518"
      />
      <path d="M13 12h14v4h2v7h-3v4H14v-4h-3v-7h2z" fill={tone} />
      <path
        d="M14 24h2v2h8v-2h2v-2h2v1h-2v4H14z"
        fill="#8b5945"
        opacity=".35"
      />
      {hairstyle === 0 && (
        <path d="M12 8h4V6h9v2h4v8h-3v-5h-5v3h-8v5h-2v-7h1z" fill={hairColor} />
      )}
      {hairstyle === 1 && (
        <path
          d="M12 8h4V5h8v2h5v5h2v9h-3V12h-9v2h-5v8h-3V12z"
          fill={hairColor}
        />
      )}
      {hairstyle === 2 && (
        <path
          d="M12 8h3V6h10v2h4v8h-3v-4h-5v2h-6v-2h-2v7h-2v-7z"
          fill={hairColor}
        />
      )}
      {hairstyle === 3 && (
        <path
          d="M12 8h3V5h11v2h3v4h2v6h-3v-5h-3v-2h-5v3h-7v8h-3v-9h2z"
          fill={hairColor}
        />
      )}
      {hairstyle === 4 && (
        <path
          d="M12 8h4V6h9v2h4v4h2v13h-3v4h-3v-5h2v-9h-5v-3h-9v12h2v5h-3v-4H9V12h3z"
          fill={hairColor}
        />
      )}
      <path d="M15 17h3v1h-3zm7 0h3v1h-3z" fill="#3b2726" />
      <path d="M15 19h2v2h-2zm8 0h2v2h-2z" fill="#21191b" />
      <rect x="19" y="21" width="2" height="2" fill="#9d6551" opacity=".5" />
      <path d="M18 24h4v1h-4z" fill="#75453d" />
      {slot % 4 === 1 && (
        <path
          d="M13 18h6v4h-6zm8 0h6v4h-6zm-2 1h2v1h-2z"
          fill="none"
          stroke="#d6b173"
          strokeWidth=".8"
        />
      )}
      {slot % 4 === 2 && <path d="M27 23h2v2h-2z" fill="#f2cc7c" />}
      <path d="M26 34h3v1h-3z" fill={tie} />
    </svg>
  );
}
