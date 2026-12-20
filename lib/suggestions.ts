export const defaultSuggestions = [
  "올해의 지각왕",
  "올해의 명언상",
  "최고의 리액션상",
  "분위기 메이커상",
  "올해의 먹방상",
  "숨은 공로상",
  "올해의 패션상",
  "최고의 추억상",
  "올해의 성장상",
  "올해의 의리상",
  "올해의 용기상",
  "최고의 해결사상",
  "올해의 센스상",
  "최고의 케미상",
  "올해의 반전상",
];

function normalize(name: string) {
  return name
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "")
    .replace(/^(올해의|최고의|우리의)/, "")
    .replace(/상$/, "");
}

export function suggestions(popular: string[] = []) {
  const seen = new Set<string>();
  const selected: string[] = [];
  for (const name of [...popular, ...defaultSuggestions]) {
    const key = normalize(name);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    selected.push(name);
    if (selected.length === 15) break;
  }
  return selected;
}
