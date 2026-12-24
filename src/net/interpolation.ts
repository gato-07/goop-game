import type {
  NetEnemySnapshot,
  NetMessage,
  NetPlayerSnapshot,
  NetProjectileSnapshot,
} from './protocol';

type WorldSnapshotMessage = Extract<NetMessage, { type: 'world_snapshot' }>;

const INTERP_DURATION_MS = 70;
const SNAP_DISTANCE_SQ = 160 * 160;

export function lerpAngle(a: number, b: number, t: number): number {
  const twoPi = Math.PI * 2;
  let diff = (b - a) % twoPi;
  if (diff > Math.PI) diff -= twoPi;
  if (diff < -Math.PI) diff += twoPi;
  return a + diff * t;
}

function shouldSnap(ax: number, ay: number, bx: number, by: number): boolean {
  const dx = bx - ax;
  const dy = by - ay;
  return dx * dx + dy * dy > SNAP_DISTANCE_SQ;
}

export class SnapshotInterpolator {
  private prev: WorldSnapshotMessage | null = null;
  private latest: WorldSnapshotMessage | null = null;
  private latestReceivedAt = 0;

  public push(snapshot: WorldSnapshotMessage, nowMs: number = Date.now()): void {
    this.prev = this.latest;
    this.latest = snapshot;
    this.latestReceivedAt = nowMs;
  }

  public getLatest(): WorldSnapshotMessage | null {
    return this.latest;
  }

  public sample(nowMs: number = Date.now()): WorldSnapshotMessage | null {
    if (!this.latest) {
      return null;
    }
    if (!this.prev) {
      return this.latest;
    }

    const rawT = (nowMs - this.latestReceivedAt) / INTERP_DURATION_MS;
    const t = Math.max(0, Math.min(1, rawT));

    if (t >= 1) {
      return this.latest;
    }

    const prevPlayers = new Map<string, NetPlayerSnapshot>();
    for (const p of this.prev.players) {
      prevPlayers.set(p.id, p);
    }

    const prevEnemies = new Map<number, NetEnemySnapshot>();
    for (const e of this.prev.enemies) {
      prevEnemies.set(e.id, e);
    }

    const prevProjectiles = new Map<number, NetProjectileSnapshot>();
    for (const pr of this.prev.projectiles) {
      prevProjectiles.set(pr.id, pr);
    }

    const players: NetPlayerSnapshot[] = this.latest.players.map((p) => {
      const prevP = prevPlayers.get(p.id);
      if (!prevP || shouldSnap(prevP.x, prevP.y, p.x, p.y)) {
        return p;
      }
      return {
        ...p,
        x: prevP.x + (p.x - prevP.x) * t,
        y: prevP.y + (p.y - prevP.y) * t,
        aimAngle: lerpAngle(prevP.aimAngle, p.aimAngle, t),
      };
    });

    const enemies: NetEnemySnapshot[] = this.latest.enemies.map((e) => {
      const prevE = prevEnemies.get(e.id);
      if (!prevE || shouldSnap(prevE.x, prevE.y, e.x, e.y)) {
        return e;
      }
      return {
        ...e,
        x: prevE.x + (e.x - prevE.x) * t,
        y: prevE.y + (e.y - prevE.y) * t,
      };
    });

    const projectiles: NetProjectileSnapshot[] = this.latest.projectiles.map((pr) => {
      const prevPr = prevProjectiles.get(pr.id);
      if (!prevPr || shouldSnap(prevPr.x, prevPr.y, pr.x, pr.y)) {
        return pr;
      }
      return {
        ...pr,
        x: prevPr.x + (pr.x - prevPr.x) * t,
        y: prevPr.y + (pr.y - prevPr.y) * t,
      };
    });

    return {
      ...this.latest,
      players,
      enemies,
      projectiles,
    };
  }

  public reset(): void {
    this.prev = null;
    this.latest = null;
    this.latestReceivedAt = 0;
  }
}
