import type * as THREE from 'three'

/**
 * Procedural surface finishes, added to the standard material's shader so they need no image files:
 * wood grain that follows the part, and woven cloth with soft wrinkles and a light velvet edge.
 * Patterns are measured in real metres, so big and small furniture show the same grain.
 */
const VERT_HEAD = 'varying vec3 vObj;\n'
const VERT = `#include <begin_vertex>
vObj = position * vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz));`

const NOISE = `varying vec3 vObj;
float sHash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float sNoise(vec3 x){ vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(sHash(i), sHash(i + vec3(1,0,0)), f.x), mix(sHash(i + vec3(0,1,0)), sHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(sHash(i + vec3(0,0,1)), sHash(i + vec3(1,0,1)), f.x), mix(sHash(i + vec3(0,1,1)), sHash(i + vec3(1,1,1)), f.x), f.y), f.z); }
`

type Shader = Parameters<THREE.Material['onBeforeCompile']>[0]

export type Axis = 0 | 1 | 2
const SWIZZLE = ['vObj.xyz', 'vObj.yxz', 'vObj.zxy']

const woodFns = ([0, 1, 2] as Axis[]).map((axis) => (s: Shader) => {
  s.vertexShader = VERT_HEAD + s.vertexShader.replace('#include <begin_vertex>', VERT)
  s.fragmentShader =
    NOISE +
    s.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      {
        vec3 q = ${SWIZZLE[axis]} + 7.3;
        float warp = sNoise(vec3(q.x * 2.2, q.yz * 9.0));
        float ring = 0.5 + 0.5 * sin((q.y + q.z) * 105.0 + warp * 9.0);
        float px = max(fwidth(q.y), fwidth(q.z));
        float fine = mix(sNoise(vec3(q.x * 9.0, q.yz * 420.0)), 0.5, smoothstep(0.0008, 0.004, px));
        ring = mix(ring, 0.5, smoothstep(0.008, 0.03, px));
        float tone = 0.89 + 0.08 * ring + 0.14 * (fine - 0.5) + 0.12 * (warp - 0.5);
        diffuseColor.rgb *= mix(vec3(0.9, 0.82, 0.74), vec3(1.0), clamp(tone, 0.0, 1.0)) * tone * 1.06;
      }`,
    )
})

const clothFn = (s: Shader) => {
  s.vertexShader = VERT_HEAD + s.vertexShader.replace('#include <begin_vertex>', VERT)
  s.fragmentShader =
    NOISE +
    s.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float clothPx = max(max(fwidth(vObj.x), fwidth(vObj.y)), fwidth(vObj.z));
        float clothFine = 1.0 - smoothstep(0.0006, 0.0022, clothPx);
        vec3 weaveP = vObj * 1100.0;
        float weave = (sin(weaveP.x + weaveP.y) * sin(weaveP.z - weaveP.y)) * clothFine;
        diffuseColor.rgb *= 0.95 + 0.1 * sNoise(vObj * 26.0) + 0.07 * weave;`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          float hgt = sNoise(vObj * vec3(11.0, 7.0, 11.0) + 3.0) * 0.011 + sNoise(vObj * 34.0) * 0.0016;
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
          vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1) * faceDirection;
          vec3 g = sign(det) * (dFdx(hgt) * r1 + dFdy(hgt) * r2);
          float facing = abs(dot(normal, normalize(vViewPosition)));
          vec3 bent = normalize(abs(det) * normal - g);
          // Seen almost edge-on the slopes are unreliable: keep the plain normal there.
          normal = normalize(mix(normal, bent, smoothstep(0.12, 0.4, facing) * step(1e-12, abs(det))));
          float rim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, min(diffuseColor.rgb * 1.5 + 0.04, vec3(1.0)), rim * 0.6);
        }`,
      )
}

/** Props for a wooden finish; `axis` is the direction the grain runs along (the part's longest side). */
export const woodFinish = (axis: Axis) => ({ onBeforeCompile: woodFns[axis], customProgramCacheKey: woodKeys[axis] })
const woodKeys = [() => 'wood0', () => 'wood1', () => 'wood2']
const clothKey = () => 'cloth'
/** Props for cloth: weave, wrinkles and a soft light edge. */
export const clothFinish = { onBeforeCompile: clothFn, customProgramCacheKey: clothKey }
