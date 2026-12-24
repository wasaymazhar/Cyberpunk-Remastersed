// CyberPunk-Remastered Systems - Rendering System
// Handles Three.js rendering with ECS integration

export class RenderingSystem {
  constructor(world, canvas, options = {}) {
    this.world = world;
    this.canvas = canvas;
    
    // Three.js setup
    this.renderer = new THREE.WebGLRenderer({
      canvas: canvas,
      antialias: options.antialias !== false,
      powerPreference: 'high-performance',
    });
    
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    
    // Scene & Camera
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x160a2e);
    this.scene.fog = new THREE.Fog(0x160a2e, 20, 100);
    
    this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 100);
    this.camera.position.set(0, 1.7, 0);
    
    // Lighting
    this._setupLighting();
    
    // Performance settings
    this.renderer.setAnimationLoop(this._render.bind(this));
  }
  
  _setupLighting() {
    // Hemisphere light
    const hemiLight = new THREE.HemisphereLight(0x7f7f7f, 0x252525, 1.2);
    this.scene.add(hemiLight);
    
    // Main directional light (sun)
    const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
    dirLight.position.set(10, 20, 10);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 1024;
    dirLight.shadow.mapSize.height = 1024;
    dirLight.shadow.camera.near = 0.5;
    dirLight.shadow.camera.far = 50;
    dirLight.shadow.camera.left = -15;
    dirLight.shadow.camera.right = 15;
    dirLight.shadow.camera.top = 15;
    dirLight.shadow.camera.bottom = -15;
    this.scene.add(dirLight);
    
    // Ambient light
    const ambLight = new THREE.AmbientLight(0x404040, 0.5);
    this.scene.add(ambLight);
  }
  
  // Create a entity mesh from component data
  createMesh(entity, options = {}) {
    const geometry = options.geometry || new THREE.BoxGeometry(1, 1, 1);
    const color = options.color || entity.get('MaterialColor') || 0xffffff;
    const material = new THREE.MeshStandardMaterial({ color });
    
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.entityID = entity.id;
    
    this.scene.add(mesh);
    return mesh;
  }
  
  // Update entity position from ECS
  updateEntityTransform(entity, mesh) {
    const pos = entity.get('Position');
    if (pos && mesh) {
      mesh.position.set(pos.x, pos.y || 0, pos.z || 0);
    }
    
    const rot = entity.get('Rotation');
    if (rot && mesh) {
      mesh.rotation.set(rot.x || 0, rot.y || 0, rot.z || 0);
    }
  }
  
  // Remove and dispose of entity mesh
  removeEntity(entity) {
    const mesh = this.scene.getObjectByProperty('userData.entityID', entity.id);
    if (mesh) {
      this.scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
  
  _render() {
    // Update camera controls if needed
    this.renderer.render(this.scene, this.camera);
  }
  
  // Handle window resize
  onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }
}