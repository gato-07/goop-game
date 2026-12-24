import { clamp, lerp } from './math';

export class Camera {
  public x = 0;
  public y = 0;
  private shakeTime = 0;
  private shakeIntensity = 0;
  public offsetX = 0;
  public offsetY = 0;

  constructor(
    public readonly viewWidth: number,
    public readonly viewHeight: number,
  ) {}

  snapTo(targetX: number, targetY: number, worldW: number, worldH: number): void {
    this.x = clamp(targetX - this.viewWidth * 0.5, 0, Math.max(0, worldW - this.viewWidth));
    this.y = clamp(targetY - this.viewHeight * 0.5, 0, Math.max(0, worldH - this.viewHeight));
  }

  shake(intensity: number, duration = 0.14): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  update(
    dt: number,
    targetX: number,
    targetY: number,
    lookAheadX: number,
    lookAheadY: number,
    worldW: number,
    worldH: number,
  ): void {
    const desiredX = clamp(
      targetX + lookAheadX - this.viewWidth * 0.5,
      0,
      Math.max(0, worldW - this.viewWidth),
    );
    const desiredY = clamp(
      targetY + lookAheadY - this.viewHeight * 0.5,
      0,
      Math.max(0, worldH - this.viewHeight),
    );

    const smooth = 1 - Math.exp(-8.5 * dt);
    this.x = lerp(this.x, desiredX, smooth);
    this.y = lerp(this.y, desiredY, smooth);

    if (this.shakeTime > 0) {
      this.shakeTime -= dt;
      const decay = Math.max(0, this.shakeTime * 8);
      const amp = this.shakeIntensity * Math.min(1, decay);
      this.offsetX = (Math.random() * 2 - 1) * amp;
      this.offsetY = (Math.random() * 2 - 1) * amp;
      if (this.shakeTime <= 0) {
        this.shakeIntensity = 0;
        this.offsetX = 0;
        this.offsetY = 0;
      }
    }
  }
}
