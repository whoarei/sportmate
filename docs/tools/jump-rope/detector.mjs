// All positions are in normalized image coordinates with y increasing downward.
export function bodySample(points) {
  const required = [0, 11, 12, 23, 24, 27, 28, 31, 32];
  if (!required.every(i => {
    const p = points?.[i];
    return p && p.visibility >= 0.55 && p.x > 0.01 && p.x < 0.99 && p.y > 0.015 && p.y < 0.985;
  })) return null;
  const meanY = (a, b) => (points[a].y + points[b].y) / 2;
  const hip = meanY(23, 24);
  const foot = meanY(27, 28);
  const height = foot - points[0].y;
  if (height < 0.25 || hip <= meanY(11, 12) || foot <= hip) return null;
  return {hip, left: points[27].y, right: points[28].y, height};
}

export class JumpDetector {
  constructor() { this.reset(); }
  reset() {
    this.base = null;
    this.anchor = null;
    this.stableSince = 0;
    this.takeoff = null;
    this.lastLanding = -Infinity;
    this.lastFrame = -Infinity;
  }
  get ready() { return Boolean(this.base); }
  update(s, now) {
    if (!s) { this.reset(); return false; }
    if (now - this.lastFrame > 450) this.reset();
    this.lastFrame = now;
    if (!this.base) {
      if (!this.anchor || ['hip','left','right'].some(k => Math.abs(s[k] - this.anchor[k]) > 0.014*s.height)) {
        this.anchor = {...s};
        this.stableSince = now;
      } else if (now - this.stableSince >= 800) {
        this.base = {...s};
      }
      return false;
    }
    const rise = k => (this.base[k] - s[k]) / this.base.height;
    const hip = rise('hip');
    const left = rise('left');
    const right = rise('right');
    if (this.takeoff !== null) {
      const flight = now - this.takeoff;
      if (flight > 800) { this.reset(); return false; }
      if (hip < 0.014 && Math.max(left, right) < 0.012) {
        this.takeoff = null;
        if (flight >= 55) { this.lastLanding = now; return true; }
      }
    } else if (hip > 0.024 && Math.min(left, right) > 0.019 && now - this.lastLanding > 100) {
      this.takeoff = now;
    } else if (Math.abs(hip) < 0.025 && Math.max(Math.abs(left), Math.abs(right)) < 0.019) {
      for (const k of ['hip','left','right','height']) this.base[k] += (s[k] - this.base[k])*0.045;
    }
    return false;
  }
}
