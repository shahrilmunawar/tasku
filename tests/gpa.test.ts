import { describe, expect, it } from 'vitest';
import {
  GRADE_SCALE,
  Semester,
  calculateCumulativeGpa,
  calculatePredictedGpa,
  calculateRequiredIpsForTarget,
  calculateSemesterSummary,
  calculateWeeklyFocusBreakdown,
} from '../src/types/academic';

describe('GPA & IPS Weighted SKS Calculation', () => {
  it('handles empty course and empty semester lists gracefully', () => {
    expect(calculateSemesterSummary([])).toEqual({
      totalSks: 0,
      totalPoints: 0,
      ips: 0,
    });

    expect(calculateCumulativeGpa([])).toEqual({
      totalSks: 0,
      ipk: 0,
      progression: [],
    });
  });

  it('calculates exact SKS-weighted IPS for a single semester', () => {
    const summary = calculateSemesterSummary([
      { id: 'c1', name: 'Algoritma', sks: 4, gradeLetter: 'A' }, // 4 * 4.0 = 16.0
      { id: 'c2', name: 'Kalkulus', sks: 3, gradeLetter: 'A-' }, // 3 * 3.7 = 11.1
      { id: 'c3', name: 'Fisika', sks: 3, gradeLetter: 'B+' }, // 3 * 3.3 = 9.9
    ]);

    expect(summary.totalSks).toBe(10);
    expect(summary.totalPoints).toBeCloseTo(37.0, 4);
    expect(summary.ips).toBeCloseTo(3.7, 4);
  });

  it('supports all grade scale values from A (4.00) down to E (0.00)', () => {
    expect(GRADE_SCALE.A).toBe(4.0);
    expect(GRADE_SCALE['A-']).toBe(3.7);
    expect(GRADE_SCALE['B+']).toBe(3.3);
    expect(GRADE_SCALE.B).toBe(3.0);
    expect(GRADE_SCALE['B-']).toBe(2.7);
    expect(GRADE_SCALE['C+']).toBe(2.3);
    expect(GRADE_SCALE.C).toBe(2.0);
    expect(GRADE_SCALE.D).toBe(1.0);
    expect(GRADE_SCALE.E).toBe(0.0);
  });

  it('calculates cumulative IPK weighted across semesters ordered by semester.order', () => {
    const semesters: Semester[] = [
      {
        id: 'sem-2',
        userId: 'u1',
        name: 'Semester 2',
        order: 2,
        courses: [
          { id: 'c3', name: 'Struktur Data', sks: 4, gradeLetter: 'B' }, // 12.0
        ],
      },
      {
        id: 'sem-1',
        userId: 'u1',
        name: 'Semester 1',
        order: 1,
        courses: [
          { id: 'c1', name: 'Pemrograman', sks: 4, gradeLetter: 'A' }, // 16.0
          { id: 'c2', name: 'Logika', sks: 2, gradeLetter: 'A' }, // 8.0 -> 24 / 6 = 4.00
        ],
      },
    ];

    const result = calculateCumulativeGpa(semesters);
    expect(result.totalSks).toBe(10);
    // Total points = 24 + 12 = 36 / 10 = 3.60
    expect(result.ipk).toBeCloseTo(3.6, 4);
    expect(result.progression.map((p) => p.semesterName)).toEqual(['Semester 1', 'Semester 2']);
    expect(result.progression[0]).toMatchObject({ ips: 4.0, cumulativeIpk: 4.0, sks: 6 });
    expect(result.progression[1]).toMatchObject({ ips: 3.0, cumulativeIpk: 3.6, sks: 4 });
  });

  it('projects IPK and computes required IPS for target IPK accurately', () => {
    const semesters: Semester[] = [
      {
        id: 'sem-1',
        userId: 'u1',
        name: 'Semester 1',
        order: 1,
        courses: [{ id: 'c1', name: 'Algoritma', sks: 10, gradeLetter: 'B' }], // 30 pts, 10 sks => IPK 3.00
      },
    ];

    const predicted = calculatePredictedGpa(semesters, [{ sks: 10, gradeLetter: 'A' }]); // +40 pts => 70 / 20 = 3.50
    expect(predicted.currentIpk).toBeCloseTo(3.0, 4);
    expect(predicted.plannedIps).toBeCloseTo(4.0, 4);
    expect(predicted.projectedTotalSks).toBe(20);
    expect(predicted.projectedIpk).toBeCloseTo(3.5, 4);

    const req = calculateRequiredIpsForTarget(10, 30, 10, 3.5);
    expect(req.requiredIps).toBeCloseTo(4.0, 4);
    expect(req.achievable).toBe(true);

    const impossible = calculateRequiredIpsForTarget(10, 30, 10, 3.8);
    expect(impossible.achievable).toBe(false);
  });

  it('aggregates weekly focus minutes and sessions within Monday–Sunday range', () => {
    // Reference: Thursday 2026-11-12 => Monday is 2026-11-09, Sunday is 2026-11-15
    const ref = new Date('2026-11-12T10:00:00');
    const breakdown = calculateWeeklyFocusBreakdown(
      [
        { id: 'f1', date: '2026-11-09', startedAt: '2026-11-09T09:00:00Z', minutes: 25 },
        { id: 'f2', date: '2026-11-12', startedAt: '2026-11-12T09:00:00Z', minutes: 50 },
        { id: 'f3', date: '2026-11-01', startedAt: '2026-11-01T09:00:00Z', minutes: 25 }, // previous week
      ],
      ref,
    );

    expect(breakdown.totalWeekMinutes).toBe(75);
    expect(breakdown.totalWeekSessions).toBe(2);
    expect(breakdown.days[0]).toMatchObject({ label: 'Sen', minutes: 25, sessions: 1 });
    expect(breakdown.days[3]).toMatchObject({ label: 'Kam', minutes: 50, sessions: 1 });
  });
});
