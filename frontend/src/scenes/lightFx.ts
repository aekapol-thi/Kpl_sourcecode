import * as THREE from 'three';

/**
 * วัสดุลำแสงนุ่มแบบธรรมชาติ (ใช้ร่วมทุกลำแสงในฉาก):
 *  - ขอบกรวยจางหายตามมุมมอง ไม่เห็นเป็นเส้นแข็ง
 *  - ไล่จางที่ปลายทั้งสองข้าง (ชิดโคม/ชิดพื้นหรือป้าย) เหมือนฝุ่นในอากาศรับแสง
 * ใช้กับ CylinderGeometry แบบเปิด (uv.y = 0 ปลายล่าง → 1 ปลายบน)
 */
export function softBeamMaterial(color: number, opacity: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: opacity } },
    vertexShader: `
      varying vec3 vN; varying vec3 vV; varying float vY;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        vY = uv.y;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uOpacity;
      varying vec3 vN; varying vec3 vV; varying float vY;
      void main() {
        float facing = pow(abs(dot(normalize(vN), normalize(vV))), 2.2);
        float along = smoothstep(0.0, 0.55, vY) * smoothstep(1.0, 0.85, vY);
        gl_FragColor = vec4(uColor, uOpacity * facing * along);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}
