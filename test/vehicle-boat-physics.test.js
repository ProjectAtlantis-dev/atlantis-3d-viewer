import test from 'node:test';
import assert from 'node:assert/strict';
import {
  boatCanOccupyTerrainHeight,
  sampleBoatBuoyancy,
  sampleBoatWater,
  stepBoatDrive,
} from '../vehicles/boat-physics.js';

test('boat accelerates forward along north at heading zero', () => {
  const next = stepBoatDrive({ speed: 0, swaySpeed: 0, yawRate: 0, heading: 0 }, { drive: 1, steer: 0 }, 0.1);
  assert.ok(next.speed > 0);
  assert.equal(next.deltaX, 0);
  assert.ok(next.deltaY > 0);
});

test('boat runtime headingRad is the authoritative heading field', () => {
  const next = stepBoatDrive(
    { speed: 5, swaySpeed: 0, yawRate: 0, headingRad: Math.PI / 2 },
    { drive: 0, steer: 0 },
    0.1,
  );
  assert.ok(next.deltaX < 0);
  assert.ok(Math.abs(next.deltaY) < 0.1);
});

test('boat rudder has no authority at rest and turns while making way', () => {
  const idle = stepBoatDrive({ speed: 0, swaySpeed: 0, yawRate: 0, heading: 0 }, { drive: 0, steer: 1 }, 0.1);
  assert.equal(idle.yawRate, 0);
  const moving = stepBoatDrive({ speed: 10, swaySpeed: 0, yawRate: 0, heading: 0 }, { drive: 1, steer: 1 }, 0.1);
  assert.ok(moving.yawRate > 0);
});

test('five-point buoyancy returns a stable upward surface normal', () => {
  const result = sampleBoatBuoyancy({ x: 10, y: -20, heading: 0.7, lengthM: 14, widthM: 5, timeSeconds: 3 });
  assert.ok(Number.isFinite(result.height));
  assert.ok(result.normal.z > 0.98);
  assert.ok(Math.abs(result.normal.length() - 1) < 1e-9);
  assert.equal(result.samples.center, sampleBoatWater(10, -20, 3));
});

test('boat navigation accepts sea floor and rejects terrain above the shoreline', () => {
  assert.equal(boatCanOccupyTerrainHeight(-12), true);
  assert.equal(boatCanOccupyTerrainHeight(0.65), true);
  assert.equal(boatCanOccupyTerrainHeight(0.71), false);
  assert.equal(boatCanOccupyTerrainHeight(28), false);
  assert.equal(boatCanOccupyTerrainHeight(Number.NaN), true);
});
