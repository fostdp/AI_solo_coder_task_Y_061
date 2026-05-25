const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'cave_simulation.db');
const db = new sqlite3.Database(dbPath);

db.serialize(() => {
    db.run(`CREATE TABLE IF NOT EXISTS environment_params (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        water_drip_rate REAL NOT NULL,
        co2_concentration REAL NOT NULL,
        temperature REAL NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS cave_snapshots (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        stalactite_length REAL NOT NULL,
        stalagmite_height REAL NOT NULL,
        total_calcium_deposited REAL NOT NULL,
        simulation_time INTEGER NOT NULL,
        environment_id INTEGER,
        stalactite_tip_y_norm REAL NOT NULL DEFAULT 0,
        stalagmite_tip_y_norm REAL NOT NULL DEFAULT 0,
        gap_norm REAL NOT NULL DEFAULT 1,
        has_collision BOOLEAN NOT NULL DEFAULT 0,
        drop_count INTEGER NOT NULL DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (environment_id) REFERENCES environment_params(id)
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS collision_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        snapshot_id INTEGER NOT NULL,
        stalactite_length REAL NOT NULL,
        stalagmite_height REAL NOT NULL,
        total_drops INTEGER NOT NULL,
        total_calcium REAL NOT NULL,
        collision_time DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (snapshot_id) REFERENCES cave_snapshots(id)
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS drop_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        snapshot_id INTEGER NOT NULL,
        drop_sequence INTEGER NOT NULL,
        calcium_deposited REAL NOT NULL,
        stalactite_growth REAL NOT NULL,
        stalagmite_growth REAL NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (snapshot_id) REFERENCES cave_snapshots(id)
    )`);

    const stmt = db.prepare('INSERT OR IGNORE INTO environment_params (id, water_drip_rate, co2_concentration, temperature) VALUES (?, ?, ?, ?)');
    stmt.run(1, 50, 0.04, 15);
    stmt.finalize();

    console.log('✅ 数据库架构升级完成：增加归一化坐标、碰撞记录、水滴事件表');
});

module.exports = db;
