import * as THREE from 'three';
import { buildTerrain, getTerrainHeight } from './terrain';
import { PlayerController } from './player';
import { WeaponSystem } from './weapons';
import { AISystem } from './ai';
import { evaluateMission } from './mission';
import { GameUI, type GamePhase } from './ui';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;display:block;';

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9cb8a8);
scene.fog = new THREE.FogExp2(0x9cb8a8, 0.0045);

const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 420);
scene.add(new THREE.HemisphereLight(0xeef5e8, 0x3b4428, 0.9));
const sun = new THREE.DirectionalLight(0xfff4d6, 0.95);
sun.position.set(80, 120, 40);
scene.add(sun);

const { extractionBeacon } = buildTerrain(scene);
const player = new PlayerController(camera);
const weapons = new WeaponSystem(scene, camera);
const ai = new AISystem(scene);

let phase: GamePhase = 'menu';

const setPhase = (next: GamePhase) => {
  phase = next;
  ui.setPhase(next);
  if (next !== 'playing' && document.pointerLockElement === canvas) {
    document.exitPointerLock?.();
  }
};

const restart = () => {
  player.reset();
  weapons.reset();
  ai.spawnAll();
  setPhase('playing');
  canvas.requestPointerLock?.();
};

const ui = new GameUI(
  () => {
    setPhase('playing');
    canvas.requestPointerLock?.();
  },
  () => {
    setPhase('playing');
    canvas.requestPointerLock?.();
  },
  restart
);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape') {
    if (phase === 'playing') setPhase('paused');
    else if (phase === 'paused') setPhase('playing');
    return;
  }
  if (phase !== 'playing') return;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
    e.preventDefault();
  }
  player.onKeyDown(e.code);
  if (e.code === 'Digit1') weapons.switchTo(1);
  if (e.code === 'Digit2') weapons.switchTo(2);
  if (e.code === 'Digit3') weapons.switchTo(3);
  if (e.code === 'KeyR') weapons.startReload();
});

window.addEventListener('keyup', (e) => {
  player.onKeyUp(e.code);
});

window.addEventListener('mousemove', (e) => {
  if (phase !== 'playing') return;
  if (document.pointerLockElement === canvas) {
    player.onMouseMove(e.movementX, e.movementY, weapons.scoped);
  }
});

let firing = false;
window.addEventListener('mousedown', (e) => {
  if (phase !== 'playing') return;
  if (e.button === 0) firing = true;
  if (e.button === 2) weapons.setScoped(!weapons.scoped);
});
window.addEventListener('mouseup', (e) => {
  if (e.button === 0) firing = false;
});
window.addEventListener('contextmenu', (e) => e.preventDefault());

const publishState = () => {
  const mission = evaluateMission(ai.units, player.position);
  const w = weapons.active;
  (window as unknown as Record<string, unknown>).__GAME_STATE__ = {
    phase,
    player: {
      x: player.position.x,
      y: player.position.y,
      z: player.position.z,
      vx: player.velocity.x,
      vy: player.velocity.y,
      vz: player.velocity.z,
      grounded: player.grounded,
      stance: player.stance,
      hp: player.hp,
      terrainHeight: getTerrainHeight(player.position.x, player.position.z),
    },
    weapon: {
      id: w.id,
      name: w.name,
      ammo: weapons.ammo[w.id],
      reserve: weapons.reserve[w.id],
      reloading: weapons.reloading,
      scoped: weapons.scoped,
    },
    mission: {
      objectivesCompleted: mission.objectivesCompleted,
      objectivesTotal: mission.objectivesTotal,
      enemiesAlive: mission.enemiesAlive,
      inExtractionZone: mission.inExtractionZone,
    },
    projectiles: weapons.projectiles.map((p) => ({
      x: p.pos.x,
      y: p.pos.y,
      z: p.pos.z,
      vy: p.vel.y,
      fromPlayer: p.fromPlayer,
    })),
  };
};

let last = performance.now();
function loop(now: number): void {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (phase === 'playing') {
    player.update(dt);

    if (firing) {
      const dir = new THREE.Vector3();
      camera.getWorldDirection(dir);
      weapons.firePlayer(camera.position, dir);
    }

    ai.update(dt, player.position, player.stance, (orig, target) => {
      weapons.fireEnemy(orig, target);
    });

    weapons.update(
      dt,
      (pos, dmg) => ai.checkHit(pos, dmg),
      (pos, dmg) => {
        if (pos.distanceTo(camera.position) < 1.1) {
          player.hp -= dmg;
          if (player.hp <= 0) {
            player.hp = 0;
            setPhase('lost');
          }
          return true;
        }
        return false;
      }
    );

    const mission = evaluateMission(ai.units, player.position);
    extractionBeacon.visible = mission.extractionReady;
    if (mission.extractionReady && mission.inExtractionZone) {
      setPhase('won');
    }

    const headingDeg = ((-player.yaw * 180) / Math.PI + 360) % 360;
    ui.updateHUD({
      headingDeg,
      hp: player.hp,
      stance: player.stance,
      weaponName: weapons.active.name,
      ammo: weapons.ammo[weapons.active.id],
      reserve: weapons.reserve[weapons.active.id],
      reloading: weapons.reloading,
      scoped: weapons.scoped,
      objectivesCompleted: mission.objectivesCompleted,
      objectivesTotal: mission.objectivesTotal,
      enemiesAlive: mission.enemiesAlive,
      extractionReady: mission.extractionReady,
    });
  }

  publishState();
  renderer.render(scene, camera);
}

requestAnimationFrame(loop);
