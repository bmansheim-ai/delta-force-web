import * as THREE from 'three';
import { sound } from './audio';
import { getTerrainHeight } from './terrain';

export interface WeaponDef {
  id: 1 | 2 | 3;
  name: string;
  damage: number;
  fireRate: number;
  magSize: number;
  maxReserve: number;
  reloadTime: number;
  muzzleVelocity: number;
  gravityDrop: number;
  pitch: number;
  hasScope: boolean;
}

export const WEAPONS: Record<1 | 2 | 3, WeaponDef> = {
  1: {
    id: 1,
    name: 'M4 Carbine',
    damage: 34,
    fireRate: 0.14,
    magSize: 30,
    maxReserve: 120,
    reloadTime: 1.8,
    muzzleVelocity: 190,
    gravityDrop: 9.8,
    pitch: 1.0,
    hasScope: false,
  },
  2: {
    id: 2,
    name: 'M24 Sniper',
    damage: 100,
    fireRate: 1.1,
    magSize: 5,
    maxReserve: 20,
    reloadTime: 2.4,
    muzzleVelocity: 260,
    gravityDrop: 9.8,
    pitch: 0.65,
    hasScope: true,
  },
  3: {
    id: 3,
    name: 'M9 Sidearm',
    damage: 25,
    fireRate: 0.25,
    magSize: 15,
    maxReserve: 60,
    reloadTime: 1.3,
    muzzleVelocity: 140,
    gravityDrop: 9.8,
    pitch: 1.35,
    hasScope: false,
  },
};

export interface Projectile {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  gravity: number;
  damage: number;
  fromPlayer: boolean;
  life: number;
}

export class WeaponSystem {
  public activeId: 1 | 2 | 3 = 1;
  public ammo: Record<1 | 2 | 3, number> = { 1: 30, 2: 5, 3: 15 };
  public reserve: Record<1 | 2 | 3, number> = { 1: 120, 2: 20, 3: 60 };
  public reloading = false;
  public scoped = false;
  public projectiles: Projectile[] = [];

  private cooldown = 0;
  private reloadTimer = 0;
  private projGeo = new THREE.SphereGeometry(0.12, 6, 6);
  private playerProjMat = new THREE.MeshBasicMaterial({ color: 0xffe066 });
  private enemyProjMat = new THREE.MeshBasicMaterial({ color: 0xff4444 });

  constructor(private scene: THREE.Scene, private camera: THREE.PerspectiveCamera) {}

  get active(): WeaponDef {
    return WEAPONS[this.activeId];
  }

  reset(): void {
    this.activeId = 1;
    this.ammo = { 1: 30, 2: 5, 3: 15 };
    this.reserve = { 1: 120, 2: 20, 3: 60 };
    this.reloading = false;
    this.scoped = false;
    this.cooldown = 0;
    this.reloadTimer = 0;
    this.camera.fov = 72;
    this.camera.updateProjectionMatrix();
    for (const p of this.projectiles) this.scene.remove(p.mesh);
    this.projectiles = [];
  }

  switchTo(id: 1 | 2 | 3): void {
    if (this.activeId === id) return;
    this.activeId = id;
    this.reloading = false;
    this.reloadTimer = 0;
    this.setScoped(false);
  }

  setScoped(val: boolean): void {
    const allowed = this.active.hasScope && val;
    this.scoped = allowed;
    this.camera.fov = allowed ? 18 : 72;
    this.camera.updateProjectionMatrix();
  }

  startReload(): void {
    if (this.reloading) return;
    const def = this.active;
    if (this.ammo[this.activeId] >= def.magSize || this.reserve[this.activeId] <= 0) return;
    this.reloading = true;
    this.reloadTimer = def.reloadTime;
    this.setScoped(false);
    sound.playReload();
  }

  firePlayer(origin: THREE.Vector3, dir: THREE.Vector3): boolean {
    if (this.reloading || this.cooldown > 0) return false;
    if (this.ammo[this.activeId] <= 0) {
      this.startReload();
      return false;
    }

    const def = this.active;
    this.ammo[this.activeId]--;
    this.cooldown = def.fireRate;
    sound.playShot(def.pitch);

    const mesh = new THREE.Mesh(this.projGeo, this.playerProjMat);
    const startPos = origin.clone().addScaledVector(dir, 0.8);
    mesh.position.copy(startPos);
    this.scene.add(mesh);

    this.projectiles.push({
      mesh,
      pos: startPos,
      vel: dir.clone().normalize().multiplyScalar(def.muzzleVelocity),
      gravity: def.gravityDrop,
      damage: def.damage,
      fromPlayer: true,
      life: 4.5,
    });
    return true;
  }

  fireEnemy(origin: THREE.Vector3, target: THREE.Vector3): void {
    const dir = target.clone().sub(origin).normalize();
    dir.x += (Math.random() - 0.5) * 0.08;
    dir.y += (Math.random() - 0.5) * 0.05 + 0.025;
    dir.normalize();
    sound.playShot(0.85);

    const mesh = new THREE.Mesh(this.projGeo, this.enemyProjMat);
    mesh.position.copy(origin);
    this.scene.add(mesh);

    this.projectiles.push({
      mesh,
      pos: origin.clone(),
      vel: dir.multiplyScalar(75),
      gravity: 9.8,
      damage: 10,
      fromPlayer: false,
      life: 3.5,
    });
  }

  update(dt: number, onEnemyHit: (pos: THREE.Vector3, dmg: number) => boolean, onPlayerHit: (pos: THREE.Vector3, dmg: number) => boolean): void {
    if (this.cooldown > 0) this.cooldown -= dt;
    if (this.reloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        const def = this.active;
        const needed = def.magSize - this.ammo[this.activeId];
        const taken = Math.min(needed, this.reserve[this.activeId]);
        this.ammo[this.activeId] += taken;
        this.reserve[this.activeId] -= taken;
        this.reloading = false;
      }
    }

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.vel.y -= p.gravity * dt;
      p.pos.addScaledVector(p.vel, dt);
      p.mesh.position.copy(p.pos);

      let remove = p.life <= 0 || p.pos.y <= getTerrainHeight(p.pos.x, p.pos.z);

      if (!remove && p.fromPlayer && onEnemyHit(p.pos, p.damage)) {
        sound.playHit();
        remove = true;
      } else if (!remove && !p.fromPlayer && onPlayerHit(p.pos, p.damage)) {
        remove = true;
      }

      if (remove) {
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }
}
