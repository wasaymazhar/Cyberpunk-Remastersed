const MAP = [
  '################',
  '#S.....#.......#',
  '#.####.#.#####.#',
  '#.#K...#.....#.#',
  '#.#.##.###.#.#.#',
  '#...#......#...#',
  '###.#.##.####.##',
  '#.....#L.....#.#',
  '#.###.#.####...#',
  '#.#L....#K...#.#',
  '#.#.###.#.##.#.#',
  '#...#P.....#...#',
  '#.#.####.#.###.#',
  '#.#....#.#.....#',
  '#K...#...#..X..#',
  '################',
];

const cellWorld = (index) => index * 4 - 30;
const gridCell = (value) => Math.max(0, Math.min(15, Math.floor((value + 32) / 4)));
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export class BlackoutMode {
  constructor({ world, rendering, input, player, gameState }) {
    this.world = world;
    this.rendering = rendering;
    this.input = input;
    this.player = player;
    this.gameState = gameState;
    this.damageScale = [0, 0.25, 0.5, 1, 1.6, 2.5][gameState.difficulty] ?? 1;
    this.scene = rendering.scene;
    this.camera = rendering.camera;
    this.canvas = rendering.renderer.domElement;
    this.wallMeshes = [];
    this.things = [];
    this.enemies = [];
    this.previousKeys = {};
    this.raycaster = new THREE.Raycaster();
    this.normalBackground = this.scene.background.clone();
    this.normalFog = this.scene.fog
      ? { color: this.scene.fog.color.clone(), near: this.scene.fog.near, far: this.scene.fog.far }
      : null;
    this.lights = this.scene.children
      .filter((child) => child.isLight)
      .map((light) => [light, light.intensity]);
    this.position = player.get('Position');
    this.health = 100;
    this.keysFound = 0;
    this.battery = 100;
    this.ammo = 8;
    this.yaw = -Math.PI / 2;
    this.pitch = 0;
    this.lightOn = true;
    this.powerOn = false;
    this.hidden = null;
    this.running = false;
    this.paused = false;
    this.ended = false;
    this.reloadTime = 0;
    this.fireCooldown = 0;
    this.stepDistance = 0;
    this.notice = '';
    this.noticeTime = 0;

    this._buildMap();
    this._setDarkness(true);
    this.flashlight = new THREE.SpotLight(0xfff2d8, 2.4, 34, 0.52, 0.55, 1);
    this.flashlight.position.set(0.15, -0.1, 0);
    this.flashlight.target.position.set(0, 0, -6);
    this.camera.add(this.flashlight, this.flashlight.target);
    this.scene.add(this.camera);
    this._onMouseMove = (event) => {
      if (document.pointerLockElement !== this.canvas || !this.running || this.paused) return;
      const sensitivity = Number(document.getElementById('sens')?.value || 1);
      this.yaw -= event.movementX * 0.0022 * sensitivity;
      this.pitch = clamp(this.pitch - event.movementY * 0.0022 * sensitivity, -1.4, 1.4);
    };
    window.addEventListener('mousemove', this._onMouseMove);
    this.canvas.addEventListener('click', this._requestPointerLock);
  }

  start() {
    this.reset();
  }

  _requestPointerLock = () => {
    if (this.running && !this.paused && document.pointerLockElement !== this.canvas) {
      this.canvas.requestPointerLock();
    }
  };

  _buildMap() {
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(64, 64),
      new THREE.MeshStandardMaterial({ color: 0x171717, roughness: 0.95 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.52;
    this.scene.add(floor);
    this.mapObjects = [floor];

    const wallMaterial = new THREE.MeshStandardMaterial({
      color: 0x514c48,
      roughness: 0.9,
      metalness: 0.05,
    });
    for (let row = 0; row < MAP.length; row++) {
      for (let col = 0; col < MAP[row].length; col++) {
        if (MAP[row][col] !== '#') continue;
        const wall = new THREE.Mesh(new THREE.BoxGeometry(4, 5, 4), wallMaterial);
        wall.position.set(cellWorld(col), 2.5, cellWorld(row));
        wall.castShadow = true;
        wall.receiveShadow = true;
        this.scene.add(wall);
        this.wallMeshes.push(wall);
        this.mapObjects.push(wall);
      }
    }
  }

  _setDarkness(enabled) {
    for (const [light, intensity] of this.lights) {
      light.intensity = enabled ? intensity * 0.08 : intensity;
    }
    this.scene.background.setHex(enabled ? 0x000000 : this.normalBackground.getHex());
    if (this.scene.fog) {
      this.scene.fog.color.setHex(enabled ? 0x000000 : this.normalFog.color.getHex());
      this.scene.fog.near = enabled ? 3 : this.normalFog.near;
      this.scene.fog.far = enabled ? 30 : this.normalFog.far;
    }
  }

  _makeThing(kind, x, z, color) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);
    const standard = (hex, metalness = 0.2) => new THREE.MeshStandardMaterial({
      color: hex,
      roughness: 0.6,
      metalness,
      emissive: hex,
      emissiveIntensity: kind === 'key' || kind === 'battery' || kind === 'ammo' ? 0.7 : 0.04,
    });
    const box = (material, w, h, d, bx, by, bz) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
      mesh.position.set(bx, by, bz);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
      return mesh;
    };

    if (kind === 'locker') {
      box(standard(0x2c4438), 1.1, 2.3, 0.8, 0, 1.15, 0);
      for (let i = 0; i < 3; i++) box(standard(0x050505), 0.6, 0.04, 0.02, 0, 1.85 - i * 0.12, 0.41);
    } else if (kind === 'exit') {
      box(standard(0x333333), 2.6, 3, 0.3, 0, 1.5, 1.8);
      box(standard(0xff2020), 1, 0.25, 0.05, 0, 2.7, 1.62);
    } else if (kind === 'power') {
      box(standard(0x555a60), 0.9, 1.4, 0.4, 0, 1, 0);
      box(standard(0xff2020), 0.2, 0.2, 0.05, 0, 1.4, 0.21);
    } else {
      const tokenMaterial = new THREE.MeshBasicMaterial({ color });
      box(tokenMaterial, 0.32, 0.2, 0.08, 0, 0.9, 0);
      const light = new THREE.PointLight(color, 0.8, 4);
      light.position.set(0, 1.1, 0);
      group.add(light);
    }

    this.scene.add(group);
    const thing = { kind, group, x, z, active: true };
    this.things.push(thing);
    return thing;
  }

  _makeEnemy(x, z, hunter = false) {
    const health = hunter ? 1000000000 : 4;
    const entity = this.world.createEntity({
      Type: 'blackout_hunter',
      Position: { x, y: 0, z },
      Health: { current: health, max: health },
      AI: { type: 'stalk', state: 'patrol', speed: hunter ? 2 : 1.5, target: this.player },
      Team: 1,
      IsDead: false,
    });
    const group = new THREE.Group();
    const bodyMaterial = new THREE.MeshStandardMaterial({
      color: hunter ? 0x3a2a2a : 0xb8a898,
      roughness: 0.9,
      emissive: hunter ? 0x180000 : 0x000000,
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.2, 0.45), bodyMaterial);
    body.position.y = 1.05;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8), bodyMaterial);
    head.position.y = 1.85;
    const eyeMaterial = new THREE.MeshBasicMaterial({ color: hunter ? 0xff2020 : 0x583a30 });
    const eyes = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.04), eyeMaterial);
    eyes.position.set(0, 1.9, 0.24);
    group.add(body, head, eyes);
    group.position.set(x, 0, z);
    group.userData.enemyId = entity.id;
    this.scene.add(group);
    entity.set('Mesh', group);
    const enemy = {
      entity,
      mesh: group,
      hunter,
      state: 'patrol',
      path: [],
      suspicion: 0,
      cooldown: 0,
      pathTimer: 0,
      stun: 0,
      step: 0,
    };
    this.enemies.push(enemy);
    return enemy;
  }

  _placeThings() {
    for (const [x, z] of this._find('K')) this._makeThing('key', x, z, 0xffd23d);
    for (const [x, z] of this._find('L')) this._makeThing('locker', x, z);
    this._makeThing('locker', cellWorld(9), cellWorld(1));
    this._makeThing('locker', cellWorld(13), cellWorld(13));
    this.powerThing = this._makeThing('power', ...this._find('P')[0]);
    this.exitThing = this._makeThing('exit', ...this._find('X')[0]);

    const available = [];
    for (let row = 0; row < MAP.length; row++) {
      for (let col = 0; col < MAP[row].length; col++) {
        if (MAP[row][col] === '.' && Math.hypot(cellWorld(col) - this.position.x, cellWorld(row) - this.position.z) > 22) {
          available.push([cellWorld(col), cellWorld(row)]);
        }
      }
    }
    for (let i = available.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [available[i], available[j]] = [available[j], available[i]];
    }
    for (let i = 0; i < Math.min(12, available.length); i++) {
      const [x, z] = available[i];
      if (i < 6) this._makeEnemy(x, z);
      else this._makeThing(i < 9 ? 'battery' : 'ammo', x, z, i < 9 ? 0x3dffc5 : 0x6aa8ff);
    }
  }

  _find(char) {
    const locations = [];
    for (let row = 0; row < MAP.length; row++) {
      for (let col = 0; col < MAP[row].length; col++) {
        if (MAP[row][col] === char) locations.push([cellWorld(col), cellWorld(row)]);
      }
    }
    return locations;
  }

  _open(col, row) {
    return col >= 0 && col < 16 && row >= 0 && row < 16 && MAP[row][col] !== '#';
  }

  _route(from, to) {
    const startCol = gridCell(from.x);
    const startRow = gridCell(from.z);
    const goalCol = gridCell(to.x);
    const goalRow = gridCell(to.z);
    const start = startRow * 16 + startCol;
    const goal = goalRow * 16 + goalCol;
    const previous = new Map([[start, start]]);
    const queue = [start];
    for (let cursor = 0; cursor < queue.length; cursor++) {
      const current = queue[cursor];
      if (current === goal) break;
      const row = Math.floor(current / 16);
      const col = current % 16;
      for (const [nextCol, nextRow] of [[col + 1, row], [col - 1, row], [col, row + 1], [col, row - 1]]) {
        const next = nextRow * 16 + nextCol;
        if (this._open(nextCol, nextRow) && !previous.has(next)) {
          previous.set(next, current);
          queue.push(next);
        }
      }
    }
    if (!previous.has(goal)) return [];
    const path = [];
    for (let current = goal; current !== start; current = previous.get(current)) {
      path.unshift({ x: cellWorld(current % 16), z: cellWorld(Math.floor(current / 16)) });
    }
    return path;
  }

  _isBlocked(x, z, radius = 0.45) {
    for (const [testX, testZ] of [[x - radius, z], [x + radius, z], [x, z - radius], [x, z + radius]]) {
      if (!this._open(gridCell(testX), gridCell(testZ))) return true;
    }
    return false;
  }

  _move(position, dx, dz, radius = 0.45) {
    if (!this._isBlocked(position.x + dx, position.z, radius)) position.x += dx;
    if (!this._isBlocked(position.x, position.z + dz, radius)) position.z += dz;
  }

  _keyPressed(code) {
    const down = this.input.isKeyDown(code);
    const pressed = down && !this.previousKeys[code];
    this.previousKeys[code] = down;
    return pressed;
  }

  _notify(text) {
    this.notice = text;
    this.noticeTime = 2.2;
    const feed = document.getElementById('feed');
    feed.textContent = text;
    feed.style.opacity = '1';
  }

  _makeNoise(radius) {
    for (const enemy of this.enemies) {
      if (enemy.state === 'chase') continue;
      const pos = enemy.entity.get('Position');
      if (Math.hypot(pos.x - this.position.x, pos.z - this.position.z) < radius) {
        enemy.state = 'hunt';
        enemy.path = this._route(pos, this.position);
      }
    }
  }

  _lineOfSight(from, to) {
    const direction = new THREE.Vector3(to.x - from.x, 0, to.z - from.z);
    const distance = direction.length();
    if (!distance) return true;
    this.raycaster.set(new THREE.Vector3(from.x, 1.5, from.z), direction.normalize());
    const hit = this.raycaster.intersectObjects(this.wallMeshes, false)[0];
    return !hit || hit.distance >= distance;
  }

  _near(kind, radius = 2.4) {
    return this.things.find((thing) => thing.active && thing.kind === kind
      && Math.hypot(this.position.x - thing.x, this.position.z - thing.z) < radius);
  }

  _interact() {
    if (this.hidden) {
      this.hidden = null;
      this._notify('You leave the locker.');
      return;
    }
    const locker = this._near('locker', 2);
    if (locker) {
      this.hidden = locker;
      this._makeNoise(5);
      this._notify('Hidden. Stay still and quiet.');
      return;
    }
    if (this._near('power')) {
      if (this.keysFound < 3) {
        this._notify(`Power is locked: ${3 - this.keysFound} keycard(s) remain.`);
      } else if (!this.powerOn) {
        this.powerOn = true;
        this._makeNoise(99);
        this._notify('Power restored. The exit is open. RUN.');
      }
      return;
    }
    if (this._near('exit', 3)) {
      if (!this.powerOn) {
        this._notify('The exit has no power.');
      } else {
        this._finish('YOU ESCAPED THE BLACKOUT.', true);
      }
    }
  }

  _takedown() {
    const target = this.enemies.find((enemy) => {
      if (enemy.hunter || enemy.state === 'chase') return false;
      const pos = enemy.entity.get('Position');
      const dx = this.position.x - pos.x;
      const dz = this.position.z - pos.z;
      const distance = Math.hypot(dx, dz);
      const behind = (Math.sin(enemy.mesh.rotation.y) * dx + Math.cos(enemy.mesh.rotation.y) * dz) / (distance || 1);
      return distance < 2.4 && behind < 0.2;
    });
    if (!target) {
      this._notify('Get behind an unaware enemy to take it down.');
      return;
    }
    this._removeEnemy(target);
    this.gameState.kills++;
    this._makeNoise(3);
    this._notify('Silent takedown.');
  }

  _shoot() {
    if (this.reloadTime > 0 || this.fireCooldown > 0) return;
    if (this.ammo <= 0) {
      this._notify('Out of ammo. Press R to reload.');
      return;
    }
    this.ammo--;
    this.fireCooldown = 0.35;
    this._makeNoise(45);
    const direction = new THREE.Vector3();
    this.camera.getWorldDirection(direction);
    this.raycaster.set(this.camera.position, direction);
    const targets = [...this.wallMeshes, ...this.enemies.map((enemy) => enemy.mesh)];
    const hit = this.raycaster.intersectObjects(targets, true)[0];
    if (!hit) return;
    let node = hit.object;
    while (node && node.userData.enemyId === undefined) node = node.parent;
    if (!node) return;
    const enemy = this.enemies.find((candidate) => candidate.entity.id === node.userData.enemyId);
    if (!enemy) return;
    if (enemy.hunter) {
      enemy.stun = 2.5;
      this._notify('The hunter is stunned. Hide!');
    } else {
      const health = enemy.entity.get('Health');
      health.current -= 2;
      if (health.current <= 0) {
        this._removeEnemy(enemy);
        this.gameState.kills++;
        this._notify('Enemy down.');
      } else {
        enemy.state = 'chase';
        enemy.suspicion = 1;
      }
    }
  }

  _removeEnemy(enemy) {
    this.scene.remove(enemy.mesh);
    this.world.deleteEntity(enemy.entity.id);
    this.enemies.splice(this.enemies.indexOf(enemy), 1);
  }

  _updateEnemy(enemy, dt) {
    const position = enemy.entity.get('Position');
    const dx = this.position.x - position.x;
    const dz = this.position.z - position.z;
    const distance = Math.hypot(dx, dz) || 0.01;
    enemy.cooldown -= dt;
    enemy.pathTimer -= dt;
    if (enemy.stun > 0) {
      enemy.stun -= dt;
      return;
    }

    const facing = (Math.sin(enemy.mesh.rotation.y) * dx + Math.cos(enemy.mesh.rotation.y) * dz) / distance;
    const range = (this.lightOn && this.battery > 0 ? 17 : 10) * (this.input.isKeyDown('KeyC') ? 0.55 : 1);
    const seen = !this.hidden
      && ((distance < range && facing > 0.45) || distance < 2)
      && this._lineOfSight(position, this.position);
    enemy.suspicion = clamp(enemy.suspicion + (seen ? dt * (distance < 6 ? 3 : 1.1) : -dt * 0.5), 0, 1);
    if (seen && enemy.suspicion >= 1) {
      enemy.state = 'chase';
    } else if (enemy.state === 'chase' && enemy.pathTimer <= 0) {
      enemy.pathTimer = 0.4;
      enemy.path = this._route(position, this.position);
      if (enemy.suspicion <= 0.1) enemy.state = 'hunt';
    }

    let speed = enemy.hunter ? 2 : 1.5;
    let goal;
    if (enemy.state === 'chase') {
      speed = enemy.hunter ? 4.9 : 5.2;
      goal = seen && distance < 7 ? this.position : enemy.path[0] || this.position;
    } else {
      if (enemy.state === 'hunt') speed = enemy.hunter ? 3 : 2.8;
      if (!enemy.path.length) {
        enemy.state = 'patrol';
        let col;
        let row;
        do {
          col = Math.floor(Math.random() * 16);
          row = Math.floor(Math.random() * 16);
        } while (!this._open(col, row));
        enemy.path = this._route(position, { x: cellWorld(col), z: cellWorld(row) });
      }
      goal = enemy.path[0];
    }

    if (!goal) return;
    const moveX = goal.x - position.x;
    const moveZ = goal.z - position.z;
    const remaining = Math.hypot(moveX, moveZ) || 0.01;
    if (remaining < 0.5) {
      enemy.path.shift();
      return;
    }
    enemy.mesh.rotation.y += Math.atan2(
      Math.sin(Math.atan2(moveX, moveZ) - enemy.mesh.rotation.y),
      Math.cos(Math.atan2(moveX, moveZ) - enemy.mesh.rotation.y),
    ) * Math.min(1, dt * 7);
    this._move(position, moveX / remaining * speed * dt, moveZ / remaining * speed * dt);
    enemy.mesh.position.set(position.x, 0, position.z);

    if (enemy.state === 'chase' && distance < 1.7 && enemy.cooldown <= 0 && !this.hidden) {
      enemy.cooldown = 1.4;
      this.health -= 30 * this.damageScale;
      this._notify('The hunter hit you!');
    }
  }

  _collectThings() {
    for (const thing of this.things) {
      if (!thing.active || Math.hypot(this.position.x - thing.x, this.position.z - thing.z) > 1.6) continue;
      if (thing.kind === 'key') {
        this.keysFound++;
        this._notify(`Keycard ${this.keysFound} / 3.`);
        if (this.keysFound === 1) {
          const [x, z] = this._find('X')[0];
          this._makeEnemy(x, z, true);
          this._notify('Something woke up. It cannot die. Hide.');
        }
      } else if (thing.kind === 'battery') {
        this.battery = Math.min(100, this.battery + 40);
        this._notify('Flashlight battery +40%.');
      } else if (thing.kind === 'ammo') {
        this.ammo += 6;
        this._notify('Ammo +6.');
      } else {
        continue;
      }
      thing.active = false;
      this.scene.remove(thing.group);
    }
  }

  _finish(message, escaped) {
    this.running = false;
    this.ended = true;
    this.gameState.isPlaying = false;
    if (document.pointerLockElement) document.exitPointerLock();
    const menuMessage = document.getElementById('msg');
    if (menuMessage) menuMessage.textContent = message;
    else this._notify(message);
    document.getElementById('stats').textContent = `Keycards found: ${this.keysFound} / 3`;
    document.getElementById('dead').firstElementChild.textContent = escaped ? 'YOU ESCAPED' : 'YOU DIED';
    document.getElementById('again').textContent = escaped ? 'Play Again' : 'Try Again';
    document.getElementById('dead').style.display = 'block';
  }

  _updateHud() {
    const nearest = Math.min(99, ...this.enemies.map((enemy) => {
      const position = enemy.entity.get('Position');
      return Math.hypot(position.x - this.position.x, position.z - this.position.z);
    }));
    const chased = this.enemies.some((enemy) => enemy.state === 'chase');
    const suspicion = Math.max(0, ...this.enemies.map((enemy) => enemy.suspicion));
    const status = this.hidden ? 'HIDING' : chased ? 'RUN' : suspicion > 0.05 ? `SEEN ${Math.round(suspicion * 100)}%` : 'unseen';
    document.getElementById('top').textContent = `${this.powerOn ? 'ESCAPE through the exit' : this.keysFound < 3 ? `Keycards ${this.keysFound} / 3` : 'Restore the power'} | ${status}`;
    document.getElementById('hp').firstElementChild.textContent = `${this.hidden ? '[E] leave' : this._near('locker', 2) ? '[E] hide' : this._near('power') ? '[E] power' : this._near('exit', 3) ? '[E] exit' : ''}  HEALTH ${Math.ceil(this.health)}  LIGHT ${Math.ceil(this.battery)}%  AMMO ${this.ammo}`;
    document.getElementById('bar').firstElementChild.style.width = `${clamp(this.health, 0, 100)}%`;
    document.getElementById('dread').style.opacity = chased ? 0.9 : Math.max(0, 1 - nearest / 14) * 0.7;
    document.getElementById('rd').style.visibility = 'hidden';
    document.getElementById('am').textContent = 'BLACKOUT';
    if (this.noticeTime > 0) {
      this.noticeTime -= 1 / 60;
      if (this.noticeTime <= 0) document.getElementById('feed').style.opacity = '0';
    }
  }

  update(dt) {
    if (!this.running || this.ended) return;
    if (this._keyPressed('Escape')) {
      this.paused = !this.paused;
      this.gameState.isPlaying = !this.paused;
      document.getElementById('menu').style.display = this.paused ? 'flex' : 'none';
      if (this.paused && document.pointerLockElement) document.exitPointerLock();
    }
    if (this.paused) return;
    if (this._keyPressed('KeyL')) this.lightOn = !this.lightOn;
    if (this._keyPressed('KeyE')) this._interact();
    if (this._keyPressed('KeyF')) this._takedown();
    if (this._keyPressed('KeyR') && this.ammo < 8) this.reloadTime = 1.2;
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    if (this.reloadTime > 0) {
      this.reloadTime -= dt;
      if (this.reloadTime <= 0) this.ammo = 8;
    }

    const forward = Number(this.input.isKeyDown('KeyW')) - Number(this.input.isKeyDown('KeyS'));
    const strafe = Number(this.input.isKeyDown('KeyD')) - Number(this.input.isKeyDown('KeyA'));
    const length = Math.hypot(forward, strafe) || 1;
    const crouching = this.input.isKeyDown('KeyC');
    const running = this.input.isKeyDown('ShiftLeft') && !crouching;
    const speed = crouching ? 2.2 : running ? 6.5 : 3.8;
    if (!this.hidden && (forward || strafe)) {
      const dx = (-Math.sin(this.yaw) * forward + Math.cos(this.yaw) * strafe) * speed * dt / length;
      const dz = (-Math.cos(this.yaw) * forward - Math.sin(this.yaw) * strafe) * speed * dt / length;
      this._move(this.position, dx, dz);
      this.stepDistance += Math.hypot(dx, dz);
      const stepLength = running ? 1.3 : crouching ? 3 : 2;
      if (this.stepDistance >= stepLength) {
        this.stepDistance = 0;
        this._makeNoise(running ? 15 : crouching ? 1.5 : 7);
      }
    }
    if (this.hidden) {
      this.position.x = this.hidden.x;
      this.position.z = this.hidden.z;
    }
    if (this.input.buttons[0]) this._shoot();
    for (const enemy of [...this.enemies]) this._updateEnemy(enemy, dt);
    this.battery = this.lightOn ? Math.max(0, this.battery - dt * 0.55) : this.battery;
    this.flashlight.intensity = this.lightOn && this.battery > 0 && !this.hidden ? 2.4 : 0;
    this.camera.position.set(this.position.x, crouching || this.hidden ? 1.05 : 1.7, this.position.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    this._collectThings();
    this._updateHud();
    if (this.health <= 0) this._finish(`IT GOT YOU. Keycards found: ${this.keysFound} / 3`, false);
  }

  reset() {
    for (const enemy of [...this.enemies]) this._removeEnemy(enemy);
    for (const thing of this.things) this.scene.remove(thing.group);
    this.things = [];
    this.position.x = this._find('S')[0][0];
    this.position.y = 0;
    this.position.z = this._find('S')[0][1];
    this.health = 100;
    this.keysFound = 0;
    this.battery = 100;
    this.ammo = 8;
    this.yaw = -Math.PI / 2;
    this.pitch = 0;
    this.lightOn = true;
    this.powerOn = false;
    this.hidden = null;
    this.previousKeys = {};
    this.input.keys = {};
    this.input.buttons[0] = false;
    this.running = true;
    this.paused = false;
    this.ended = false;
    this.reloadTime = 0;
    this.fireCooldown = 0;
    this.gameState.isPlaying = true;
    document.getElementById('dead').style.display = 'none';
    document.getElementById('again').textContent = 'Revive Now (5)';
    document.getElementById('menu').style.display = 'none';
    document.getElementById('rd').style.visibility = 'hidden';
    this._placeThings();
    this._updateHud();
    try {
      const lock = this.canvas.requestPointerLock();
      if (lock && lock.catch) lock.catch(() => this._notify('Click the game view to capture the mouse.'));
    } catch (error) {
      this._notify('Click the game view to capture the mouse.');
    }
  }

  resume() {
    if (this.ended) return;
    this.paused = false;
    this.running = true;
    this.gameState.isPlaying = true;
    document.getElementById('menu').style.display = 'none';
  }

  pause() {
    this.paused = true;
    this.gameState.isPlaying = false;
    document.getElementById('menu').style.display = 'flex';
  }
}
