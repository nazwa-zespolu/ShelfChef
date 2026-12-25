import {isValidEAN, normalizeBarcode} from '../../src/domain/barcode';

describe('normalizeBarcode', () => {
  it('turns a 12-digit UPC-A into the equivalent EAN-13', () => {
    expect(normalizeBarcode('036000291452')).toBe('0036000291452');
    expect(isValidEAN(normalizeBarcode('036000291452'))).toBe(true);
  });

  it('leaves EAN-13 and EAN-8 codes unchanged', () => {
    expect(normalizeBarcode('5901234123457')).toBe('5901234123457');
    expect(normalizeBarcode('0036000291452')).toBe('0036000291452');
    expect(normalizeBarcode('96385074')).toBe('96385074');
  });

  it('removes whitespace before checking the length', () => {
    expect(normalizeBarcode(' 0360 0029 1452 ')).toBe('0036000291452');
    expect(normalizeBarcode('  ')).toBe('');
  });

  it('does not pad codes that are not 12 digits', () => {
    expect(normalizeBarcode('12345678901')).toBe('12345678901');
    expect(normalizeBarcode('03600029145A')).toBe('03600029145A');
  });
});

describe('isValidEAN', () => {
  it('accepts EAN-13 and EAN-8 codes with a correct check digit', () => {
    expect(isValidEAN('5901234123457')).toBe(true);
    expect(isValidEAN('96385074')).toBe(true);
  });

  it('rejects a wrong check digit, other lengths and non-digits', () => {
    expect(isValidEAN('5901234123458')).toBe(false);
    expect(isValidEAN('036000291452')).toBe(false);
    expect(isValidEAN('123')).toBe(false);
    expect(isValidEAN('590123412345A')).toBe(false);
  });
});
