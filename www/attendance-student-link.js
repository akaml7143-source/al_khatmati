(function (root) {
  'use strict';

  function normalizeName(value) {
    return String(value == null ? '' : value)
      .normalize('NFKC')
      .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ؤ/g, 'و')
      .replace(/ئ/g, 'ي')
      .replace(/[،,؛;:!؟?()[\]{}"'’]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .toLocaleLowerCase('ar');
  }

  function validateFullName(value) {
    const normalized = normalizeName(value);
    if (!normalized) return { valid: false, status: 'empty' };
    const parts = normalized.split(' ').filter(Boolean);
    if (parts.length < 3) return { valid: false, status: 'incomplete', parts };
    const validPart = /^\p{L}{2,}(?:[-'’]\p{L}{2,})*$/u;
    if (!parts.every((part) => validPart.test(part))) return { valid: false, status: 'invalid-part', parts };
    if (new Set(parts).size < 2) return { valid: false, status: 'repeated', parts };
    return { valid: true, status: 'valid', parts };
  }

  function matchStudentName(students, value) {
    const normalized = normalizeName(value);
    if (!normalized) return { status: 'empty' };
    if (normalized.split(' ').length < 3) return { status: 'incomplete' };

    const matches = (Array.isArray(students) ? students : []).filter((student) => {
      if (!student || typeof student.name !== 'string') return false;
      const candidate = normalizeName(student.name);
      return candidate === normalized && candidate.split(' ').length >= 3;
    });

    if (matches.length === 1) return { status: 'matched', student: matches[0] };
    if (matches.length > 1) return { status: 'ambiguous', matches };
    return { status: 'not-found' };
  }

  function resolveStudentLink(students, studentId, value) {
    if (typeof studentId === 'string' && studentId.trim()) {
      const student = (Array.isArray(students) ? students : [])
        .find((item) => item && String(item.id) === studentId);
      return student ? { status: 'matched', student, source: 'id' } : { status: 'stale-id' };
    }
    const result = matchStudentName(students, value);
    return result.status === 'matched' ? { ...result, source: 'legacy-name' } : result;
  }

  const api = Object.freeze({ normalizeName, validateFullName, matchStudentName, resolveStudentLink });
  root.KhatmaAttendanceStudentLink = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
