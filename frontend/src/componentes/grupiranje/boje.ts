export function bojaGrupe(grupaId: number | null): string {
  if (grupaId === null) {
    return "#64748b";
  }

  const nijansa = (grupaId * 137.508) % 360;

  return `hsl(${nijansa}, 65%, 38%)`;
}