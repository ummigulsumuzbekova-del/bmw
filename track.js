/**
 * BLUR: Mediterranean Coastal Grand Prix Track (Barcelona / Riviera inspired)
 * Sunny, colorful, vibrant coastal circuit with realistic road curbs, ocean,
 * palm trees, Spanish villas, luxury yachts, spectator grandstands & race gantries.
 */

class Track {
    constructor(scene) {
        this.scene = scene;
        this.roadWidth = 26.0;
        this.splinePoints = [];
        this.curve = null;
        this.checkpoints = [];
        this.trackLength = 0;

        this.initTrackSpline();
        this.buildRoadMesh();
        this.buildCurbsAndBarriers();
        this.buildOceanAndBeach();
        this.buildMediterraneanCity();
        this.buildPalmTrees();
        this.buildGrandstands();
        this.buildStartFinishGantry();
        this.buildTrackBillboards();
        this.buildYachts();
    }

    initTrackSpline() {
        // Dynamic coastal racing layout: Seaside straight -> Uphill chicane -> Coastal cliff hairpin -> Town square -> High-speed tunnel straight
        const rawPoints = [
            new THREE.Vector3(0, 0, 0),             // Start / Finish Line
            new THREE.Vector3(150, 0, 40),          // Seaside Straight
            new THREE.Vector3(300, 2, 90),          // Gentle bend towards Marina
            new THREE.Vector3(440, 5, 180),         // Marina Curve
            new THREE.Vector3(520, 8, 300),         // Hill Climb Entry
            new THREE.Vector3(480, 12, 440),        // Coastal View Turn
            new THREE.Vector3(360, 10, 520),        // Palm Boulevard
            new THREE.Vector3(200, 6, 480),         // Town Entrance Chicane
            new THREE.Vector3(80, 3, 390),          // Plaza S-Bend
            new THREE.Vector3(-40, 2, 440),         // Village Exit
            new THREE.Vector3(-180, 4, 480),        // Hairpin Entry
            new THREE.Vector3(-300, 6, 420),        // Mountain Hairpin Apex
            new THREE.Vector3(-360, 4, 300),        // Hairpin Exit
            new THREE.Vector3(-420, 2, 140),        // High-Speed Seaside Descent
            new THREE.Vector3(-380, 0, -40),        // Oceanfront Sweep
            new THREE.Vector3(-280, 0, -180),       // Tunnel Entry
            new THREE.Vector3(-140, 0, -220),       // Underpass Straight
            new THREE.Vector3(-40, 0, -140)         // Final Corner leading to Grid
        ];

        this.curve = new THREE.CatmullRomCurve3(rawPoints, true, 'centripetal', 0.5);
        this.splinePoints = this.curve.getPoints(240);
        this.trackLength = this.curve.getLength();
    }

    getPointAt(t) {
        return this.curve.getPointAt((t % 1.0 + 1.0) % 1.0);
    }

    getTangentAt(t) {
        return this.curve.getTangentAt((t % 1.0 + 1.0) % 1.0);
    }

    getNearestProgress(pos) {
        let closestT = 0;
        let minDistSq = Infinity;
        const steps = 160;
        for (let i = 0; i < steps; i++) {
            const t = i / steps;
            const pt = this.getPointAt(t);
            const distSq = (pos.x - pt.x) ** 2 + (pos.z - pt.z) ** 2;
            if (distSq < minDistSq) {
                minDistSq = distSq;
                closestT = t;
            }
        }
        return closestT;
    }

    buildRoadMesh() {
        const segments = 320;
        const halfW = this.roadWidth / 2;

        const positions = [];
        const uvs = [];
        const indices = [];

        // Realistic asphalt canvas texture
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 512;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#22252c';
        ctx.fillRect(0, 0, 512, 512);

        // Asphalt grain noise
        for (let i = 0; i < 40000; i++) {
            const val = Math.floor(Math.random() * 40 + 25);
            ctx.fillStyle = `rgb(${val},${val + 2},${val + 5})`;
            ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
        }

        // White border lines & center dashed lines
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(10, 0, 16, 512); // Left edge line
        ctx.fillRect(486, 0, 16, 512); // Right edge line
        // Center dashed yellow/white line
        ctx.fillStyle = '#ffcc00';
        for (let y = 0; y < 512; y += 64) {
            ctx.fillRect(250, y, 12, 36);
        }

        const roadTexture = new THREE.CanvasTexture(canvas);
        roadTexture.wrapS = THREE.RepeatWrapping;
        roadTexture.wrapT = THREE.RepeatWrapping;
        roadTexture.repeat.set(1, 60);

        for (let i = 0; i <= segments; i++) {
            const t = i / segments;
            const pt = this.getPointAt(t);
            const tangent = this.getTangentAt(t);
            const normal = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();

            const pLeft = pt.clone().add(normal.clone().multiplyScalar(-halfW));
            const pRight = pt.clone().add(normal.clone().multiplyScalar(halfW));

            positions.push(pLeft.x, pLeft.y + 0.05, pLeft.z);
            positions.push(pRight.x, pRight.y + 0.05, pRight.z);

            uvs.push(0, t * 60);
            uvs.push(1, t * 60);

            if (i < segments) {
                const base = i * 2;
                indices.push(base, base + 1, base + 2);
                indices.push(base + 1, base + 3, base + 2);
            }
        }

        const roadGeo = new THREE.BufferGeometry();
        roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
        roadGeo.setIndex(indices);
        roadGeo.computeVertexNormals();

        const roadMat = new THREE.MeshStandardMaterial({
            map: roadTexture,
            roughness: 0.7,
            metalness: 0.15,
            side: THREE.DoubleSide
        });

        const roadMesh = new THREE.Mesh(roadGeo, roadMat);
        roadMesh.receiveShadow = true;
        this.scene.add(roadMesh);

        // Ground Terrain (Lush Mediterranean coastal grass & cliffs)
        const groundGeo = new THREE.PlaneGeometry(2400, 2400, 32, 32);
        const groundMat = new THREE.MeshStandardMaterial({
            color: 0x4a7c3b, // Lush Mediterranean green
            roughness: 0.9,
            metalness: 0.05
        });
        const ground = new THREE.Mesh(groundGeo, groundMat);
        ground.rotation.x = -Math.PI / 2;
        ground.position.y = -0.5;
        ground.receiveShadow = true;
        this.scene.add(ground);
    }

    buildCurbsAndBarriers() {
        const segments = 240;
        const halfW = this.roadWidth / 2;

        // Alternating Red & White Curbs
        const curbWidth = 1.4;
        const curbMatRed = new THREE.MeshStandardMaterial({ color: 0xee1122, roughness: 0.4 });
        const curbMatWhite = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });

        for (let i = 0; i < segments; i++) {
            const t0 = i / segments;
            const t1 = (i + 1) / segments;
            const pt0 = this.getPointAt(t0);
            const pt1 = this.getPointAt(t1);

            const tan0 = this.getTangentAt(t0);
            const tan1 = this.getTangentAt(t1);
            const norm0 = new THREE.Vector3(-tan0.z, 0, tan0.x).normalize();
            const norm1 = new THREE.Vector3(-tan1.z, 0, tan1.x).normalize();

            const isRed = (Math.floor(i / 2) % 2 === 0);
            const curbMat = isRed ? curbMatRed : curbMatWhite;

            // Left Curb
            const leftCurbGeo = new THREE.BufferGeometry();
            const lp0 = pt0.clone().add(norm0.clone().multiplyScalar(-halfW));
            const lp1 = pt1.clone().add(norm1.clone().multiplyScalar(-halfW));
            const lp0_out = pt0.clone().add(norm0.clone().multiplyScalar(-halfW - curbWidth));
            const lp1_out = pt1.clone().add(norm1.clone().multiplyScalar(-halfW - curbWidth));

            const leftPos = [
                lp0.x, lp0.y + 0.12, lp0.z,
                lp1.x, lp1.y + 0.12, lp1.z,
                lp0_out.x, lp0_out.y + 0.06, lp0_out.z,
                lp1.x, lp1.y + 0.12, lp1.z,
                lp1_out.x, lp1_out.y + 0.06, lp1_out.z,
                lp0_out.x, lp0_out.y + 0.06, lp0_out.z
            ];
            leftCurbGeo.setAttribute('position', new THREE.Float32BufferAttribute(leftPos, 3));
            leftCurbGeo.computeVertexNormals();
            this.scene.add(new THREE.Mesh(leftCurbGeo, curbMat));

            // Right Curb
            const rightCurbGeo = new THREE.BufferGeometry();
            const rp0 = pt0.clone().add(norm0.clone().multiplyScalar(halfW));
            const rp1 = pt1.clone().add(norm1.clone().multiplyScalar(halfW));
            const rp0_out = pt0.clone().add(norm0.clone().multiplyScalar(halfW + curbWidth));
            const rp1_out = pt1.clone().add(norm1.clone().multiplyScalar(halfW + curbWidth));

            const rightPos = [
                rp0.x, rp0.y + 0.12, rp0.z,
                rp0_out.x, rp0_out.y + 0.06, rp0_out.z,
                rp1.x, rp1.y + 0.12, rp1.z,
                rp1.x, rp1.y + 0.12, rp1.z,
                rp0_out.x, rp0_out.y + 0.06, rp0_out.z,
                rp1_out.x, rp1_out.y + 0.06, rp1_out.z
            ];
            rightCurbGeo.setAttribute('position', new THREE.Float32BufferAttribute(rightPos, 3));
            rightCurbGeo.computeVertexNormals();
            this.scene.add(new THREE.Mesh(rightCurbGeo, curbMat));
        }

        // Armco Crash Barriers along edges
        const leftBarrierPts = [];
        const rightBarrierPts = [];
        for (let i = 0; i <= segments; i++) {
            const t = i / segments;
            const pt = this.getPointAt(t);
            const tan = this.getTangentAt(t);
            const norm = new THREE.Vector3(-tan.z, 0, tan.x).normalize();

            leftBarrierPts.push(pt.clone().add(norm.clone().multiplyScalar(-halfW - 2.2)).add(new THREE.Vector3(0, 0.9, 0)));
            rightBarrierPts.push(pt.clone().add(norm.clone().multiplyScalar(halfW + 2.2)).add(new THREE.Vector3(0, 0.9, 0)));
        }

        const leftCurve = new THREE.CatmullRomCurve3(leftBarrierPts, true);
        const rightCurve = new THREE.CatmullRomCurve3(rightBarrierPts, true);

        const barrierMat = new THREE.MeshStandardMaterial({
            color: 0x00f0ff,
            emissive: 0x0066aa,
            emissiveIntensity: 0.4,
            metalness: 0.9,
            roughness: 0.2
        });

        const barrierMatRight = new THREE.MeshStandardMaterial({
            color: 0xff0055,
            emissive: 0xaa0033,
            emissiveIntensity: 0.4,
            metalness: 0.9,
            roughness: 0.2
        });

        const lTube = new THREE.Mesh(new THREE.TubeGeometry(leftCurve, 200, 0.4, 8, true), barrierMat);
        const rTube = new THREE.Mesh(new THREE.TubeGeometry(rightCurve, 200, 0.4, 8, true), barrierMatRight);
        this.scene.add(lTube, rTube);
    }

    buildOceanAndBeach() {
        // Sparkling Mediterranean Azure Sea
        const seaGeo = new THREE.PlaneGeometry(3000, 2000, 64, 64);
        const seaMat = new THREE.MeshStandardMaterial({
            color: 0x0088cc,
            emissive: 0x003366,
            roughness: 0.15,
            metalness: 0.85,
            transparent: true,
            opacity: 0.92
        });
        const sea = new THREE.Mesh(seaGeo, seaMat);
        sea.rotation.x = -Math.PI / 2;
        sea.position.set(-600, -1.2, 0);
        this.scene.add(sea);

        // Golden Sand Beach
        const beachGeo = new THREE.PlaneGeometry(280, 1600);
        const beachMat = new THREE.MeshStandardMaterial({
            color: 0xe6ca7d,
            roughness: 0.95,
            metalness: 0.05
        });
        const beach = new THREE.Mesh(beachGeo, beachMat);
        beach.rotation.x = -Math.PI / 2;
        beach.position.set(-470, -0.9, 50);
        this.scene.add(beach);
    }

    buildMediterraneanCity() {
        // Spanish / Catalan colorful coastal buildings & luxury villas
        const wallColors = [0xf5deb3, 0xffe4c4, 0xf08080, 0xe0ffff, 0xffffff, 0xffd700, 0xff7f50];
        const roofMat = new THREE.MeshStandardMaterial({ color: 0xb22222, roughness: 0.6 }); // Terracotta tile roof
        const windowMat = new THREE.MeshPhysicalMaterial({ color: 0x112233, roughness: 0.1, transmission: 0.6 });

        for (let i = 0; i < 70; i++) {
            const group = new THREE.Group();
            const width = 18 + Math.random() * 25;
            const depth = 16 + Math.random() * 22;
            const floors = 2 + Math.floor(Math.random() * 6);
            const height = floors * 4.5;

            const wallColor = wallColors[i % wallColors.length];
            const wallMat = new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.8, metalness: 0.1 });

            // Main Villa Body
            const bodyGeo = new THREE.BoxGeometry(width, height, depth);
            const body = new THREE.Mesh(bodyGeo, wallMat);
            body.position.y = height / 2;
            body.castShadow = true;
            body.receiveShadow = true;
            group.add(body);

            // Terracotta Roof (Pyramidal or Gable)
            const roofGeo = new THREE.ConeGeometry(Math.max(width, depth) * 0.75, 4.5, 4);
            const roof = new THREE.Mesh(roofGeo, roofMat);
            roof.position.y = height + 2.2;
            roof.rotation.y = Math.PI / 4;
            roof.castShadow = true;
            group.add(roof);

            // Balconies & Windows
            for (let f = 1; f < floors; f++) {
                const balGeo = new THREE.BoxGeometry(width * 0.7, 0.9, 1.8);
                const bal = new THREE.Mesh(balGeo, wallMat);
                bal.position.set(0, f * 4.5, depth / 2 + 0.8);
                group.add(bal);

                const winGeo = new THREE.BoxGeometry(width * 0.6, 2.0, 0.2);
                const win = new THREE.Mesh(winGeo, windowMat);
                win.position.set(0, f * 4.5 + 1.2, depth / 2 + 0.1);
                group.add(win);
            }

            // Scatter on coastal hills & boulevard side (away from track center)
            const angle = (i / 70) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
            const radius = 240 + Math.random() * 320;
            const px = Math.cos(angle) * radius;
            const pz = Math.sin(angle) * radius;

            // Only place on inland side (px > -380)
            if (px > -420) {
                group.position.set(px, 0, pz);
                group.rotation.y = Math.random() * Math.PI * 2;
                this.scene.add(group);
            }
        }
    }

    buildPalmTrees() {
        const palmTrunkMat = new THREE.MeshStandardMaterial({ color: 0x6e4e37, roughness: 0.9 });
        const palmLeafMat = new THREE.MeshStandardMaterial({ color: 0x2e8b57, roughness: 0.5, side: THREE.DoubleSide });

        const createPalmTree = (pos, scale = 1.0) => {
            const tree = new THREE.Group();
            tree.position.copy(pos);
            tree.scale.set(scale, scale, scale);

            // Curved Trunk
            const trunkHeight = 10;
            const trunkGeo = new THREE.CylinderGeometry(0.35, 0.6, trunkHeight, 8);
            const trunk = new THREE.Mesh(trunkGeo, palmTrunkMat);
            trunk.position.y = trunkHeight / 2;
            trunk.rotation.z = (Math.random() - 0.5) * 0.15;
            trunk.castShadow = true;
            tree.add(trunk);

            // Palm Fronds (Lush leaves fan)
            for (let i = 0; i < 10; i++) {
                const leafAngle = (i / 10) * Math.PI * 2;
                const leafGeo = new THREE.PlaneGeometry(1.6, 5.5);
                const leaf = new THREE.Mesh(leafGeo, palmLeafMat);
                leaf.position.set(0, trunkHeight, 0);
                leaf.rotation.y = leafAngle;
                leaf.rotation.x = Math.PI / 3.5;
                leaf.position.x += Math.sin(leafAngle) * 1.5;
                leaf.position.z += Math.cos(leafAngle) * 1.5;
                leaf.position.y -= 0.6;
                leaf.castShadow = true;
                tree.add(leaf);
            }

            this.scene.add(tree);
        };

        // Place palms along boulevard and coastal sections
        for (let i = 0; i < 90; i++) {
            const t = i / 90;
            const pt = this.getPointAt(t);
            const tan = this.getTangentAt(t);
            const norm = new THREE.Vector3(-tan.z, 0, tan.x).normalize();

            // Right side palms
            const side = (i % 2 === 0 ? 1 : -1);
            const palmPos = pt.clone().add(norm.multiplyScalar(side * (this.roadWidth / 2 + 5.0 + Math.random() * 4)));
            palmPos.y = pt.y;
            createPalmTree(palmPos, 0.9 + Math.random() * 0.4);
        }
    }

    buildGrandstands() {
        // Main spectator grandstand near start line
        const standMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.3 });
        const seatMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.5 });
        const roofMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.2 });

        const startPt = this.getPointAt(0.02);
        const tan = this.getTangentAt(0.02);
        const norm = new THREE.Vector3(-tan.z, 0, tan.x).normalize();

        const grandstand = new THREE.Group();
        grandstand.position.copy(startPt).add(norm.multiplyScalar(this.roadWidth / 2 + 14));
        grandstand.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), norm.clone().negate());

        // Tiered seating steps
        for (let step = 0; step < 8; step++) {
            const stepGeo = new THREE.BoxGeometry(60, 1.2, 2.5);
            const stepMesh = new THREE.Mesh(stepGeo, seatMat);
            stepMesh.position.set(0, step * 1.2 + 0.6, step * 2.2);
            grandstand.add(stepMesh);
        }

        // Grandstand Canopy Roof
        const roofGeo = new THREE.BoxGeometry(64, 0.6, 22);
        const roof = new THREE.Mesh(roofGeo, roofMat);
        roof.position.set(0, 15, 8);
        roof.rotation.x = -0.15;
        grandstand.add(roof);

        // Support pillars
        [-28, 0, 28].forEach(x => {
            const pillarGeo = new THREE.CylinderGeometry(0.4, 0.4, 15, 8);
            const pillar = new THREE.Mesh(pillarGeo, standMat);
            pillar.position.set(x, 7.5, 16);
            grandstand.add(pillar);
        });

        this.scene.add(grandstand);
    }

    buildStartFinishGantry() {
        const pt = this.getPointAt(0);
        const tangent = this.getTangentAt(0);
        const normal = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();

        // 1. Checkerboard Starting Line
        const finishGeo = new THREE.PlaneGeometry(this.roadWidth, 4.5);
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 64;
        const ctx = canvas.getContext('2d');
        const rows = 4;
        const cols = 16;
        const cellW = 256 / cols;
        const cellH = 64 / rows;
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                ctx.fillStyle = (r + c) % 2 === 0 ? '#ffffff' : '#111111';
                ctx.fillRect(c * cellW, r * cellH, cellW, cellH);
            }
        }
        const finishTex = new THREE.CanvasTexture(canvas);
        const finishMat = new THREE.MeshBasicMaterial({ map: finishTex, side: THREE.DoubleSide });
        const finishMesh = new THREE.Mesh(finishGeo, finishMat);
        finishMesh.rotation.x = -Math.PI / 2;
        finishMesh.rotation.z = -Math.atan2(tangent.z, tangent.x);
        finishMesh.position.copy(pt);
        finishMesh.position.y = 0.08;
        this.scene.add(finishMesh);

        // 2. High-Tech Gantry Arch
        const gantry = new THREE.Group();
        gantry.position.copy(pt);
        gantry.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), normal);

        const archMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.9, roughness: 0.2 });

        const pL = new THREE.Mesh(new THREE.BoxGeometry(2.0, 14, 2.0), archMat);
        pL.position.set(-this.roadWidth / 2 - 2.5, 7, 0);
        const pR = new THREE.Mesh(new THREE.BoxGeometry(2.0, 14, 2.0), archMat);
        pR.position.set(this.roadWidth / 2 + 2.5, 7, 0);

        const truss = new THREE.Mesh(new THREE.BoxGeometry(this.roadWidth + 7, 3.2, 3.0), archMat);
        truss.position.set(0, 13.5, 0);

        // LED Neon Display Sign: "BLUR RACING LEAGUE // BARCELONA GP"
        const signCanvas = document.createElement('canvas');
        signCanvas.width = 512;
        signCanvas.height = 128;
        const sctx = signCanvas.getContext('2d');
        sctx.fillStyle = '#0a0f1d';
        sctx.fillRect(0, 0, 512, 128);
        sctx.fillStyle = '#00f0ff';
        sctx.font = 'bold 38px sans-serif';
        sctx.textAlign = 'center';
        sctx.fillText('⚡ BLUR COMBAT GP ⚡', 256, 52);
        sctx.fillStyle = '#ff0055';
        sctx.font = 'bold 26px sans-serif';
        sctx.fillText('BARCELONA COASTAL CIRCUIT', 256, 95);

        const signTex = new THREE.CanvasTexture(signCanvas);
        const signMat = new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide });
        const sign = new THREE.Mesh(new THREE.PlaneGeometry(this.roadWidth, 2.6), signMat);
        sign.position.set(0, 13.5, 1.6);

        // Spotlights on gantry
        const spot1 = new THREE.SpotLight(0x00f0ff, 3.0, 40, Math.PI / 4, 0.5);
        spot1.position.set(-8, 13, 1);
        const spot2 = new THREE.SpotLight(0xff0055, 3.0, 40, Math.PI / 4, 0.5);
        spot2.position.set(8, 13, 1);

        gantry.add(pL, pR, truss, sign, spot1, spot2);
        this.scene.add(gantry);
    }

    buildTrackBillboards() {
        const billboardAds = [
            { text: 'BMW ///M POWER', color: '#0066b1', sub: 'THE ULTIMATE DRIVING MACHINE' },
            { text: 'NITRO BOOST', color: '#00ff66', sub: 'HYPER ACCELERATION' },
            { text: 'BLUR OVERDRIVE', color: '#ff0055', sub: 'COMBAT RACING CHAMPIONSHIP' },
            { text: 'SHUNT MISSILE', color: '#ffcc00', sub: 'LOCK ON TARGET' }
        ];

        // Place 6 overhead sponsor gantries along the track
        const gantryT = [0.2, 0.38, 0.55, 0.72, 0.85];

        gantryT.forEach((t, idx) => {
            const pt = this.getPointAt(t);
            const tan = this.getTangentAt(t);
            const norm = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
            const ad = billboardAds[idx % billboardAds.length];

            const arch = new THREE.Group();
            arch.position.copy(pt);
            arch.position.y = pt.y;
            arch.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), norm);

            const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8 });
            const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 12, 8), frameMat);
            pL.position.set(-this.roadWidth / 2 - 2, 6, 0);
            const pR = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 12, 8), frameMat);
            pR.position.set(this.roadWidth / 2 + 2, 6, 0);

            const bar = new THREE.Mesh(new THREE.BoxGeometry(this.roadWidth + 5, 2.2, 0.8), frameMat);
            bar.position.set(0, 11, 0);

            // Canvas ad
            const canvas = document.createElement('canvas');
            canvas.width = 512;
            canvas.height = 128;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#111827';
            ctx.fillRect(0, 0, 512, 128);
            ctx.fillStyle = ad.color;
            ctx.font = 'bold 42px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(ad.text, 256, 56);
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 22px sans-serif';
            ctx.fillText(ad.sub, 256, 96);

            const adTex = new THREE.CanvasTexture(canvas);
            const adMesh = new THREE.Mesh(new THREE.PlaneGeometry(this.roadWidth - 2, 2.0), new THREE.MeshBasicMaterial({ map: adTex, side: THREE.DoubleSide }));
            adMesh.position.set(0, 11, 0.45);

            arch.add(pL, pR, bar, adMesh);
            this.scene.add(arch);
        });
    }

    buildYachts() {
        // Luxury speedboats & yachts floating in Mediterranean ocean
        const hullMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2, metalness: 0.8 });
        const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x1e3a8a, roughness: 0.1, transmission: 0.8 });

        const yachtPositions = [
            { x: -650, z: -100, rot: 0.4, scale: 1.5 },
            { x: -720, z: 120, rot: -0.8, scale: 2.2 },
            { x: -580, z: 350, rot: 1.2, scale: 1.2 },
            { x: -800, z: -250, rot: 0.1, scale: 2.8 }
        ];

        yachtPositions.forEach(yp => {
            const yacht = new THREE.Group();
            yacht.position.set(yp.x, -0.6, yp.z);
            yacht.rotation.y = yp.rot;
            yacht.scale.set(yp.scale, yp.scale, yp.scale);

            // Hull
            const hullGeo = new THREE.BoxGeometry(8, 3, 26);
            const hull = new THREE.Mesh(hullGeo, hullMat);
            hull.position.y = 1.5;
            yacht.add(hull);

            // Pointy bow
            const bowGeo = new THREE.ConeGeometry(4, 8, 4);
            const bow = new THREE.Mesh(bowGeo, hullMat);
            bow.rotation.x = Math.PI / 2;
            bow.position.set(0, 1.5, 16);
            yacht.add(bow);

            // Cabin Deck
            const cabinGeo = new THREE.BoxGeometry(6, 3, 14);
            const cabin = new THREE.Mesh(cabinGeo, glassMat);
            cabin.position.set(0, 4.0, -2);
            yacht.add(cabin);

            this.scene.add(yacht);
        });
    }
}

