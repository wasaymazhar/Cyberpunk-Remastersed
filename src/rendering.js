// CyberPunk-Remastered Systems - Rendering System
// Handles Three.js rendering with ECS integration

export class RenderingSystem {
  constructor(world, canvas, options = {}) {
    this.world = world;
    this.canvas = canvas;
    this.mode = options.mode || 'arena';
    this.entityMeshes = new Map();
    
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
    if (this.mode !== 'blackout') {
      this._buildArena();
    }
    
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

  _buildArena() {
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(80, 80),
      new THREE.MeshStandardMaterial({
        color: 0x111324,
        metalness: 0.35,
        roughness: 0.78,
      }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.55;
    floor.receiveShadow = true;
    this.scene.add(floor);

    const grid = new THREE.GridHelper(64, 32, 0x3ce8ff, 0x263855);
    grid.position.y = -0.53;
    this.scene.add(grid);

    const wallMaterial = new THREE.MeshStandardMaterial({
      color: 0x171329,
      metalness: 0.55,
      roughness: 0.5,
      emissive: 0x100820,
    });
    const addWall = (width, height, depth, x, y, z) => {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), wallMaterial);
      wall.position.set(x, y, z);
      wall.receiveShadow = true;
      this.scene.add(wall);
    };

    addWall(64, 6, 0.6, 0, 2.5, -32);
    addWall(64, 6, 0.6, 0, 2.5, 32);
    addWall(0.6, 6, 64, -32, 2.5, 0);
    addWall(0.6, 6, 64, 32, 2.5, 0);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(2.5, 0.07, 8, 48),
      new THREE.MeshBasicMaterial({ color: 0x3ce8ff }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -0.43;
    this.scene.add(ring);

    for (let i = 0; i <= 8; i++) {
      const offset = -28 + i * 7;
      const color = i % 2 === 0 ? 0x3ce8ff : 0xff2e88;
      const pillarMaterial = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.65,
        metalness: 0.3,
      });
      for (const [x, z] of [[offset, -30.8], [offset, 30.8], [-30.8, offset], [30.8, offset]]) {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.8, 0.24), pillarMaterial);
        pillar.position.set(x, 1.35, z);
        this.scene.add(pillar);
      }
    }
  }
  
  // Create a entity mesh from component data
  createMesh(entity, options = {}) {
    const geometry = options.geometry || new THREE.BoxGeometry(1, 1, 1);
    const color = options.color || entity.get('MaterialColor') || 0xffffff;
    const material = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.25,
      metalness: 0.45,
      roughness: 0.4,
    });
    
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.entityID = entity.id;
    
    this.scene.add(mesh);
    return mesh;
  }

  _syncEntityMeshes() {
    const activeIds = new Set();
    const playerPosition = this.world.getEntity(1)?.get('Position');
    const enemyColors = {
      basic: 0xff2e88,
      runner: 0x3ce8ff,
      tank: 0xfcee0a,
    };

    for (const entity of this.world.entities.values()) {
      const type = entity.get('Type');
      const position = entity.get('Position');
      if (!enemyColors[type] || !position || entity.get('IsDead')) continue;

      activeIds.add(entity.id);
      let mesh = this.entityMeshes.get(entity.id);
      if (!mesh) {
        const size = entity.get('Size') || { x: 1, y: 1, z: 1 };
        mesh = this.createMesh(entity, {
          geometry: new THREE.BoxGeometry(size.x, size.y, size.z),
          color: enemyColors[type],
        });
        this.entityMeshes.set(entity.id, mesh);
      }

      const size = entity.get('Size') || { x: 1, y: 1, z: 1 };
      mesh.position.set(position.x, (position.y || 0) + size.y / 2, position.z);
      if (playerPosition) {
        mesh.rotation.y = Math.atan2(playerPosition.x - position.x, playerPosition.z - position.z);
      }
    }

    for (const [id, mesh] of this.entityMeshes) {
      if (activeIds.has(id)) continue;
      this.scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
      this.entityMeshes.delete(id);
    }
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
    if (this.mode !== 'blackout') {
      this._syncEntityMeshes();
    }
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