import { describe, expect, it, beforeEach } from 'vitest';
import * as THREE from 'three';
import { FirstPersonControls } from './FirstPersonControls';

/** DOM ปลอมพอให้ constructor ผูก event listener ได้ */
function fakeElement() {
  const listeners = new Map<string, EventListener>();
  return {
    addEventListener: (type: string, fn: EventListener) => listeners.set(type, fn),
    removeEventListener: (type: string) => listeners.delete(type),
  } as unknown as HTMLElement;
}

describe('FirstPersonControls', () => {
  let camera: THREE.PerspectiveCamera;
  let controls: FirstPersonControls;

  beforeEach(() => {
    // @ts-expect-error — jsdom ไม่ได้เปิดใช้ จึงจำลอง window/document เท่าที่ต้องใช้
    globalThis.window = { addEventListener: () => {}, removeEventListener: () => {} };
    // @ts-expect-error เช่นเดียวกัน
    globalThis.document = { pointerLockElement: null };

    camera = new THREE.PerspectiveCamera();
    controls = new FirstPersonControls(camera, fakeElement());
  });

  it('ตั้งกล้องไว้ที่ระดับสายตา', () => {
    expect(camera.position.y).toBeCloseTo(1.65);
  });

  it('teleport ย้ายตำแหน่งทันทีและคงระดับสายตาไว้', () => {
    controls.teleport(new THREE.Vector3(10, 99, -4));
    expect(camera.position.x).toBe(10);
    expect(camera.position.z).toBe(-4);
    expect(camera.position.y).toBeCloseTo(1.65);
  });

  it('moveTo เคลื่อนกล้องแบบค่อยเป็นค่อยไปจนถึงเป้าหมาย', () => {
    controls.teleport(new THREE.Vector3(0, 0, 0));
    controls.moveTo(new THREE.Vector3(6, 0, 0), undefined, 1);

    controls.update(0.5);
    expect(controls.isTransitioning).toBe(true);
    expect(camera.position.x).toBeGreaterThan(0);
    expect(camera.position.x).toBeLessThan(6);

    controls.update(0.6);
    expect(controls.isTransitioning).toBe(false);
    expect(camera.position.x).toBeCloseTo(6);
  });

  it('ไม่ให้เดินออกนอกขอบเขตที่กำหนด', () => {
    controls.bounds = new THREE.Box3(
      new THREE.Vector3(-5, 0, -5),
      new THREE.Vector3(5, 4, 5)
    );
    controls.teleport(new THREE.Vector3(4.9, 0, 0));
    controls.setTouchMove(1, 0); // ดันไปทางขวาเรื่อย ๆ

    for (let i = 0; i < 60; i++) controls.update(1 / 60);

    expect(camera.position.x).toBeLessThanOrEqual(5);
  });
});
