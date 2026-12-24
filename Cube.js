/**
 * Třída Cube reprezentuje jednu samostatnou 3D krychli.
 * Zapouzdřuje všechna její data (vlastnosti) i chování (metody).
 */

const PHOTO_SRC = './fotky/myfoto-square.jpg';
let sharedPhotoImg = null;
let sharedPhotoReady = false;

function ensurePhotoTexture() {
    if (sharedPhotoImg) return sharedPhotoImg;
    const img = new Image();
    img.onload = () => {
        sharedPhotoReady = img.naturalWidth > 0;
    };
    img.onerror = () => {
        sharedPhotoReady = false;
    };
    img.src = PHOTO_SRC;
    sharedPhotoImg = img;
    return img;
}

const CUBE_FACES = [
    [0, 1, 2, 3], // zadní (-Z)
    [4, 5, 6, 7], // přední (+Z)
    [0, 4, 7, 3], // levá (-X)
    [1, 5, 6, 2], // pravá (+X)
    [3, 2, 6, 7], // dolní (+Y)
    [0, 1, 5, 4]  // horní (-Y)
];

function drawTexturedTriangle(ctx, img, p0, uv0, p1, uv1, p2, uv2) {
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    if (!w || !h) return;

    const sx0 = uv0[0] * w, sy0 = uv0[1] * h;
    const sx1 = uv1[0] * w, sy1 = uv1[1] * h;
    const sx2 = uv2[0] * w, sy2 = uv2[1] * h;

    const ds1x = sx1 - sx0, ds1y = sy1 - sy0;
    const ds2x = sx2 - sx0, ds2y = sy2 - sy0;
    const det = ds1x * ds2y - ds1y * ds2x;
    if (Math.abs(det) < 1e-5) return;

    const dp1x = p1.x - p0.x, dp1y = p1.y - p0.y;
    const dp2x = p2.x - p0.x, dp2y = p2.y - p0.y;

    const invDet = 1 / det;
    const a = (dp1x * ds2y - dp2x * ds1y) * invDet;
    const b = (dp1y * ds2y - dp2y * ds1y) * invDet;
    const c = (dp2x * ds1x - dp1x * ds2x) * invDet;
    const d = (dp2y * ds1x - dp1y * ds2x) * invDet;
    const e = p0.x - a * sx0 - c * sy0;
    const f = p0.y - b * sx0 - d * sy0;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.closePath();
    ctx.clip();
    ctx.transform(a, b, c, d, e, f);
    ctx.drawImage(img, 0, 0);
    ctx.restore();
}

export class Cube {
    // Statická proměnná sdílená všemi instancemi – počítadlo pro unikátní jména
    static nextId = 1;

    // Společná barva pro všechny krychle (RGB hodnoty, průhlednost se mění zvlášť)
    static COLOR_RGB = '0, 255, 156';

    // Stejná paleta jako u hexa sněžení (RGB bez závorek)
    static HEX_SNOW_COLORS = [
        '0, 255, 136',
        '0, 210, 255',
        '120, 255, 180',
        '180, 240, 255'
    ];

    constructor(x, y, options = {}) {
        ensurePhotoTexture();

        this.id = Cube.nextId++;
        this.label = options.label ?? `Cube ${this.id}`;
        this.hasPhoto = Boolean(options.hasPhoto);

        // Krátké zjasnění po rozštěpení (v sekundách)
        this.highlightTimer = options.highlightTimer ?? 0;
        this.highlightDuration = 0.45;

        const palette = options.palette ?? Cube.HEX_SNOW_COLORS;
        this.colorRgb = options.color ?? palette[Math.floor(Math.random() * palette.length)];

        // Poloha na obrazovce
        this.x = x;
        this.y = y;

        // Rychlost a směr pohybu (náhodný směr, pokud není předán při štěpení)
        const angle = options.angle ?? Math.random() * Math.PI * 2;
        const speed = options.speed ?? (60 + Math.random() * 80); // px za sekundu
        this.vx = Math.cos(angle) * speed;
        this.vy = Math.sin(angle) * speed;

        // Počáteční velikost (větší krychle, cca 90 px -> cca 2,5 cm)
        this.baseSize = options.baseSize ?? 90;
        this.scale = options.scale ?? 1.0; // 1.0 = plná velikost, 0.0 = zanikla v hloubce

        // 3D úhly rotace (v radiánech)
        this.rx = Math.random() * Math.PI * 2;
        this.ry = Math.random() * Math.PI * 2;
        this.rz = Math.random() * Math.PI * 2;

        // Úhlové rychlosti rotace (náhodné pro každou osu)
        this.vrx = (Math.random() - 0.5) * 2.5;
        this.vry = (Math.random() - 0.5) * 2.5;
        this.vrz = (Math.random() - 0.5) * 1.5;

        // Parametry pro plynulou změnu průhlednosti (vlnění)
        this.opacityPhase = Math.random() * Math.PI * 2;
        this.opacitySpeed = 1.5 + Math.random() * 1.5;
        this.opacity = 0.8;

        // Životní stav
        this.isDead = false;

        // Základních 8 vrcholů krychle v 3D prostoru (od -1 do 1)
        this.vertices = [
            [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
            [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]
        ];

        // 12 hran spojujících indexy vrcholů
        this.edges = [
            [0, 1], [1, 2], [2, 3], [3, 0], // zadní stěna
            [4, 5], [5, 6], [6, 7], [7, 4], // přední stěna
            [0, 4], [1, 5], [2, 6], [3, 7]  // propojení stěn
        ];
    }

    /**
     * Aktuální vizuální poloměr krychle (užitečné pro odrazy i kliknutí)
     */
    get currentSize() {
        return this.baseSize * this.scale;
    }

    /**
     * Aktualizace stavu krychle v čase (dt = uplynulý čas od minulého snímku v sekundách)
     * shrinkRate = globální rychlost „padání do hloubky“
     */
    update(dt, canvasWidth, canvasHeight, shrinkRate) {
        // 1. Zmenšování (padání do hloubky)
        this.scale -= shrinkRate * dt;
        if (this.scale <= 0.06) {
            this.isDead = true;
            return;
        }

        // 2. Pohyb (čím je krychle dál/menší, tím pomaleji zdánlivě letí)
        const depthSpeedFactor = 0.35 + 0.65 * this.scale;
        this.x += this.vx * depthSpeedFactor * dt;
        this.y += this.vy * depthSpeedFactor * dt;

        // 3. Odrazy od okrajů obrazovky
        const margin = this.currentSize * 0.7;
        if (this.x - margin < 0) {
            this.x = margin;
            this.vx *= -1;
            this.nudgeRotation();
        } else if (this.x + margin > canvasWidth) {
            this.x = canvasWidth - margin;
            this.vx *= -1;
            this.nudgeRotation();
        }

        if (this.y - margin < 0) {
            this.y = margin;
            this.vy *= -1;
            this.nudgeRotation();
        } else if (this.y + margin > canvasHeight) {
            this.y = canvasHeight - margin;
            this.vy *= -1;
            this.nudgeRotation();
        }

        // 4. Rotace ve všech třech osách
        this.rx += this.vrx * dt;
        this.ry += this.vry * dt;
        this.rz += this.vrz * dt;

        // 5. Plynulá změna průhlednosti + krátké zjasnění po rozštěpení
        const depthFade = Math.max(0, Math.min(1, (this.scale - 0.12) / 0.88));
        let opacity = depthFade * 0.85;

        if (this.highlightTimer > 0) {
            this.highlightTimer = Math.max(0, this.highlightTimer - dt);
            const flash = this.highlightTimer / this.highlightDuration; // 1 -> 0
            opacity = Math.min(1, opacity + flash * 0.35);
        }

        this.opacity = opacity;
    }

    /**
     * Při nárazu do stěny lehce změní rychlosti rotace
     */
    nudgeRotation() {
        this.vrx += (Math.random() - 0.5) * 0.8;
        this.vry += (Math.random() - 0.5) * 0.8;
    }

    /**
     * Ověří, zda uživatel kliknul do prostoru této krychle
     */
    containsPoint(px, py) {
        const dx = px - this.x;
        const dy = py - this.y;
        const hitRadius = Math.max(20, this.currentSize * 0.85);
        return dx * dx + dy * dy <= hitRadius * hitRadius;
    }

    /**
     * Rozdělí krychli na dvě nové instance letící opačným směrem
     */
    split() {
        const baseAngle = Math.atan2(this.vy, this.vx);
        const spread = 0.6 + Math.random() * 0.4;
        const speed = Math.hypot(this.vx, this.vy) * (1.05 + Math.random() * 0.15);

        // Malé přiblížení po kliknutí (mírně zvětšený scale se stropem 1.25)
        const zoomScale = Math.min(1.25, Math.max(0.65, this.scale * 1.18));

        const childA = new Cube(this.x, this.y, {
            angle: baseAngle + spread,
            speed,
            scale: zoomScale,
            baseSize: this.baseSize,
            hasPhoto: this.hasPhoto
        });

        const childB = new Cube(this.x, this.y, {
            angle: baseAngle - spread,
            speed,
            scale: zoomScale,
            baseSize: this.baseSize,
            hasPhoto: this.hasPhoto
        });

        return [childA, childB];
    }

    /**
     * Vykreslí 3D drátovou krychli (případně s nasátou fototexturou) i její štítek
     */
    draw(ctx) {
        const size = this.currentSize * 0.5;
        const projected = [];

        // Otočení každého z 8 vrcholů v 3D prostoru
        for (const [vx, vy, vz] of this.vertices) {
            let x = vx, y = vy, z = vz;

            // Rotace kolem osy X
            let y1 = y * Math.cos(this.rx) - z * Math.sin(this.rx);
            let z1 = y * Math.sin(this.rx) + z * Math.cos(this.rx);
            y = y1; z = z1;

            // Rotace kolem osy Y
            let x1 = x * Math.cos(this.ry) + z * Math.sin(this.ry);
            z1 = -x * Math.sin(this.ry) + z * Math.cos(this.ry);
            x = x1; z = z1;

            // Rotace kolem osy Z
            x1 = x * Math.cos(this.rz) - y * Math.sin(this.rz);
            y1 = x * Math.sin(this.rz) + y * Math.cos(this.rz);
            x = x1; y = y1;

            // Jednoduchá perspektivní projekce na 2D plátno
            const perspective = 3.5 / (4.5 - z);
            projected.push({
                x: this.x + x * size * perspective,
                y: this.y + y * size * perspective,
                z
            });
        }

        // Nasátá fototextura na všech stěnách krychle (od nejzadnější po nejbližší)
if (this.hasPhoto && sharedPhotoReady && sharedPhotoImg) {
            const orderedFaces = CUBE_FACES
                .map((indices) => {
                    const pts = indices.map((i) => projected[i]);
                    const avgZ = (pts[0].z + pts[1].z + pts[2].z + pts[3].z) * 0.25;
                    return { pts, avgZ };
                })
                .sort((a, b) => a.avgZ - b.avgZ);

            const photoAlpha = Math.min(1, Math.max(0.15, this.opacity * 1.25));

            for (const { pts } of orderedFaces) {
                const [p0, p1, p2, p3] = pts;

                // 1. Tmavý podklad stěny, aby neprosvítaly spáry a pozadí
                ctx.save();
                ctx.globalAlpha = photoAlpha * 0.9;
                ctx.fillStyle = '#080c10';
                ctx.beginPath();
                ctx.moveTo(p0.x, p0.y);
                ctx.lineTo(p1.x, p1.y);
                ctx.lineTo(p2.x, p2.y);
                ctx.lineTo(p3.x, p3.y);
                ctx.closePath();
                ctx.fill();
                ctx.restore();

                // Fototextura přes podklad
                ctx.save();
                ctx.globalAlpha = photoAlpha;
                drawTexturedTriangle(ctx, sharedPhotoImg, p0, [0, 0], p1, [1, 0], p2, [1, 1]);
                drawTexturedTriangle(ctx, sharedPhotoImg, p0, [0, 0], p2, [1, 1], p3, [0, 1]);
                ctx.restore();
            }
        }

        // Seřazení hran podle hloubky z
        const sortedEdges = [...this.edges].sort((edgeA, edgeB) => {
            const zA = (projected[edgeA[0]].z + projected[edgeA[1]].z) / 2;
            const zB = (projected[edgeB[0]].z + projected[edgeB[1]].z) / 2;
            return zA - zB;
        });

        ctx.save();
        for (const [a, b] of sortedEdges) {
            const pA = projected[a];
            const pB = projected[b];
            const avgZ = (pA.z + pB.z) / 2;

            const depthFactor = Math.max(0, Math.min(1, (avgZ + 1.4) / 2.8));
            // 2. Jemnější hrany u krychle s fotkou, ať neřežou přes obličej
            const alpha = this.hasPhoto
                ? this.opacity * (0.08 + 0.17 * depthFactor)
                : this.opacity * (0.25 + 0.75 * depthFactor);
            const width = Math.max(0.7, this.scale * (0.8 + 1.5 * depthFactor));

            ctx.beginPath();
            ctx.lineWidth = width;
            ctx.strokeStyle = `rgba(${Cube.COLOR_RGB}, ${alpha.toFixed(3)})`;
            ctx.moveTo(pA.x, pA.y);
            ctx.lineTo(pB.x, pB.y);
            ctx.stroke();
        }
        ctx.restore();

        // Vykreslení transparentního nápisu (např. "Cube 4")
        const lines = String(this.label).split('\n');
        const fontSize = Math.max(9, 15 * this.scale);
        const baseY = this.y + this.currentSize * 0.65;

        const flashBoost = this.highlightTimer > 0
            ? (this.highlightTimer / this.highlightDuration) * 0.25
            : 0;
        const labelAlpha = Math.min(1, this.opacity * 0.9 + flashBoost);

        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';

        let currentY = baseY;
        lines.forEach((line, index) => {
            const isPrimary = index === 0;
            const currentFontSize = fontSize;
            const lineAlpha = isPrimary ? labelAlpha : labelAlpha * 0.72;

            ctx.font = `${currentFontSize}px monospace`;
            ctx.fillStyle = `rgba(${Cube.COLOR_RGB}, ${lineAlpha.toFixed(3)})`;
            ctx.fillText(line, this.x, currentY);

            currentY += currentFontSize + Math.max(2, currentFontSize * 0.2);
        });
    }
}