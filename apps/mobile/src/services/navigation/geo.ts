// Small, exact-enough geometry for walking navigation (Step A). Pure and
// unit-tested off-device. Distances are metres on a sphere; at walking
// scale (under a few kilometres) a flat projection around each point is
// accurate to centimetres, which is far below GPS error (5–15 m).

export interface LatLng {
  latitude: number;
  longitude: number;
}

const EARTH_RADIUS_M = 6371008.8;
const rad = (deg: number) => (deg * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

/** Great-circle distance in metres. */
export function distanceMeters(a: LatLng, b: LatLng): number {
  const dLat = rad(b.latitude - a.latitude);
  const dLng = rad(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Compass bearing from a to b, 0–360 degrees (0 = north, 90 = east). */
export function bearingDegrees(a: LatLng, b: LatLng): number {
  const φ1 = rad(a.latitude);
  const φ2 = rad(b.latitude);
  const Δλ = rad(b.longitude - a.longitude);
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  return (deg(Math.atan2(y, x)) + 360) % 360;
}

/** The point `meters` from a towards b (straight line), for practice walks. */
export function moveTowards(a: LatLng, b: LatLng, meters: number): LatLng {
  const total = distanceMeters(a, b);
  if (total === 0 || meters >= total) return { ...b };
  const t = meters / total;
  return { latitude: a.latitude + (b.latitude - a.latitude) * t, longitude: a.longitude + (b.longitude - a.longitude) * t };
}

/** The point `meters` from p in compass direction `bearing`. */
export function offset(p: LatLng, bearing: number, meters: number): LatLng {
  const d = meters / EARTH_RADIUS_M;
  const θ = rad(bearing);
  const φ1 = rad(p.latitude);
  const λ1 = rad(p.longitude);
  const φ2 = Math.asin(Math.sin(φ1) * Math.cos(d) + Math.cos(φ1) * Math.sin(d) * Math.cos(θ));
  const λ2 = λ1 + Math.atan2(Math.sin(θ) * Math.sin(d) * Math.cos(φ1), Math.cos(d) - Math.sin(φ1) * Math.sin(φ2));
  return { latitude: deg(φ2), longitude: deg(λ2) };
}

/**
 * Where p falls on segment a→b: the distance from p to the nearest point,
 * and how far along the segment (metres from a) that point is.
 */
export function projectOnSegment(p: LatLng, a: LatLng, b: LatLng): { distance: number; along: number } {
  // Local flat projection around a (metres east, metres north).
  const k = Math.cos(rad(a.latitude));
  const toXY = (q: LatLng) => ({ x: rad(q.longitude - a.longitude) * k * EARTH_RADIUS_M, y: rad(q.latitude - a.latitude) * EARTH_RADIUS_M });
  const B = toXY(b);
  const P = toXY(p);
  const len2 = B.x * B.x + B.y * B.y;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, (P.x * B.x + P.y * B.y) / len2));
  const dx = P.x - t * B.x;
  const dy = P.y - t * B.y;
  return { distance: Math.sqrt(dx * dx + dy * dy), along: t * Math.sqrt(len2) };
}

/** Google's encoded polyline format (precision 5) to points. */
export function decodePolyline(encoded: string): LatLng[] {
  const points: LatLng[] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  const next = (): number => {
    let result = 0;
    let shift = 0;
    let byte: number;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    return result & 1 ? ~(result >> 1) : result >> 1;
  };
  while (index < encoded.length) {
    lat += next();
    lng += next();
    points.push({ latitude: lat / 1e5, longitude: lng / 1e5 });
  }
  return points;
}

/** Relative direction as a clock position: 12 = straight ahead, 3 = right, 6 = behind. */
export function clockPosition(targetBearing: number, facingBearing: number): number {
  const relative = (targetBearing - facingBearing + 360) % 360;
  const hour = Math.round(relative / 30) % 12;
  return hour === 0 ? 12 : hour;
}
