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

  describe('พุ่มดอกไม้กั้น (กล่องกั้น) เว้นช่องกลางกว้าง 3.2 ม.', () => {
    const wall = (x0: number, x1: number) => new THREE.Box3(new THREE.Vector3(x0, 0, -0.25), new THREE.Vector3(x1, 3, 0.25));
    beforeEach(() => {
      controls.barriers = [wall(-4.9, -1.6), wall(1.6, 4.9)];
      controls.bounds = new THREE.Box3(new THREE.Vector3(-5, 0, -9), new THREE.Vector3(5, 4, 9));
    });
    const walkForward = (x: number, seconds: number) => {
      controls.teleport(new THREE.Vector3(x, 0, 4)); // หันหน้าไป -z (yaw 0)
      controls.setTouchMove(0, -1);
      for (let i = 0; i < seconds * 60; i++) controls.update(1 / 60);
      controls.setTouchMove(0, 0);
      return camera.position.z;
    };

    it('เดินผ่านช่องกลางได้', () => {
      expect(walkForward(0, 5)).toBeLessThan(-3);
    });

    it('เดินทะลุพุ่มไม่ได้', () => {
      expect(walkForward(3.2, 5)).toBeGreaterThan(0.5);
      expect(walkForward(-3.2, 5)).toBeGreaterThan(0.5);
    });

    it('เดินเฉียงเข้าพุ่มแล้วไถลไปจนถึงช่องและผ่านได้', () => {
      controls.teleport(new THREE.Vector3(3.2, 0, 4));
      controls.setTouchMove(-0.6, -1); // เดินหน้า + เบี่ยงซ้าย
      for (let i = 0; i < 60 * 9; i++) controls.update(1 / 60);
      expect(camera.position.z).toBeLessThan(-1);
    });
  });

  it('กลีบดอกไม้ลอย (Points) ไม่ขวางทางเดิน แต่ผนัง (Mesh) ขวาง', () => {
    const petals = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 1.65, -2, 0.3, 1.6, -3], 3)));
    const wall = new THREE.Mesh(new THREE.BoxGeometry(10, 4, 0.2), new THREE.MeshBasicMaterial());
    wall.position.set(0, 2, -6);
    const scene = new THREE.Group();
    scene.add(petals, wall);
    scene.updateMatrixWorld(true);
    controls.colliders = [scene];
    controls.bounds = new THREE.Box3(new THREE.Vector3(-9, 0, -9), new THREE.Vector3(9, 4, 9));
    controls.teleport(new THREE.Vector3(0, 0, 0));
    controls.setTouchMove(0, -1);
    for (let i = 0; i < 60 * 6; i++) controls.update(1 / 60);
    expect(camera.position.z).toBeLessThan(-4); // ผ่านกลีบไปได้
    expect(camera.position.z).toBeGreaterThan(-6); // แต่หยุดที่ผนัง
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
