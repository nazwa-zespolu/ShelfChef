/**
 * Brings a barcode read by the scanner or typed by hand to the form used as the product key.
 * Whitespace is removed, and a 12-digit UPC-A gets a leading `0` to become the equivalent
 * EAN-13 (the check digit stays the same). Platforms disagree here: iOS reports UPC-A as
 * EAN-13 with the leading zero, Android reports the 12 digits, so both must map to one key.
 */
export function normalizeBarcode(code: string): string {
  const compact = code.replace(/\s/g, '');
  return /^\d{12}$/.test(compact) ? `0${compact}` : compact;
}

/** Checks an EAN-8 or EAN-13 code, including its check digit. */
export function isValidEAN(code: string): boolean {
  if (!/^\d+$/.test(code)) {
    return false;
  }

  if (code.length !== 8 && code.length !== 13) {
    return false;
  }

  const digits = code.split('').map(Number);
  const checksum = digits.pop() as number;
  const weightedSum = digits
    .reverse()
    .reduce((sum, digit, index) => sum + digit * (index % 2 === 0 ? 3 : 1), 0);
  const calculatedChecksum = (10 - (weightedSum % 10)) % 10;

  return calculatedChecksum === checksum;
}
