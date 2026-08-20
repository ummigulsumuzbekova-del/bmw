/**
 * Powerups System for BLUR: Cyber Overdrive
 * Implements 8 signature Blur power-ups:
 * Nitro, Shunt, Shock, Mine, Shield, Bolt, Barge, Repair
 */

const PowerupTypes = {
    NITRO: { id: 'nitro', name: 'NITRO', color: '#00ff66', icon: '🚀', weight: 1.2 },
    SHUNT: { id: 'shunt', name: 'SHUNT', color: '#ff0055', icon: '🔴', weight: 1.1 },
    SHOCK: { id: 'shock', name: 'SHOCK', color: '#00f0ff', icon: '⚡', weight: 0.9 },
    MINE: { id: 'mine', name: 'MINE', color: '#ff6600', icon: '💣', weight: 1.0 },
    SHIELD: { id: 'shield', name: 'SHIELD', color: '#38bdf8', icon: '🛡️', weight: 1.0 },
    BOLT: { id: 'bolt', name: 'BOLT', color: '#ffe600', icon: '🟡', weight: 1.0 },
    BARGE: { id: 'barge', name: 'BARGE', color: '#a855f7', icon: '🟣', weight: 0.9 },
    REPAIR: { id: 'repair', name: 'REPAIR', color: '#10b981', icon: '🔧', weight: 0.8 }
};

class PowerupManager {
    constructor(scene, track) {
        this.scene = scene;
        this.track = track;
        this.projectiles = [];
        this.mines = [];
        this.shockDomes = [];
        this.pickups = [];
        this.particles = [];
        this.initPickupMeshes();
    }

    initPickupMeshes() {
        // Place pickup stations along the coastal track spline
        const pickupIndices = [0.08, 0.20, 0.32, 0.45, 0.58, 0.70, 0.84, 0.94];
        const typesList = Object.values(PowerupTypes);

        pickupIndices.forEach((tNorm, idx) => {
            const centerPt = this.track.getPointAt(tNorm);
            const tangent = this.track.getTangentAt(tNorm);
            const normal = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();

            // Place 3 powerups side by side across road width
            const offsets = [-8, 0, 8];
            offsets.forEach((offsetDist, slotIdx) => {
                const type = typesList[(idx * 3 + slotIdx) % typesList.length];
                const pos = centerPt.clone().add(normal.clone().multiplyScalar(offsetDist));
                pos.y = centerPt.y + 1.6;

                // 3D holographic diamond & neon ring
                const group = new THREE.Group();
                group.position.copy(pos);

                // Outer neon ring
                const ringGeo = new THREE.TorusGeometry(1.3, 0.09, 12, 32);
                const ringMat = new THREE.MeshBasicMaterial({ color: type.color });
                const ring = new THREE.Mesh(ringGeo, ringMat);
                ring.rotation.x = Math.PI / 2;
                group.add(ring);

                // Inner glowing crystal
                const crystalGeo = new THREE.OctahedronGeometry(0.85, 0);
                const crystalMat = new THREE.MeshStandardMaterial({
                    color: type.color,
                    emissive: type.color,
                    emissiveIntensity: 0.9,
                    roughness: 0.2,
                    metalness: 0.8
                });
                const crystal = new THREE.Mesh(crystalGeo, crystalMat);
                group.add(crystal);

                // Base light glow
                const light = new THREE.PointLight(type.color, 2.0, 14);
                light.position.set(0, 0.5, 0);
                group.add(light);

                this.scene.add(group);

                this.pickups.push({
                    mesh: group,
                    crystal: crystal,
                    ring: ring,
                    pos: pos,
                    type: type,
                    active: true,
                    respawnTimer: 0
                });
            });
        });
    }

    getRandomPowerup() {
        const types = Object.values(PowerupTypes);
        return types[Math.floor(Math.random() * types.length)];
    }

    // Execute power-up for car
    usePowerup(car, powerupType, allCars) {
        if (!car || !powerupType) return;

        switch (powerupType.id) {
            case 'nitro':
                this.triggerNitro(car);
                break;
            case 'shunt':
                this.triggerShunt(car, allCars);
                break;
            case 'shock':
                this.triggerShock(car, allCars);
                break;
            case 'mine':
                this.triggerMine(car);
                break;
            case 'shield':
                this.triggerShield(car);
                break;
            case 'bolt':
                this.triggerBolt(car);
                break;
            case 'barge':
                this.triggerBarge(car, allCars);
                break;
            case 'repair':
                this.triggerRepair(car);
                break;
        }
    }

    // 1. NITRO: Instant extreme thrust & warp speed
    triggerNitro(car) {
        car.activateNitro(3.5); // 3.5 seconds
        if (car.isPlayer) {
            window.soundEngine.playNitro();
            this.showHudFeed("🚀 NITRO AKTIVLASHTIRILDI! (+100 KM/H)", "nitro");
        }
    }

    // 2. SHUNT: Red homing missile seeking the car ahead
    triggerShunt(car, allCars) {
        // Find target car ahead
        let target = null;
        let bestDistance = Infinity;

        allCars.forEach(other => {
            if (other !== car && other.health > 0) {
                let diff = other.trackProgress - car.trackProgress;
                if (diff < 0) diff += 1.0;
                if (diff > 0.005 && diff < 0.28) {
                    const dist = car.mesh.position.distanceTo(other.mesh.position);
                    if (dist < bestDistance) {
                        bestDistance = dist;
                        target = other;
                    }
                }
            }
        });

        // Missile geometry with glowing core
        const group = new THREE.Group();
        const sphereGeo = new THREE.SphereGeometry(0.85, 16, 16);
        const sphereMat = new THREE.MeshBasicMaterial({ color: 0xff0055 });
        const sphere = new THREE.Mesh(sphereGeo, sphereMat);
        group.add(sphere);

        const light = new THREE.PointLight(0xff0055, 3.5, 22);
        group.add(light);

        // Spawn slightly in front and above
        const forward = car.getForwardVector();
        group.position.copy(car.mesh.position).add(forward.clone().multiplyScalar(4)).add(new THREE.Vector3(0, 1.2, 0));

        this.scene.add(group);

        this.projectiles.push({
            type: 'shunt',
            mesh: group,
            sourceCar: car,
            targetCar: target,
            pos: group.position,
            vel: forward.clone().multiplyScalar(105),
            lifetime: 6.0,
            radius: 2.0
        });

        if (car.isPlayer) {
            window.soundEngine.playShuntFire();
            this.showHudFeed(target ? `🔴 SHUNT: ${target.name} NISHONGA OLINDI!` : "🔴 SHUNT UCHIRILDI!", "shunt");
        } else if (target && target.isPlayer) {
            // Warn player if targeted
            const warningEl = document.getElementById('missile-warning');
            if (warningEl) {
                warningEl.classList.remove('hidden');
                setTimeout(() => warningEl.classList.add('hidden'), 3500);
            }
        }
    }

    // 3. SHOCK: Spawns 3 large EMP domes ahead of 1st place racer
    triggerShock(car, allCars) {
        let leader = allCars[0];
        allCars.forEach(c => {
            if (c.lap > leader.lap || (c.lap === leader.lap && c.trackProgress > leader.trackProgress)) {
                leader = c;
            }
        });

        const startT = (leader.trackProgress + 0.05) % 1.0;
        for (let i = 0; i < 3; i++) {
            const t = (startT + i * 0.04) % 1.0;
            const pt = this.track.getPointAt(t);
            pt.y += 1.0;

            const domeGeo = new THREE.SphereGeometry(7.0, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2);
            const domeMat = new THREE.MeshBasicMaterial({
                color: 0x00f0ff,
                wireframe: true,
                transparent: true,
                opacity: 0.8
            });
            const dome = new THREE.Mesh(domeGeo, domeMat);
            dome.position.copy(pt);

            const light = new THREE.PointLight(0x00f0ff, 2.8, 28);
            dome.add(light);

            this.scene.add(dome);

            this.shockDomes.push({
                mesh: dome,
                pos: pt,
                radius: 7.0,
                lifetime: 12.0
            });
        }

        if (car.isPlayer) {
            this.showHudFeed("⚡ SHOCK: YETAKCHI YO'LIGA EMP QO'YILDI!", "shock");
        }
    }

    // 4. MINE: Drops a pulsing red explosive mine behind
    triggerMine(car) {
        const group = new THREE.Group();
        const mineGeo = new THREE.CylinderGeometry(1.2, 1.4, 0.4, 16);
        const mineMat = new THREE.MeshStandardMaterial({
            color: 0xff3300,
            emissive: 0xff1100,
            emissiveIntensity: 0.9,
            metalness: 0.9,
            roughness: 0.3
        });
        const mesh = new THREE.Mesh(mineGeo, mineMat);
        group.add(mesh);

        const light = new THREE.PointLight(0xff4400, 2.2, 16);
        light.position.y = 0.5;
        group.add(light);

        // Position behind car on ground
        const forward = car.getForwardVector();
        group.position.copy(car.mesh.position).sub(forward.clone().multiplyScalar(4.5));
        group.position.y = car.mesh.position.y + 0.15;

        this.scene.add(group);

        this.mines.push({
            mesh: group,
            sourceCar: car,
            pos: group.position,
            radius: 2.6,
            armedTimer: 0.6,
            lifetime: 25.0
        });

        if (car.isPlayer) {
            this.showHudFeed("💣 MINE: ORQAGA MINA TASHLANDI!", "mine");
        }
    }

    // 5. SHIELD: Glowing hexagonal dome
    triggerShield(car) {
        car.activateShield(8.0);
        if (car.isPlayer) {
            window.soundEngine.playShield();
            this.showHudFeed("🛡️ SHIELD: HIMOYA QALQONI AKTIV!", "shield");
        }
    }

    // 6. BOLT: 3 straight kinetic yellow plasma pulses
    triggerBolt(car) {
        for (let i = 0; i < 3; i++) {
            setTimeout(() => {
                if (!car || car.health <= 0) return;
                const boltGeo = new THREE.CylinderGeometry(0.22, 0.22, 2.8, 8);
                const boltMat = new THREE.MeshBasicMaterial({ color: 0xffea00 });
                const bolt = new THREE.Mesh(boltGeo, boltMat);

                bolt.quaternion.copy(car.mesh.quaternion);
                bolt.rotateX(Math.PI / 2);

                const currentForward = car.getForwardVector();
                bolt.position.copy(car.mesh.position).add(currentForward.clone().multiplyScalar(4)).add(new THREE.Vector3(0, 0.8, 0));

                const light = new THREE.PointLight(0xffea00, 2.0, 14);
                bolt.add(light);

                this.scene.add(bolt);

                this.projectiles.push({
                    type: 'bolt',
                    mesh: bolt,
                    sourceCar: car,
                    targetCar: null,
                    pos: bolt.position,
                    vel: currentForward.clone().multiplyScalar(160),
                    lifetime: 2.2,
                    radius: 1.6
                });

                if (car.isPlayer) {
                    window.soundEngine.playBolt();
                }
            }, i * 120);
        }

        if (car.isPlayer) {
            this.showHudFeed("🟡 BOLT: 3 TA PLAZMA O'QI UCHIRILDI!", "bolt");
        }
    }

    // 7. BARGE: Radial purple pulse knocking all surrounding cars away
    triggerBarge(car, allCars) {
        // Expand wave visual
        const waveGeo = new THREE.RingGeometry(0.5, 15.0, 32);
        const waveMat = new THREE.MeshBasicMaterial({
            color: 0xa855f7,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.85
        });
        const wave = new THREE.Mesh(waveGeo, waveMat);
        wave.rotation.x = -Math.PI / 2;
        wave.position.copy(car.mesh.position);
        wave.position.y += 0.5;
        this.scene.add(wave);

        this.particles.push({
            mesh: wave,
            type: 'barge_wave',
            scale: 0.5,
            lifetime: 0.5
        });

        // Blast nearby cars
        allCars.forEach(other => {
            if (other !== car && other.health > 0) {
                const dist = car.mesh.position.distanceTo(other.mesh.position);
                if (dist < 15.0) {
                    const blastDir = other.mesh.position.clone().sub(car.mesh.position).normalize();
                    blastDir.y = 0.35;
                    other.applyImpulse(blastDir.multiplyScalar(38));
                    other.takeDamage(25);
                }
            }
        });

        if (car.isPlayer) {
            window.soundEngine.playBarge();
            this.showHudFeed("🟣 BARGE: YON-ATROFDA TO'LQIN PORTLADI!", "barge");
        }
    }

    // 8. REPAIR: Restore full health
    triggerRepair(car) {
        car.health = car.maxHealth;
        this.createRepairSparks(car.mesh.position);
        if (car.isPlayer) {
            window.soundEngine.playPickup();
            this.showHudFeed("🔧 REPAIR: AVTOMOBIL TO'LIQ TIKLANDI (100%)", "repair");
        }
    }

    createRepairSparks(pos) {
        for (let i = 0; i < 20; i++) {
            const sparkGeo = new THREE.SphereGeometry(0.18, 6, 6);
            const sparkMat = new THREE.MeshBasicMaterial({ color: 0x00ff66 });
            const spark = new THREE.Mesh(sparkGeo, sparkMat);
            spark.position.copy(pos).add(new THREE.Vector3((Math.random() - 0.5) * 3, Math.random() * 2, (Math.random() - 0.5) * 3));
            this.scene.add(spark);

            this.particles.push({
                mesh: spark,
                vel: new THREE.Vector3((Math.random() - 0.5) * 6, Math.random() * 8 + 3, (Math.random() - 0.5) * 6),
                lifetime: 0.8
            });
        }
    }

    createExplosionSparks(pos, color = 0xff3300) {
        window.soundEngine.playExplosion();
        // Fireball flash
        const flashGeo = new THREE.SphereGeometry(3.8, 16, 16);
        const flashMat = new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.92 });
        const flash = new THREE.Mesh(flashGeo, flashMat);
        flash.position.copy(pos);
        this.scene.add(flash);

        this.particles.push({
            mesh: flash,
            type: 'flash',
            lifetime: 0.28
        });

        // Sparks
        for (let i = 0; i < 35; i++) {
            const pGeo = new THREE.SphereGeometry(0.22, 6, 6);
            const pMat = new THREE.MeshBasicMaterial({ color: color });
            const p = new THREE.Mesh(pGeo, pMat);
            p.position.copy(pos);
            this.scene.add(p);

            this.particles.push({
                mesh: p,
                vel: new THREE.Vector3(
                    (Math.random() - 0.5) * 28,
                    Math.random() * 22 + 6,
                    (Math.random() - 0.5) * 28
                ),
                lifetime: 0.95
            });
        }
    }

    showHudFeed(text, type) {
        const feedContainer = document.getElementById('hud-feed');
        if (!feedContainer) return;
        const el = document.createElement('div');
        el.className = `feed-item ${type}`;
        el.innerText = text;
        feedContainer.appendChild(el);
        setTimeout(() => el.remove(), 3000);
    }

    // Main Update Loop for Projectiles, Domes, Pickups, and FX
    update(delta, allCars) {
        // 1. Update Floating Pickups
        this.pickups.forEach(p => {
            if (p.active) {
                p.crystal.rotation.y += delta * 2.5;
                p.crystal.rotation.x += delta * 1.2;
                p.ring.rotation.z += delta * 3.0;

                allCars.forEach(car => {
                    if (car.health > 0 && car.mesh.position.distanceTo(p.pos) < 3.4) {
                        if (car.addPowerup(p.type)) {
                            p.active = false;
                            p.mesh.visible = false;
                            p.respawnTimer = 7.0;
                            if (car.isPlayer) {
                                window.soundEngine.playPickup();
                                this.showHudFeed(`⚡ ${p.type.name} OLINDI!`, p.type.id);
                            }
                        }
                    }
                });
            } else {
                p.respawnTimer -= delta;
                if (p.respawnTimer <= 0) {
                    p.active = true;
                    p.mesh.visible = true;
                }
            }
        });

        // 2. Update Projectiles (Shunt, Bolt)
        for (let i = this.projectiles.length - 1; i >= 0; i--) {
            const proj = this.projectiles[i];
            proj.lifetime -= delta;

            if (proj.lifetime <= 0) {
                this.scene.remove(proj.mesh);
                this.projectiles.splice(i, 1);
                continue;
            }

            // Homing navigation for Shunt
            if (proj.type === 'shunt') {
                if (proj.targetCar && proj.targetCar.health > 0) {
                    const targetPos = proj.targetCar.mesh.position.clone().add(new THREE.Vector3(0, 1.0, 0));
                    const dir = targetPos.sub(proj.pos).normalize();
                    proj.vel.lerp(dir.multiplyScalar(105), delta * 5.5);
                }
            }

            proj.pos.add(proj.vel.clone().multiplyScalar(delta));

            // Collision check
            let hit = false;
            for (let c = 0; c < allCars.length; c++) {
                const car = allCars[c];
                if (car !== proj.sourceCar && car.health > 0) {
                    if (proj.pos.distanceTo(car.mesh.position) < proj.radius + 1.8) {
                        hit = true;
                        if (car.hasShield) {
                            car.breakShield();
                            this.showHudFeed(`🛡️ ${car.name} SHIELD QALQONI BILAN QAYTARDI!`, 'shield');
                        } else {
                            const dmg = proj.type === 'shunt' ? 40 : 16;
                            car.takeDamage(dmg);
                            const push = proj.vel.clone().normalize().multiplyScalar(proj.type === 'shunt' ? 48 : 20);
                            push.y = 8;
                            car.applyImpulse(push);
                            if (proj.type === 'shunt') {
                                this.createExplosionSparks(proj.pos, 0xff0055);
                                if (proj.sourceCar && proj.sourceCar.isPlayer) {
                                    this.showHudFeed(`💥 SHUNT URILDI: ${car.name}! (-40 HP)`, 'shunt');
                                }
                            }
                        }
                        break;
                    }
                }
            }

            if (hit) {
                this.scene.remove(proj.mesh);
                this.projectiles.splice(i, 1);
            }
        }

        // 3. Update Mines
        for (let i = this.mines.length - 1; i >= 0; i--) {
            const mine = this.mines[i];
            mine.lifetime -= delta;
            if (mine.armedTimer > 0) mine.armedTimer -= delta;

            if (mine.lifetime <= 0) {
                this.scene.remove(mine.mesh);
                this.mines.splice(i, 1);
                continue;
            }

            mine.mesh.rotation.y += delta * 2.0;

            if (mine.armedTimer <= 0) {
                for (let c = 0; c < allCars.length; c++) {
                    const car = allCars[c];
                    if (car.health > 0 && mine.pos.distanceTo(car.mesh.position) < mine.radius + 1.6) {
                        this.createExplosionSparks(mine.pos, 0xff5500);
                        if (car.hasShield) {
                            car.breakShield();
                        } else {
                            car.takeDamage(35);
                            car.applyImpulse(new THREE.Vector3(0, 16, 0));
                        }
                        this.scene.remove(mine.mesh);
                        this.mines.splice(i, 1);
                        break;
                    }
                }
            }
        }

        // 4. Update Shock Domes
        for (let i = this.shockDomes.length - 1; i >= 0; i--) {
            const dome = this.shockDomes[i];
            dome.lifetime -= delta;
            dome.mesh.rotation.y += delta * 1.5;

            if (dome.lifetime <= 0) {
                this.scene.remove(dome.mesh);
                this.shockDomes.splice(i, 1);
                continue;
            }

            allCars.forEach(car => {
                if (car.health > 0 && dome.pos.distanceTo(car.mesh.position) < dome.radius) {
                    car.speed *= (1 - delta * 1.8);
                    car.takeDamage(delta * 16);
                }
            });
        }

        // 5. Update Particles & FX
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.lifetime -= delta;

            if (p.lifetime <= 0) {
                this.scene.remove(p.mesh);
                this.particles.splice(i, 1);
                continue;
            }

            if (p.type === 'barge_wave') {
                p.scale += delta * 28.0;
                p.mesh.scale.set(p.scale, p.scale, p.scale);
                p.mesh.material.opacity = Math.max(0, p.lifetime / 0.5);
            } else if (p.type === 'flash') {
                p.mesh.scale.multiplyScalar(1 + delta * 8);
                p.mesh.material.opacity = Math.max(0, p.lifetime / 0.28);
            } else if (p.vel) {
                p.mesh.position.add(p.vel.clone().multiplyScalar(delta));
                p.vel.y -= delta * 25.0;
            }
        }
    }
}

