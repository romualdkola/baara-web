/**
 * Tracé SVG d'une courbe lissée dans un cadre `width` × `height`. Chaque segment reste entre ses deux points :
 * la courbe ne dépasse jamais les valeurs réelles.
 */
export function sparkline(values: number[], width: number, height: number): { line: string; area: string } | null {
  if (values.length < 2) return null;
  const top = Math.max(...values, 1);
  const step = width / (values.length - 1);
  const points = values.map((v, i) => ({ x: round(i * step), y: round(height - (v / top) * height) }));
  const line = points.slice(1).reduce((path, p, i) => {
    const middle = round((points[i].x + p.x) / 2);
    return `${path} C${middle},${points[i].y} ${middle},${p.y} ${p.x},${p.y}`;
  }, `M${points[0].x},${points[0].y}`);
  return { line, area: `${line} L${width},${height} L0,${height} Z` };
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}
