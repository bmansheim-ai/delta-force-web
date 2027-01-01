import * as THREE from 'three';

export const WORLD_SIZE = 400;
export const WORLD_HALF = WORLD_SIZE / 2;

export function getTerrainHeight(x: number, z: number): number {
  const h1 = Math.sin(x * 0.022) * Math.cos(z * 0.019) * 9.5;
  const h2 = Math.sin(x * 0.055 + 1.2) * Math.sin(z * 0.048 - 0.5) * 3.8;
  const h3 = Math.cos((x + z) * 0.012) * 5.0;
  // Gentle valley flattening near spawn (0, 140) and extraction (0, -145)
  const spawnDist = Math.hypot(x, z - 140);
  const ezDist = Math.hypot(x, z + 145);
  const flatten =
    Math.min(1, spawnDist / 32) * Math.min(1, ezDist / 32);
  return (h1 + h2 + h3) * flatten;
}

export function buildTerrain(scene: THREE.Scene): { extractionBeacon: THREE.Mesh } {
  const segs = 96;
  const geo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, segs, segs);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = getTerrainHeight(x, z);
    pos.setY(i, y);

    // Earthy olive / ochre / rock vertex tinting
    const t = THREE.MathUtils.clamp((y + 10) / 24, 0, 1);
    const color = new THREE.Color().setRGB(
      0.24 + t * 0.22,
      0.30 + t * 0.16,
      0.16 + t * 0.08
    );
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = false;
  scene.add(mesh);

  // Low-poly trees & rocks for cover and distance depth
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x4b3621 });
  const leafMat = new THREE.MeshLambertMaterial({ color: 0x2f4d28 });
  const rockMat = new THREE.MeshLambertMaterial({ color: 0x6f6e63 });

  let seed = 1998;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 65; i++) {
    const x = (rand() - 0.5) * (WORLD_SIZE - 40);
    const z = (rand() - 0.5) * (WORLD_SIZE - 40);
    if (Math.hypot(x, z - 140) < 18 || Math.hypot(x, z + 145) < 18) continue;
    const y = getTerrainHeight(x, z);

    if (i % 3 === 0) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4 + rand() * 1.8, 0), rockMat);
      rock.position.set(x, y + 0.5, z);
      rock.scale.set(1.2, 0.75, 1.0);
      scene.add(rock);
    } else {
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.35, 3.0, 5), trunkMat);
      trunk.position.y = 1.5;
      const foliage = new THREE.Mesh(new THREE.ConeGeometry(2.1, 5.5, 6), leafMat);
      foliage.position.y = 4.6;
      tree.add(trunk, foliage);
      tree.position.set(x, y, z);
      scene.add(tree);
    }
  }

  // Objective compound crates
  const crateMat = new THREE.MeshLambertMaterial({ color: 0x7c7868 });
  const landmarks = [
    [-45, 25],
    [-40, 29],
    [55, -45],
    [60, -41],
  ];
  for (const [lx, lz] of landmarks) {
    const y = getTerrainHeight(lx, lz);
    const box = new THREE.Mesh(new THREE.BoxGeometry(4, 2.6, 4), crateMat);
    box.position.set(lx, y + 1.3, lz);
    scene.add(box);
  }

  // Extraction Zone green beacon pillar
  const ezY = getTerrainHeight(0, -145);
  const extractionBeacon = new THREE.Mesh(
    new THREE.CylinderGeometry(1.2, 3.0, 22, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x22ff66,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
    })
  );
  extractionBeacon.position.set(0, ezY + 11, -145);
  scene.add(extractionBeacon);

  return { extractionBeacon };
}
