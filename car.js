/**
 * High-Detail 3D Car Model Builder & Realistic Arcade Vehicle Physics
 * BLUR: Cyber Overdrive - Features iconic BMW M3 GTR, M4 GT3, M8 GTE & GT Cars.
 */

class Vehicle {
    constructor(scene, config = {}) {
        this.scene = scene;
        this.name = config.name || "BMW M3 GTR";
        this.carType = config.carType || "bmw_m3"; // 'bmw_m3', 'bmw_m4', 'bmw_m8', 'hyper_gt'
        this.isPlayer = config.isPlayer || false;
        this.color = config.color || 0xd8dde6;
        this.neonColor = config.neonColor || 0x00f0ff;
        this.livery = config.livery || 'm_stripes'; // 'm_stripes', 'clean', 'racing'

        // Vehicle Stats
        this.topSpeed = config.topSpeed || 260; // km/h
        this.acceleration = config.acceleration || 78;
        this.handling = config.handling || 3.5;
        this.driftMultiplier = config.driftMultiplier || 1.8;
        this.maxHealth = config.armor ? config.armor * 1.5 : 100;
        this.health = this.maxHealth;

        // Dynamic State
        this.speed = 0; // current speed in km/h
        this.steerAngle = 0;
        this.driftAngle = 0;
        this.isDrifting = false;
        this.isBoosting = false;
        this.boostTimer = 0;
        this.hasShield = false;
        this.shieldTimer = 0;
        this.impulse = new THREE.Vector3();
        this.trackProgress = 0;
        this.lap = 1;
        this.bestLapTime = Infinity;
        this.currentLapTime = 0;
        this.totalRaceTime = 0;
        this.finished = false;

        // Power-up Inventory (Up to 3 slots)
        this.slots = [null, null, null];

        // 3D Objects
        this.mesh = new THREE.Group();
        this.bodyGroup = new THREE.Group();
        this.wheels = [];
        this.exhaustFlames = [];
        this.shieldMesh = null;
        this.headlights = [];
        this.taillights = [];
        this.smokeParticles = [];

        this.buildCarModel();
        this.scene.add(this.mesh);
    }

    buildCarModel() {
        this.mesh.add(this.bodyGroup);

        // 1. High-End Metallic Clearcoat Car Paint
        const paintMat = new THREE.MeshPhysicalMaterial({
            color: this.color,
            metalness: 0.85,
            roughness: 0.22,
            clearcoat: 1.0,
            clearcoatRoughness: 0.08,
            reflectivity: 0.95
        });

        const carbonMat = new THREE.MeshStandardMaterial({
            color: 0x141418,
            metalness: 0.8,
            roughness: 0.4
        });

        const glassMat = new THREE.MeshPhysicalMaterial({
            color: 0x050810,
            metalness: 0.9,
            roughness: 0.05,
            transmission: 0.7,
            transparent: true,
            opacity: 0.9
        });

        const chromeMat = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            metalness: 0.95,
            roughness: 0.1
        });

        // 2. Main Chassis Body
        const chassisGeo = new THREE.BoxGeometry(2.15, 0.65, 4.65);
        const chassis = new THREE.Mesh(chassisGeo, paintMat);
        chassis.position.y = 0.55;
        chassis.castShadow = true;
        chassis.receiveShadow = true;
        this.bodyGroup.add(chassis);

        // Widebody Wheel Arch Flares
        const flareGeo = new THREE.BoxGeometry(2.32, 0.4, 1.2);
        const flareF = new THREE.Mesh(flareGeo, paintMat);
        flareF.position.set(0, 0.48, 1.35);
        const flareR = new THREE.Mesh(flareGeo, paintMat);
        flareR.position.set(0, 0.48, -1.35);
        this.bodyGroup.add(flareF, flareR);

        // 3. Aerodynamic Vented Hood
        const hoodGeo = new THREE.BoxGeometry(1.95, 0.18, 1.8);
        const hood = new THREE.Mesh(hoodGeo, paintMat);
        hood.position.set(0, 0.75, 1.2);
        hood.rotation.x = 0.08;
        hood.castShadow = true;
        this.bodyGroup.add(hood);

        // Hood Heat Extraction Vents (M3 GTR style)
        [-0.45, 0.45].forEach(x => {
            const ventGeo = new THREE.BoxGeometry(0.28, 0.05, 0.7);
            const vent = new THREE.Mesh(ventGeo, carbonMat);
            vent.position.set(x, 0.86, 1.1);
            vent.rotation.x = 0.08;
            this.bodyGroup.add(vent);
        });

        // 4. Iconic BMW M Double-Kidney Grille
        const grilleGroup = new THREE.Group();
        grilleGroup.position.set(0, 0.58, 2.34);

        const isModernM4 = (this.carType === 'bmw_m4');
        const kWidth = isModernM4 ? 0.38 : 0.42;
        const kHeight = isModernM4 ? 0.55 : 0.32;

        [-0.26, 0.26].forEach(x => {
            // Chrome/Gloss black frame
            const kFrameGeo = new THREE.BoxGeometry(kWidth, kHeight, 0.06);
            const kFrame = new THREE.Mesh(kFrameGeo, chromeMat);
            kFrame.position.set(x, 0, 0);

            // Black inner slats
            const kInnerGeo = new THREE.BoxGeometry(kWidth * 0.85, kHeight * 0.85, 0.08);
            const kInner = new THREE.Mesh(kInnerGeo, carbonMat);
            kInner.position.set(x, 0, 0.01);

            grilleGroup.add(kFrame, kInner);
        });

        // BMW Roundel Emblem on Hood
        const logoGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.04, 16);
        const logoMat = new THREE.MeshBasicMaterial({ color: 0x0066b1 });
        const logo = new THREE.Mesh(logoGeo, logoMat);
        logo.rotation.x = Math.PI / 2 + 0.08;
        logo.position.set(0, 0.85, 2.05);
        this.bodyGroup.add(logo, grilleGroup);

        // 5. BMW M Tri-Color Racing Stripes (Light Blue, Dark Blue, Red)
        if (this.livery === 'm_stripes' || this.name.includes('BMW')) {
            const mColors = [0x00a3e0, 0x002f6c, 0xe0002b]; // M Light Blue, Dark Blue, Red
            mColors.forEach((mCol, idx) => {
                const stripeGeo = new THREE.PlaneGeometry(0.09, 3.8);
                const stripeMat = new THREE.MeshBasicMaterial({ color: mCol, side: THREE.DoubleSide });
                const stripe = new THREE.Mesh(stripeGeo, stripeMat);
                stripe.rotation.x = -Math.PI / 2;
                stripe.position.set(-0.35 + idx * 0.1, 0.86, 0.4);
                this.bodyGroup.add(stripe);
            });
        }

        // 6. Cabin & Cockpit Windows
        const cabinGeo = new THREE.BoxGeometry(1.68, 0.58, 2.25);
        const cabin = new THREE.Mesh(cabinGeo, glassMat);
        cabin.position.set(0, 1.05, -0.15);
        cabin.castShadow = true;
        this.bodyGroup.add(cabin);

        // Carbon Fiber Lightweight Roof
        const roofGeo = new THREE.BoxGeometry(1.62, 0.08, 1.75);
        const roof = new THREE.Mesh(roofGeo, carbonMat);
        roof.position.set(0, 1.35, -0.15);
        this.bodyGroup.add(roof);

        // 7. Front Carbon Splitter & Aero Canards
        const splitterGeo = new THREE.BoxGeometry(2.25, 0.08, 0.9);
        const splitter = new THREE.Mesh(splitterGeo, carbonMat);
        splitter.position.set(0, 0.26, 2.25);
        this.bodyGroup.add(splitter);

        // 8. Rear Carbon Diffuser & Massive GT Racing Wing (M3 GTR GT Wing)
        const diffuserGeo = new THREE.BoxGeometry(2.15, 0.2, 0.7);
        const diffuser = new THREE.Mesh(diffuserGeo, carbonMat);
        diffuser.position.set(0, 0.32, -2.25);
        this.bodyGroup.add(diffuser);

        // GT Wing Stanchions
        [-0.75, 0.75].forEach(x => {
            const standGeo = new THREE.BoxGeometry(0.06, 0.55, 0.22);
            const stand = new THREE.Mesh(standGeo, carbonMat);
            stand.position.set(x, 1.1, -2.1);
            stand.rotation.x = -0.15;
            this.bodyGroup.add(stand);
        });

        // Carbon Aero Wing Blade
        const wingGeo = new THREE.BoxGeometry(2.35, 0.06, 0.5);
        const wing = new THREE.Mesh(wingGeo, carbonMat);
        wing.position.set(0, 1.4, -2.18);
        wing.rotation.x = -0.12;
        wing.castShadow = true;

        // Wing Endplates
        [-1.18, 1.18].forEach(x => {
            const epGeo = new THREE.BoxGeometry(0.04, 0.3, 0.55);
            const ep = new THREE.Mesh(epGeo, carbonMat);
            ep.position.set(x, 1.4, -2.18);
            this.bodyGroup.add(ep);
        });
        this.bodyGroup.add(wing);

        // 9. Angel Eye / Corona Ring Projector Headlights
        const hlMat = new THREE.MeshBasicMaterial({ color: (this.carType === 'bmw_m8' ? 0xffea00 : 0xe0f7ff) });
        [-0.8, 0.8].forEach(x => {
            // Dual circular angel rings
            [-0.12, 0.12].forEach(ox => {
                const ringGeo = new THREE.TorusGeometry(0.12, 0.03, 8, 16);
                const ring = new THREE.Mesh(ringGeo, hlMat);
                ring.position.set(x + ox, 0.65, 2.34);
                this.bodyGroup.add(ring);
            });

            // Realistic Headlight Spotlight beam
            const spot = new THREE.SpotLight(0xdff4ff, 3.0, 70, Math.PI / 5.5, 0.4, 1.0);
            spot.position.set(x, 0.68, 2.35);
            const target = new THREE.Object3D();
            target.position.set(x, 0.2, 30);
            this.mesh.add(target);
            spot.target = target;
            spot.castShadow = true;
            this.mesh.add(spot);
            this.headlights.push(spot);
        });

        // 10. BMW L-Shaped OLED Rear Taillights
        const tlMat = new THREE.MeshBasicMaterial({ color: 0xff0033 });
        [-0.75, 0.75].forEach(x => {
            const tlGeo = new THREE.BoxGeometry(0.55, 0.12, 0.06);
            const tl = new THREE.Mesh(tlGeo, tlMat);
            tl.position.set(x, 0.68, -2.33);
            this.bodyGroup.add(tl);
            this.taillights.push(tl);
        });

        // 11. Quad Chrome Sports Exhausts (M-Sport signature) + Nitro Flame Sprites
        [-0.55, -0.35, 0.35, 0.55].forEach(x => {
            const exGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.35, 12);
            const ex = new THREE.Mesh(exGeo, chromeMat);
            ex.rotation.x = Math.PI / 2;
            ex.position.set(x, 0.32, -2.35);
            this.bodyGroup.add(ex);

            // Nitro / Backfire Flame
            const flameGeo = new THREE.ConeGeometry(0.14, 0.9, 8);
            const flameMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0 });
            const flame = new THREE.Mesh(flameGeo, flameMat);
            flame.rotation.x = -Math.PI / 2;
            flame.position.set(x, 0.32, -2.85);
            this.mesh.add(flame);
            this.exhaustFlames.push(flame);
        });

        // 12. Underglow Neon Light
        const underglow = new THREE.PointLight(this.neonColor, 2.5, 8);
        underglow.position.set(0, 0.2, 0);
        this.mesh.add(underglow);

        // 13. BMW M-Sport Rims & Wheels (4 High-Detail Wheels)
        const wheelPositions = [
            { x: -1.08, y: 0.38, z: 1.42, isFront: true },
            { x: 1.08, y: 0.38, z: 1.42, isFront: true },
            { x: -1.08, y: 0.38, z: -1.42, isFront: false },
            { x: 1.08, y: 0.38, z: -1.42, isFront: false }
        ];

        const tireMat = new THREE.MeshStandardMaterial({ color: 0x181818, roughness: 0.85, metalness: 0.1 });
        const rimMat = new THREE.MeshStandardMaterial({ color: 0x2b2d35, roughness: 0.25, metalness: 0.9 });
        const calMat = new THREE.MeshStandardMaterial({ color: 0x0066cc, roughness: 0.3 }); // M Blue brake caliper

        wheelPositions.forEach(wp => {
            const wheelAnchor = new THREE.Group();
            wheelAnchor.position.set(wp.x, wp.y, wp.z);

            const wheelMesh = new THREE.Group();

            // Tire
            const tireGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.32, 20);
            const tire = new THREE.Mesh(tireGeo, tireMat);
            tire.rotation.z = Math.PI / 2;
            tire.castShadow = true;
            wheelMesh.add(tire);

            // M Multi-Spoke Rim
            const rimGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.33, 16);
            const rim = new THREE.Mesh(rimGeo, rimMat);
            rim.rotation.z = Math.PI / 2;
            wheelMesh.add(rim);

            // M Brake Caliper
            const calGeo = new THREE.BoxGeometry(0.12, 0.22, 0.16);
            const cal = new THREE.Mesh(calGeo, calMat);
            cal.position.set(wp.x > 0 ? -0.1 : 0.1, 0.12, 0);
            wheelAnchor.add(cal);

            wheelAnchor.add(wheelMesh);
            this.mesh.add(wheelAnchor);

            this.wheels.push({
                anchor: wheelAnchor,
                mesh: wheelMesh,
                isFront: wp.isFront,
                radius: 0.38
            });
        });

        // 14. Holographic Shield Dome
        const sGeo = new THREE.SphereGeometry(3.1, 24, 24);
        const sMat = new THREE.MeshBasicMaterial({
            color: 0x00f0ff,
            wireframe: true,
            transparent: true,
            opacity: 0
        });
        this.shieldMesh = new THREE.Mesh(sGeo, sMat);
        this.shieldMesh.position.y = 0.8;
        this.mesh.add(this.shieldMesh);
    }

    setPaintColor(colorHex) {
        this.color = colorHex;
        this.bodyGroup.traverse(child => {
            if (child.isMesh && child.material && child.material.isMeshPhysicalMaterial && !child.material.transmission) {
                child.material.color.setHex(colorHex);
            }
        });
    }

    getForwardVector() {
        const v = new THREE.Vector3(0, 0, 1);
        v.applyQuaternion(this.mesh.quaternion);
        return v.normalize();
    }

    getRightVector() {
        const v = new THREE.Vector3(1, 0, 0);
        v.applyQuaternion(this.mesh.quaternion);
        return v.normalize();
    }

    activateNitro(duration = 3.5) {
        this.isBoosting = true;
        this.boostTimer = duration;
    }

    activateShield(duration = 8.0) {
        this.hasShield = true;
        this.shieldTimer = duration;
        if (this.shieldMesh) {
            this.shieldMesh.material.opacity = 0.75;
        }
    }

    breakShield() {
        this.hasShield = false;
        this.shieldTimer = 0;
        if (this.shieldMesh) {
            this.shieldMesh.material.opacity = 0;
        }
    }

    takeDamage(amount) {
        if (this.hasShield) {
            this.breakShield();
            return;
        }
        this.health = Math.max(0, this.health - amount);
        if (this.isPlayer) {
            const vig = document.getElementById('damage-vignette');
            if (vig) {
                vig.classList.add('active');
                setTimeout(() => vig.classList.remove('active'), 250);
            }
        }
    }

    applyImpulse(vec) {
        this.impulse.add(vec);
    }

    addPowerup(powerupType) {
        for (let i = 0; i < 3; i++) {
            if (!this.slots[i]) {
                this.slots[i] = powerupType;
                return true;
            }
        }
        return false;
    }

    useSlot(slotIdx) {
        if (this.slots[slotIdx]) {
            const p = this.slots[slotIdx];
            this.slots[slotIdx] = null;
            return p;
        }
        return null;
    }

    // Vehicle Physics Simulation Step
    updatePhysics(delta, input = { throttle: 0, brake: 0, steer: 0, handbrake: false }) {
        if (this.health <= 0) {
            // Wrecked state: decelerate to stop
            input.throttle = 0;
            input.brake = 1;
        }

        // 1. Boost Decay
        if (this.isBoosting) {
            this.boostTimer -= delta;
            if (this.boostTimer <= 0) {
                this.isBoosting = false;
            }
        }

        // 2. Shield Decay & Pulse
        if (this.hasShield) {
            this.shieldTimer -= delta;
            this.shieldMesh.rotation.y += delta * 2.0;
            this.shieldMesh.rotation.x += delta * 1.5;
            if (this.shieldTimer <= 0) {
                this.breakShield();
            }
        }

        // 3. Top Speed & Acceleration calculation
        const currentMaxSpeed = (this.isBoosting ? this.topSpeed * 1.45 : this.topSpeed);
        const accelRate = (this.isBoosting ? this.acceleration * 1.9 : this.acceleration);

        if (input.throttle > 0) {
            if (this.speed < currentMaxSpeed) {
                this.speed += input.throttle * accelRate * delta;
            }
        } else if (input.brake > 0) {
            if (this.speed > 0) {
                this.speed -= input.brake * 105 * delta; // Braking
            } else {
                this.speed -= input.brake * 40 * delta; // Reverse
                if (this.speed < -55) this.speed = -55;
            }
        } else {
            // Rolling resistance & aero drag
            this.speed *= Math.pow(0.975, delta * 60);
        }

        // 4. Steering & High-Speed Drifting
        const speedFactor = Math.min(Math.abs(this.speed) / 55, 1.0);
        this.isDrifting = input.handbrake && Math.abs(this.speed) > 35;

        const turnMultiplier = this.isDrifting ? this.driftMultiplier : 1.0;
        const steerDelta = input.steer * this.handling * turnMultiplier * speedFactor * delta * (this.speed >= 0 ? 1 : -1);

        this.mesh.rotation.y -= steerDelta;

        // Front Wheel Steering Visual
        const targetSteerAngle = input.steer * 0.45;
        this.steerAngle += (targetSteerAngle - this.steerAngle) * delta * 12;

        this.wheels.forEach(w => {
            if (w.isFront) {
                w.anchor.rotation.y = this.steerAngle;
            }
            w.mesh.rotation.x += (this.speed / 3.6 / w.radius) * delta;
        });

        // 5. Suspension Roll & Pitch
        const targetRoll = -input.steer * (this.isDrifting ? 0.14 : 0.06) * speedFactor;
        const targetPitch = (input.throttle > 0 ? -0.04 : (input.brake > 0 ? 0.07 : 0));

        this.bodyGroup.rotation.z += (targetRoll - this.bodyGroup.rotation.z) * delta * 8;
        this.bodyGroup.rotation.x += (targetPitch - this.bodyGroup.rotation.x) * delta * 8;

        // 6. Movement Translation
        const forward = this.getForwardVector();
        const moveDist = (this.speed / 3.6) * delta;
        this.mesh.position.add(forward.multiplyScalar(moveDist));

        // External impulses (weapons/shockwaves)
        if (this.impulse.lengthSq() > 0.01) {
            this.mesh.position.add(this.impulse.clone().multiplyScalar(delta));
            this.impulse.multiplyScalar(Math.pow(0.85, delta * 60));
        }

        // Ground adhesion
        if (this.mesh.position.y > 0.05) {
            this.mesh.position.y -= delta * 9.8;
            if (this.mesh.position.y < 0.05) this.mesh.position.y = 0.05;
        }

        // 7. Quad Exhaust Flame FX
        const flameOpacity = (this.isBoosting ? 0.95 : (input.throttle > 0 && this.speed > 90 ? 0.35 : 0));
        this.exhaustFlames.forEach(flame => {
            flame.material.opacity = flameOpacity;
            if (this.isBoosting) {
                flame.scale.set(1.4 + Math.random() * 0.4, 1.8 + Math.random() * 0.5, 1.4);
                flame.material.color.setHex(0x00f0ff); // Blue plasma turbo flame
            } else {
                flame.scale.set(1.0, 1.0, 1.0);
                flame.material.color.setHex(0xff6600); // Backfire orange flame
            }
        });

        // 8. Taillight glow on braking
        this.taillights.forEach(tl => {
            tl.material.color.setHex(input.brake > 0 ? 0xff0022 : 0x880011);
        });
    }
}

