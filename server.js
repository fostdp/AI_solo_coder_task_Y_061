const express = require('express');
const cors = require('cors');
const path = require('path');
const db = require('./database');
const { CalcificationModel } = require('./calcificationModel');

const app = express();
const PORT = 3000;
const model = new CalcificationModel();

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/environment', (req, res) => {
    db.get('SELECT * FROM environment_params ORDER BY created_at DESC LIMIT 1', (err, row) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        res.json(row || { water_drip_rate: 50, co2_concentration: 0.04, temperature: 15 });
    });
});

app.post('/api/environment', (req, res) => {
    const { water_drip_rate, co2_concentration, temperature } = req.body;
    db.run(
        'INSERT INTO environment_params (water_drip_rate, co2_concentration, temperature) VALUES (?, ?, ?)',
        [water_drip_rate, co2_concentration, temperature],
        function(err) {
            if (err) {
                res.status(500).json({ error: err.message });
                return;
            }
            res.json({ id: this.lastID, water_drip_rate, co2_concentration, temperature });
        }
    );
});

app.post('/api/simulate-drops', (req, res) => {
    const { currentState, waterDripRate, co2Concentration, temperature, drops = 1 } = req.body;
    
    const result = model.simulateDropByDrop(
        currentState,
        waterDripRate,
        co2Concentration,
        temperature,
        drops
    );
    
    res.json({
        stalactiteLength: result.stalactiteLength,
        stalagmiteHeight: result.stalagmiteHeight,
        totalCalciumDeposited: result.totalCalciumDeposited,
        simulationTime: result.simulationTime,
        stalactite_tip_y_norm: result.stalactite_tip_y_norm,
        stalagmite_tip_y_norm: result.stalagmite_tip_y_norm,
        gap_norm: result.gap_norm,
        has_collision: result.has_collision,
        dropEvents: result.dropEvents
    });
});

app.post('/api/calculate-growth', (req, res) => {
    const { currentState, waterDripRate, co2Concentration, temperature, drops = 1 } = req.body;
    
    const result = model.simulateDropByDrop(
        currentState,
        waterDripRate,
        co2Concentration,
        temperature,
        drops
    );
    
    res.json({
        stalactiteLength: result.stalactiteLength,
        stalagmiteHeight: result.stalagmiteHeight,
        totalCalciumDeposited: result.totalCalciumDeposited,
        simulationTime: result.simulationTime,
        stalactite_tip_y_norm: result.stalactite_tip_y_norm,
        stalagmite_tip_y_norm: result.stalagmite_tip_y_norm,
        gap_norm: result.gap_norm,
        has_collision: result.has_collision
    });
});

app.get('/api/snapshots', (req, res) => {
    db.all(`
        SELECT 
            id,
            stalactite_length,
            stalagmite_height,
            total_calcium_deposited,
            simulation_time,
            stalactite_tip_y_norm,
            stalagmite_tip_y_norm,
            gap_norm,
            has_collision,
            drop_count,
            created_at
        FROM cave_snapshots 
        ORDER BY created_at DESC 
        LIMIT 20
    `, (err, rows) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        res.json(rows);
    });
});

app.post('/api/snapshots', (req, res) => {
    const {
        stalactite_length,
        stalagmite_height,
        total_calcium_deposited,
        simulation_time,
        environment_id,
        stalactite_tip_y_norm,
        stalagmite_tip_y_norm,
        gap_norm,
        has_collision,
        drop_count,
        drop_events = []
    } = req.body;

    db.serialize(() => {
        db.run('BEGIN TRANSACTION');
        
        db.run(`
            INSERT INTO cave_snapshots (
                stalactite_length,
                stalagmite_height,
                total_calcium_deposited,
                simulation_time,
                environment_id,
                stalactite_tip_y_norm,
                stalagmite_tip_y_norm,
                gap_norm,
                has_collision,
                drop_count
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
            stalactite_length,
            stalagmite_height,
            total_calcium_deposited,
            simulation_time,
            environment_id,
            stalactite_tip_y_norm || 0,
            stalagmite_tip_y_norm || 0,
            gap_norm || 1,
            has_collision ? 1 : 0,
            drop_count || 0
        ], function(snapErr) {
            if (snapErr) {
                db.run('ROLLBACK');
                res.status(500).json({ error: snapErr.message });
                return;
            }
            
            const snapshotId = this.lastID;
            
            if (has_collision) {
                db.run(`
                    INSERT INTO collision_events (
                        snapshot_id,
                        stalactite_length,
                        stalagmite_height,
                        total_drops,
                        total_calcium
                    ) VALUES (?, ?, ?, ?, ?)
                `, [
                    snapshotId,
                    stalactite_length,
                    stalagmite_height,
                    drop_count || 0,
                    total_calcium_deposited
                ]);
            }
            
            const dropStmt = db.prepare(`
                INSERT INTO drop_events (
                    snapshot_id,
                    drop_sequence,
                    calcium_deposited,
                    stalactite_growth,
                    stalagmite_growth
                ) VALUES (?, ?, ?, ?, ?)
            `);
            
            drop_events.forEach(event => {
                dropStmt.run(
                    snapshotId,
                    event.sequence,
                    event.calcium_deposited,
                    event.stalactite_growth,
                    event.stalagmite_growth
                );
            });
            
            dropStmt.finalize();
            
            db.run('COMMIT', (commitErr) => {
                if (commitErr) {
                    db.run('ROLLBACK');
                    res.status(500).json({ error: commitErr.message });
                    return;
                }
                res.json({ id: snapshotId, success: true });
            });
        });
    });
});

app.get('/api/collisions', (req, res) => {
    db.all(`
        SELECT 
            ce.*,
            cs.stalactite_tip_y_norm,
            cs.stalagmite_tip_y_norm
        FROM collision_events ce
        JOIN cave_snapshots cs ON ce.snapshot_id = cs.id
        ORDER BY ce.collision_time DESC 
        LIMIT 10
    `, (err, rows) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        res.json(rows);
    });
});

app.get('/api/drop-events/:snapshotId', (req, res) => {
    db.all(`
        SELECT * FROM drop_events 
        WHERE snapshot_id = ? 
        ORDER BY drop_sequence ASC
    `, [req.params.snapshotId], (err, rows) => {
        if (err) {
            res.status(500).json({ error: err.message });
            return;
        }
        res.json(rows);
    });
});

app.get('/api/deposition-rate', (req, res) => {
    const { waterDripRate, co2Concentration, temperature } = req.query;
    const rate = model.calculateSingleDropDeposition(
        parseFloat(waterDripRate),
        parseFloat(co2Concentration),
        parseFloat(temperature)
    );
    res.json({
        perDrop: rate,
        ratePerMinute: rate.calciumAmount * parseFloat(waterDripRate)
    });
});

app.listen(PORT, () => {
    console.log(`🏔️  钟乳石生长模拟服务器运行在 http://localhost:${PORT}`);
    console.log(`   ✅ 坐标归一化、碰撞检测、水滴事件驱动已启用`);
});
