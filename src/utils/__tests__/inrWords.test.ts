import { describe, expect, it } from 'vitest';
import { formatINR, sumFeeBreakdown, toIndianCurrencyWords } from '../inrWords';

describe('inrWords', () => {
  it('converts 0 to Zero Rupees Only', () => {
    expect(toIndianCurrencyWords(0)).toBe('Zero Rupees Only');
  });

  it('converts 6250 into Six Thousand Two Hundred Fifty Rupees Only', () => {
    expect(toIndianCurrencyWords(6250)).toBe(
      'Six Thousand Two Hundred Fifty Rupees Only',
    );
  });

  it('converts 125430 using Indian Lakh grouping', () => {
    expect(toIndianCurrencyWords(125430)).toBe(
      'One Lakh Twenty Five Thousand Four Hundred Thirty Rupees Only',
    );
  });

  it('converts 1000000 to Ten Lakh Rupees Only', () => {
    expect(toIndianCurrencyWords(1000000)).toBe('Ten Lakh Rupees Only');
  });

  it('formats INR figures and sums 6 fee heads accurately', () => {
    expect(formatINR(6250)).toBe('₹6,250');
    expect(
      sumFeeBreakdown({
        admission: 2500,
        tuition: 28000,
        examination: 3500,
        clinicalPosting: 4500,
        university: 4500,
        miscellaneous: 2000,
      }),
    ).toBe(45000);
  });
});
