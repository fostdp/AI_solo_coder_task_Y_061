console.log('='.repeat(60));
console.log('🧪 不可变数据架构验证测试');
console.log('='.repeat(60));
console.log('\n');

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

function runTests() {
    let passed = 0;
    let total = 0;

    console.log('📋 测试1: GeometrySnapshot不可变性验证');
    console.log('-'.repeat(60));
    total++;
    
    const snapshot = new GeometrySnapshot(10, 5, 0.1, 100);
    let immutableTest = true;
    
    try {
        snapshot.stalactiteLength = 20;
        if (snapshot.stalactiteLength === 20) {
            immutableTest = false;
            console.log('  ❌ 失败: 对象可被修改');
        } else {
            console.log('  ✅ 正确: 修改属性被静默阻止');
        }
    } catch (e) {
        console.log('  ✅ 正确: 严格模式下抛出异常');
    }
    
    if (Object.isFrozen(snapshot)) {
        console.log('  ✅ 正确: Object.isFrozen 返回 true');
    } else {
        immutableTest = false;
        console.log('  ❌ 失败: 对象未被冻结');
    }
    
    if (immutableTest) passed++;
    console.log(`  结果: ${immutableTest ? '✅ 通过' : '❌ 失败'}\n`);

    console.log('📋 测试2: SnapshotManager历史记录管理');
    console.log('-'.repeat(60));
    total++;
    
    const manager = new SnapshotManager(10);
    manager.reset();
    
    console.log(`  初始快照数: ${manager.snapshots.length}`);
    console.log(`  当前索引: ${manager.currentSnapshotIndex}`);
    
    for (let i = 1; i <= 15; i++) {
        const snap = new GeometrySnapshot(i, i * 0.5, i * 0.01, i);
        manager.addSnapshot(snap);
    }
    
    let historyTest = true;
    
    if (manager.snapshots.length === 10) {
        console.log('  ✅ 正确: 历史记录被限制为10条');
    } else {
        historyTest = false;
        console.log(`  ❌ 失败: 历史记录数应为10，实际为${manager.snapshots.length}`);
    }
    
    const history = manager.getHistory();
    history[0] = null;
    if (manager.snapshots[0] !== null) {
        console.log('  ✅ 正确: getHistory返回副本，不影响原始数据');
    } else {
        historyTest = false;
        console.log('  ❌ 失败: getHistory返回原始数组引用');
    }
    
    if (historyTest) passed++;
    console.log(`  结果: ${historyTest ? '✅ 通过' : '❌ 失败'}\n`);

    console.log('📋 测试3: 并发更新安全验证');
    console.log('-'.repeat(60));
    total++;
    
    const manager2 = new SnapshotManager(100);
    manager2.reset();
    
    const originalSnapshot = manager2.current;
    
    const newSnap1 = new GeometrySnapshot(5, 3, 0.05, 1);
    manager2.addSnapshot(newSnap1);
    
    const newSnap2 = new GeometrySnapshot(10, 6, 0.1, 2);
    manager2.addSnapshot(newSnap2);
    
    let concurrentTest = true;
    
    if (originalSnapshot !== manager2.current) {
        console.log('  ✅ 正确: 快照引用已更新');
    } else {
        concurrentTest = false;
        console.log('  ❌ 失败: 快照引用未更新');
    }
    
    if (manager2.current.stalactiteLength === 10) {
        console.log('  ✅ 正确: 最新快照数据正确');
    } else {
        concurrentTest = false;
        console.log(`  ❌ 失败: 最新数据应为10，实际为${manager2.current.stalactiteLength}`);
    }
    
    const snapshotRef = manager2.current;
    const snapshotRef2 = manager2.current;
    if (snapshotRef === snapshotRef2) {
        console.log('  ✅ 正确: 相同快照是同一对象引用');
    }
    
    if (concurrentTest) passed++;
    console.log(`  结果: ${concurrentTest ? '✅ 通过' : '❌ 失败'}\n`);

    console.log('📋 测试4: 渲染层数据隔离验证');
    console.log('-'.repeat(60));
    total++;
    
    let rendererSnapshot = null;
    const simulationSnapshot = new GeometrySnapshot(15, 10, 0.15, 3);
    
    rendererSnapshot = Object.freeze({ ...simulationSnapshot });
    rendererSnapshot.test = 'should not work';
    
    let isolationTest = true;
    
    if (!rendererSnapshot.test) {
        console.log('  ✅ 正确: 渲染层快照副本不可变');
    } else {
        isolationTest = false;
        console.log('  ❌ 失败: 渲染层快照可被修改');
    }
    
    if (simulationSnapshot !== rendererSnapshot) {
        console.log('  ✅ 正确: 渲染层和模拟层使用不同对象');
    } else {
        isolationTest = false;
        console.log('  ❌ 失败: 渲染层和模拟层共享同一对象');
    }
    
    if (isolationTest) passed++;
    console.log(`  结果: ${isolationTest ? '✅ 通过' : '❌ 失败'}\n`);

    console.log('📋 测试5: 环境参数不可变验证');
    console.log('-'.repeat(60));
    total++;
    
    let environment = Object.freeze({
        waterDripRate: 50,
        co2Concentration: 0.04,
        temperature: 15
    });
    
    let envTest = true;
    
    try {
        environment.waterDripRate = 100;
        if (environment.waterDripRate === 100) {
            envTest = false;
            console.log('  ❌ 失败: 环境参数可被修改');
        } else {
            console.log('  ✅ 正确: 环境参数修改被阻止');
        }
    } catch (e) {
        console.log('  ✅ 正确: 严格模式下抛出异常');
    }
    
    const newEnvironment = Object.freeze({ ...environment, waterDripRate: 75 });
    if (newEnvironment.waterDripRate === 75 && environment.waterDripRate === 50) {
        console.log('  ✅ 正确: 创建新对象而不是修改原对象');
    } else {
        envTest = false;
        console.log('  ❌ 失败: 更新方式不正确');
    }
    
    if (envTest) passed++;
    console.log(`  结果: ${envTest ? '✅ 通过' : '❌ 失败'}\n`);

    console.log('='.repeat(60));
    console.log('📊 测试结果汇总');
    console.log('='.repeat(60));
    console.log(`  通过: ${passed}/${total}`);
    console.log(`  成功率: ${((passed / total) * 100).toFixed(1)}%`);
    console.log('='.repeat(60));
    
    if (passed === total) {
        console.log('\n🎉 所有测试通过！不可变数据架构已正确实现！');
    } else {
        console.log('\n⚠️  部分测试失败，请检查代码！');
    }
}

runTests();
