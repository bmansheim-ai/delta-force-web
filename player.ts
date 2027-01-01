import * as THREE from 'three';
import { getTerrainHeight, WORLD_HALF } from './terrain';

export type Stance = 'stand' | 'crouch' | 'prone';

export const GRAVITY = -20.0;
export const JUMP_VEL = 8.2;

const EYE_HEIGHT: Record<Stance, number> = {
  stand: 1.7,
  crouch: 1.1,
  prone: 0.45,
};

const SPEED: Record<Stance, number> = {
  stand: 7.0,
  crouch: 4.2,
  prone: 2.2,
};

export class PlayerController {
  public position = new THREE.Vector3(0, getTerrainHeight(0, 140), 140);
  public velocity = new THREE.Vector3(0, 0, 0);
  public yaw = 0; // looking toward -Z
  public pitch = 0;
  public stance: Stance = 'stand';
  public grounded = true;
  public hp = 100;
  public currentEyeHeight = EYE_HEIGHT.stand;

  private keys = new Set<string>();

  constructor(private camera: THREE.PerspectiveCamera) {
    this.syncCamera();
  }

  reset(): void {
    this.position.set(0, getTerrainHeight(0, 140), 140);
    this.velocity.set(0, 0, 0);
    this.yaw = 0;
    this.pitch = 0;
    this.stance = 'stand';
    this.grounded = true;
    this.hp = 100;
    this.currentEyeHeight = EYE_HEIGHT.stand;
    this.keys.clear();
    this.syncCamera();
  }

  onKeyDown(code: string): void {
    this.keys.add(code);
    if (code === 'KeyC') {
      this.stance = this.stance === 'crouch' ? 'stand' : 'crouch';
    } else if (code === 'KeyZ') {
      this.stance = this.stance === 'prone' ? 'stand' : 'prone';
    } else if (code === 'Space' && this.grounded) {
      this.stance = 'stand';
      this.velocity.y = JUMP_VEL;
      this.grounded = false;
    }
  }

  onKeyUp(code: string): void {
    this.keys.delete(code);
  }

  onMouseMove(dx: number, dy: number, scoped: boolean): void {
    const sens = scoped ? 0.0008 : 0.0022;
    this.yaw -= dx * sens;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * sens, -1.35, 1.35);
  }

  update(dt: number): void {
    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    const move = new THREE.Vector3();
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) move.add(forward);
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) move.sub(forward);
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) move.add(right);
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) move.sub(right);

    const isSprinting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const speed = isSprinting && this.stance === 'stand' ? 11.5 : SPEED[this.stance];

    if (move.lengthSq() > 0) {
      move.normalize().multiplyScalar(speed);
      this.velocity.x = move.x;
      this.velocity.z = move.z;
    } else {
      this.velocity.x = 0;
      this.velocity.z = 0;
    }

    // Horizontal movement with world bounds
    this.position.x = THREE.MathUtils.clamp(
      this.position.x + this.velocity.x * dt,
      -WORLD_HALF + 8,
      WORLD_HALF - 8
    );
    this.position.z = THREE.MathUtils.clamp(
      this.position.z + this.velocity.z * dt,
      -WORLD_HALF + 8,
      WORLD_HALF - 8
    );

    // Gravity & ground clamping
    const terrainY = getTerrainHeight(this.position.x, this.position.z);
    if (!this.grounded || this.position.y > terrainY + 0.02) {
      this.velocity.y += GRAVITY * dt;
      this.position.y += this.velocity.y * dt;
      if (this.position.y <= terrainY) {
        this.position.y = terrainY;
        this.velocity.y = 0;
        this.grounded = true;
      }
    } else {
      this.position.y = terrainY;
      this.velocity.y = 0;
      this.grounded = true;
    }

    // Smooth stance eye-height transition
    const targetEye = EYE_HEIGHT[this.stance];
    this.currentEyeHeight = THREE.MathUtils.lerp(this.currentEyeHeight, targetEye, Math.min(1, dt * 10));
    this.syncCamera();
  }

  private syncCamera(): void {
    this.camera.position.set(
      this.position.x,
      this.position.y + this.currentEyeHeight,
      this.position.z
    );
    const euler = new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ');
    this.camera.quaternion.setFromEuler(euler);
  }
}
