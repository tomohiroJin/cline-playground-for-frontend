import * as THREE from 'three';
import { applyStoneLook } from './stone-material';

const { vertexShader, fragmentShader } = THREE.ShaderLib.standard;
const patch = () => {
  const shader = { uniforms: {}, vertexShader, fragmentShader } as unknown as THREE.WebGLProgramParametersWithUniforms;
  applyStoneLook(shader);
  return shader;
};

describe('石の材質', () => {
  // three.js の更新で差し込み先の名前が変わると、見た目だけが黙って元に戻る
  test.each(['map_fragment', 'roughnessmap_fragment', 'normal_fragment_maps'])('標準の %s を、石の読み方に差し替える', name => {
    expect(fragmentShader).toContain(`#include <${name}>`);
    expect(patch().fragmentShader).not.toContain(`#include <${name}>`);
  });

  test('場所を頂点の側から渡し、画素の側で受け取る', () => {
    const shader = patch();
    expect(shader.vertexShader).toMatch(/vStoneWorld = /);
    expect(shader.fragmentShader).toMatch(/varying vec3 vStoneWorld/);
  });
});
