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

class CalcificationModel {
    constructor() {
        this.CA_CO3_MOLAR_MASS = 100.09;
        this.DENSITY_CALCITE = 2.71;
        this.BASE_DEPOSIT_PER_DROP = 0.001;
        this.normalizer = new GeometryNormalizer();
    }

    calculateSingleDropDeposition(waterDripRate, co2Concentration, temperature) {
        if (waterDripRate <= 0) {
            return {
                calciumAmount: 0,
                stalactiteGrowth: 0,
                stalagmiteGrowth: 0
            };
        }

        const co2Effect = this.calculateCO2Effect(co2Concentration);
        const tempEffect = this.calculateTemperatureEffect(temperature);
        const rateFactor = Math.min(waterDripRate / 50, 2);
        
        const calciumPerDrop = this.BASE_DEPOSIT_PER_DROP * co2Effect * tempEffect * rateFactor;
        
        return {
            calciumAmount: calciumPerDrop,
            stalactiteGrowth: calciumPerDrop * 0.6 / this.DENSITY_CALCITE,
            stalagmiteGrowth: calciumPerDrop * 0.4 / this.DENSITY_CALCITE
        };
    }

    calculateCO2Effect(co2Concentration) {
        const baselineCO2 = 0.04;
        const co2Ratio = co2Concentration / baselineCO2;
        if (co2Ratio < 1) {
            return 1 + (1 - co2Ratio) * 0.8;
        } else {
            return Math.max(0.2, 1 - (co2Ratio - 1) * 0.5);
        }
    }

    calculateTemperatureEffect(temperature) {
        const optimalTemp = 15;
        const tempDiff = Math.abs(temperature - optimalTemp);
        return Math.max(0.3, 1 - tempDiff * 0.05);
    }

    simulateDropByDrop(currentState, waterDripRate, co2Concentration, temperature, drops = 1) {
        const deposition = this.calculateSingleDropDeposition(waterDripRate, co2Concentration, temperature);
        const dropEvents = [];
        
        let newState = { ...currentState };
        
        for (let i = 0; i < drops; i++) {
            const geoBefore = this.normalizer.calculateNormalizedPositions(
                newState.stalactiteLength,
                newState.stalagmiteHeight
            );
            
            if (geoBefore.has_collision) {
                break;
            }
            
            newState = {
                stalactiteLength: newState.stalactiteLength + deposition.stalactiteGrowth,
                stalagmiteHeight: newState.stalagmiteHeight + deposition.stalagmiteGrowth,
                totalCalciumDeposited: newState.totalCalciumDeposited + deposition.calciumAmount,
                simulationTime: newState.simulationTime + 1
            };
            
            const geoAfter = this.normalizer.calculateNormalizedPositions(
                newState.stalactiteLength,
                newState.stalagmiteHeight
            );
            
            dropEvents.push({
                sequence: i + 1,
                calcium_deposited: deposition.calciumAmount,
                stalactite_growth: deposition.stalactiteGrowth,
                stalagmite_growth: deposition.stalagmiteGrowth,
                ...geoAfter
            });
            
            if (geoAfter.has_collision) {
                break;
            }
        }
        
        const finalGeo = this.normalizer.calculateNormalizedPositions(
            newState.stalactiteLength,
            newState.stalagmiteHeight
        );
        
        return {
            ...newState,
            ...finalGeo,
            dropEvents
        };
    }

    getNormalizer() {
        return this.normalizer;
    }
}

module.exports = { CalcificationModel, GeometryNormalizer };
