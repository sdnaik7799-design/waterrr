import { describe, expect, it } from 'vitest';
import { formatRelativeTime, SCENARIOS } from '../utils/format';

describe('AquaSentinel frontend utilities', () => {
  it('defines all 8 required simulation scenarios', () => {
    const ids = SCENARIOS.map((s) => s.id);
    expect(ids).toEqual([
      'NORMAL_FLOW',
      'NO_FLOW',
      'PIPE_LEAKAGE',
      'TANK_LEAKAGE',
      'LOW_TANK',
      'FULL_TANK',
      'MOTOR_FAILURE',
      'SYSTEM_RECOVERY',
    ]);
  });

  it('formats recent relative timestamps gracefully', () => {
    expect(formatRelativeTime(null)).toBe('Never');
    expect(formatRelativeTime(new Date().toISOString())).toBe('Just now');
  });
});
