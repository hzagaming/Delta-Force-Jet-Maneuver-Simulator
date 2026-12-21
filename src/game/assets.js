import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import polyJetUrl from '../assets/poly-jet.glb?url';
import f45aUrl from '../assets/f45a.glb?url';

const loader = new GLTFLoader();

async function loadJet(url, label) {
  try {
    const gltf = await loader.loadAsync(url);
    return gltf.scene;
  } catch (error) {
    console.warn(`[assets] 无法加载 ${label} 模型，将回退程序化机体。`, error);
    return null;
  }
}

export const jetTemplates = {
  poly: await loadJet(polyJetUrl, 'Poly Jet'),
  f45a: await loadJet(f45aUrl, 'F-45A'),
};
