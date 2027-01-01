import * as THREE from 'three';
import { getTerrainHeight } from './terrain';
import type { Stance } from './player';

export type AIState = 'patrol' | 'alert' | 'engage';

export interface EnemyUnit {
  id: number;
  objectiveIndex: 0 | 1;
  mesh: THREE.Group;
  home: THREE.Vector3;
  pos: THREE.Vector3;
  hp: number;
  alive: boolean;
  state: AIState;
  patrolPhase: number;
  fireTimer: number;
}

const SPAWNS: Array<[number, number, 0 | 1]> = [
  [-45, 25, 0],
  [-38, 19, 0],
  [-52, 30, 0],
  [55, -45, 1],
  [62, -39, 1],
  [48, -50, 1],
];

export class AISystem {
  public units: EnemyUnit[] = [];

  constructor(private scene: THREE.Scene) {
    this.spawnAll();
  }

  private createMesh(): THREE.Group {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 1.1, 0.45),
      new THREE.MeshLambertMaterial({ color: 0x8b2c2c })
    );
    body.position.y = 1.05;
    const legs = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.75, 0.38),
      new THREE.MeshLambertMaterial({ color: 0x2c2c2c })
    );
    legs.position.y = 0.38;
    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.42, 0.42),
      new THREE.MeshLambertMaterial({ color: 0xd4a373 })
    );
    head.position.y = 1.82;
    g.add(legs, body, head);
    return g;
  }

  spawnAll(): void {
    for (const u of this.units) this.scene.remove(u.mesh);
    this.units = SPAWNS.map(([x, z, objIdx], idx) => {
      const y = getTerrainHeight(x, z);
      const mesh = this.createMesh();
      mesh.position.set(x, y, z);
      this.scene.add(mesh);
      return {
        id: idx,
        objectiveIndex: objIdx,
        mesh,
        home: new THREE.Vector3(x, y, z),
        pos: new THREE.Vector3(x, y, z),
        hp: 100,
        alive: true,
        state: 'patrol',
        patrolPhase: idx * 1.1,
        fireTimer: 1.2 + Math.random() * 1.0,
      };
    });
  }

  checkHit(projPos: THREE.Vector3, damage: number): boolean {
    for (const u of this.units) {
      if (!u.alive) continue;
      const dx = projPos.x - u.pos.x;
      const dz = projPos.z - u.pos.z;
      if (dx * dx + dz * dz < 1.1 && projPos.y >= u.pos.y && projPos.y <= u.pos.y + 2.15) {
        u.hp -= damage;
        u.state = 'engage';
        if (u.hp <= 0) {
          u.alive = false;
          u.mesh.visible = false;
        }
        return true;
      }
    }
    return false;
  }

  update(
    dt: number,
    playerPos: THREE.Vector3,
    playerStance: Stance,
    onFire: (origin: THREE.Vector3, target: THREE.Vector3) => void
  ): void {
    const detectRange = playerStance === 'prone' ? 40 : playerStance === 'crouch' ? 55 : 75;

    for (const u of this.units) {
      if (!u.alive) continue;
      const dist = u.pos.distanceTo(playerPos);

      if (dist < 62) {
        u.state = 'engage';
      } else if (dist < detectRange) {
        u.state = 'alert';
      } else {
        u.state = 'patrol';
      }

      if (u.state === 'patrol') {
        u.patrolPhase += dt * 0.6;
        u.pos.x = u.home.x + Math.sin(u.patrolPhase) * 6;
        u.pos.z = u.home.z + Math.cos(u.patrolPhase) * 4;
      } else if (u.state === 'alert') {
        u.mesh.lookAt(playerPos.x, u.pos.y, playerPos.z);
      } else {
        u.patrolPhase += dt * 1.4;
        u.pos.x += Math.sin(u.patrolPhase) * 1.6 * dt;
        u.mesh.lookAt(playerPos.x, u.pos.y, playerPos.z);
        u.fireTimer -= dt;
        if (u.fireTimer <= 0) {
          u.fireTimer = 1.6 + Math.random() * 1.1;
          const origin = u.pos.clone().add(new THREE.Vector3(0, 1.5, 0));
          onFire(origin, playerPos.clone().add(new THREE.Vector3(0, 1.2, 0)));
        }
      }

      u.pos.y = getTerrainHeight(u.pos.x, u.pos.z);
      u.mesh.position.copy(u.pos);
    }
  }
}
