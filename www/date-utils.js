(function (root) {
  'use strict';
  const arabicDigits = '٠١٢٣٤٥٦٧٨٩';
  const persianDigits = '۰۱۲۳۴۵۶۷۸۹';

  function toLatinDigits(value) {
    return String(value)
      .replace(/[٠-٩]/g, (digit) => String(arabicDigits.indexOf(digit)))
      .replace(/[۰-۹]/g, (digit) => String(persianDigits.indexOf(digit)));
  }

  function toArabicDigits(value) {
    return String(value).replace(/[0-9]/g, (digit) => arabicDigits[Number(digit)]);
  }

  function formatArabic(value) {
    const normalized = normalize(value);
    if (!normalized) return '';
    const parts = normalized.split('-');
    return parts.map((part, index) => toArabicDigits(index === 0 ? part : part.padStart(2, '0'))).join('/');
  }

  function normalize(value) {
    if (typeof value !== 'string') return null;
    const input = toLatinDigits(value).trim();
    if (!input) return null;

    let year, month, day;
    let match = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(input);
    if (match) {
      year = Number(match[1]); month = Number(match[2]); day = Number(match[3]);
    } else {
      match = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(input);
      if (!match) return null;
      day = Number(match[1]); month = Number(match[2]); year = Number(match[3]);
    }

    if (!Number.isInteger(year) || year < 1 || year > 9999) return null;
    if (!Number.isInteger(month) || month < 1 || month > 12) return null;
    if (!Number.isInteger(day) || day < 1 || day > 31) return null;

    const date = new Date(0);
    date.setHours(0, 0, 0, 0);
    date.setFullYear(year, month - 1, day);
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;

    return String(year).padStart(4, '0') + '-' + String(month).padStart(2, '0') + '-' + String(day).padStart(2, '0');
  }

  root.KhatmaDateUtils = Object.freeze({ normalize, formatArabic });
})(globalThis);
