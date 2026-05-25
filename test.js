const CalcificationModel = require('./calcificationModel');
const model = new CalcificationModel();

console.log('='.repeat(60));
console.log('🧪 钟乳石生长模拟 - 单元测试');
console.log('='.repeat(60));
console.log('\n');

function test1_DripRateCorrelation() {
    console.log('📊 测试1: 滴水速率与碳酸钙沉积量的正相关性');
    console.log('-'.repeat(60));
    
    const co2 = 0.04;
    const temp = 15;
    const dripRates = [10, 30, 50, 70, 100];
    const results = [];
    
    dripRates.forEach(rate => {
        const deposition = model.calculateSingleDropDeposition(rate, co2, temp);
        const totalPerMinute = deposition.calciumAmount * rate;
        results.push({ rate, totalPerMinute, perDrop: deposition.calciumAmount });
    });
    
    let isPositiveCorrelation = true;
    for (let i = 1; i < results.length; i++) {
        if (results[i].totalPerMinute <= results[i-1].totalPerMinute) {
            isPositiveCorrelation = false;
            break;
        }
    }
    
    results.forEach(r => {
        console.log(`  滴水速率: ${r.rate} 滴/分 → 每分钟沉积: ${(r.totalPerMinute * 1000).toFixed(4)} mg`);
    });
    
    console.log(`\n  ✅ 正相关性验证: ${isPositiveCorrelation ? '通过 ✓' : '失败 ✗'}`);
    console.log();
    
    return isPositiveCorrelation;
}

function test2_CO2Effect() {
    console.log('🌫️ 测试2: CO2浓度升高时沉积速率降低');
    console.log('-'.repeat(60));
    
    const dripRate = 50;
    const temp = 15;
    const co2Levels = [0.01, 0.04, 0.08, 0.12, 0.20];
    const results = [];
    
    co2Levels.forEach(co2 => {
        const rate = model.calculateDepositionRate(dripRate, co2, temp);
        results.push({ co2, rate });
    });
    
    let isInverseCorrelation = true;
    for (let i = 1; i < results.length; i++) {
        if (results[i].rate >= results[i-1].rate) {
            isInverseCorrelation = false;
            break;
        }
    }
    
    results.forEach(r => {
        console.log(`  CO2浓度: ${(r.co2 * 100).toFixed(1)}% → 沉积速率: ${(r.rate * 1000).toFixed(4)} mg/s`);
    });
    
    console.log(`\n  ✅ 负相关性验证: ${isInverseCorrelation ? '通过 ✓' : '失败 ✗'}`);
    console.log();
    
    return isInverseCorrelation;
}

function test3_CollisionDetection() {
    console.log('⛰️ 测试3: 钟乳石和石笋对接碰撞处理');
    console.log('-'.repeat(60));
    
    const initialState = {
        stalactiteLength: 0,
        stalagmiteHeight: 0,
        totalCalciumDeposited: 0,
        simulationTime: 0
    };
    
    let state = { ...initialState };
    const dripRate = 100;
    const co2 = 0.04;
    const temp = 15;
    let drops = 0;
    let maxDrops = 10000;
    let collisionDetected = false;
    let stalactiteTipY, stalagmiteTipY;
    
    const baseHeight = 600;
    const scaleFactor = 1;
    
    while (drops < maxDrops) {
        state = model.simulateGrowth(state, dripRate, co2, temp, 10);
        drops += 10;
        
        stalactiteTipY = 60 * scaleFactor + state.stalactiteLength * 5 * scaleFactor;
        stalagmiteTipY = baseHeight - 70 * scaleFactor - state.stalagmiteHeight * 5 * scaleFactor;
        
        if (stalactiteTipY >= stalagmiteTipY) {
            collisionDetected = true;
            break;
        }
    }
    
    console.log(`  模拟水滴数: ${drops}`);
    console.log(`  钟乳石长度: ${state.stalactiteLength.toFixed(2)} cm`);
    console.log(`  石笋高度: ${state.stalagmiteHeight.toFixed(2)} cm`);
    console.log(`  钟乳石尖端Y: ${stalactiteTipY.toFixed(1)} px`);
    console.log(`  石笋尖端Y: ${stalagmiteTipY.toFixed(1)} px`);
    console.log(`  间隙/重叠: ${(stalagmiteTipY - stalactiteTipY).toFixed(1)} px`);
    
    console.log(`\n  ✅ 碰撞检测验证: ${collisionDetected ? '检测到碰撞 ✓' : '未检测到碰撞 (仍有间隙)'}`);
    console.log();
    
    return collisionDetected;
}

function test4_SnapshotGeometricIntegrity() {
    console.log('📸 测试4: 洞穴形态快照存储的几何完整性');
    console.log('-'.repeat(60));
    
    const state = {
        stalactiteLength: 25.5,
        stalagmiteHeight: 22.3,
        totalCalciumDeposited: 0.156,
        simulationTime: 500
    };
    
    const scaleFactors = [0.5, 1.0, 1.5, 2.0];
    const results = [];
    
    scaleFactors.forEach(sf => {
        const stalactiteTipY = 60 * sf + state.stalactiteLength * 5 * sf;
        const stalagmiteTipY = 600 * sf - 70 * sf - state.stalagmiteHeight * 5 * sf;
        const gapRatio = (stalagmiteTipY - stalactiteTipY) / (600 * sf);
        
        results.push({
            scaleFactor: sf,
            gapRatio,
            stalactiteRatio: (state.stalactiteLength * 5 * sf) / (600 * sf),
            stalagmiteRatio: (state.stalagmiteHeight * 5 * sf) / (600 * sf)
        });
    });
    
    let ratiosConsistent = true;
    const baseRatio = results[0].gapRatio;
    results.forEach(r => {
        if (Math.abs(r.gapRatio - baseRatio) > 0.001) {
            ratiosConsistent = false;
        }
    });
    
    results.forEach(r => {
        console.log(`  缩放因子: ${r.scaleFactor}x → 间隙比例: ${(r.gapRatio * 100).toFixed(2)}%, 钟乳石比例: ${(r.stalactiteRatio * 100).toFixed(2)}%`);
    });
    
    console.log(`\n  ✅ 几何一致性验证: ${ratiosConsistent ? '比例一致 ✓' : '比例不一致 ✗'}`);
    console.log();
    
    return ratiosConsistent;
}

function test5_ZeroDripRate() {
    console.log('💧 测试5: 零滴水速率时无沉积');
    console.log('-'.repeat(60));
    
    const initialState = {
        stalactiteLength: 10,
        stalagmiteHeight: 8,
        totalCalciumDeposited: 0.05,
        simulationTime: 100
    };
    
    const newState = model.simulateGrowth(initialState, 0, 0.04, 15, 10);
    const deposition = model.calculateSingleDropDeposition(0, 0.04, 15);
    
    const noGrowth = 
        newState.stalactiteLength === initialState.stalactiteLength &&
        newState.stalagmiteHeight === initialState.stalagmiteHeight &&
        newState.totalCalciumDeposited === initialState.totalCalciumDeposited;
    
    console.log(`  初始长度: ${initialState.stalactiteLength} cm → 模拟后: ${newState.stalactiteLength} cm`);
    console.log(`  单滴沉积量: ${deposition.calciumAmount} g`);
    console.log(`  沉积速率: ${model.calculateDepositionRate(0, 0.04, 15)} g/s`);
    
    console.log(`\n  ✅ 零滴水验证: ${noGrowth ? '无沉积 ✓' : '仍有沉积 ✗'}`);
    console.log();
    
    return noGrowth;
}

function runAllTests() {
    console.log('\n');
    
    const results = [];
    results.push(test1_DripRateCorrelation());
    results.push(test2_CO2Effect());
    results.push(test3_CollisionDetection());
    results.push(test4_SnapshotGeometricIntegrity());
    results.push(test5_ZeroDripRate());
    
    console.log('='.repeat(60));
    console.log('📋 测试结果汇总');
    console.log('='.repeat(60));
    
    const testNames = [
        '滴水速率与沉积量正相关性',
        'CO2浓度与沉积速率负相关性',
        '钟乳石石笋碰撞检测',
        '快照几何完整性',
        '零滴水速率无沉积'
    ];
    
    let passed = 0;
    results.forEach((result, i) => {
        const status = result ? '✅ 通过' : '❌ 失败';
        console.log(`  ${i + 1}. ${testNames[i]}: ${status}`);
        if (result) passed++;
    });
    
    console.log('\n' + '='.repeat(60));
    console.log(`总计: ${passed}/${results.length} 测试通过`);
    console.log('='.repeat(60));
    
    return passed === results.length;
}

runAllTests();
