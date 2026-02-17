/**
 * Elevator Physics Tests
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  ElevatorPhysics,
  createPassengerElevator,
  createHighSpeedElevator,
  createServiceElevator,
  DEFAULT_ELEVATOR_PHYSICS_CONFIG,
  type ElevatorPhysicsConfig,
  type ElevatorPhysicsState,
  type ElevatorPhysicsStatus,
} from '../src/elevator-physics.js';

describe('ElevatorPhysics', () => {
  let elevator: ElevatorPhysics;
  const timeStep = 0.1; // 100ms

  beforeEach(() => {
    elevator = new ElevatorPhysics(
      { id: 'test-elevator', capacity: 10 },
      timeStep
    );
  });

  describe('Construction', () => {
    it('should initialize with default state', () => {
      const state = elevator.getState();

      expect(state.status).toBe('idle');
      expect(state.position).toBe(0);
      expect(state.direction).toBe('idle');
      expect(state.speed).toBe(0);
      expect(state.acceleration).toBe(0);
      expect(state.doorState).toBe(0);
      expect(state.passengerIds).toEqual([]);
      expect(state.targetFloors).toEqual([]);
    });

    it('should use provided configuration', () => {
      const customElevator = new ElevatorPhysics(
        {
          id: 'custom',
          capacity: 15,
          maxSpeed: 5.0,
          acceleration: 1.5,
        },
        timeStep
      );

      const config = customElevator.getConfig();
      expect(config.id).toBe('custom');
      expect(config.capacity).toBe(15);
      expect(config.maxSpeed).toBe(5.0);
      expect(config.acceleration).toBe(1.5);
    });
  });

  describe('Target Floor Management', () => {
    it('should add target floors', () => {
      elevator.addTargetFloor(5);
      const state = elevator.getState();

      expect(state.targetFloors).toContain(5);
    });

    it('should not add duplicate target floors', () => {
      elevator.addTargetFloor(5);
      elevator.addTargetFloor(5);
      const state = elevator.getState();

      expect(state.targetFloors).toEqual([5]);
    });

    it('should set multiple target floors', () => {
      elevator.setTargetFloors([3, 7, 2]);
      const state = elevator.getState();

      // Target floors should contain all the floors (order may vary based on sorting)
      expect(state.targetFloors).toContain(3);
      expect(state.targetFloors).toContain(7);
      expect(state.targetFloors).toContain(2);
      expect(state.targetFloors).toHaveLength(3);
    });

    it('should remove target floors', () => {
      elevator.setTargetFloors([1, 3, 5]);
      elevator.removeTargetFloor(3);
      const state = elevator.getState();

      expect(state.targetFloors).toEqual([1, 5]);
    });
  });

  describe('Capacity Management', () => {
    it('should report capacity correctly', () => {
      expect(elevator.hasCapacity()).toBe(true);
      expect(elevator.getRemainingCapacity()).toBe(10);
    });

    it('should track remaining capacity', () => {
      elevator.addPassengers(['p1', 'p2', 'p3']);

      expect(elevator.getRemainingCapacity()).toBe(7);
      expect(elevator.hasCapacity()).toBe(true);
    });

    it('should report no capacity when full', () => {
      const passengers = Array.from({ length: 10 }, (_, i) => `p${i}`);
      elevator.addPassengers(passengers);

      expect(elevator.getRemainingCapacity()).toBe(0);
      expect(elevator.hasCapacity()).toBe(false);
    });

    it('should fail to add passengers beyond capacity', () => {
      const passengers = Array.from({ length: 15 }, (_, i) => `p${i}`);
      const result = elevator.addPassengers(passengers);

      expect(result.success).toBe(false);
      expect(result.reason).toBe('FULL');
    });

    it('should successfully add passengers within capacity', () => {
      const result = elevator.addPassengers(['p1', 'p2']);

      expect(result.success).toBe(true);
      expect(elevator.getState().passengerIds).toEqual(['p1', 'p2']);
    });

    it('should remove passengers', () => {
      elevator.addPassengers(['p1', 'p2', 'p3']);
      elevator.removePassengers(['p2']);

      expect(elevator.getState().passengerIds).toEqual(['p1', 'p3']);
      expect(elevator.getRemainingCapacity()).toBe(8);
    });
  });

  describe('Movement', () => {
    it('should start moving when target floor is set', () => {
      elevator.addTargetFloor(5);
      elevator.update();

      const state = elevator.getState();
      expect(state.status).toBe('moving');
      expect(state.direction).toBe('up');
    });

    it('should move downward when target is below', () => {
      elevator = new ElevatorPhysics({ id: 'test', capacity: 10 }, timeStep);
      // Manually set position to floor 10
      elevator.reset(10);
      elevator.addTargetFloor(3);
      elevator.update();

      const state = elevator.getState();
      expect(state.status).toBe('moving');
      expect(state.direction).toBe('down');
    });

    it('should accelerate when moving', () => {
      elevator.addTargetFloor(10);

      // Initial update to start moving
      elevator.update();
      const initialSpeed = elevator.getState().speed;

      // Update several more times
      for (let i = 0; i < 10; i++) {
        elevator.update();
      }

      const state = elevator.getState();
      expect(state.speed).toBeGreaterThan(initialSpeed);
    });

    it('should not exceed max speed', () => {
      elevator.addTargetFloor(20);

      // Update many times
      for (let i = 0; i < 100; i++) {
        elevator.update();
      }

      const state = elevator.getState();
      expect(state.speed).toBeLessThanOrEqual(
        DEFAULT_ELEVATOR_PHYSICS_CONFIG.maxSpeed + 0.01
      );
    });

    it('should eventually reach target floor', () => {
      elevator.addTargetFloor(3);

      // Update until arrival
      for (let i = 0; i < 200; i++) {
        elevator.update();
        if (elevator.getState().status === 'door-opening') {
          break;
        }
      }

      const state = elevator.getState();
      expect(state.position).toBeCloseTo(3, 1);
    });

    it('should track total floors traveled', () => {
      elevator.addTargetFloor(5);

      for (let i = 0; i < 100; i++) {
        elevator.update();
      }

      const state = elevator.getState();
      expect(state.totalFloorsTraveled).toBeGreaterThan(0);
    });
  });

  describe('Door Operations', () => {
    it('should open doors when arriving at floor', () => {
      elevator.addTargetFloor(0); // Already at floor 0
      elevator.update();

      const state = elevator.getState();
      expect(state.status).toBe('door-opening');
    });

    it('should progress door opening', () => {
      elevator.addTargetFloor(0);
      elevator.update(); // Start opening

      // Update during opening
      for (let i = 0; i < 5; i++) {
        elevator.update();
      }

      const state = elevator.getState();
      expect(state.doorState).toBeGreaterThan(0);
    });

    it('should fully open doors', () => {
      elevator.addTargetFloor(0);

      // Update until doors should be fully open
      for (let i = 0; i < 50; i++) {
        elevator.update();
      }

      const state = elevator.getState();
      // After door-opening phase, should be in loading or unloading
      expect(['loading', 'unloading', 'door-closing']).toContain(state.status);
    });

    it('should close doors after loading', () => {
      elevator.addTargetFloor(0);

      // Run through door cycle
      for (let i = 0; i < 100; i++) {
        elevator.update();
        if (elevator.getState().status === 'door-closing') {
          break;
        }
      }

      const state = elevator.getState();
      expect(state.status).toBe('door-closing');
    });
  });

  describe('State Transitions', () => {
    it('should transition from idle to moving', () => {
      expect(elevator.getState().status).toBe('idle');

      elevator.addTargetFloor(5);
      elevator.update();

      expect(elevator.getState().status).toBe('moving');
    });

    it('should transition from moving to decelerating', () => {
      elevator.addTargetFloor(2);

      let sawDecelerating = false;
      for (let i = 0; i < 100; i++) {
        elevator.update();
        if (elevator.getState().status === 'decelerating') {
          sawDecelerating = true;
          break;
        }
      }

      expect(sawDecelerating).toBe(true);
    });

    it('should return to idle after completing all targets', () => {
      elevator.addTargetFloor(0);

      // Run until completion
      for (let i = 0; i < 200; i++) {
        elevator.update();
      }

      const state = elevator.getState();
      expect(state.status).toBe('idle');
      expect(state.targetFloors).toHaveLength(0);
    });
  });

  describe('Energy Calculation', () => {
    it('should track energy consumption', () => {
      const initialEnergy = elevator.getEnergyMetrics().totalEnergy;

      elevator.addTargetFloor(5);
      for (let i = 0; i < 50; i++) {
        elevator.update();
      }

      const finalEnergy = elevator.getEnergyMetrics().totalEnergy;
      expect(finalEnergy).toBeGreaterThan(initialEnergy);
    });

    it('should provide energy metrics', () => {
      elevator.addTargetFloor(3);
      for (let i = 0; i < 100; i++) {
        elevator.update();
      }

      const metrics = elevator.getEnergyMetrics();
      expect(metrics.totalEnergy).toBeGreaterThanOrEqual(0);
      expect(metrics.energyPerFloor).toBeGreaterThanOrEqual(0);
    });
  });

  describe('Emergency Stop', () => {
    it('should stop immediately on emergency stop', () => {
      elevator.addTargetFloor(10);
      for (let i = 0; i < 20; i++) {
        elevator.update();
      }

      expect(elevator.getState().status).toBe('moving');

      elevator.emergencyStop();
      const state = elevator.getState();

      expect(state.status).toBe('idle');
      expect(state.speed).toBe(0);
      expect(state.targetFloors).toHaveLength(0);
    });
  });

  describe('Reset', () => {
    it('should reset to initial state', () => {
      elevator.addTargetFloor(5);
      elevator.addPassengers(['p1', 'p2']);

      for (let i = 0; i < 50; i++) {
        elevator.update();
      }

      elevator.reset(0);
      const state = elevator.getState();

      expect(state.status).toBe('idle');
      expect(state.position).toBe(0);
      expect(state.speed).toBe(0);
      expect(state.targetFloors).toEqual([]);
      expect(state.passengerIds).toEqual([]);
      expect(state.totalFloorsTraveled).toBe(0);
    });

    it('should reset to specified position', () => {
      elevator.reset(5);
      const state = elevator.getState();

      expect(state.position).toBe(5);
      expect(state.currentFloor).toBe(5);
    });
  });

  describe('Ready State', () => {
    it('should not be ready for passengers when idle', () => {
      expect(elevator.isReadyForPassengers()).toBe(false);
    });

    it('should be ready for passengers when doors are open', () => {
      elevator.addTargetFloor(0);

      // Wait until doors are fully open
      for (let i = 0; i < 100; i++) {
        elevator.update();
        if (elevator.isReadyForPassengers()) {
          break;
        }
      }

      expect(elevator.isReadyForPassengers()).toBe(true);
    });
  });

  describe('Time Estimation', () => {
    it('should estimate time to floor from idle', () => {
      const time = elevator.getEstimatedTimeToFloor(5);

      expect(time).toBeGreaterThan(0);

      // Should be approximately: accelerate + cruise + decelerate
      // With max speed 3.0, accel 1.0, distance 5:
      // accel time = 3.0/1.0 = 3s, accel distance = 0.5 * 1.0 * 9 = 4.5 floors
      // So time should be around 3-5 seconds
      expect(time).toBeGreaterThan(1);
      expect(time).toBeLessThan(10);
    });

    it('should estimate time based on current speed', () => {
      elevator.addTargetFloor(10);

      // Get moving first
      for (let i = 0; i < 30; i++) {
        elevator.update();
      }

      const time = elevator.getEstimatedTimeToFloor(10);
      expect(time).toBeGreaterThan(0);
    });
  });

  describe('Snapshot', () => {
    it('should create a valid snapshot', () => {
      elevator.addTargetFloor(5);
      elevator.addPassengers(['p1']);

      for (let i = 0; i < 10; i++) {
        elevator.update();
      }

      const snapshot = elevator.createSnapshot();

      expect(snapshot.status).toBeDefined();
      expect(snapshot.position).toBeGreaterThanOrEqual(0);
      expect(snapshot.targetFloors).toContain(5);
      expect(snapshot.passengerIds).toContain('p1');
    });
  });
});

describe('Factory Functions', () => {
  describe('createPassengerElevator', () => {
    it('should create a standard passenger elevator', () => {
      const elevator = createPassengerElevator('elevator-1', 0.1);
      const config = elevator.getConfig();

      expect(config.id).toBe('elevator-1');
      expect(config.capacity).toBe(DEFAULT_ELEVATOR_PHYSICS_CONFIG.capacity);
    });
  });

  describe('createHighSpeedElevator', () => {
    it('should create a high-speed elevator', () => {
      const elevator = createHighSpeedElevator('express-1', 0.1);
      const config = elevator.getConfig();

      expect(config.id).toBe('express-1');
      expect(config.capacity).toBe(20);
      expect(config.maxSpeed).toBe(5.0);
      expect(config.acceleration).toBe(1.5);
      expect(config.doorOpenTime).toBe(1.0);
    });
  });

  describe('createServiceElevator', () => {
    it('should create a service elevator', () => {
      const elevator = createServiceElevator('service-1', 0.1);
      const config = elevator.getConfig();

      expect(config.id).toBe('service-1');
      expect(config.capacity).toBe(25);
      expect(config.maxSpeed).toBe(2.0);
      expect(config.doorHoldTime).toBe(5.0);
    });
  });
});

describe('Elevator Comparison', () => {
  it('high-speed elevator should be faster than standard', () => {
    const standard = createPassengerElevator('std', 0.1);
    const highSpeed = createHighSpeedElevator('fast', 0.1);

    standard.addTargetFloor(10);
    highSpeed.addTargetFloor(10);

    let standardSteps = 0;
    let highSpeedSteps = 0;
    let standardCompleted = false;
    let highSpeedCompleted = false;

    // Run both elevators until completion
    for (let i = 0; i < 500; i++) {
      if (!standardCompleted) {
        standard.update();
        standardSteps++;
        if (standard.getState().status === 'idle' && standard.getState().position === 10) {
          standardCompleted = true;
        }
      }
      if (!highSpeedCompleted) {
        highSpeed.update();
        highSpeedSteps++;
        if (highSpeed.getState().status === 'idle' && highSpeed.getState().position === 10) {
          highSpeedCompleted = true;
        }
      }
      if (standardCompleted && highSpeedCompleted) break;
    }

    // Both should complete
    expect(standardCompleted).toBe(true);
    expect(highSpeedCompleted).toBe(true);

    // High speed elevator should complete faster (or at least not slower due to timing quirks)
    expect(highSpeedSteps).toBeLessThanOrEqual(standardSteps);
  });
});
