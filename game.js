/**
 * BLUR: CYBER OVERDRIVE - Main Game Engine
 * Sunny Mediterranean Coastal Grand Prix & Arcade Combat Racing with BMW M Fleet
 */

const CAR_PRESETS = [
    {
        name: "BMW M3 GTR (E46)",
        class: "LEGEND RACER",
        carType: "bmw_m3",
        topSpeed: 275,
        acceleration: 88,
        handling: 3.8,
        driftMultiplier: 1.9,
        armor: 85,
        livery: "m_stripes",
        colors: [0xd8dde6, 0x002f6c, 0x111111, 0x00a3e0, 0xca8a04],
        colorIndex: 0
    },
    {
        name: "BMW M4 GT3 COMPETITION",
        class: "GT3 RACER",
        carType: "bmw_m4",
        topSpeed: 285,
        acceleration: 92,
        handling: 3.7,
        driftMultiplier: 1.7,
        armor: 80,
        livery: "m_stripes",
        colors: [0x00f0ff, 0x111827, 0xff0055, 0xffffff, 0x16a34a],
        colorIndex: 0
    },
    {
        name: "BMW M8 GTE HYPERCAR",
        class: "ENDURANCE",
        carType: "bmw_m8",
        topSpeed: 295,
        acceleration: 95,
        handling: 3.5,
        driftMultiplier: 1.6,
        armor: 95,
        livery: "m_stripes",
        colors: [0xffffff, 0x0f172a, 0xff0055, 0x00a3e0, 0xf59e0b],
        colorIndex: 0
    },
    {
        name: "PHANTOM GT-R",
        class: "HYPERCAR",
        carType: "hyper_gt",
        topSpeed: 270,
        acceleration: 82,
        handling: 3.5,
        driftMultiplier: 1.7,
        armor: 75,
        livery: "clean",
        colors: [0xff0055, 0x00f0ff, 0xffea00, 0x9d00ff, 0x00ff66],
        colorIndex: 0
    },
    {
        name: "APEX COBRA GT",
        class: "MUSCLE",
        carType: "hyper_gt",
        topSpeed: 265,
        acceleration: 96,
        handling: 3.0,
        driftMultiplier: 2.1,
        armor: 100,
        livery: "racing",
        colors: [0xffea00, 0xff3300, 0x0088ff, 0x222222, 0x9900ee],
        colorIndex: 0
    }
];

class GameManager {
    constructor() {
        this.canvas = document.getElementById('webgl-canvas');
        this.minimapCanvas = document.getElementById('minimap-canvas');
        this.minimapCtx = this.minimapCanvas.getContext('2d');

        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.composer = null;
        this.clock = new THREE.Clock();

        this.track = null;
        this.powerupManager = null;
        this.playerCar = null;
        this.aiRacers = [];
        this.allCars = [];

        this.selectedCarIndex = 0;
        this.gameState = 'menu'; // 'menu', 'countdown', 'racing', 'finished'
        this.raceLaps = 3;
        this.cameraMode = 0; // 0: Chase close, 1: Chase far, 2: Hood cam
        this.lookBehind = false;

        // Input Tracking
        this.keys = {
            forward: false,
            backward: false,
            left: false,
            right: false,
            drift: false,
            usePowerup1: false,
            usePowerup2: false,
            usePowerup3: false
        };

        this.initThree();
        this.setupEventListeners();
        this.updateGarageUI();
        this.animate();
    }

    initThree() {
        // 1. Scene with Sunny Mediterranean Sky & Atmospheric Fog
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x7ec0ee); // Vibrant Mediterranean blue sky
        this.scene.fog = new THREE.FogExp2(0xa0d8ef, 0.00085);

        // 2. Camera
        this.camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.5, 3000);
        this.camera.position.set(0, 10, -25);

        // 3. High-Performance WebGL Renderer with Shadows
        this.renderer = new THREE.WebGLRenderer({
            canvas: this.canvas,
            antialias: true,
            powerPreference: 'high-performance'
        });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.15;
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

        // 4. Sunny Daylight Lighting System
        // Warm Spanish Sun
        const sunLight = new THREE.DirectionalLight(0xfffaed, 1.8);
        sunLight.position.set(250, 450, 200);
        sunLight.castShadow = true;
        sunLight.shadow.mapSize.width = 2048;
        sunLight.shadow.mapSize.height = 2048;
        sunLight.shadow.camera.near = 10;
        sunLight.shadow.camera.far = 1000;
        sunLight.shadow.camera.left = -300;
        sunLight.shadow.camera.right = 300;
        sunLight.shadow.camera.top = 300;
        sunLight.shadow.camera.bottom = -300;
        sunLight.shadow.bias = -0.0005;
        this.scene.add(sunLight);

        // Sky and ground ambient bounce
        const hemiLight = new THREE.HemisphereLight(0x9bd4f5, 0x4a7c3b, 0.75);
        this.scene.add(hemiLight);

        // Subtle ambient fill
        const ambLight = new THREE.AmbientLight(0xffffff, 0.35);
        this.scene.add(ambLight);

        // 5. Postprocessing (Bloom tuned for sunny day with glowing neon powerups & brake lights)
        const renderPass = new THREE.RenderPass(this.scene, this.camera);
        const bloomPass = new THREE.UnrealBloomPass(
            new THREE.Vector2(window.innerWidth, window.innerHeight),
            0.75, // bloom strength
            0.35, // radius
            0.72  // threshold: only high-emissive neon weapons & lights bloom
        );

        this.composer = new THREE.EffectComposer(this.renderer);
        this.composer.addPass(renderPass);
        this.composer.addPass(bloomPass);

        // 6. Build World Track & Powerups
        this.track = new Track(this.scene);
        this.powerupManager = new PowerupManager(this.scene, this.track);

        // Resize Listener
        window.addEventListener('resize', () => this.onWindowResize());
    }

    onWindowResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.composer.setSize(window.innerWidth, window.innerHeight);
    }

    setupEventListeners() {
        // Keyboard Inputs
        window.addEventListener('keydown', (e) => {
            if (e.repeat) return;
            const k = e.key.toLowerCase();

            if (k === 'w' || k === 'arrowup') this.keys.forward = true;
            if (k === 's' || k === 'arrowdown') this.keys.backward = true;
            if (k === 'a' || k === 'arrowleft') this.keys.left = true;
            if (k === 'd' || k === 'arrowright') this.keys.right = true;
            if (k === ' ' || k === 'shift') this.keys.drift = true;

            if (k === '1') this.usePowerup(0);
            if (k === '2') this.usePowerup(1);
            if (k === '3') this.usePowerup(2);
            if (k === 'e' || k === 'f') this.useFirstAvailablePowerup();

            if (k === 'c') {
                this.cameraMode = (this.cameraMode + 1) % 3;
            }
            if (k === 'b') {
                this.lookBehind = true;
            }
            if (k === 'r') {
                this.resetPlayerCar();
            }
        });

        window.addEventListener('keyup', (e) => {
            const k = e.key.toLowerCase();
            if (k === 'w' || k === 'arrowup') this.keys.forward = false;
            if (k === 's' || k === 'arrowdown') this.keys.backward = false;
            if (k === 'a' || k === 'arrowleft') this.keys.left = false;
            if (k === 'd' || k === 'arrowright') this.keys.right = false;
            if (k === ' ' || k === 'shift') this.keys.drift = false;
            if (k === 'b') this.lookBehind = false;
        });

        // On-Screen Touch Controls Binding
        const bindButton = (id, keyName) => {
            const btn = document.getElementById(id);
            if (!btn) return;
            const press = (e) => { e.preventDefault(); this.keys[keyName] = true; };
            const release = (e) => { e.preventDefault(); this.keys[keyName] = false; };
            btn.addEventListener('mousedown', press);
            btn.addEventListener('mouseup', release);
            btn.addEventListener('mouseleave', release);
            btn.addEventListener('touchstart', press, { passive: false });
            btn.addEventListener('touchend', release, { passive: false });
        };

        bindButton('btn-gas', 'forward');
        bindButton('btn-brake', 'backward');
        bindButton('btn-left', 'left');
        bindButton('btn-right', 'right');
        bindButton('btn-drift', 'drift');

        const fireBtn = document.getElementById('btn-fire');
        if (fireBtn) {
            const triggerFire = (e) => { e.preventDefault(); this.useFirstAvailablePowerup(); };
            fireBtn.addEventListener('click', triggerFire);
            fireBtn.addEventListener('touchstart', triggerFire, { passive: false });
        }

        // UI Buttons
        document.getElementById('car-prev-btn').addEventListener('click', () => {
            this.selectedCarIndex = (this.selectedCarIndex - 1 + CAR_PRESETS.length) % CAR_PRESETS.length;
            this.updateGarageUI();
        });

        document.getElementById('car-next-btn').addEventListener('click', () => {
            this.selectedCarIndex = (this.selectedCarIndex + 1) % CAR_PRESETS.length;
            this.updateGarageUI();
        });

        document.getElementById('start-race-btn').addEventListener('click', () => {
            window.soundEngine.ensureContext();
            window.soundEngine.startSynthwaveBGM();
            this.startRace();
        });

        document.getElementById('restart-btn').addEventListener('click', () => {
            this.startRace();
        });

        document.getElementById('menu-btn').addEventListener('click', () => {
            document.getElementById('game-over-screen').classList.add('hidden');
            document.getElementById('main-menu').classList.remove('hidden');
            document.getElementById('hud').classList.add('hidden');
            this.gameState = 'menu';
        });
    }

    updateGarageUI() {
        const car = CAR_PRESETS[this.selectedCarIndex];
        document.getElementById('car-class').innerText = car.class;
        document.getElementById('car-name').innerText = car.name;
        document.getElementById('stat-speed').style.width = `${(car.topSpeed / 310) * 100}%`;
        document.getElementById('stat-accel').style.width = `${car.acceleration}%`;
        document.getElementById('stat-handling').style.width = `${car.handling * 25}%`;
        document.getElementById('stat-armor').style.width = `${car.armor}%`;

        // Color Swatches
        const colorContainer = document.getElementById('color-options');
        colorContainer.innerHTML = '';
        car.colors.forEach((col, idx) => {
            const swatch = document.createElement('div');
            swatch.className = `color-swatch ${idx === car.colorIndex ? 'active' : ''}`;
            swatch.style.backgroundColor = `#${col.toString(16).padStart(6, '0')}`;
            swatch.onclick = () => {
                car.colorIndex = idx;
                this.updateGarageUI();
            };
            colorContainer.appendChild(swatch);
        });
    }

    startRace() {
        // Hide Menus & Show HUD
        document.getElementById('main-menu').classList.add('hidden');
        document.getElementById('game-over-screen').classList.add('hidden');
        document.getElementById('hud').classList.remove('hidden');

        // Clear existing cars
        this.allCars.forEach(c => this.scene.remove(c.mesh));
        this.allCars = [];
        this.aiRacers = [];

        // 1. Create Player Vehicle
        const preset = CAR_PRESETS[this.selectedCarIndex];
        this.playerCar = new Vehicle(this.scene, {
            name: preset.name,
            carType: preset.carType,
            isPlayer: true,
            color: preset.colors[preset.colorIndex],
            neonColor: 0x00f0ff,
            livery: preset.livery,
            topSpeed: preset.topSpeed,
            acceleration: preset.acceleration,
            handling: preset.handling,
            driftMultiplier: preset.driftMultiplier,
            armor: preset.armor
        });
        this.allCars.push(this.playerCar);

        // 2. Create AI Opponents (5 Opponents with BMW & Supercar Rivals)
        const aiNames = ["BMW M4 // VIPER", "M3 GTR // RAGE", "M8 // THUNDER", "PHANTOM_X", "COBRA_STORM"];
        const aiPresets = [1, 0, 2, 3, 4];

        for (let i = 0; i < 5; i++) {
            const aiPreset = CAR_PRESETS[aiPresets[i]];
            const col = aiPreset.colors[(i + 1) % aiPreset.colors.length];
            const aiCar = new Vehicle(this.scene, {
                name: aiNames[i],
                carType: aiPreset.carType,
                isPlayer: false,
                color: col,
                neonColor: 0xff0055,
                livery: aiPreset.livery,
                topSpeed: aiPreset.topSpeed * (0.95 + Math.random() * 0.08),
                acceleration: aiPreset.acceleration * (0.95 + Math.random() * 0.08),
                handling: aiPreset.handling,
                driftMultiplier: aiPreset.driftMultiplier,
                armor: aiPreset.armor
            });

            const aiRacer = new AIRacer(aiCar, this.track, this.powerupManager, {
                aggression: 0.75 + Math.random() * 0.25,
                skill: 0.85 + Math.random() * 0.15
            });

            this.allCars.push(aiCar);
            this.aiRacers.push(aiRacer);
        }

        // 3. Grid Placement (Staggered on starting line)
        this.allCars.forEach((car, gridIdx) => {
            const startT = (0.985 - gridIdx * 0.012 + 1.0) % 1.0;
            const pt = this.track.getPointAt(startT);
            const tan = this.track.getTangentAt(startT);
            const norm = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
            const side = (gridIdx % 2 === 0 ? 1 : -1);

            car.mesh.position.copy(pt).add(norm.multiplyScalar(side * 5.0));
            car.mesh.position.y = 0.05;
            car.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tan);
            car.trackProgress = startT;
            car.speed = 0;
            car.lap = 1;
            car.health = car.maxHealth;
            car.finished = false;
        });

        // 4. Start Countdown
        this.startCountdown();
    }

    startCountdown() {
        this.gameState = 'countdown';
        const countOverlay = document.getElementById('countdown-overlay');
        const countText = document.getElementById('countdown-text');
        countOverlay.classList.remove('hidden');

        let count = 3;
        countText.innerText = count;
        window.soundEngine.playCountdown(false);

        const countInterval = setInterval(() => {
            count--;
            if (count > 0) {
                countText.innerText = count;
                window.soundEngine.playCountdown(false);
            } else if (count === 0) {
                countText.innerText = "GO! 🏎️💨";
                window.soundEngine.playCountdown(true);
            } else {
                clearInterval(countInterval);
                countOverlay.classList.add('hidden');
                this.gameState = 'racing';
            }
        }, 1000);
    }

    usePowerup(slotIdx) {
        if (!this.playerCar || this.gameState !== 'racing') return;
        const p = this.playerCar.useSlot(slotIdx);
        if (p) {
            this.powerupManager.usePowerup(this.playerCar, p, this.allCars);
            this.updatePowerupSlotsUI();
        }
    }

    useFirstAvailablePowerup() {
        if (!this.playerCar) return;
        for (let i = 0; i < 3; i++) {
            if (this.playerCar.slots[i]) {
                this.usePowerup(i);
                break;
            }
        }
    }

    resetPlayerCar() {
        if (!this.playerCar) return;
        const t = this.track.getNearestProgress(this.playerCar.mesh.position);
        const pt = this.track.getPointAt(t);
        const tan = this.track.getTangentAt(t);
        this.playerCar.mesh.position.copy(pt).add(new THREE.Vector3(0, 0.5, 0));
        this.playerCar.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tan);
        this.playerCar.speed = 60;
    }

    // Main Update Loop
    update() {
        const delta = Math.min(this.clock.getDelta(), 0.1);

        if (this.gameState === 'racing' || this.gameState === 'countdown') {
            // 1. Update Player Physics
            const playerInput = {
                throttle: (this.gameState === 'racing' && this.keys.forward ? 1 : 0),
                brake: (this.gameState === 'racing' && this.keys.backward ? 1 : 0),
                steer: (this.gameState === 'racing' ? (this.keys.left ? 1 : 0) - (this.keys.right ? 1 : 0) : 0),
                handbrake: (this.gameState === 'racing' && this.keys.drift)
            };

            this.playerCar.updatePhysics(delta, playerInput);
            this.playerCar.trackProgress = this.track.getNearestProgress(this.playerCar.mesh.position);

            // Engine & Skid Sound
            window.soundEngine.updateEngine(this.playerCar.speed, playerInput.throttle, this.playerCar.isBoosting);
            window.soundEngine.updateSkid(this.playerCar.isDrifting, Math.abs(this.playerCar.speed) / 150);

            // 2. Update AI Racers
            this.aiRacers.forEach(ai => {
                if (this.gameState === 'racing') {
                    ai.update(delta, this.allCars);
                }
            });

            // 3. Lap Progression & Race Timing
            this.updateRaceProgress(delta);

            // 4. Update Powerups & Projectiles
            this.powerupManager.update(delta, this.allCars);

            // 5. Update HUD & UI
            this.updateHUD();
            this.renderMinimap();

            // 6. Dynamic Camera Follow
            this.updateCamera(delta);
        } else if (this.gameState === 'menu') {
            // Smooth turntable camera showcase in garage
            const time = Date.now() * 0.0004;
            this.camera.position.set(Math.cos(time) * 16, 5.5, Math.sin(time) * 16);
            this.camera.lookAt(0, 1.5, 0);
        }
    }

    updateRaceProgress(delta) {
        this.allCars.forEach(car => {
            if (car.finished) return;
            car.currentLapTime += delta;
            car.totalRaceTime += delta;

            // Check lap completion (cross from ~0.90 -> 0.10)
            const prevT = car.lastTrackProgress || car.trackProgress;
            if (prevT > 0.85 && car.trackProgress < 0.15) {
                if (car.currentLapTime < car.bestLapTime) {
                    car.bestLapTime = car.currentLapTime;
                }
                car.currentLapTime = 0;
                car.lap++;

                if (car.isPlayer) {
                    this.powerupManager.showHudFeed(`🏁 AYLANA ${car.lap - 1} YAKUNLANDI!`, 'nitro');
                }

                if (car.lap > this.raceLaps) {
                    car.finished = true;
                    if (car.isPlayer) {
                        this.endRace();
                    }
                }
            }
            car.lastTrackProgress = car.trackProgress;
        });
    }

    endRace() {
        this.gameState = 'finished';
        document.getElementById('hud').classList.add('hidden');
        document.getElementById('game-over-screen').classList.remove('hidden');

        // Sort cars by position
        const sorted = [...this.allCars].sort((a, b) => {
            if (a.lap !== b.lap) return b.lap - a.lap;
            return b.trackProgress - a.trackProgress;
        });

        const playerRank = sorted.indexOf(this.playerCar) + 1;
        const resultTitle = document.getElementById('result-title');
        const resultSubtitle = document.getElementById('result-subtitle');

        if (playerRank === 1) {
            resultTitle.innerText = "G'ALABA! 🏆";
            resultSubtitle.innerText = "Siz 1-o'rinni egalladingiz! (CHAMPION)";
        } else {
            resultTitle.innerText = `MARRAGA YETIB KELDINGIZ (${playerRank}-O'RIN)`;
            resultSubtitle.innerText = "Yana bir bor urinib ko'ring!";
        }

        // Fill table
        const tbody = document.getElementById('results-body');
        tbody.innerHTML = '';
        sorted.forEach((c, idx) => {
            const tr = document.createElement('tr');
            if (c.isPlayer) tr.className = 'highlight';

            const bestMin = Math.floor(c.bestLapTime === Infinity ? 0 : c.bestLapTime / 60);
            const bestSec = (c.bestLapTime === Infinity ? 0 : c.bestLapTime % 60).toFixed(2);
            const totalMin = Math.floor(c.totalRaceTime / 60);
            const totalSec = (c.totalRaceTime % 60).toFixed(2);

            tr.innerHTML = `
                <td>#${idx + 1}</td>
                <td>${c.name}</td>
                <td>${c.isPlayer ? CAR_PRESETS[this.selectedCarIndex].name : c.name}</td>
                <td>${bestMin}:${bestSec < 10 ? '0' : ''}${bestSec}</td>
                <td>${totalMin}:${totalSec < 10 ? '0' : ''}${totalSec}</td>
            `;
            tbody.appendChild(tr);
        });
    }

    updateCamera(delta) {
        if (!this.playerCar) return;

        const forward = this.playerCar.getForwardVector();
        const carPos = this.playerCar.mesh.position;

        let targetCamPos;
        let lookTarget;

        if (this.lookBehind) {
            targetCamPos = carPos.clone().add(forward.clone().multiplyScalar(10)).add(new THREE.Vector3(0, 3.5, 0));
            lookTarget = carPos.clone().add(new THREE.Vector3(0, 1.2, 0));
        } else if (this.cameraMode === 0) {
            // Chase Close
            const dist = 9.2 + (this.playerCar.speed / 300) * 2.8;
            targetCamPos = carPos.clone().sub(forward.clone().multiplyScalar(dist)).add(new THREE.Vector3(0, 3.4, 0));
            lookTarget = carPos.clone().add(forward.clone().multiplyScalar(14)).add(new THREE.Vector3(0, 1.2, 0));
        } else if (this.cameraMode === 1) {
            // Chase Far
            const dist = 14.5 + (this.playerCar.speed / 300) * 4.2;
            targetCamPos = carPos.clone().sub(forward.clone().multiplyScalar(dist)).add(new THREE.Vector3(0, 5.2, 0));
            lookTarget = carPos.clone().add(forward.clone().multiplyScalar(16)).add(new THREE.Vector3(0, 1.5, 0));
        } else {
            // Hood / Bumper Cam
            targetCamPos = carPos.clone().add(forward.clone().multiplyScalar(1.4)).add(new THREE.Vector3(0, 1.35, 0));
            lookTarget = carPos.clone().add(forward.clone().multiplyScalar(35)).add(new THREE.Vector3(0, 1.0, 0));
        }

        // Camera Shake during Nitro
        if (this.playerCar.isBoosting) {
            targetCamPos.x += (Math.random() - 0.5) * 0.25;
            targetCamPos.y += (Math.random() - 0.5) * 0.25;
        }

        // Smooth camera dampening
        this.camera.position.lerp(targetCamPos, delta * 12.0);
        this.camera.lookAt(lookTarget);

        // Nitro speed lines
        const speedLines = document.getElementById('speed-lines');
        if (speedLines) {
            if (this.playerCar.isBoosting || this.playerCar.speed > 250) {
                speedLines.classList.add('active');
            } else {
                speedLines.classList.remove('active');
            }
        }
    }

    updateHUD() {
        if (!this.playerCar) return;

        // 1. Speedometer
        const speedEl = document.getElementById('speed-value');
        const absSpeed = Math.round(Math.abs(this.playerCar.speed));
        if (speedEl) speedEl.innerText = absSpeed;

        // Gear Indicator
        const gearEl = document.getElementById('gear-value');
        if (gearEl) {
            if (this.playerCar.speed < -1) gearEl.innerText = "R";
            else if (absSpeed < 10) gearEl.innerText = "N";
            else {
                const gear = Math.min(Math.floor(absSpeed / 45) + 1, 6);
                gearEl.innerText = gear;
            }
        }

        // Boost bar
        const nitroFill = document.getElementById('nitro-bar-fill');
        if (nitroFill) {
            const pct = this.playerCar.isBoosting ? (this.playerCar.boostTimer / 3.5) * 100 : 0;
            nitroFill.style.width = `${pct}%`;
        }

        // 2. Health Bar
        const healthFill = document.getElementById('health-bar-fill');
        if (healthFill) {
            const hpPct = Math.max(0, (this.playerCar.health / this.playerCar.maxHealth) * 100);
            healthFill.style.width = `${hpPct}%`;
            if (hpPct < 30) healthFill.classList.add('danger');
            else healthFill.classList.remove('danger');
        }

        // 3. Lap & Time
        const lapEl = document.getElementById('hud-lap');
        if (lapEl) lapEl.innerText = Math.min(this.playerCar.lap, this.raceLaps);

        const timeEl = document.getElementById('hud-time');
        if (timeEl) {
            const min = Math.floor(this.playerCar.totalRaceTime / 60);
            const sec = (this.playerCar.totalRaceTime % 60).toFixed(2);
            timeEl.innerText = `${min < 10 ? '0' : ''}${min}:${sec < 10 ? '0' : ''}${sec}`;
        }

        // 4. Position Ranking
        const sorted = [...this.allCars].sort((a, b) => {
            if (a.lap !== b.lap) return b.lap - a.lap;
            return b.trackProgress - a.trackProgress;
        });
        const posEl = document.getElementById('hud-pos');
        if (posEl) posEl.innerText = sorted.indexOf(this.playerCar) + 1;

        // 5. Update Powerup Slots
        this.updatePowerupSlotsUI();
    }

    updatePowerupSlotsUI() {
        for (let i = 0; i < 3; i++) {
            const iconBox = document.getElementById(`slot-icon-${i}`);
            const slotItem = document.getElementById(`slot-${i}`);
            const p = this.playerCar ? this.playerCar.slots[i] : null;

            if (p) {
                iconBox.innerHTML = `<span>${p.icon}</span><span class="powerup-title" style="color:${p.color}">${p.name}</span>`;
                slotItem.style.borderColor = p.color;
                slotItem.style.boxShadow = `0 0 15px ${p.color}`;
            } else {
                iconBox.innerHTML = `<span class="empty-dot"></span>`;
                slotItem.style.borderColor = 'rgba(255, 255, 255, 0.2)';
                slotItem.style.boxShadow = 'none';
            }
        }
    }

    renderMinimap() {
        if (!this.minimapCtx || !this.track) return;
        const ctx = this.minimapCtx;
        const w = this.minimapCanvas.width;
        const h = this.minimapCanvas.height;

        ctx.clearRect(0, 0, w, h);

        // Minimap center & scale calibrated for Barcelona coastal track
        const cx = w / 2 + 10;
        const cy = h / 2 - 10;
        const scale = 0.14;

        // 1. Draw Track Path
        ctx.beginPath();
        for (let i = 0; i <= 80; i++) {
            const pt = this.track.getPointAt(i / 80);
            const mx = cx + pt.x * scale;
            const my = cy + pt.z * scale;
            if (i === 0) ctx.moveTo(mx, my);
            else ctx.lineTo(mx, my);
        }
        ctx.closePath();
        ctx.strokeStyle = 'rgba(0, 240, 255, 0.65)';
        ctx.lineWidth = 5;
        ctx.stroke();

        // 2. Draw Opponent Dots
        this.allCars.forEach(c => {
            if (c.isPlayer) return;
            const mx = cx + c.mesh.position.x * scale;
            const my = cy + c.mesh.position.z * scale;

            ctx.beginPath();
            ctx.arc(mx, my, 4.0, 0, Math.PI * 2);
            ctx.fillStyle = '#ff0055';
            ctx.fill();
        });

        // 3. Draw Player Marker (Arrow)
        if (this.playerCar) {
            const px = cx + this.playerCar.mesh.position.x * scale;
            const py = cy + this.playerCar.mesh.position.z * scale;

            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(-this.playerCar.mesh.rotation.y);

            ctx.beginPath();
            ctx.moveTo(0, -7);
            ctx.lineTo(5, 6);
            ctx.lineTo(-5, 6);
            ctx.closePath();
            ctx.fillStyle = '#ffe600';
            ctx.shadowColor = '#ffe600';
            ctx.shadowBlur = 10;
            ctx.fill();

            ctx.restore();
        }
    }

    animate() {
        requestAnimationFrame(() => this.animate());
        this.update();
        if (this.composer) {
            this.composer.render();
        } else if (this.renderer && this.scene && this.camera) {
            this.renderer.render(this.scene, this.camera);
        }
    }
}

// Start Game Engine when loaded
window.addEventListener('DOMContentLoaded', () => {
    window.game = new GameManager();
});

