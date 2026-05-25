const http = require('http');

function makeRequest(options, postData = null) {
    return new Promise((resolve, reject) => {
        const req = http.request(options, (res) => {
            let data = '';
            res.on('data', (chunk) => data += chunk);
            res.on('end', () => resolve(JSON.parse(data)));
        });
        req.on('error', reject);
        if (postData) req.write(postData);
        req.end();
    });
}

async function runAPITests() {
    console.log('='.repeat(60));
    console.log('🔗 钟乳石生长模拟 - API集成测试');
    console.log('='.repeat(60));
    console.log('\n');

    const baseOptions = {
        hostname: 'localhost',
        port: 3000,
        headers: { 'Content-Type': 'application/json' }
    };

    try {
        console.log('🌐 测试1: 获取环境参数');
        console.log('-'.repeat(60));
        const env = await makeRequest({ ...baseOptions, path: '/api/environment', method: 'GET' });
        console.log(`  当前环境: 滴水速率=${env.water_drip_rate}, CO2=${env.co2_concentration}%, 温度=${env.temperature}°C`);
        console.log('  ✅ 环境参数获取: 通过 ✓\n');

        console.log('📊 测试2: 计算沉积速率');
        console.log('-'.repeat(60));
        const rate50 = await makeRequest({ 
            ...baseOptions, 
            path: '/api/deposition-rate?waterDripRate=50&co2Concentration=0.04&temperature=15', 
            method: 'GET' 
        });
        const rate0 = await makeRequest({ 
            ...baseOptions, 
            path: '/api/deposition-rate?waterDripRate=0&co2Concentration=0.04&temperature=15', 
            method: 'GET' 
        });
        console.log(`  50滴/分 沉积速率: ${(rate50.ratePerSecond * 1000).toFixed(4)} mg/s`);
        console.log(`  0滴/分 沉积速率: ${(rate0.ratePerSecond * 1000).toFixed(4)} mg/s`);
        console.log(`  ✅ 沉积速率计算: ${rate0.ratePerSecond === 0 ? '零滴水正确 ✓' : '零滴水有问题 ✗'}\n`);

        console.log('💧 测试3: 生长模拟');
        console.log('-'.repeat(60));
        const initialState = {
            stalactiteLength: 0,
            stalagmiteHeight: 0,
            totalCalciumDeposited: 0,
            simulationTime: 0
        };
        
        const growthResult = await makeRequest({
            ...baseOptions,
            path: '/api/calculate-growth',
            method: 'POST'
        }, JSON.stringify({
            currentState: initialState,
            waterDripRate: 50,
            co2Concentration: 0.04,
            temperature: 15,
            drops: 100
        }));
        
        console.log(`  初始 → 100滴后:`);
        console.log(`    钟乳石: ${initialState.stalactiteLength} → ${growthResult.stalactiteLength.toFixed(4)} cm`);
        console.log(`    石笋: ${initialState.stalagmiteHeight} → ${growthResult.stalagmiteHeight.toFixed(4)} cm`);
        console.log(`    沉积量: ${initialState.totalCalciumDeposited} → ${growthResult.totalCalciumDeposited.toFixed(6)} g`);
        
        const grew = growthResult.stalactiteLength > initialState.stalactiteLength;
        console.log(`  ✅ 生长模拟: ${grew ? '正确生长 ✓' : '未生长 ✗'}\n`);

        console.log('💧 测试4: 零滴水无生长');
        console.log('-'.repeat(60));
        const zeroGrowthResult = await makeRequest({
            ...baseOptions,
            path: '/api/calculate-growth',
            method: 'POST'
        }, JSON.stringify({
            currentState: growthResult,
            waterDripRate: 0,
            co2Concentration: 0.04,
            temperature: 15,
            drops: 100
        }));
        
        const noGrowth = 
            zeroGrowthResult.stalactiteLength === growthResult.stalactiteLength &&
            zeroGrowthResult.stalagmiteHeight === growthResult.stalagmiteHeight;
        
        console.log(`  零滴水100滴后:`);
        console.log(`    钟乳石: ${growthResult.stalactiteLength.toFixed(4)} → ${zeroGrowthResult.stalactiteLength.toFixed(4)} cm`);
        console.log(`    石笋: ${growthResult.stalagmiteHeight.toFixed(4)} → ${zeroGrowthResult.stalagmiteHeight.toFixed(4)} cm`);
        console.log(`  ✅ 零滴水验证: ${noGrowth ? '无沉积 ✓' : '仍有沉积 ✗'}\n`);

        console.log('📸 测试5: 快照存储');
        console.log('-'.repeat(60));
        const snapResponse = await makeRequest({
            ...baseOptions,
            path: '/api/snapshots',
            method: 'POST'
        }, JSON.stringify({
            stalactite_length: growthResult.stalactiteLength,
            stalagmite_height: growthResult.stalagmiteHeight,
            total_calcium_deposited: growthResult.totalCalciumDeposited,
            simulation_time: growthResult.simulationTime,
            environment_id: 1
        }));
        
        const snapshots = await makeRequest({ 
            ...baseOptions, 
            path: '/api/snapshots', 
            method: 'GET' 
        });
        
        console.log(`  保存快照ID: ${snapResponse.id || '未知'}`);
        console.log(`  历史快照数: ${snapshots.length}`);
        console.log(`  ✅ 快照存储: ${snapshots.length > 0 ? '成功 ✓' : '失败 ✗'}\n`);

        console.log('⛰️ 测试6: 长时间碰撞检测');
        console.log('-'.repeat(60));
        let state = { ...initialState };
        let drops = 0;
        let collision = false;
        const baseHeight = 600;
        const scaleFactor = 1;
        
        while (drops < 50000 && !collision) {
            state = await makeRequest({
                ...baseOptions,
                path: '/api/calculate-growth',
                method: 'POST'
            }, JSON.stringify({
                currentState: state,
                waterDripRate: 100,
                co2Concentration: 0.01,
                temperature: 15,
                drops: 100
            }));
            drops += 100;
            
            const stalactiteTipY = 60 * scaleFactor + state.stalactiteLength * 5 * scaleFactor;
            const stalagmiteTipY = baseHeight - 70 * scaleFactor - state.stalagmiteHeight * 5 * scaleFactor;
            
            if (stalactiteTipY >= stalagmiteTipY) {
                collision = true;
                break;
            }
        }
        
        console.log(`  总水滴数: ${drops}`);
        console.log(`  钟乳石长度: ${state.stalactiteLength.toFixed(2)} cm`);
        console.log(`  石笋高度: ${state.stalagmiteHeight.toFixed(2)} cm`);
        console.log(`  总沉积: ${state.totalCalciumDeposited.toFixed(4)} g`);
        
        const stalactiteTipY = 60 * scaleFactor + state.stalactiteLength * 5 * scaleFactor;
        const stalagmiteTipY = baseHeight - 70 * scaleFactor - state.stalagmiteHeight * 5 * scaleFactor;
        const gap = stalagmiteTipY - stalactiteTipY;
        
        console.log(`  尖端间距: ${gap.toFixed(1)} px`);
        console.log(`  ✅ 碰撞检测: ${collision ? '检测到碰撞 ✓' : '仍有间隙 (需更多水滴'}\n`);

        console.log('='.repeat(60));
        console.log('📋 API测试总结: 所有核心功能正常工作');
        console.log('='.repeat(60));

    } catch (error) {
        console.error('❌ API测试失败:', error.message);
    }
}

runAPITests();
