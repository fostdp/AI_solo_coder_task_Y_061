class GeometryNormalizer {
    constructor(baseHeight = 600) {
        this.CAVE_TOP_Y = 60;
        this.CAVE_BOTTOM_Y = baseHeight - 70;
        this.baseHeight = baseHeight;
    }

    cmToPx(cm) {
        return cm * 5;
    }

    normalizeY(pxY) {
        return pxY / this.baseHeight;
    }

    denormalizeY(normY) {
        return normY * this.baseHeight;
    }

    calculateNormalizedPositions(stalactiteLengthCm, stalagmiteHeightCm) {
        const stalactiteTipY = this.CAVE_TOP_Y + this.cmToPx(stalactiteLengthCm);
        const stalagmiteTipY = this.CAVE_BOTTOM_Y - this.cmToPx(stalagmiteHeightCm);
        
        return {
            stalactite_tip_y_norm: this.normalizeY(stalactiteTipY),
            stalagmite_tip_y_norm: this.normalizeY(stalagmiteTipY),
            gap_norm: this.normalizeY(stalagmiteTipY - stalactiteTipY),
            has_collision: stalactiteTipY >= stalagmiteTipY
        };
    }
}

class GeometrySnapshot {
    constructor(stalactiteLength, stalagmiteHeight, totalCalciumDeposited, simulationTime, timestamp = Date.now()) {
        this.stalactiteLength = stalactiteLength;
        this.stalagmiteHeight = stalagmiteHeight;
        this.totalCalciumDeposited = totalCalciumDeposited;
        this.simulationTime = simulationTime;
        this.timestamp = timestamp;
        Object.freeze(this);
    }

    static createInitial() {
        return new GeometrySnapshot(0, 0, 0, 0);
    }

    static fromState(state) {
        return new GeometrySnapshot(
            state.stalactiteLength,
            state.stalagmiteHeight,
            state.totalCalciumDeposited,
            state.simulationTime
        );
    }
}

class SnapshotManager {
    constructor(maxHistory = 100) {
        this.snapshots = [];
        this.currentSnapshotIndex = -1;
        this.maxHistory = maxHistory;
        this.onSnapshotChange = null;
    }

    get current() {
        return this.currentSnapshotIndex >= 0 ? this.snapshots[this.currentSnapshotIndex] : null;
    }

    addSnapshot(snapshot) {
        this.snapshots = this.snapshots.slice(0, this.currentSnapshotIndex + 1);
        this.snapshots.push(snapshot);
        
        if (this.snapshots.length > this.maxHistory) {
            this.snapshots = this.snapshots.slice(-this.maxHistory);
        } else {
            this.currentSnapshotIndex = this.snapshots.length - 1;
        }
        
        if (this.onSnapshotChange) {
            this.onSnapshotChange(this.current);
        }
    }

    reset() {
        this.snapshots = [];
        this.currentSnapshotIndex = -1;
        this.addSnapshot(GeometrySnapshot.createInitial());
    }

    getHistory() {
        return [...this.snapshots];
    }
}

class CaveRenderer {
    constructor(canvas, scaleFactor) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.scaleFactor = scaleFactor;
        this.currentSnapshot = null;
        this.drops = [];
        this.baseHeight = 600;
        this.normalizer = new GeometryNormalizer(this.baseHeight);
        this.onCollision = null;
    }

    updateSnapshot(snapshot) {
        this.currentSnapshot = Object.freeze({ ...snapshot });
    }

    cmToPx(cm) {
        return cm * 5 * this.scaleFactor;
    }

    addDropAnimation(startY, targetY, duration = 60) {
        const drop = {
            x: this.canvas.width / 2,
            startY: startY,
            targetY: targetY,
            progress: 0,
            duration: duration
        };
        this.drops = [...this.drops, drop];
        return drop;
    }

    render() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        this.drawCaveWalls();
        
        if (this.currentSnapshot) {
            this.drawStalactite(this.currentSnapshot.stalactiteLength);
            this.drawStalagmite(this.currentSnapshot.stalagmiteHeight);
            this.drawGapIndicator();
            
            if (this.currentSnapshot.has_collision) {
                this.drawCollisionEffect();
            }
        }
        
        this.animateAndDrawDrops();
    }

    animateAndDrawDrops() {
        const ctx = this.ctx;
        const activeDrops = [];

        for (const drop of this.drops) {
            drop.progress += 1 / drop.duration;
            
            if (drop.progress >= 1) {
                continue;
            }

            const currentY = drop.startY + (drop.targetY - drop.startY) * drop.progress;
            
            ctx.fillStyle = `rgba(100, 180, 255, ${0.8 * (1 - drop.progress * 0.3)})`;
            ctx.beginPath();
            ctx.ellipse(drop.x, currentY, 4 * this.scaleFactor, 6 * this.scaleFactor, 0, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
            ctx.beginPath();
            ctx.ellipse(drop.x - 1 * this.scaleFactor, currentY - 2 * this.scaleFactor, 
                       1.5 * this.scaleFactor, 2 * this.scaleFactor, 0, 0, Math.PI * 2);
            ctx.fill();

            activeDrops.push(drop);
        }

        this.drops = activeDrops;
    }

    drawCaveWalls() {
        const ctx = this.ctx;
        const width = this.canvas.width;
        const height = this.canvas.height;
        const s = this.scaleFactor;

        ctx.fillStyle = '#3d3d6b';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(width, 0);
        ctx.lineTo(width, 80 * s);
        ctx.quadraticCurveTo(width * 0.7, 40 * s, width * 0.5, 60 * s);
        ctx.quadraticCurveTo(width * 0.3, 80 * s, 0, 50 * s);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#4a4a7a';
        ctx.beginPath();
        ctx.moveTo(0, height);
        ctx.lineTo(width, height);
        ctx.lineTo(width, height - 60 * s);
        ctx.quadraticCurveTo(width * 0.7, height - 30 * s, width * 0.5, height - 50 * s);
        ctx.quadraticCurveTo(width * 0.3, height - 70 * s, 0, height - 40 * s);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#5a5a8a';
        for (let i = 0; i < 15; i++) {
            const x = Math.random() * width;
            const y = (20 + Math.random() * 40) * s;
            const size = (5 + Math.random() * 15) * s;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x - size * 0.3, y + size);
            ctx.lineTo(x + size * 0.3, y + size);
            ctx.closePath();
            ctx.fill();
        }
    }

    drawStalactite(length) {
        const ctx = this.ctx;
        const centerX = this.canvas.width / 2;
        const startY = 60 * this.scaleFactor;
        const pixelLength = this.cmToPx(length);
        const s = this.scaleFactor;

        const gradient = ctx.createLinearGradient(centerX - 20 * s, startY, centerX + 20 * s, startY + pixelLength);
        gradient.addColorStop(0, '#d4c4a8');
        gradient.addColorStop(0.5, '#c9b896');
        gradient.addColorStop(1, '#b8a67d');

        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.moveTo(centerX - 25 * s, startY);
        ctx.quadraticCurveTo(centerX - 15 * s, startY + pixelLength * 0.3, centerX - 8 * s, startY + pixelLength * 0.6);
        ctx.lineTo(centerX - 3 * s, startY + pixelLength);
        ctx.lineTo(centerX + 3 * s, startY + pixelLength);
        ctx.quadraticCurveTo(centerX + 8 * s, startY + pixelLength * 0.6, centerX + 15 * s, startY + pixelLength * 0.3);
        ctx.lineTo(centerX + 25 * s, startY);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
        ctx.lineWidth = 2 * s;
        ctx.beginPath();
        ctx.moveTo(centerX - 15 * s, startY + 10 * s);
        ctx.quadraticCurveTo(centerX - 8 * s, startY + pixelLength * 0.4, centerX - 5 * s, startY + pixelLength * 0.7);
        ctx.stroke();
    }

    drawStalagmite(height) {
        const ctx = this.ctx;
        const centerX = this.canvas.width / 2;
        const startY = this.canvas.height - 70 * this.scaleFactor;
        const pixelHeight = this.cmToPx(height);
        const s = this.scaleFactor;

        const gradient = ctx.createLinearGradient(centerX - 20 * s, startY, centerX + 20 * s, startY - pixelHeight);
        gradient.addColorStop(0, '#c9b896');
        gradient.addColorStop(0.5, '#b8a67d');
        gradient.addColorStop(1, '#a6956c');

        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.moveTo(centerX - 30 * s, startY);
        ctx.quadraticCurveTo(centerX - 20 * s, startY - pixelHeight * 0.4, centerX - 10 * s, startY - pixelHeight * 0.7);
        ctx.lineTo(centerX - 5 * s, startY - pixelHeight);
        ctx.lineTo(centerX + 5 * s, startY - pixelHeight);
        ctx.quadraticCurveTo(centerX + 10 * s, startY - pixelHeight * 0.7, centerX + 20 * s, startY - pixelHeight * 0.4);
        ctx.lineTo(centerX + 30 * s, startY);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
        ctx.lineWidth = 2 * s;
        ctx.beginPath();
        ctx.moveTo(centerX - 18 * s, startY - 20 * s);
        ctx.quadraticCurveTo(centerX - 12 * s, startY - pixelHeight * 0.5, centerX - 7 * s, startY - pixelHeight * 0.8);
        ctx.stroke();
    }

    drawGapIndicator() {
        if (!this.currentSnapshot) return;
        
        const ctx = this.ctx;
        const centerX = this.canvas.width / 2;
        const startY = 60 * this.scaleFactor;
        const stalactiteTipY = startY + this.cmToPx(this.currentSnapshot.stalactiteLength);
        const stalagmiteTipY = this.canvas.height - 70 * this.scaleFactor - this.cmToPx(this.currentSnapshot.stalagmiteHeight);
        const gap = stalagmiteTipY - stalactiteTipY;
        const s = this.scaleFactor;

        if (gap > 0) {
            ctx.strokeStyle = 'rgba(100, 200, 100, 0.6)';
            ctx.lineWidth = 2 * s;
            ctx.setLineDash([5 * s, 5 * s]);
            ctx.beginPath();
            ctx.moveTo(centerX - 40 * s, stalactiteTipY + 10 * s);
            ctx.lineTo(centerX - 40 * s, stalagmiteTipY - 10 * s);
            ctx.stroke();
            ctx.setLineDash([]);

            ctx.fillStyle = 'rgba(100, 200, 100, 0.9)';
            ctx.font = `${12 * s}px Arial`;
            ctx.textAlign = 'center';
            const gapCm = (gap / 5 / s).toFixed(2);
            ctx.fillText(`${gapCm} cm`, centerX - 55 * s, (stalactiteTipY + stalagmiteTipY) / 2);
        }
    }

    drawCollisionEffect() {
        const ctx = this.ctx;
        const centerX = this.canvas.width / 2;
        const startY = 60 * this.scaleFactor;
        const stalactiteTipY = startY + this.cmToPx(this.currentSnapshot.stalactiteLength);
        const s = this.scaleFactor;

        const gradient = ctx.createRadialGradient(centerX, stalactiteTipY, 0, centerX, stalactiteTipY, 30 * s);
        gradient.addColorStop(0, 'rgba(255, 200, 100, 0.8)');
        gradient.addColorStop(0.5, 'rgba(255, 150, 50, 0.5)');
        gradient.addColorStop(1, 'rgba(255, 100, 0, 0)');

        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(centerX, stalactiteTipY, 30 * s, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ff6b35';
        ctx.font = `bold ${14 * s}px Arial`;
        ctx.textAlign = 'center';
        ctx.fillText('⚡ 石柱对接完成!', centerX, stalactiteTipY - 40 * s);
    }

    reset() {
        this.drops = [];
    }
}

class DropEventProcessor {
    constructor(renderer) {
        this.renderer = renderer;
        this.pendingDrops = [];
        this.isProcessing = false;
    }

    queueDropEvents(dropEvents, currentState) {
        this.pendingDrops.push(...dropEvents.map((event, index) => ({
            ...event,
            startLength: currentState.stalactiteLength,
            startHeight: currentState.stalagmiteHeight
        })));
        this.processNext();
    }

    processNext() {
        if (this.isProcessing || this.pendingDrops.length === 0) return;
        
        this.isProcessing = true;
        const drop = this.pendingDrops.shift();
        
        const startY = 60 * this.renderer.scaleFactor + 
                      this.renderer.cmToPx(drop.startLength);
        const targetY = this.renderer.canvas.height - 70 * this.renderer.scaleFactor - 
                       this.renderer.cmToPx(drop.startHeight);
        
        this.renderer.addDropAnimation(startY, targetY, 45);
        
        setTimeout(() => {
            this.isProcessing = false;
            this.processNext();
        }, 100);
    }

    clear() {
        this.pendingDrops = [];
        this.isProcessing = false;
    }
}

class CaveSimulation {
    constructor() {
        this.canvas = document.getElementById('caveCanvas');
        this.baseHeight = 600;
        this.scaleFactor = this.canvas.height / this.baseHeight;

        this.snapshotManager = new SnapshotManager(100);
        this.renderer = new CaveRenderer(this.canvas, this.scaleFactor);
        this.dropProcessor = new DropEventProcessor(this.renderer);
        this.normalizer = new GeometryNormalizer(this.baseHeight);

        this.environment = Object.freeze({
            waterDripRate: 50,
            co2Concentration: 0.04,
            temperature: 15
        });

        this.isSimulating = false;
        this.simulationInterval = null;
        this.dropCount = 0;
        this.currentEnvironmentId = 1;
        this.collisionCount = 0;
        this.animationFrameId = null;

        this.init();
    }

    init() {
        this.snapshotManager.reset();
        this.renderer.updateSnapshot(this.snapshotManager.current);
        this.setupEventListeners();
        this.loadEnvironment();
        this.loadSnapshots();
        this.loadCollisions();
        this.updateDepositionRate();
        this.startRenderLoop();
    }

    setupEventListeners() {
        const waterDrip = document.getElementById('waterDrip');
        const co2Concentration = document.getElementById('co2Concentration');
        const temperature = document.getElementById('temperature');

        waterDrip.addEventListener('input', (e) => {
            this.updateEnvironment({ waterDripRate: parseFloat(e.target.value) });
            document.getElementById('dripValue').textContent = `${e.target.value} 滴/分钟`;
            this.updateDepositionRate();
        });

        co2Concentration.addEventListener('input', (e) => {
            this.updateEnvironment({ co2Concentration: parseFloat(e.target.value) });
            document.getElementById('co2Value').textContent = `${e.target.value} %`;
            this.updateDepositionRate();
        });

        temperature.addEventListener('input', (e) => {
            this.updateEnvironment({ temperature: parseFloat(e.target.value) });
            document.getElementById('tempValue').textContent = `${e.target.value} °C`;
            this.updateDepositionRate();
        });

        document.getElementById('startBtn').addEventListener('click', () => this.startSimulation());
        document.getElementById('stopBtn').addEventListener('click', () => this.stopSimulation());
        document.getElementById('snapshotBtn').addEventListener('click', () => this.saveSnapshot());
        document.getElementById('resetBtn').addEventListener('click', () => this.resetSimulation());
    }

    updateEnvironment(updates) {
        this.environment = Object.freeze({ ...this.environment, ...updates });
        this.saveEnvironment();
    }

    checkCollision(snapshot = this.snapshotManager.current) {
        if (!snapshot) return false;
        const geo = this.normalizer.calculateNormalizedPositions(
            snapshot.stalactiteLength,
            snapshot.stalagmiteHeight
        );
        return geo.has_collision;
    }

    async loadEnvironment() {
        try {
            const response = await fetch('/api/environment');
            const data = await response.json();
            if (data) {
                this.updateEnvironment({
                    waterDripRate: data.water_drip_rate,
                    co2Concentration: data.co2_concentration,
                    temperature: data.temperature
                });
                this.currentEnvironmentId = data.id;

                document.getElementById('waterDrip').value = data.water_drip_rate;
                document.getElementById('co2Concentration').value = data.co2_concentration;
                document.getElementById('temperature').value = data.temperature;
                document.getElementById('dripValue').textContent = `${data.water_drip_rate} 滴/分钟`;
                document.getElementById('co2Value').textContent = `${data.co2_concentration} %`;
                document.getElementById('tempValue').textContent = `${data.temperature} °C`;
                this.updateDepositionRate();
            }
        } catch (error) {
            console.error('加载环境参数失败:', error);
        }
    }

    async saveEnvironment() {
        try {
            const response = await fetch('/api/environment', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    water_drip_rate: this.environment.waterDripRate,
                    co2_concentration: this.environment.co2Concentration,
                    temperature: this.environment.temperature
                })
            });
            const data = await response.json();
            this.currentEnvironmentId = data.id;
        } catch (error) {
            console.error('保存环境参数失败:', error);
        }
    }

    async updateDepositionRate() {
        try {
            const response = await fetch(`/api/deposition-rate?waterDripRate=${this.environment.waterDripRate}&co2Concentration=${this.environment.co2Concentration}&temperature=${this.environment.temperature}`);
            const data = await response.json();
            document.getElementById('depositionRate').textContent = 
                `${(data.ratePerMinute * 1000).toFixed(2)} mg/min`;
        } catch (error) {
            console.error('获取沉积速率失败:', error);
        }
    }

    async loadSnapshots() {
        try {
            const response = await fetch('/api/snapshots');
            const snapshots = await response.json();
            const snapshotList = document.getElementById('snapshotList');
            snapshotList.innerHTML = snapshots.map(snap => `
                <div class="snapshot-item">
                    <div class="snapshot-time">${new Date(snap.created_at).toLocaleString()}</div>
                    <div>钟乳石: ${snap.stalactite_length.toFixed(2)} cm | 石笋: ${snap.stalagmite_height.toFixed(2)} cm</div>
                    <div style="color: ${snap.has_collision ? '#ff6b35' : '#64b5f6'}">
                        ${snap.has_collision ? '⚡ 已对接' : `间隙: ${(snap.gap_norm * 100).toFixed(1)}%`}
                    </div>
                </div>
            `).join('');
        } catch (error) {
            console.error('加载快照失败:', error);
        }
    }

    async loadCollisions() {
        try {
            const response = await fetch('/api/collisions');
            const collisions = await response.json();
            this.collisionCount = collisions.length;
        } catch (error) {
            console.error('加载碰撞记录失败:', error);
        }
    }

    async saveSnapshot() {
        const current = this.snapshotManager.current;
        if (!current) return;
        
        const geo = this.normalizer.calculateNormalizedPositions(
            current.stalactiteLength,
            current.stalagmiteHeight
        );
        
        try {
            await fetch('/api/snapshots', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    stalactite_length: current.stalactiteLength,
                    stalagmite_height: current.stalagmiteHeight,
                    total_calcium_deposited: current.totalCalciumDeposited,
                    simulation_time: current.simulationTime,
                    environment_id: this.currentEnvironmentId,
                    stalactite_tip_y_norm: geo.stalactite_tip_y_norm,
                    stalagmite_tip_y_norm: geo.stalagmite_tip_y_norm,
                    gap_norm: geo.gap_norm,
                    has_collision: geo.has_collision,
                    drop_count: this.dropCount
                })
            });
            this.loadSnapshots();
        } catch (error) {
            console.error('保存快照失败:', error);
        }
    }

    startSimulation() {
        if (this.isSimulating) return;
        
        const current = this.snapshotManager.current;
        if (current && current.has_collision) {
            alert('⚠️  石柱已对接完成，无法继续生长！');
            return;
        }
        
        this.isSimulating = true;
        this.simulationInterval = setInterval(() => {
            if (this.environment.waterDripRate > 0) {
                const dropsThisInterval = Math.max(1, Math.floor(this.environment.waterDripRate / 60));
                this.simulateDrops(dropsThisInterval);
            }
        }, 1000);
    }

    stopSimulation() {
        this.isSimulating = false;
        if (this.simulationInterval) {
            clearInterval(this.simulationInterval);
            this.simulationInterval = null;
        }
    }

    resetSimulation() {
        this.stopSimulation();
        this.snapshotManager.reset();
        this.renderer.updateSnapshot(this.snapshotManager.current);
        this.renderer.reset();
        this.dropProcessor.clear();
        this.dropCount = 0;
        this.updateStats();
    }

    async simulateDrops(drops = 1) {
        const current = this.snapshotManager.current;
        if (!current) return;

        if (current.has_collision) {
            this.stopSimulation();
            return;
        }

        try {
            const response = await fetch('/api/simulate-drops', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    currentState: current,
                    waterDripRate: this.environment.waterDripRate,
                    co2Concentration: this.environment.co2Concentration,
                    temperature: this.environment.temperature,
                    drops: drops
                })
            });
            const result = await response.json();
            
            if (result.dropEvents && result.dropEvents.length > 0) {
                this.dropProcessor.queueDropEvents(result.dropEvents, current);
            }
            
            const newSnapshot = new GeometrySnapshot(
                result.stalactiteLength,
                result.stalagmiteHeight,
                result.totalCalciumDeposited,
                result.simulationTime
            );
            Object.assign(newSnapshot, {
                stalactite_tip_y_norm: result.stalactite_tip_y_norm,
                stalagmite_tip_y_norm: result.stalagmite_tip_y_norm,
                gap_norm: result.gap_norm,
                has_collision: result.has_collision
            });
            
            this.snapshotManager.addSnapshot(Object.freeze(newSnapshot));
            this.renderer.updateSnapshot(newSnapshot);
            this.dropCount += result.dropEvents ? result.dropEvents.length : drops;
            this.updateStats();
            
            if (result.has_collision) {
                this.stopSimulation();
                this.collisionCount++;
                this.saveSnapshot();
            }
        } catch (error) {
            console.error('生长计算失败:', error);
        }
    }

    updateStats() {
        const current = this.snapshotManager.current;
        if (!current) return;

        document.getElementById('stalactiteLength').textContent = `${current.stalactiteLength.toFixed(2)} cm`;
        document.getElementById('stalagmiteHeight').textContent = `${current.stalagmiteHeight.toFixed(2)} cm`;
        document.getElementById('totalCalcium').textContent = `${current.totalCalciumDeposited.toFixed(4)} g`;
        document.getElementById('dropCount').textContent = this.dropCount;
        
        const gapPercent = current.gap_norm !== undefined 
            ? (current.gap_norm * 100).toFixed(1) 
            : (this.normalizer.calculateNormalizedPositions(
                current.stalactiteLength, 
                current.stalagmiteHeight
              ).gap_norm * 100).toFixed(1);
        
        const statusEl = document.getElementById('simulationStatus');
        if (statusEl) {
            if (current.has_collision) {
                statusEl.textContent = '⚡ 已对接完成';
                statusEl.style.color = '#ff6b35';
            } else {
                statusEl.textContent = `间隙: ${gapPercent}%`;
                statusEl.style.color = '#64b5f6';
            }
        }
    }

    startRenderLoop() {
        const render = () => {
            this.renderer.render();
            this.animationFrameId = requestAnimationFrame(render);
        };
        render();
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new CaveSimulation();
});
