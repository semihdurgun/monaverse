import { DoubleSide, MeshStandardMaterial, Object3D, Color } from "three";
import Experience from "./Experience.js";

export default class Baked {
  constructor() {
    this.experience = new Experience();
    this.resources = this.experience.resources;
    this.scene = this.experience.scene;
    this.renderer = this.experience.renderer.instance;
    this.setModel();
  }

  setModel() {
    // Obtain items from resources
    const { items } = this.experience.resources;
    this.model = items.collision.scene;
    this.door = items.door.scene;
    this.texture = items.baked;

    // Textures config
    this.texture.flipY = false;
    this.texture.colorSpace = "srgb";
    this.texture.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    this.texture.needsUpdate = true;

    // Şık ve zarif duvar renkleri
    // Seçenek 1: Sıcak bej/krem (galeri için klasik ve zarif)
    const wallColor = new Color(0xf5f5f0); // Sıcak krem/beyaz
    
    // Seçenek 2: Yumuşak gri (modern ve minimal)
    // const wallColor = new Color(0xe8e8e3);
    
    // Seçenek 3: Açık saman rengi (sıcak ve davetkar)
    // const wallColor = new Color(0xfaf8f3);
    
    // Seçenek 4: Nötr bej (sanat galerisi standardı)
    // const wallColor = new Color(0xf0ede5);

    // Material config - MeshStandardMaterial ile daha iyi ışıklandırma
    const configureMaterial = (child) => {
      if (child.isMesh) {
        const material = new MeshStandardMaterial({
          map: this.texture,
          color: wallColor,
          side: DoubleSide,
          // Roughness: Düşük değer = daha parlak, yüksek değer = daha mat
          // 0.7-0.9 arası duvarlar için ideal (hafif mat, profesyonel görünüm)
          roughness: 0.8,
          // Metalness: Duvarlar için 0 (metal değil)
          metalness: 0.0,
          // Ambient occlusion için (eğer texture'da varsa)
          // aoMap: this.texture,
          // aoMapIntensity: 1.0,
        });
        child.material = material;
        child.material.needsUpdate = true;
        child.receiveShadow = true;
        child.castShadow = false; // Duvarlar gölge oluşturmasın
      }
    };

    this.model.traverse(configureMaterial);
    this.door.traverse(configureMaterial);
    this.door.name = "door";

    // Group to collision
    this.collision = new Object3D();
    this.collision.add(this.model, this.door);
    this.scene.add(this.collision);
  }
}
