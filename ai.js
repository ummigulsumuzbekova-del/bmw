/**
 * AI Opponent Racer Controller & Combat Behavior
 * BLUR: Cyber Overdrive
 */

class AIRacer {
    constructor(vehicle, track, powerupManager, personality = {}) {
        this.vehicle = vehicle;
        this.track = track;
        this.powerupManager = powerupManager;

        // Personality stats
        this.aggression = personality.aggression || 0.8;
        this.skill = personality.skill || 0.85;
        this.preferredOffset = (Math.random() - 0.5) * (this.track.roadWidth * 0.6);
        this.offsetSmooth = this.preferredOffset;

        this.reactionTimer = Math.random() * 2;
        this.stuckTimer = 0;
        this.lastPos = new THREE.Vector3();
    }

    update(delta, allCars) {
        if (this.vehicle.health <= 0) {
            this.vehicle.updatePhysics(delta, { throttle: 0, brake: 1, steer: 0, handbrake: false });
            return;
        }

        // 1. Current position along track spline
        const currentT = this.track.getNearestProgress(this.vehicle.mesh.position);
        this.vehicle.trackProgress = currentT;

        // Lookahead point for steering target (further ahead at higher speed)
        const lookaheadDist = 0.035 + (this.vehicle.speed / 300) * 0.035;
        const targetT = (currentT + lookaheadDist) % 1.0;

        const targetCenter = this.track.getPointAt(targetT);
        const tangent = this.track.getTangentAt(targetT);
        const normal = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();

        // Dynamically vary racing line around corners & when overtaking
        const targetPos = targetCenter.clone().add(normal.clone().multiplyScalar(this.offsetSmooth));

        // 2. Steer towards target point
        const localTarget = this.vehicle.mesh.worldToLocal(targetPos.clone());
        let steerInput = Math.atan2(localTarget.x, localTarget.z) * 1.8;
        steerInput = THREE.MathUtils.clamp(steerInput, -1.0, 1.0);

        // 3. Throttle & Braking logic
        let throttle = 1.0;
        let brake = 0;
        let handbrake = false;

        // Corner sharpness evaluation
        const upcomingT = (currentT + 0.06) % 1.0;
        const upTangent = this.track.getTangentAt(upcomingT);
        const curTangent = this.track.getTangentAt(currentT);
        const curveAngle = curTangent.angleTo(upTangent);

        if (curveAngle > 0.45 && this.vehicle.speed > 160) {
            // Need to brake or drift into sharp turn
            if (this.vehicle.speed > 190) {
                brake = 0.8;
                throttle = 0.2;
            }
            if (curveAngle > 0.65) {
                handbrake = true;
            }
        }

        // Collision avoidance with cars ahead
        allCars.forEach(other => {
            if (other !== this.vehicle && other.health > 0) {
                const dist = this.vehicle.mesh.position.distanceTo(other.mesh.position);
                if (dist < 12.0) {
                    const localOther = this.vehicle.mesh.worldToLocal(other.mesh.position.clone());
                    if (localOther.z > 0 && Math.abs(localOther.x) < 4.0) {
                        // Car in front: steer away or tap brakes
                        steerInput += (localOther.x > 0 ? -0.4 : 0.4);
                        if (dist < 6.0 && this.vehicle.speed > other.speed) {
                            throttle = 0.4;
                            brake = 0.3;
                        }
                    }
                }
            }
        });

        // 4. Update Vehicle Physics
        this.vehicle.updatePhysics(delta, {
            throttle: throttle,
            brake: brake,
            steer: steerInput,
            handbrake: handbrake
        });

        // 5. Intelligent Powerup Usage
        this.updateCombatAI(delta, allCars);

        // 6. Anti-stuck recovery
        const movedDist = this.vehicle.mesh.position.distanceTo(this.lastPos);
        if (movedDist < 0.5 && this.vehicle.speed < 10) {
            this.stuckTimer += delta;
            if (this.stuckTimer > 2.0) {
                // Reset onto track center facing tangent
                const pt = this.track.getPointAt(currentT);
                const tan = this.track.getTangentAt(currentT);
                this.vehicle.mesh.position.copy(pt).add(new THREE.Vector3(0, 0.5, 0));
                this.vehicle.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tan);
                this.vehicle.speed = 80;
                this.stuckTimer = 0;
            }
        } else {
            this.stuckTimer = 0;
        }
        this.lastPos.copy(this.vehicle.mesh.position);
    }

    updateCombatAI(delta, allCars) {
        this.reactionTimer -= delta;
        if (this.reactionTimer > 0) return;
        this.reactionTimer = 0.8 + Math.random() * 0.8; // Check tactical situation every ~1s

        for (let i = 0; i < 3; i++) {
            const p = this.vehicle.slots[i];
            if (!p) continue;

            let shouldUse = false;

            // Decision matrix based on power-up type
            if (p.id === 'repair' && this.vehicle.health < 45) {
                shouldUse = true;
            } else if (p.id === 'nitro' && this.vehicle.speed > 80) {
                shouldUse = true;
            } else if (p.id === 'shield' && !this.vehicle.hasShield) {
                shouldUse = (Math.random() < 0.6);
            } else if (p.id === 'shunt' || p.id === 'bolt') {
                // Check if any car is directly ahead
                const hasTargetAhead = allCars.some(other => {
                    if (other === this.vehicle || other.health <= 0) return false;
                    const localPos = this.vehicle.mesh.worldToLocal(other.mesh.position.clone());
                    return localPos.z > 5 && localPos.z < 60 && Math.abs(localPos.x) < 10;
                });
                if (hasTargetAhead) shouldUse = true;
            } else if (p.id === 'mine') {
                // Check if any car is tailgating behind
                const hasCarBehind = allCars.some(other => {
                    if (other === this.vehicle || other.health <= 0) return false;
                    const localPos = this.vehicle.mesh.worldToLocal(other.mesh.position.clone());
                    return localPos.z < -2 && localPos.z > -30 && Math.abs(localPos.x) < 8;
                });
                if (hasCarBehind) shouldUse = true;
            } else if (p.id === 'barge') {
                // Check if cars are within 12m
                const nearbyCount = allCars.filter(other =>
                    other !== this.vehicle && other.health > 0 &&
                    this.vehicle.mesh.position.distanceTo(other.mesh.position) < 14
                ).length;
                if (nearbyCount >= 1) shouldUse = true;
            } else if (p.id === 'shock') {
                shouldUse = (Math.random() < 0.5);
            }

            if (shouldUse) {
                const usedP = this.vehicle.useSlot(i);
                if (usedP) {
                    this.powerupManager.usePowerup(this.vehicle, usedP, allCars);
                }
                break;
            }
        }
    }
}

