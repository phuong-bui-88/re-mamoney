import { parseLocalTransactions } from '@utils/localTransactionParser';

describe('parseLocalTransactions', () => {
  const today = (() => {
    const d = new Date();
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    return `${dd}-${mm}-${d.getFullYear()}`;
  })();

  it('parses a single shorthand item', () => {
    const result = parseLocalTransactions('coffee 30k');
    expect(result).toHaveLength(1);
    expect(result[0]).toEqual({
      description: 'coffee',
      amount: 30000,
      category: 'food',
      type: 'expense',
      date: today,
    });
  });

  it('parses multi-item shorthand with space separator', () => {
    const result = parseLocalTransactions('bánh canh 20k cơm gà 15k');
    expect(result).toHaveLength(2);
    expect(result[0].description).toBe('bánh canh');
    expect(result[0].amount).toBe(20000);
    expect(result[1].description).toBe('cơm gà');
    expect(result[1].amount).toBe(15000);
  });

  it('parses comma-separated items', () => {
    const result = parseLocalTransactions('lunch 80k, taxi 120k');
    expect(result).toHaveLength(2);
    expect(result[0].description).toBe('lunch');
    expect(result[0].amount).toBe(80000);
    expect(result[1].description).toBe('taxi');
    expect(result[1].amount).toBe(120000);
  });

  it('handles decimal amounts (e.g. 2.5k)', () => {
    const result = parseLocalTransactions('water 2.5k');
    expect(result).toHaveLength(1);
    expect(result[0].amount).toBe(2500);
  });

  it('handles m suffix (millions)', () => {
    const result = parseLocalTransactions('rent 5m');
    expect(result).toHaveLength(1);
    expect(result[0].amount).toBe(5000000);
  });

  it('handles tr suffix (triệu)', () => {
    const result = parseLocalTransactions('rent 5tr');
    expect(result).toHaveLength(1);
    expect(result[0].amount).toBe(5000000);
  });

  it('handles mixed k and m in same input', () => {
    const result = parseLocalTransactions('coffee 30k dinner 2.5m');
    expect(result).toHaveLength(2);
    expect(result[0].amount).toBe(30000);
    expect(result[1].amount).toBe(2500000);
  });

  it('returns empty array for input with no amounts', () => {
    expect(parseLocalTransactions('hello world')).toEqual([]);
  });

  it('returns empty array for amount-only input without description', () => {
    const result = parseLocalTransactions('50k');
    expect(result).toHaveLength(1);
    expect(result[0].description).toBe('Unknown');
    expect(result[0].amount).toBe(50000);
  });

  it('returns empty array for empty input', () => {
    expect(parseLocalTransactions('')).toEqual([]);
  });

  it('returns empty array for whitespace-only input', () => {
    expect(parseLocalTransactions('   ')).toEqual([]);
  });

  it('handles mixed comma and space separators', () => {
    const result = parseLocalTransactions('a 10k, b 20k c 30k');
    expect(result).toHaveLength(3);
    expect(result[0].amount).toBe(10000);
    expect(result[1].amount).toBe(20000);
    expect(result[2].amount).toBe(30000);
  });

  it('filters out zero-amount items', () => {
    const result = parseLocalTransactions('coffee 0k');
    expect(result).toEqual([]);
  });

  it('all items default to expense type and food category', () => {
    const result = parseLocalTransactions('a 10k b 20k');
    result.forEach((tx) => {
      expect(tx.type).toBe('expense');
      expect(tx.category).toBe('food');
    });
  });

  it('stamps the given day instead of today (day popup Add)', () => {
    const result = parseLocalTransactions('di choi 25k', new Date(2026, 11, 25));
    expect(result).toHaveLength(1);
    expect(result[0].date).toBe('25-12-2026');
  });

  it('defaults the stamped date to today', () => {
    const result = parseLocalTransactions('coffee 30k');
    expect(result[0].date).toBe(today);
  });

  it('handles Vietnamese text in descriptions', () => {
    const result = parseLocalTransactions('phở bò 35k trà sữa 25k');
    expect(result).toHaveLength(2);
    expect(result[0].description).toBe('phở bò');
    expect(result[0].amount).toBe(35000);
    expect(result[1].description).toBe('trà sữa');
    expect(result[1].amount).toBe(25000);
  });

  it('handles uppercase K suffix', () => {
    const result = parseLocalTransactions('coffee 30K');
    expect(result).toHaveLength(1);
    expect(result[0].amount).toBe(30000);
  });

  it('parses ca suffix as thousands (same as k)', () => {
    const result = parseLocalTransactions('Cơm sườn 86 ca');
    expect(result).toHaveLength(1);
    expect(result[0].description).toBe('Cơm sườn');
    expect(result[0].amount).toBe(86000);
  });

  it('multi-line input with ca splits each line correctly', () => {
    const input = 'Cơm sườn 86 ca\nKẹo 16k';
    const result = parseLocalTransactions(input);
    expect(result).toHaveLength(2);
    expect(result[0].description).toBe('Cơm sườn');
    expect(result[0].amount).toBe(86000);
    expect(result[1].description).toBe('Kẹo');
    expect(result[1].amount).toBe(16000);
  });

  it('parses full 8-item Vietnamese input with ca suffix', () => {
    const input = [
      'Hủ tiếu 25 K',
      'Cơm 60k',
      'Cơm sườn 86 ca',
      'Kẹo 16k',
      'Dầu gió 86 k',
      'Khoai lang 11 K',
      'Hủ tiếu 25 K',
      'Bánh bèo 15k',
    ].join('\n');
    const result = parseLocalTransactions(input);
    expect(result).toHaveLength(8);
    expect(result[2].description).toBe('Cơm sườn');
    expect(result[2].amount).toBe(86000);
    expect(result[3].description).toBe('Kẹo');
    expect(result[3].amount).toBe(16000);
  });

  it('ca at end of input without trailing newline', () => {
    const result = parseLocalTransactions('Trà 30 ca');
    expect(result).toHaveLength(1);
    expect(result[0].description).toBe('Trà');
    expect(result[0].amount).toBe(30000);
  });

  it('mixed suffixes k, ca, m, tr all work together', () => {
    const result = parseLocalTransactions('a 10k b 20 ca c 3m');
    expect(result).toHaveLength(3);
    expect(result[0].amount).toBe(10000);
    expect(result[1].amount).toBe(20000);
    expect(result[2].amount).toBe(3000000);
  });

  it('single shorthand still works (regression)', () => {
    const result = parseLocalTransactions('coffee 30k');
    expect(result).toHaveLength(1);
    expect(result[0].amount).toBe(30000);
  });

  it('comma-separated items still work (regression)', () => {
    const result = parseLocalTransactions('lunch 80k, taxi 120k');
    expect(result).toHaveLength(2);
    expect(result[0].amount).toBe(80000);
    expect(result[1].amount).toBe(120000);
  });

  describe('bare numbers and million units', () => {
    it('parses a bare number without suffix', () => {
      const result = parseLocalTransactions('Di hoc 150000');
      expect(result).toHaveLength(1);
      expect(result[0].description).toBe('Di hoc');
      expect(result[0].amount).toBe(150000);
    });

    it('parses a bare 8-digit number as millions', () => {
      const result = parseLocalTransactions('An sang 15000000');
      expect(result).toHaveLength(1);
      expect(result[0].amount).toBe(15000000);
    });

    it.each([
      ['Luong 15 trieu', 15000000],
      ['Luong 15tr', 15000000],
      ['Luong 15 triệu', 15000000],
      ['Xe 1.5tr', 1500000],
    ])('parses million unit: %s', (input, expected) => {
      const result = parseLocalTransactions(input);
      expect(result).toHaveLength(1);
      expect(result[0].amount).toBe(expected);
    });

    it.each([
      ['Di hoc 150.000', 150000],
      ['Nha 1.500.000', 1500000],
    ])('parses dotted thousands: %s', (input, expected) => {
      const result = parseLocalTransactions(input);
      expect(result).toHaveLength(1);
      expect(result[0].amount).toBe(expected);
    });

    it('parses mixed bare, k and tr items', () => {
      const result = parseLocalTransactions('Coffee 30k, Di hoc 150000, Ao 2tr');
      expect(result.map((r) => r.amount)).toEqual([30000, 150000, 2000000]);
    });

    it('ignores small bare numbers in the description', () => {
      const result = parseLocalTransactions('Lunch 2 people 50k');
      expect(result).toHaveLength(1);
      expect(result[0].amount).toBe(50000);
    });
  });
});
