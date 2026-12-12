// Geometry on SmartSpectra's face landmarks (the 478-point face mesh layout).
// Ratios only, so it does not matter whether the points are in pixels or 0..1.

const I = { noseTip: 1, lipUp: 13, lipLow: 14, mouthL: 61, mouthR: 291, faceL: 234, faceR: 454, brow: 10, chin: 152, eyeL: 33, eyeR: 263 };
const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** @returns {{mouth:number, yaw:number, pitch:number, roll:number}|null} mouth 0 closed … ~0.8 wide open; yaw/pitch about -0.5..0.5; roll radians */
export function pose(points) {
  if (!Array.isArray(points) || points.length < 455) return null;
  const p = (k) => points[I[k]];
  const width = d(p("faceL"), p("faceR")), height = d(p("brow"), p("chin")), mouthW = d(p("mouthL"), p("mouthR"));
  if (!(width > 0 && height > 0 && mouthW > 0)) return null;
  const midX = (p("faceL").x + p("faceR").x) / 2, midY = (p("brow").y + p("chin").y) / 2;
  return {
    mouth: d(p("lipUp"), p("lipLow")) / mouthW,
    yaw: (p("noseTip").x - midX) / width,
    pitch: (p("noseTip").y - midY) / height,
    roll: Math.atan2(p("eyeR").y - p("eyeL").y, p("eyeR").x - p("eyeL").x),
  };
}

/** A synthetic face for tests and the touch mode: mouth 0..1, yaw/pitch -0.5..0.5, roll radians. */
export function fakeFace({ mouth = 0, yaw = 0, pitch = 0, roll = 0 } = {}) {
  const pts = Array.from({ length: 478 }, () => ({ x: 0, y: 0 }));
  const c = Math.cos(roll), s = Math.sin(roll);
  const put = (k, x, y) => { pts[I[k]] = { x: 300 + x * c - y * s, y: 300 + x * s + y * c }; };
  put("faceL", -100, 0); put("faceR", 100, 0); put("brow", 0, -120); put("chin", 0, 120);
  put("eyeL", -50, -30); put("eyeR", 50, -30);
  put("noseTip", yaw * 200, pitch * 240);
  put("mouthL", -40, 60); put("mouthR", 40, 60);
  put("lipUp", 0, 60 - mouth * 40); put("lipLow", 0, 60 + mouth * 40);
  return pts;
}
