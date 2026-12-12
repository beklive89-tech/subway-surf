/* ==========================================================================
   METRO RUNNER 3D - Complete 3D Endless Runner (Three.js + WebGL + Web Audio)
   ========================================================================== */

(() => {
    'use strict';

    // ----------------------------------------------------------------------
    // 1. WEB AUDIO SOUND SYNTHESIZER (No external audio files required)
    // ----------------------------------------------------------------------
    class SoundEngine {
        constructor() {
            this.ctx = null;
            this.enabled = true;
            this.stepTimer = 0;
        }

        init() {
            if (!this.ctx) {
                const AudioCtx = window.AudioContext || window.webkitAudioContext;
                if (AudioCtx) {
                    this.ctx = new AudioCtx();
                }
            }
            if (this.ctx && this.ctx.state === 'suspended') {
                this.ctx.resume();
            }
        }

        playTone(freq, type, duration, gainVal = 0.15, slideFreq = null) {
            if (!this.enabled) return;
            this.init();
            if (!this.ctx) return;

            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();

            osc.type = type;
            osc.frequency.setValueAtTime(freq, now);
            if (slideFreq) {
                osc.frequency.exponentialRampToValueAtTime(slideFreq, now + duration);
            }

            gain.gain.setValueAtTime(gainVal, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

            osc.connect(gain);
            gain.connect(this.ctx.destination);

            osc.start(now);
            osc.stop(now + duration);
        }

        playButton() {
            this.playTone(520, 'triangle', 0.09, 0.16, 780);
        }

        playSwipe() {
            this.playTone(260, 'sine', 0.11, 0.14, 480);
        }

        playJump() {
            this.playTone(240, 'sine', 0.24, 0.2, 680);
        }

        playSlide() {
            this.playTone(320, 'sawtooth', 0.22, 0.1, 110);
        }

        playCoin() {
            if (!this.enabled) return;
            this.init();
            if (!this.ctx) return;
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(987.77, now);       // B5
            osc.frequency.setValueAtTime(1318.51, now + 0.06); // E6
            gain.gain.setValueAtTime(0.16, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + 0.25);
        }

        playPowerup() {
            if (!this.enabled) return;
            this.init();
            if (!this.ctx) return;
            const notes = [440, 554.37, 659.25, 880];
            notes.forEach((n, idx) => {
                setTimeout(() => this.playTone(n, 'triangle', 0.16, 0.16), idx * 55);
            });
        }

        playStep() {
            this.playTone(115, 'triangle', 0.05, 0.06, 65);
        }

        playGameOver() {
            if (!this.enabled) return;
            this.init();
            if (!this.ctx) return;
            const notes = [380, 320, 260, 170];
            notes.forEach((n, idx) => {
                setTimeout(() => this.playTone(n, 'sawtooth', 0.22, 0.18, n * 0.8), idx * 120);
            });
        }
    }

    const sound = new SoundEngine();

    // ----------------------------------------------------------------------
    // 2. CHARACTERS CATALOG & LOCALSTORAGE SAVE SYSTEM
    // ----------------------------------------------------------------------
    const CHARACTERS = [
        {
            id: 'jake',
            name: 'Jasur (Street)',
            outfit: 'Qizil kurtka va ko‘k jinsi',
            price: 0,
            icon: '🧢',
            colors: { skin: 0xffcba4, jacket: 0xff3b30, pants: 0x1d4ed8, shoes: 0xffffff, cap: 0xff3b30 }
        },
        {
            id: 'cyber',
            name: 'Neon Ninja',
            outfit: 'Kiber-kostyum va neon niqob',
            price: 150,
            icon: '🥷',
            colors: { skin: 0xf1c27d, jacket: 0x111827, pants: 0x0f172a, shoes: 0x00f5d4, cap: 0x00f5d4 }
        },
        {
            id: 'gold',
            name: 'Oltin Qirol',
            outfit: 'VIP oltin kurtka va toj',
            price: 350,
            icon: '👑',
            colors: { skin: 0xe0ac69, jacket: 0xffd000, pants: 0x1e293b, shoes: 0xffd000, cap: 0xff9f1c }
        },
        {
            id: 'robo',
            name: 'Astro Bot',
            outfit: 'Kosmik skafandr va lazer botinka',
            price: 600,
            icon: '🤖',
            colors: { skin: 0x94a3b8, jacket: 0xf8fafc, pants: 0x38bdf8, shoes: 0xff006e, cap: 0x38bdf8 }
        },
        {
            id: 'blaze',
            name: 'Olov Sprinter',
            outfit: 'Olovli sport formasi',
            price: 900,
            icon: '🔥',
            colors: { skin: 0xd2996c, jacket: 0xf97316, pants: 0x7c2d12, shoes: 0xfacc15, cap: 0xfacc15 }
        },
        {
            id: 'emerald',
            name: 'Zumrad Hacker',
            outfit: 'Yashil xudi va krossovka',
            price: 1200,
            icon: '🎧',
            colors: { skin: 0xffdbac, jacket: 0x10b981, pants: 0x064e3b, shoes: 0x34d399, cap: 0x059669 }
        }
    ];

    const STORAGE_KEY = 'metro_runner_3d_save_v1';
    let saveData = {
        coins: 100, // Boshlang'ich sovg'a tangalar
        highScore: 0,
        unlockedChars: ['jake'],
        selectedChar: 'jake',
        soundEnabled: true,
        highQuality: true
    };

    function loadSaveData() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                saveData = { ...saveData, ...parsed };
            }
        } catch (e) {
            console.warn('LocalStorage o‘qishda xatolik:', e);
        }
        sound.enabled = saveData.soundEnabled;
    }

    function persistSaveData() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(saveData));
        } catch (e) {
            console.warn('LocalStorage saqlashda xatolik:', e);
        }
    }

    loadSaveData();

    // ----------------------------------------------------------------------
    // 3. THREE.JS SCENE, RENDERER, LIGHTS & CAMERA SETUP
    // ----------------------------------------------------------------------
    const container = document.getElementById('game-container');
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x5ec8f8);
    scene.fog = new THREE.FogExp2(0x7dd3fc, 0.0085);

    const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 220);
    camera.position.set(0, 6.2, 10.5);
    camera.lookAt(0, 2.2, -12);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = saveData.highQuality;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    // Lights
    const hemiLight = new THREE.HemisphereLight(0xffffff, 0x3b4d6b, 0.85);
    hemiLight.position.set(0, 50, 0);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xfff5e4, 1.05);
    dirLight.position.set(18, 36, 22);
    dirLight.castShadow = saveData.highQuality;
    dirLight.shadow.mapSize.width = 1024;
    dirLight.shadow.mapSize.height = 1024;
    dirLight.shadow.camera.near = 2;
    dirLight.shadow.camera.far = 110;
    const d = 26;
    dirLight.shadow.camera.left = -d;
    dirLight.shadow.camera.right = d;
    dirLight.shadow.camera.top = d;
    dirLight.shadow.camera.bottom = -d;
    scene.add(dirLight);

    // Sun & Clouds in Sky
    const sunGeo = new THREE.SphereGeometry(6, 16, 16);
    const sunMat = new THREE.MeshBasicMaterial({ color: 0xfff3b0 });
    const sunMesh = new THREE.Mesh(sunGeo, sunMat);
    sunMesh.position.set(-28, 38, -130);
    scene.add(sunMesh);

    const clouds = [];
    const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    for (let i = 0; i < 14; i++) {
        const cloudGroup = new THREE.Group();
        for (let j = 0; j < 3; j++) {
            const puff = new THREE.Mesh(new THREE.SphereGeometry(2.2 + Math.random() * 1.6, 10, 10), cloudMat);
            puff.position.set(j * 2.4 - 2.4, Math.random() * 0.8, Math.random() * 1.2);
            cloudGroup.add(puff);
        }
        cloudGroup.position.set((Math.random() - 0.5) * 110, 22 + Math.random() * 12, -20 - Math.random() * 140);
        scene.add(cloudGroup);
        clouds.push(cloudGroup);
    }

    // ----------------------------------------------------------------------
    // 4. SHARED GEOMETRIES & MATERIALS (Performance Optimization)
    // ----------------------------------------------------------------------
    const LANE_WIDTH = 3.2;
    const LANES = [-LANE_WIDTH, 0, LANE_WIDTH];

    const sharedMat = {
        ground: new THREE.MeshLambertMaterial({ color: 0x475569 }),
        grass: new THREE.MeshLambertMaterial({ color: 0x22c55e }),
        platform: new THREE.MeshLambertMaterial({ color: 0x94a3b8 }),
        platformEdge: new THREE.MeshLambertMaterial({ color: 0xfacc15 }),
        rail: new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.7, roughness: 0.3 }),
        sleeper: new THREE.MeshLambertMaterial({ color: 0x5c3a21 }),
        coin: new THREE.MeshStandardMaterial({ color: 0xffd000, metalness: 0.65, roughness: 0.2, emissive: 0x664400 }),
        crate: new THREE.MeshLambertMaterial({ color: 0xb45309 }),
        crateDark: new THREE.MeshLambertMaterial({ color: 0x78350f }),
        barrierRed: new THREE.MeshLambertMaterial({ color: 0xef4444 }),
        barrierWhite: new THREE.MeshLambertMaterial({ color: 0xf8fafc }),
        electricBox: new THREE.MeshLambertMaterial({ color: 0x0284c7 }),
        electricHazard: new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
        tunnelWall: new THREE.MeshLambertMaterial({ color: 0x334155 }),
        tunnelArch: new THREE.MeshLambertMaterial({ color: 0xf97316 }),
        windowGlass: new THREE.MeshBasicMaterial({ color: 0xbae6fd }),
        trainRoof: new THREE.MeshLambertMaterial({ color: 0xe2e8f0 }),
        trainFront: new THREE.MeshBasicMaterial({ color: 0x0f172a }),
        headlight: new THREE.MeshBasicMaterial({ color: 0xfef08a })
    };

    // ----------------------------------------------------------------------
    // 5. ENVIRONMENT TRACK CHUNKS (Tracks, Sleepers, Stations, Buildings, Bridges)
    // ----------------------------------------------------------------------
    const worldGroup = new THREE.Group();
    scene.add(worldGroup);

    const trackChunks = [];
    const CHUNK_LEN = 30;
    const NUM_CHUNKS = 8;

    const buildingColors = [0xff6b6b, 0x4ecdc4, 0xffe66d, 0x5c7cfa, 0xff922b, 0x94d82d, 0xcc5de8];
    const bannerColors = [0xff0055, 0x00bbf9, 0xfee440, 0x00f5d4, 0x9b5de5];

    function createTrackChunk(zPos, index) {
        const chunk = new THREE.Group();
        chunk.position.z = zPos;

        // Gravel track bed
        const bed = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.5, CHUNK_LEN), sharedMat.ground);
        bed.position.y = -0.25;
        bed.receiveShadow = true;
        chunk.add(bed);

        // Side Metro Platforms / Sidewalks
        [-8.2, 8.2].forEach((sideX) => {
            const plat = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.1, CHUNK_LEN), sharedMat.platform);
            plat.position.set(sideX, 0.3, 0);
            plat.receiveShadow = true;
            chunk.add(plat);

            // Yellow safety line
            const edge = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.12, CHUNK_LEN), sharedMat.platformEdge);
            edge.position.set(sideX > 0 ? sideX - 1.95 : sideX + 1.95, 0.3, 0);
            chunk.add(edge);
        });

        // 3 Railway Lanes (Rails + Wooden Sleepers)
        LANES.forEach((lx) => {
            [-0.65, 0.65].forEach((railOffset) => {
                const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, CHUNK_LEN), sharedMat.rail);
                rail.position.set(lx + railOffset, 0.09, 0);
                chunk.add(rail);
            });

            for (let sz = -CHUNK_LEN / 2 + 1; sz < CHUNK_LEN / 2; sz += 2.0) {
                const sleeper = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.1, 0.45), sharedMat.sleeper);
                sleeper.position.set(lx, 0.02, sz);
                chunk.add(sleeper);
            }
        });

        // Colorful City Buildings on both sides
        [-13.5, 13.5].forEach((bx, sideIdx) => {
            const bHeight = 12 + ((index * 7 + sideIdx * 5) % 14);
            const bColor = buildingColors[(index + sideIdx * 3) % buildingColors.length];
            const bMat = new THREE.MeshLambertMaterial({ color: bColor });
            const building = new THREE.Mesh(new THREE.BoxGeometry(6, bHeight, CHUNK_LEN - 2), bMat);
            building.position.set(bx, bHeight / 2, 0);
            chunk.add(building);

            // Windows
            for (let wy = 3; wy < bHeight - 2; wy += 3.2) {
                for (let wz = -9; wz <= 9; wz += 6) {
                    const win = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.5, 2.2), sharedMat.windowGlass);
                    win.position.set(bx > 0 ? bx - 3.02 : bx + 3.02, wy, wz);
                    chunk.add(win);
                }
            }

            // Advertising Billboards
            if (index % 2 === 0) {
                const adColor = bannerColors[(index + sideIdx) % bannerColors.length];
                const adBoard = new THREE.Mesh(
                    new THREE.BoxGeometry(0.3, 2.6, 7.5),
                    new THREE.MeshBasicMaterial({ color: adColor })
                );
                adBoard.position.set(bx > 0 ? bx - 3.15 : bx + 3.15, 4.5, 0);
                chunk.add(adBoard);

                const adStripe = new THREE.Mesh(
                    new THREE.BoxGeometry(0.34, 0.6, 6.5),
                    new THREE.MeshBasicMaterial({ color: 0xffffff })
                );
                adStripe.position.set(bx > 0 ? bx - 3.16 : bx + 3.16, 4.5, 0);
                chunk.add(adStripe);
            }
        });

        // Metro Station Canopy & Pillars every 3rd chunk
        if (index % 3 === 1) {
            [-7.5, 7.5].forEach((px) => {
                const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 5.2, 10), sharedMat.tunnelArch);
                pillar.position.set(px, 3.2, 0);
                chunk.add(pillar);
            });
            const roof = new THREE.Mesh(new THREE.BoxGeometry(17.5, 0.4, 12), sharedMat.tunnelWall);
            roof.position.set(0, 5.9, 0);
            chunk.add(roof);
        }

        // Overpass Bridge every 4th chunk
        if (index % 4 === 3) {
            const bridge = new THREE.Mesh(new THREE.BoxGeometry(22, 1.4, 4.5), sharedMat.tunnelWall);
            bridge.position.set(0, 7.2, 0);
            chunk.add(bridge);

            const bridgeTrim = new THREE.Mesh(new THREE.BoxGeometry(22.2, 0.35, 4.7), sharedMat.platformEdge);
            bridgeTrim.position.set(0, 6.6, 0);
            chunk.add(bridgeTrim);
        }

        worldGroup.add(chunk);
        return chunk;
    }

    for (let i = 0; i < NUM_CHUNKS; i++) {
        trackChunks.push(createTrackChunk(-i * CHUNK_LEN, i));
    }

    // ----------------------------------------------------------------------
    // 6. 3D PLAYER CHARACTER RIG & ANIMATIONS
    // ----------------------------------------------------------------------
    const player = {
        group: new THREE.Group(),
        bodyGroup: new THREE.Group(),
        head: null,
        torso: null,
        leftArm: null,
        rightArm: null,
        leftLeg: null,
        rightLeg: null,
        jetpackMesh: null,
        laneIndex: 1, // 0: Left, 1: Center, 2: Right
        targetX: 0,
        y: 0,
        vy: 0,
        isJumping: false,
        isSliding: false,
        slideTimer: 0,
        runCycle: 0,
        invincibleTimer: 0
    };

    function buildPlayerMesh(charId) {
        while (player.bodyGroup.children.length > 0) {
            player.bodyGroup.remove(player.bodyGroup.children[0]);
        }

        const cfg = CHARACTERS.find(c => c.id === charId) || CHARACTERS[0];
        const c = cfg.colors;

        const skinMat = new THREE.MeshLambertMaterial({ color: c.skin });
        const jacketMat = new THREE.MeshLambertMaterial({ color: c.jacket });
        const pantsMat = new THREE.MeshLambertMaterial({ color: c.pants });
        const shoeMat = new THREE.MeshLambertMaterial({ color: c.shoes });
        const capMat = new THREE.MeshLambertMaterial({ color: c.cap });

        // Torso
        const torso = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.15, 0.55), jacketMat);
        torso.position.y = 1.45;
        torso.castShadow = true;
        player.bodyGroup.add(torso);
        player.torso = torso;

        // Backpack
        const pack = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.75, 0.32), capMat);
        pack.position.set(0, 1.48, 0.38);
        player.bodyGroup.add(pack);

        // Jetpack visual (shown when Jetpack powerup active)
        const jpGroup = new THREE.Group();
        [-0.22, 0.22].forEach((jx) => {
            const tank = new THREE.Mesh(
                new THREE.CylinderGeometry(0.14, 0.14, 0.85, 10),
                new THREE.MeshStandardMaterial({ color: 0xff5e1a, metalness: 0.6, roughness: 0.3 })
            );
            tank.position.set(jx, 1.5, 0.45);
            jpGroup.add(tank);
        });
        jpGroup.visible = false;
        player.bodyGroup.add(jpGroup);
        player.jetpackMesh = jpGroup;

        // Head
        const headGroup = new THREE.Group();
        headGroup.position.set(0, 2.38, 0);
        const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.75, 0.75), skinMat);
        headMesh.castShadow = true;
        headGroup.add(headMesh);

        // Cap
        const capTop = new THREE.Mesh(new THREE.BoxGeometry(0.79, 0.28, 0.79), capMat);
        capTop.position.y = 0.32;
        headGroup.add(capTop);

        const capVisor = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.1, 0.42), capMat);
        capVisor.position.set(0, 0.22, -0.45);
        headGroup.add(capVisor);

        player.bodyGroup.add(headGroup);
        player.head = headGroup;

        // Limbs helper
        function makeLimb(w, h, d, mat, yOffset) {
            const pivot = new THREE.Group();
            const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
            mesh.position.y = yOffset;
            mesh.castShadow = true;
            pivot.add(mesh);
            return pivot;
        }

        player.leftArm = makeLimb(0.3, 0.95, 0.3, jacketMat, -0.38);
        player.leftArm.position.set(-0.66, 1.92, 0);
        player.bodyGroup.add(player.leftArm);

        player.rightArm = makeLimb(0.3, 0.95, 0.3, jacketMat, -0.38);
        player.rightArm.position.set(0.66, 1.92, 0);
        player.bodyGroup.add(player.rightArm);

        player.leftLeg = makeLimb(0.36, 0.95, 0.38, pantsMat, -0.42);
        player.leftLeg.position.set(-0.25, 0.92, 0);
        const leftShoe = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.24, 0.56), shoeMat);
        leftShoe.position.set(0, -0.84, -0.08);
        player.leftLeg.add(leftShoe);
        player.bodyGroup.add(player.leftLeg);

        player.rightLeg = makeLimb(0.36, 0.95, 0.38, pantsMat, -0.42);
        player.rightLeg.position.set(0.25, 0.92, 0);
        const rightShoe = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.24, 0.56), shoeMat);
        rightShoe.position.set(0, -0.84, -0.08);
        player.rightLeg.add(rightShoe);
        player.bodyGroup.add(player.rightLeg);
    }

    player.group.add(player.bodyGroup);
    scene.add(player.group);
    buildPlayerMesh(saveData.selectedChar);

    // Magnet Aura Ring around player
    const magnetRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.4, 0.08, 8, 24),
        new THREE.MeshBasicMaterial({ color: 0xff007f })
    );
    magnetRing.rotation.x = Math.PI / 2;
    magnetRing.position.y = 1.1;
    magnetRing.visible = false;
    player.group.add(magnetRing);

    // ----------------------------------------------------------------------
    // 7. OBSTACLES, COINS, POWERUPS & PARTICLES SYSTEM
    // ----------------------------------------------------------------------
    const activeObstacles = [];
    const activeCoins = [];
    const activePowerups = [];
    const particles = [];

    const trainBodyColors = [0x2563eb, 0xdc2626, 0x059669, 0xd97706, 0x7c3aed];

    function createTrain(laneIdx, zPos, moving) {
        const group = new THREE.Group();
        const length = 15;
        const height = 3.4;
        const width = 2.35;

        const color = trainBodyColors[Math.floor(Math.random() * trainBodyColors.length)];
        const bodyMat = new THREE.MeshLambertMaterial({ color });

        const body = new THREE.Mesh(new THREE.BoxGeometry(width, height, length), bodyMat);
        body.position.y = height / 2;
        body.castShadow = true;
        body.receiveShadow = true;
        group.add(body);

        // White stripe
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(width + 0.04, 0.45, length + 0.02), sharedMat.barrierWhite);
        stripe.position.y = 1.6;
        group.add(stripe);

        // Roof
        const roof = new THREE.Mesh(new THREE.BoxGeometry(width - 0.2, 0.25, length - 0.3), sharedMat.trainRoof);
        roof.position.y = height + 0.1;
        group.add(roof);

        // Front Windshield & Headlights
        const windshield = new THREE.Mesh(new THREE.BoxGeometry(width - 0.35, 1.05, 0.1), sharedMat.trainFront);
        windshield.position.set(0, 2.35, length / 2 + 0.02);
        group.add(windshield);

        [-0.7, 0.7].forEach((hx) => {
            const light = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), sharedMat.headlight);
            light.position.set(hx, 0.85, length / 2 + 0.04);
            group.add(light);
        });

        group.position.set(LANES[laneIdx], 0, zPos);
        scene.add(group);

        activeObstacles.push({
            type: 'train',
            mesh: group,
            lane: laneIdx,
            minY: 0,
            maxY: height,
            halfW: width * 0.45,
            halfD: length * 0.48,
            speedOffset: moving ? 14 : 0
        });
    }

    function createWoodCrate(laneIdx, zPos, stacked = false) {
        const group = new THREE.Group();
        const size = 1.75;

        const box1 = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), sharedMat.crate);
        box1.position.y = size / 2;
        box1.castShadow = true;
        group.add(box1);

        const frame1 = new THREE.Mesh(new THREE.BoxGeometry(size + 0.06, 0.22, size + 0.06), sharedMat.crateDark);
        frame1.position.y = size / 2;
        group.add(frame1);

        let totalH = size;
        if (stacked) {
            const box2 = new THREE.Mesh(new THREE.BoxGeometry(size * 0.92, size * 0.92, size * 0.92), sharedMat.crate);
            box2.position.y = size + (size * 0.92) / 2;
            box2.castShadow = true;
            group.add(box2);
            totalH += size * 0.92;
        }

        group.position.set(LANES[laneIdx], 0, zPos);
        scene.add(group);

        activeObstacles.push({
            type: 'crate',
            mesh: group,
            lane: laneIdx,
            minY: 0,
            maxY: totalH,
            halfW: size * 0.44,
            halfD: size * 0.44,
            speedOffset: 0
        });
    }

    function createFenceBarrier(laneIdx, zPos, highBarrier = false) {
        const group = new THREE.Group();

        // Two posts
        [-0.95, 0.95].forEach((px) => {
            const post = new THREE.Mesh(
                new THREE.BoxGeometry(0.18, highBarrier ? 2.8 : 1.25, 0.18),
                sharedMat.barrierWhite
            );
            post.position.set(px, highBarrier ? 1.4 : 0.625, 0);
            post.castShadow = true;
            group.add(post);
        });

        // Cross board
        const board = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.55, 0.16), sharedMat.barrierRed);
        const boardY = highBarrier ? 2.25 : 0.95;
        board.position.set(0, boardY, 0);
        board.castShadow = true;
        group.add(board);

        const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.2, 0.18), sharedMat.barrierWhite);
        stripe.position.set(0, boardY, 0);
        group.add(stripe);

        group.position.set(LANES[laneIdx], 0, zPos);
        scene.add(group);

        activeObstacles.push({
            type: highBarrier ? 'high_barrier' : 'low_barrier',
            mesh: group,
            lane: laneIdx,
            minY: highBarrier ? 1.55 : 0, // High barrier allows sliding underneath!
            maxY: highBarrier ? 2.8 : 1.22,
            halfW: 0.95,
            halfD: 0.25,
            speedOffset: 0
        });
    }

    function createElectricDevice(laneIdx, zPos) {
        const group = new THREE.Group();
        const box = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.5, 1.3), sharedMat.electricBox);
        box.position.y = 0.75;
        box.castShadow = true;
        group.add(box);

        // Top glowing hazard beacon
        const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 0.35, 10), sharedMat.electricHazard);
        beacon.position.y = 1.65;
        group.add(beacon);

        // Lightning stripe
        const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 1.34), sharedMat.electricHazard);
        bolt.position.y = 0.75;
        group.add(bolt);

        group.position.set(LANES[laneIdx], 0, zPos);
        scene.add(group);

        activeObstacles.push({
            type: 'electric',
            mesh: group,
            lane: laneIdx,
            minY: 0,
            maxY: 1.65,
            halfW: 0.75,
            halfD: 0.62,
            speedOffset: 0
        });
    }

    function createTunnelBarrier(laneIdx, zPos) {
        const group = new THREE.Group();

        // Side concrete walls
        [-1.05, 1.05].forEach((wx) => {
            const wall = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.6, 3.2), sharedMat.tunnelWall);
            wall.position.set(wx, 1.8, 0);
            wall.castShadow = true;
            group.add(wall);
        });

        // Top arch block (Player must slide underneath)
        const topBlock = new THREE.Mesh(new THREE.BoxGeometry(2.55, 2.05, 3.2), sharedMat.tunnelArch);
        topBlock.position.set(0, 2.58, 0);
        topBlock.castShadow = true;
        group.add(topBlock);

        group.position.set(LANES[laneIdx], 0, zPos);
        scene.add(group);

        activeObstacles.push({
            type: 'tunnel_barrier',
            mesh: group,
            lane: laneIdx,
            minY: 1.52, // Slide under!
            maxY: 3.6,
            halfW: 1.05,
            halfD: 1.45,
            speedOffset: 0
        });
    }

    const coinGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.16, 16);
    coinGeo.rotateX(Math.PI / 2);

    function spawnCoin(laneIdx, yPos, zPos) {
        const mesh = new THREE.Mesh(coinGeo, sharedMat.coin);
        mesh.position.set(LANES[laneIdx], yPos, zPos);
        scene.add(mesh);
        activeCoins.push({ mesh, lane: laneIdx, collected: false });
    }

    function spawnCoinLine(laneIdx, startZ, count, elevated = false) {
        for (let i = 0; i < count; i++) {
            const y = elevated ? 4.1 : 1.05;
            spawnCoin(laneIdx, y, startZ - i * 2.6);
        }
    }

    const POWERUP_TYPES = [
        { type: 'magnet', color: 0xff007f, label: '🧲 MAGNIT', duration: 10 },
        { type: 'jetpack', color: 0xff5e1a, label: '🚀 JETPACK', duration: 8 },
        { type: 'double', color: 0xfacc15, label: '✨ 2X COIN', duration: 12 },
        { type: 'sneakers', color: 0x00e676, label: '👟 KROSSOVKA', duration: 10 }
    ];

    function spawnPowerup(laneIdx, zPos) {
        const info = POWERUP_TYPES[Math.floor(Math.random() * POWERUP_TYPES.length)];
        const group = new THREE.Group();

        const core = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.65, 0),
            new THREE.MeshStandardMaterial({ color: info.color, emissive: info.color, emissiveIntensity: 0.45 })
        );
        group.add(core);

        const ring = new THREE.Mesh(
            new THREE.TorusGeometry(0.85, 0.06, 8, 20),
            new THREE.MeshBasicMaterial({ color: 0xffffff })
        );
        group.add(ring);

        group.position.set(LANES[laneIdx], 1.35, zPos);
        scene.add(group);

        activePowerups.push({
            mesh: group,
            info,
            lane: laneIdx
        });
    }

    function spawnParticles(pos, colorHex, count = 12) {
        if (!saveData.highQuality) return;
        const mat = new THREE.MeshBasicMaterial({ color: colorHex });
        const geo = new THREE.BoxGeometry(0.18, 0.18, 0.18);

        for (let i = 0; i < count; i++) {
            const mesh = new THREE.Mesh(geo, mat);
            mesh.position.copy(pos);
            scene.add(mesh);
            particles.push({
                mesh,
                vx: (Math.random() - 0.5) * 8,
                vy: Math.random() * 6 + 2,
                vz: (Math.random() - 0.5) * 8,
                life: 0.45
            });
        }
    }

    // ----------------------------------------------------------------------
    // 8. GAME STATE & PROCEDURAL WAVE SPAWNER
    // ----------------------------------------------------------------------
    const state = {
        mode: 'MENU', // MENU, PLAYING, PAUSED, GAMEOVER
        score: 0,
        sessionCoins: 0,
        distance: 0,
        speed: 24,
        baseSpeed: 24,
        maxSpeed: 54,
        nextSpawnZ: -45,
        powerups: {
            magnet: 0,
            jetpack: 0,
            double: 0,
            sneakers: 0
        }
    };

    function spawnWave() {
        const z = state.nextSpawnZ;
        // Always leave at least 1 safe lane!
        const safeLane = Math.floor(Math.random() * 3);

        for (let lane = 0; lane < 3; lane++) {
            if (lane === safeLane) {
                // Spawn coins or powerup in safe lane
                if (Math.random() < 0.14) {
                    spawnPowerup(lane, z - 4);
                } else if (Math.random() < 0.72) {
                    spawnCoinLine(lane, z, 5, false);
                }
                continue;
            }

            if (Math.random() < 0.78) {
                const roll = Math.random();
                if (roll < 0.34) {
                    const isMoving = Math.random() < 0.45;
                    createTrain(lane, z - 5, isMoving);
                    if (Math.random() < 0.5) {
                        spawnCoinLine(lane, z, 4, true); // Coins on train roof
                    }
                } else if (roll < 0.54) {
                    createWoodCrate(lane, z, Math.random() < 0.35);
                } else if (roll < 0.72) {
                    createFenceBarrier(lane, z, Math.random() < 0.45);
                } else if (roll < 0.87) {
                    createElectricDevice(lane, z);
                } else {
                    createTunnelBarrier(lane, z);
                }
            }
        }

        const gap = Math.max(22, 32 - (state.speed - state.baseSpeed) * 0.25);
        state.nextSpawnZ -= gap;
    }

    function clearWorldObjects() {
        activeObstacles.forEach(o => scene.remove(o.mesh));
        activeObstacles.length = 0;

        activeCoins.forEach(c => scene.remove(c.mesh));
        activeCoins.length = 0;

        activePowerups.forEach(p => scene.remove(p.mesh));
        activePowerups.length = 0;

        particles.forEach(pt => scene.remove(pt.mesh));
        particles.length = 0;
    }

    // ----------------------------------------------------------------------
    // 9. CONTROLS (Keyboard + Mobile Touch Swipe)
    // ----------------------------------------------------------------------
    function moveLeft() {
        if (state.mode !== 'PLAYING') return;
        if (player.laneIndex > 0) {
            player.laneIndex--;
            player.targetX = LANES[player.laneIndex];
            sound.playSwipe();
        }
    }

    function moveRight() {
        if (state.mode !== 'PLAYING') return;
        if (player.laneIndex < 2) {
            player.laneIndex++;
            player.targetX = LANES[player.laneIndex];
            sound.playSwipe();
        }
    }

    function jump() {
        if (state.mode !== 'PLAYING') return;
        if (state.powerups.jetpack > 0) return;

        if (!player.isJumping) {
            player.isJumping = true;
            player.isSliding = false;
            player.slideTimer = 0;
            const jumpForce = state.powerups.sneakers > 0 ? 22.5 : 16.8;
            player.vy = jumpForce;
            sound.playJump();
            spawnParticles(new THREE.Vector3(player.group.position.x, 0.2, 0), 0xffffff, 8);
        }
    }

    function slide() {
        if (state.mode !== 'PLAYING') return;
        if (state.powerups.jetpack > 0) return;

        if (player.isJumping) {
            // Fast drop slam
            player.vy = -28;
        }
        player.isSliding = true;
        player.slideTimer = 0.68;
        sound.playSlide();
    }

    window.addEventListener('keydown', (e) => {
        if (state.mode !== 'PLAYING') return;
        const code = e.code;
        if (code === 'ArrowLeft' || code === 'KeyA') {
            e.preventDefault();
            moveLeft();
        } else if (code === 'ArrowRight' || code === 'KeyD') {
            e.preventDefault();
            moveRight();
        } else if (code === 'ArrowUp' || code === 'KeyW' || code === 'Space') {
            e.preventDefault();
            jump();
        } else if (code === 'ArrowDown' || code === 'KeyS') {
            e.preventDefault();
            slide();
        } else if (code === 'Escape' || code === 'KeyP') {
            pauseGame();
        }
    });

    // Touch Swipe Support
    let touchStartX = 0;
    let touchStartY = 0;
    let touchMoved = false;

    window.addEventListener('touchstart', (e) => {
        if (e.touches.length > 0) {
            touchStartX = e.touches[0].clientX;
            touchStartY = e.touches[0].clientY;
            touchMoved = false;
        }
    }, { passive: true });

    window.addEventListener('touchmove', (e) => {
        if (state.mode !== 'PLAYING' || touchMoved || e.touches.length === 0) return;
        const dx = e.touches[0].clientX - touchStartX;
        const dy = e.touches[0].clientY - touchStartY;
        const threshold = 28;

        if (Math.abs(dx) > threshold || Math.abs(dy) > threshold) {
            touchMoved = true;
            if (Math.abs(dx) > Math.abs(dy)) {
                if (dx > 0) moveRight();
                else moveLeft();
            } else {
                if (dy < 0) jump();
                else slide();
            }
        }
    }, { passive: true });

    // ----------------------------------------------------------------------
    // 10. UI REFERENCES & FLOW HANDLERS
    // ----------------------------------------------------------------------
    const ui = {
        hud: document.getElementById('hud'),
        hudScore: document.getElementById('hud-score'),
        hudCoins: document.getElementById('hud-coins'),
        hudDist: document.getElementById('hud-dist'),
        multiplierBadge: document.getElementById('multiplier-badge'),
        activePowerups: document.getElementById('active-powerups'),

        mainMenu: document.getElementById('main-menu'),
        menuCoins: document.getElementById('menu-coins'),
        menuHighscore: document.getElementById('menu-highscore'),

        shopModal: document.getElementById('shop-modal'),
        shopCoins: document.getElementById('shop-coins'),
        charGrid: document.getElementById('character-grid'),

        settingsModal: document.getElementById('settings-modal'),
        toggleSoundBtn: document.getElementById('toggle-sound-btn'),
        toggleQualityBtn: document.getElementById('toggle-quality-btn'),

        pauseModal: document.getElementById('pause-modal'),
        gameoverModal: document.getElementById('gameover-modal'),
        newRecordBanner: document.getElementById('new-record-banner'),
        goScore: document.getElementById('go-score'),
        goHighscore: document.getElementById('go-highscore'),
        goCoins: document.getElementById('go-coins'),
        goDistance: document.getElementById('go-distance')
    };

    function refreshMenuStats() {
        ui.menuCoins.textContent = saveData.coins;
        ui.menuHighscore.textContent = Math.floor(saveData.highScore);
        ui.shopCoins.textContent = saveData.coins;
    }

    function renderCharacterGrid() {
        ui.charGrid.innerHTML = '';
        CHARACTERS.forEach((char) => {
            const isUnlocked = saveData.unlockedChars.includes(char.id);
            const isSelected = saveData.selectedChar === char.id;

            const card = document.createElement('div');
            card.className = `char-card ${isSelected ? 'selected' : ''}`;

            const hexColor = '#' + char.colors.jacket.toString(16).padStart(6, '0');
            card.innerHTML = `
                <div class="char-avatar" style="background:${hexColor}">${char.icon}</div>
                <div class="char-name">${char.name}</div>
                <div class="char-outfit">${char.outfit}</div>
            `;

            const btn = document.createElement('button');
            if (isSelected) {
                btn.className = 'char-action-btn equipped';
                btn.textContent = '✔ TANLANGAN';
            } else if (isUnlocked) {
                btn.className = 'char-action-btn select';
                btn.textContent = 'TANLASH';
                btn.onclick = () => {
                    sound.playButton();
                    saveData.selectedChar = char.id;
                    persistSaveData();
                    buildPlayerMesh(char.id);
                    renderCharacterGrid();
                };
            } else {
                btn.className = 'char-action-btn buy';
                btn.textContent = `● ${char.price}`;
                btn.disabled = saveData.coins < char.price;
                btn.onclick = () => {
                    if (saveData.coins >= char.price) {
                        sound.playPowerup();
                        saveData.coins -= char.price;
                        saveData.unlockedChars.push(char.id);
                        saveData.selectedChar = char.id;
                        persistSaveData();
                        buildPlayerMesh(char.id);
                        refreshMenuStats();
                        renderCharacterGrid();
                    }
                };
            }

            card.appendChild(btn);
            ui.charGrid.appendChild(card);
        });
    }

    function startGame() {
        sound.init();
        sound.playButton();

        clearWorldObjects();

        state.mode = 'PLAYING';
        state.score = 0;
        state.sessionCoins = 0;
        state.distance = 0;
        state.speed = state.baseSpeed;
        state.nextSpawnZ = -42;
        state.powerups = { magnet: 0, jetpack: 0, double: 0, sneakers: 0 };

        player.laneIndex = 1;
        player.targetX = 0;
        player.group.position.set(0, 0, 0);
        player.y = 0;
        player.vy = 0;
        player.isJumping = false;
        player.isSliding = false;
        player.slideTimer = 0;
        player.bodyGroup.scale.set(1, 1, 1);
        player.bodyGroup.rotation.set(0, 0, 0);
        player.jetpackMesh.visible = false;
        magnetRing.visible = false;

        // Pre-populate initial waves
        for (let i = 0; i < 6; i++) {
            spawnWave();
        }

        ui.mainMenu.classList.add('hidden');
        ui.gameoverModal.classList.add('hidden');
        ui.pauseModal.classList.add('hidden');
        ui.hud.classList.remove('hidden');
        updateHUD();
    }

    function pauseGame() {
        if (state.mode !== 'PLAYING') return;
        sound.playButton();
        state.mode = 'PAUSED';
        ui.pauseModal.classList.remove('hidden');
    }

    function resumeGame() {
        if (state.mode !== 'PAUSED') return;
        sound.playButton();
        state.mode = 'PLAYING';
        ui.pauseModal.classList.add('hidden');
        lastTime = performance.now();
    }

    function returnHome() {
        sound.playButton();
        clearWorldObjects();
        state.mode = 'MENU';

        player.group.position.set(0, 0, 0);
        player.bodyGroup.scale.set(1, 1, 1);
        player.bodyGroup.rotation.set(0, 0, 0);
        player.jetpackMesh.visible = false;
        magnetRing.visible = false;

        ui.hud.classList.add('hidden');
        ui.pauseModal.classList.add('hidden');
        ui.gameoverModal.classList.add('hidden');
        ui.mainMenu.classList.remove('hidden');
        refreshMenuStats();
    }

    function triggerGameOver() {
        if (state.mode === 'GAMEOVER') return;
        state.mode = 'GAMEOVER';
        sound.playGameOver();

        spawnParticles(player.group.position.clone().add(new THREE.Vector3(0, 1.5, 0)), 0xff3b30, 26);

        const finalScore = Math.floor(state.score);
        let isNewRecord = false;
        if (finalScore > saveData.highScore) {
            saveData.highScore = finalScore;
            isNewRecord = true;
        }
        saveData.coins += state.sessionCoins;
        persistSaveData();

        ui.hud.classList.add('hidden');
        ui.gameoverModal.classList.remove('hidden');
        ui.newRecordBanner.classList.toggle('hidden', !isNewRecord);

        ui.goScore.textContent = finalScore;
        ui.goHighscore.textContent = Math.floor(saveData.highScore);
        ui.goCoins.textContent = `+${state.sessionCoins}`;
        ui.goDistance.textContent = `${Math.floor(state.distance)} m`;
    }

    function updateHUD() {
        ui.hudScore.textContent = String(Math.floor(state.score)).padStart(6, '0');
        ui.hudCoins.textContent = state.sessionCoins;
        ui.hudDist.textContent = `${Math.floor(state.distance)} m`;

        ui.multiplierBadge.classList.toggle('hidden', state.powerups.double <= 0);

        let html = '';
        POWERUP_TYPES.forEach((p) => {
            const rem = state.powerups[p.type];
            if (rem > 0) {
                const pct = Math.max(0, Math.min(100, (rem / p.duration) * 100));
                const hex = '#' + p.color.toString(16).padStart(6, '0');
                html += `
                    <div class="powerup-bar-wrap">
                        <div class="powerup-bar-title">
                            <span>${p.label}</span>
                            <span>${rem.toFixed(1)}s</span>
                        </div>
                        <div class="powerup-track">
                            <div class="powerup-fill" style="width:${pct}%; background:${hex}"></div>
                        </div>
                    </div>
                `;
            }
        });
        ui.activePowerups.innerHTML = html;
    }

    // Button Event Listeners
    document.getElementById('play-btn').onclick = startGame;
    document.getElementById('restart-btn').onclick = startGame;
    document.getElementById('pause-restart-btn').onclick = startGame;

    document.getElementById('pause-btn').onclick = pauseGame;
    document.getElementById('resume-btn').onclick = resumeGame;
    document.getElementById('pause-home-btn').onclick = returnHome;
    document.getElementById('home-btn').onclick = returnHome;

    document.getElementById('char-btn').onclick = () => {
        sound.playButton();
        document.getElementById('modal-title').textContent = 'QAHRAMON TANLASH';
        renderCharacterGrid();
        ui.shopModal.classList.remove('hidden');
    };

    document.getElementById('shop-btn').onclick = () => {
        sound.playButton();
        document.getElementById('modal-title').textContent = 'DO‘KON VA KIYIMLAR';
        renderCharacterGrid();
        ui.shopModal.classList.remove('hidden');
    };

    document.getElementById('close-shop-btn').onclick = () => {
        sound.playButton();
        ui.shopModal.classList.add('hidden');
    };

    document.getElementById('settings-btn').onclick = () => {
        sound.playButton();
        ui.toggleSoundBtn.textContent = saveData.soundEnabled ? 'YOQILGAN' : 'O‘CHIRILGAN';
        ui.toggleSoundBtn.className = `toggle-btn ${saveData.soundEnabled ? 'on' : 'off'}`;
        ui.toggleQualityBtn.textContent = saveData.highQuality ? 'YUQORI' : 'PAST (TEZ)';
        ui.toggleQualityBtn.className = `toggle-btn ${saveData.highQuality ? 'on' : 'off'}`;
        ui.settingsModal.classList.remove('hidden');
    };

    document.getElementById('close-settings-btn').onclick = () => {
        sound.playButton();
        ui.settingsModal.classList.add('hidden');
    };

    ui.toggleSoundBtn.onclick = () => {
        saveData.soundEnabled = !saveData.soundEnabled;
        sound.enabled = saveData.soundEnabled;
        if (sound.enabled) sound.playButton();
        persistSaveData();
        ui.toggleSoundBtn.textContent = saveData.soundEnabled ? 'YOQILGAN' : 'O‘CHIRILGAN';
        ui.toggleSoundBtn.className = `toggle-btn ${saveData.soundEnabled ? 'on' : 'off'}`;
    };

    ui.toggleQualityBtn.onclick = () => {
        sound.playButton();
        saveData.highQuality = !saveData.highQuality;
        renderer.shadowMap.enabled = saveData.highQuality;
        dirLight.castShadow = saveData.highQuality;
        persistSaveData();
        ui.toggleQualityBtn.textContent = saveData.highQuality ? 'YUQORI' : 'PAST (TEZ)';
        ui.toggleQualityBtn.className = `toggle-btn ${saveData.highQuality ? 'on' : 'off'}`;
    };

    document.getElementById('reset-data-btn').onclick = () => {
        sound.playButton();
        localStorage.removeItem(STORAGE_KEY);
        saveData = {
            coins: 100,
            highScore: 0,
            unlockedChars: ['jake'],
            selectedChar: 'jake',
            soundEnabled: true,
            highQuality: true
        };
        sound.enabled = true;
        buildPlayerMesh('jake');
        refreshMenuStats();
        ui.settingsModal.classList.add('hidden');
    };

    refreshMenuStats();

    // ----------------------------------------------------------------------
    // 11. COLLISION DETECTION & MAIN ANIMATION LOOP
    // ----------------------------------------------------------------------
    function checkCollision(px, pyMin, pyMax, pz, obs) {
        const oz = obs.mesh.position.z;
        const ox = obs.mesh.position.x;

        const overlapX = Math.abs(px - ox) < (0.42 + obs.halfW);
        const overlapZ = Math.abs(pz - oz) < (0.42 + obs.halfD);
        const overlapY = pyMax > obs.minY && pyMin < obs.maxY;

        return overlapX && overlapZ && overlapY;
    }

    let lastTime = performance.now();

    function animate(now) {
        requestAnimationFrame(animate);

        const dt = Math.min((now - lastTime) / 1000, 0.05);
        lastTime = now;

        // Ambient clouds motion
        clouds.forEach((c) => {
            c.position.x += dt * 0.8;
            if (c.position.x > 65) c.position.x = -65;
        });

        // Menu Showcase Rotation
        if (state.mode === 'MENU') {
            player.bodyGroup.rotation.y = Math.sin(now * 0.0018) * 0.55;
            camera.position.lerp(new THREE.Vector3(0, 4.6, 8.2), dt * 4);
            camera.lookAt(0, 2.0, -8);
            renderer.render(scene, camera);
            return;
        }

        if (state.mode === 'PAUSED' || state.mode === 'GAMEOVER') {
            // Update remaining death particles
            for (let i = particles.length - 1; i >= 0; i--) {
                const pt = particles[i];
                pt.life -= dt;
                pt.vy -= 18 * dt;
                pt.mesh.position.x += pt.vx * dt;
                pt.mesh.position.y += pt.vy * dt;
                pt.mesh.position.z += pt.vz * dt;
                if (pt.life <= 0) {
                    scene.remove(pt.mesh);
                    particles.splice(i, 1);
                }
            }
            renderer.render(scene, camera);
            return;
        }

        // --- PLAYING STATE ---
        // Gradually increase speed
        state.speed = Math.min(state.maxSpeed, state.speed + dt * 0.35);
        const stepZ = state.speed * dt;

        state.distance += stepZ * 0.5;
        const scoreMult = state.powerups.double > 0 ? 2 : 1;
        state.score += stepZ * 1.4 * scoreMult;

        // Powerup timers
        Object.keys(state.powerups).forEach((key) => {
            if (state.powerups[key] > 0) {
                state.powerups[key] = Math.max(0, state.powerups[key] - dt);
            }
        });

        const hasJetpack = state.powerups.jetpack > 0;
        const hasMagnet = state.powerups.magnet > 0;
        player.jetpackMesh.visible = hasJetpack;
        magnetRing.visible = hasMagnet;
        if (hasMagnet) magnetRing.rotation.z += dt * 4;

        // Scroll Track Chunks seamlessly
        trackChunks.forEach((chunk) => {
            chunk.position.z += stepZ;
            if (chunk.position.z > CHUNK_LEN) {
                chunk.position.z -= NUM_CHUNKS * CHUNK_LEN;
            }
        });

        // Spawn upcoming waves
        state.nextSpawnZ += stepZ;
        while (state.nextSpawnZ > -180) {
            spawnWave();
        }

        // Player horizontal movement (smooth lane switching)
        player.group.position.x += (player.targetX - player.group.position.x) * Math.min(1, dt * 16);
        const leanAngle = (player.group.position.x - player.targetX) * 0.28;
        player.bodyGroup.rotation.z = leanAngle;
        player.bodyGroup.rotation.y = 0;

        // Player vertical movement (Jetpack vs Jump vs Ground)
        if (hasJetpack) {
            player.isJumping = false;
            player.isSliding = false;
            player.y += (6.2 - player.y) * Math.min(1, dt * 8);
            player.vy = 0;
            if (Math.random() < 0.5) {
                spawnParticles(new THREE.Vector3(player.group.position.x, player.y + 1.0, 0.5), 0xff5e1a, 1);
            }
        } else if (player.isJumping) {
            player.y += player.vy * dt;
            player.vy -= 42 * dt; // Gravity
            if (player.y <= 0) {
                player.y = 0;
                player.vy = 0;
                player.isJumping = false;
            }
        } else {
            player.y = 0;
        }
        player.group.position.y = player.y;

        // Slide timer & scale
        if (player.isSliding) {
            player.slideTimer -= dt;
            player.bodyGroup.scale.y += (0.48 - player.bodyGroup.scale.y) * Math.min(1, dt * 18);
            player.bodyGroup.rotation.x = -0.65;
            if (player.slideTimer <= 0) {
                player.isSliding = false;
            }
        } else {
            player.bodyGroup.scale.y += (1.0 - player.bodyGroup.scale.y) * Math.min(1, dt * 18);
            player.bodyGroup.rotation.x = hasJetpack ? -0.45 : 0.1;
        }

        // Character Running / Jumping Limb Animations
        if (!player.isJumping && !player.isSliding && !hasJetpack) {
            player.runCycle += dt * (state.speed * 0.62);
            const swing = Math.sin(player.runCycle) * 0.95;
            player.leftLeg.rotation.x = swing;
            player.rightLeg.rotation.x = -swing;
            player.leftArm.rotation.x = -swing * 0.85;
            player.rightArm.rotation.x = swing * 0.85;
            player.bodyGroup.position.y = Math.abs(Math.cos(player.runCycle)) * 0.14;

            sound.stepTimer += dt * (state.speed * 0.31);
            if (sound.stepTimer >= Math.PI) {
                sound.stepTimer = 0;
                sound.playStep();
            }
        } else if (player.isJumping) {
            player.leftLeg.rotation.x = 0.65;
            player.rightLeg.rotation.x = -0.45;
            player.leftArm.rotation.x = -2.2;
            player.rightArm.rotation.x = -2.2;
        } else if (hasJetpack) {
            player.leftLeg.rotation.x = 0.25;
            player.rightLeg.rotation.x = 0.25;
            player.leftArm.rotation.x = -2.6;
            player.rightArm.rotation.x = -2.6;
        }

        // Dynamic Camera Tracking
        const targetCamX = player.group.position.x * 0.55;
        const targetCamY = 5.8 + player.y * 0.55;
        camera.position.x += (targetCamX - camera.position.x) * Math.min(1, dt * 8);
        camera.position.y += (targetCamY - camera.position.y) * Math.min(1, dt * 8);
        camera.position.z = 10.2;
        camera.lookAt(player.group.position.x * 0.35, 2.0 + player.y * 0.4, -12);

        // Player Hitbox
        const px = player.group.position.x;
        const pyMin = player.y;
        const pyMax = player.y + (player.isSliding ? 1.15 : 2.55);

        // Update Obstacles & Check Collisions
        for (let i = activeObstacles.length - 1; i >= 0; i--) {
            const obs = activeObstacles[i];
            obs.mesh.position.z += (state.speed + obs.speedOffset) * dt;

            if (!hasJetpack && checkCollision(px, pyMin, pyMax, 0, obs)) {
                triggerGameOver();
                return;
            }

            if (obs.mesh.position.z > 22) {
                scene.remove(obs.mesh);
                activeObstacles.splice(i, 1);
            }
        }

        // Update Coins & Magnet Attraction
        for (let i = activeCoins.length - 1; i >= 0; i--) {
            const c = activeCoins[i];
            c.mesh.position.z += stepZ;
            c.mesh.rotation.y += dt * 4.2;

            if (hasMagnet && c.mesh.position.z > -28 && c.mesh.position.z < 5) {
                const targetPos = new THREE.Vector3(px, player.y + 1.3, 0);
                c.mesh.position.lerp(targetPos, Math.min(1, dt * 11));
            }

            const dx = Math.abs(c.mesh.position.x - px);
            const dy = Math.abs(c.mesh.position.y - (player.y + 1.2));
            const dz = Math.abs(c.mesh.position.z);

            if (dx < 1.15 && dy < 1.5 && dz < 1.15) {
                const gain = state.powerups.double > 0 ? 2 : 1;
                state.sessionCoins += gain;
                state.score += 25 * gain;
                sound.playCoin();
                spawnParticles(c.mesh.position, 0xffd000, 6);
                scene.remove(c.mesh);
                activeCoins.splice(i, 1);
                continue;
            }

            if (c.mesh.position.z > 15) {
                scene.remove(c.mesh);
                activeCoins.splice(i, 1);
            }
        }

        // Update Powerups
        for (let i = activePowerups.length - 1; i >= 0; i--) {
            const p = activePowerups[i];
            p.mesh.position.z += stepZ;
            p.mesh.rotation.y += dt * 3.0;
            p.mesh.position.y = 1.35 + Math.sin(now * 0.006) * 0.22;

            const dx = Math.abs(p.mesh.position.x - px);
            const dy = Math.abs(p.mesh.position.y - (player.y + 1.2));
            const dz = Math.abs(p.mesh.position.z);

            if (dx < 1.25 && dy < 1.6 && dz < 1.25) {
                state.powerups[p.info.type] = p.info.duration;
                sound.playPowerup();
                spawnParticles(p.mesh.position, p.info.color, 14);
                scene.remove(p.mesh);
                activePowerups.splice(i, 1);
                continue;
            }

            if (p.mesh.position.z > 15) {
                scene.remove(p.mesh);
                activePowerups.splice(i, 1);
            }
        }

        // Update Particles
        for (let i = particles.length - 1; i >= 0; i--) {
            const pt = particles[i];
            pt.life -= dt;
            pt.vy -= 16 * dt;
            pt.mesh.position.x += pt.vx * dt;
            pt.mesh.position.y += pt.vy * dt;
            pt.mesh.position.z += pt.vz * dt;
            if (pt.life <= 0) {
                scene.remove(pt.mesh);
                particles.splice(i, 1);
            }
        }

        updateHUD();
        renderer.render(scene, camera);
    }

    // Responsive Resize Handler
    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    });

    requestAnimationFrame(animate);
})();
