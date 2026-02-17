# Elevator Simulator Game - Testing Strategy

## Overview

This document outlines the comprehensive testing strategy for the Elevator Simulator Game, ensuring code quality, simulation determinism, and fair scoring across all components.

## Testing Pyramid

Our testing approach follows the standard testing pyramid:

```
    /\
   /  \     E2E Tests (10%)
  /----\
 /      \   Integration Tests (20%)
/--------\
/          \ Unit Tests (70%)
------------
```

- **Unit Tests (70%)**: Fast, isolated tests for individual functions and classes
- **Integration Tests (20%)**: Tests for component interactions and determinism
- **E2E Tests (10%)**: End-to-end workflow tests (planned for future)

## Test Directory Structure

```
packages/
├── simulation-engine/
│   ├── tests/
│   │   ├── unit/
│   │   │   ├── engine.test.ts
│   │   │   ├── building.test.ts
│   │   │   └── passenger-flow.test.ts
│   │   ├── integration/
│   │   │   ├── determinism.test.ts
│   │   │   └── strategy-fairness.test.ts
│   │   └── stress/
│   │       └── load.test.ts
│   └── src/
│       ├── index.ts
│       ├── engine.ts
│       ├── building.ts
│       └── passenger-flow.ts
├── scoring-engine/
│   ├── tests/
│   │   ├── calculator.test.ts
│   │   └── regression.test.ts
│   └── src/
│       ├── index.ts
│       ├── calculator.ts
│       └── types.ts
└── testing-utils/
    └── src/
        └── index.ts
```

## Coverage Targets

| Module | Line Coverage | Branch Coverage | Function Coverage |
|--------|--------------|-----------------|-------------------|
| simulation-engine | 85% | 80% | 90% |
| scoring-engine | 90% | 85% | 95% |
| strategy-sdk | 80% | 75% | 85% |
| shared-types | N/A (types only) | N/A | N/A |

## Test Categories

### 1. Determinism Tests

**Purpose**: Ensure identical seeds produce identical results

**Key Test Cases**:
- Same seed produces identical snapshots
- Same seed produces identical elevator positions
- Same seed produces identical passenger states
- Same seed produces identical statistics
- Different seeds produce different results
- Determinism maintained across 10+ consecutive runs
- Determinism maintained after reset

**Location**: `packages/simulation-engine/tests/integration/determinism.test.ts`

### 2. Stress Tests

**Purpose**: Verify performance under extreme conditions

**Key Test Cases**:
- 100+ passengers simultaneously
- 10+ elevators in simulation
- 10,000+ step simulations
- Performance benchmark: 1000 steps/second minimum
- Memory efficiency under load
- Rapid successive simulations

**Location**: `packages/simulation-engine/tests/stress/load.test.ts`

### 3. Scoring Regression Tests

**Purpose**: Ensure scoring algorithm consistency

**Key Test Cases**:
- Predefined scenarios produce expected score ranges
- Score consistency across identical inputs
- Relative ordering of scenarios maintained
- Boundary conditions (0 passengers, max energy, etc.)
- Score component validation

**Location**: `packages/scoring-engine/tests/regression.test.ts`

### 4. Strategy Fairness Tests

**Purpose**: Ensure scheduling strategies treat passengers fairly

**Key Test Cases**:
- Wait time distribution analysis
- Load balancing across elevators
- No starvation of any floor
- Fairness under high load
- Single vs multiple elevator fairness

**Location**: `packages/simulation-engine/tests/integration/strategy-fairness.test.ts`

## Running Tests

### Run All Tests
```bash
npm test
```

### Run with Coverage
```bash
npm run test:coverage
```

### Run Unit Tests Only
```bash
npm run test:unit
```

### Run Integration Tests Only
```bash
npm run test:integration
```

### Run Stress Tests Only
```bash
npm run test:stress
```

### Run Tests in Watch Mode
```bash
npm run test:watch
```

### Run Tests with UI
```bash
npm run test:ui
```

## CI/CD Integration

Tests are automatically run on:
- Every Pull Request
- Every push to main branch
- Nightly builds

See `.github/workflows/test.yml` for configuration.

## Test Utilities

The `testing-utils` package provides:

- `createMockSimulationConfig()` - Create test configurations
- `generateTestScenarios()` - Generate standard test scenarios
- `assertDeterminism()` - Determinism assertion helper
- `measurePerformance()` - Performance measurement
- `createDeterministicStrategy()` - Test strategy factory

## Writing New Tests

### Unit Test Template

```typescript
import { describe, it, expect } from 'vitest';
import { functionToTest } from '../../src/module.js';

describe('Module Unit Tests', () => {
  describe('Function Tests', () => {
    it('should do something specific', () => {
      const result = functionToTest(input);
      expect(result).toBe(expected);
    });
  });
});
```

### Integration Test Template

```typescript
import { describe, it, expect } from 'vitest';
import { createSimulation } from '../../src/index.js';

describe('Integration Tests', () => {
  it('should integrate components correctly', () => {
    const engine = createSimulation({ seed: 'test', maxSteps: 100 });
    const result = engine.run();
    expect(result.completed).toBe(true);
  });
});
```

## Debugging Tests

### Debug a Specific Test
```bash
npx vitest run --reporter=verbose --testNamePattern="test name"
```

### Debug with Node Inspector
```bash
node --inspect-brk node_modules/vitest/vitest.mjs run
```

## Common Issues

### Test Timeout
Increase timeout in `vitest.config.ts` or for specific tests:
```typescript
it('slow test', { timeout: 60000 }, () => {
  // test code
});
```

### Non-Deterministic Tests
Ensure you:
1. Use fixed seeds for random number generators
2. Reset global state before each test
3. Don't rely on system time

### Memory Issues in Stress Tests
- Use `gc()` if available
- Limit concurrent tests with `maxConcurrency`
- Consider splitting very large tests

## Bug Report Template

When reporting bugs found by tests:

```markdown
**Test Failure**: [Test name]
**Module**: [simulation-engine|scoring-engine|...]
**Seed**: [if applicable]
**Expected**: [What should happen]
**Actual**: [What actually happened]
**Reproduction**: [Steps to reproduce]
**Logs**: [Relevant test output]
```

## Future Improvements

1. **Visual Regression Tests**: For UI components
2. **Property-Based Testing**: Using fast-check
3. **Mutation Testing**: To test test quality
4. **Benchmark Tests**: Performance tracking over time
5. **Fuzzing Tests**: For input validation

## Resources

- [Vitest Documentation](https://vitest.dev/)
- [Testing Best Practices](./testing-best-practices.md)
- [Contributing Guide](./contributing.md)
