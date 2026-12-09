import { describe, expect, it } from 'vitest';
import { createSeedData } from '../../data/seedData';
import { evaluateStudentEligibility } from '../eligibility';

describe('eligibility gate', () => {
  it('marks student Eligible when theory >= 75%, clinical = 100%, and fees cleared', () => {
    const seed = createSeedData();
    const stu = seed.students.find((s) => s.id === 'stu-01')!;
    const att = seed.attendance.find((a) => a.studentId === 'stu-01')!;
    const res = evaluateStudentEligibility(stu, att);
    expect(res.theoryMet).toBe(true);
    expect(res.clinicalMet).toBe(true);
    expect(res.feeCleared).toBe(true);
    expect(res.status).toBe('Eligible');
  });

  it('marks Hold: Attendance Shortage when theory < 75% or clinical < 100%', () => {
    const seed = createSeedData();
    const stu = seed.students.find((s) => s.id === 'stu-03')!;
    const att = seed.attendance.find((a) => a.studentId === 'stu-03')!;
    const res = evaluateStudentEligibility(stu, att);
    expect(res.theoryPercent).toBe(68);
    expect(res.clinicalPercent).toBe(90);
    expect(res.theoryMet).toBe(false);
    expect(res.clinicalMet).toBe(false);
    expect(res.status).toBe('Hold: Attendance Shortage');
  });

  it('marks Hold: Fee Pending when student has unpaid balance', () => {
    const seed = createSeedData();
    const stu = seed.students.find((s) => s.id === 'stu-02')!;
    const att = seed.attendance.find((a) => a.studentId === 'stu-02')!;
    const res = evaluateStudentEligibility(stu, att);
    expect(res.feeCleared).toBe(false);
    expect(res.balanceDue).toBe(12500);
    expect(res.status).toBe('Hold: Fee Pending');
  });

  it('marks Principal Override when attendance shortage is condoned and fees are cleared', () => {
    const seed = createSeedData();
    const stu = seed.students.find((s) => s.id === 'stu-08')!;
    const att = seed.attendance.find((a) => a.studentId === 'stu-08')!;
    const res = evaluateStudentEligibility(stu, att);
    expect(res.theoryPercent).toBe(70);
    expect(res.feeCleared).toBe(true);
    expect(res.status).toBe('Principal Override');
  });
});
