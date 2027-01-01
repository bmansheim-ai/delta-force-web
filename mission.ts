import * as THREE from 'three';
import type { EnemyUnit } from './ai';

export const EXTRACTION_POS = new THREE.Vector3(0, 0, -145);
export const EXTRACTION_RADIUS = 14;

export interface MissionStatus {
  objectivesCompleted: number;
  objectivesTotal: number;
  enemiesAlive: number;
  inExtractionZone: boolean;
  extractionReady: boolean;
}

export function evaluateMission(units: EnemyUnit[], playerPos: THREE.Vector3): MissionStatus {
  const obj0Alive = units.some((u) => u.alive && u.objectiveIndex === 0);
  const obj1Alive = units.some((u) => u.alive && u.objectiveIndex === 1);
  const enemiesAlive = units.filter((u) => u.alive).length;
  const objectivesCompleted = (obj0Alive ? 0 : 1) + (obj1Alive ? 0 : 1);
  const extractionReady = objectivesCompleted === 2;
  const inExtractionZone = Math.hypot(playerPos.x - EXTRACTION_POS.x, playerPos.z - EXTRACTION_POS.z) <= EXTRACTION_RADIUS;

  return {
    objectivesCompleted,
    objectivesTotal: 2,
    enemiesAlive,
    inExtractionZone,
    extractionReady,
  };
}
