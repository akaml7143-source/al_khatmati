(function attachKhatmaAttendanceStatistics(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.KhatmaAttendanceStatistics = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // Per-page ayah totals derived from the immutable KFGQPC Hafs TSV.
  const PAGE_AYAH_COUNTS = Object.freeze([7,5,11,8,5,8,11,9,4,8,7,7,5,5,8,4,7,7,7,8,7,4,8,10,6,7,5,5,4,6,6,8,5,4,5,6,3,4,8,3,4,4,3,5,5,5,7,1,4,9,6,7,7,8,8,7,9,9,7,6,8,9,8,7,6,11,8,8,5,4,8,8,7,6,8,6,6,5,3,5,4,3,7,4,7,7,8,6,9,5,7,5,3,7,4,8,8,6,7,6,7,7,8,8,5,3,3,4,4,4,6,8,5,5,4,5,7,7,6,6,6,7,6,8,5,5,7,8,10,9,8,9,8,7,9,5,8,9,4,7,9,8,6,7,6,5,4,5,6,8,11,11,8,7,6,8,6,10,6,8,6,8,9,16,10,7,6,6,6,4,4,7,8,9,8,11,8,8,9,8,7,5,7,9,8,6,6,7,7,6,5,5,4,7,7,7,7,4,7,7,7,6,7,5,6,5,7,6,8,6,5,8,9,11,8,9,8,10,9,9,8,7,7,9,9,8,8,9,9,10,7,9,11,9,10,10,8,8,7,6,9,11,6,9,8,9,8,8,5,8,5,10,6,8,6,5,8,6,9,9,10,15,16,20,19,20,15,8,12,8,8,12,10,8,7,8,6,9,8,8,10,7,10,10,11,11,9,8,9,11,10,8,11,11,5,7,7,11,8,8,13,9,14,13,11,14,13,13,13,12,19,15,25,14,13,12,11,11,15,12,10,10,14,11,9,13,15,9,9,11,11,5,10,8,7,8,8,9,9,8,6,17,10,15,17,15,15,15,14,10,10,7,4,5,7,10,5,3,5,9,9,12,11,12,12,10,19,20,21,23,28,25,23,24,23,21,13,9,13,9,11,8,13,12,10,8,8,7,7,8,7,9,11,7,7,10,8,9,7,8,7,7,11,11,10,9,8,9,9,10,11,8,9,6,11,9,10,6,9,7,8,5,8,7,4,8,11,7,7,8,9,8,9,9,8,7,12,8,6,13,15,13,14,16,13,24,27,25,26,24,27,29,16,10,16,19,22,10,5,11,10,9,7,9,11,7,8,9,9,8,7,9,9,8,11,8,11,9,9,9,8,8,10,5,7,9,13,7,12,12,11,14,13,13,16,18,21,20,13,9,10,10,9,6,8,7,11,8,10,9,9,6,8,5,5,7,7,15,20,16,24,21,23,17,18,26,18,24,21,22,22,24,27,27,34,26,23,8,7,6,5,6,5,10,4,6,7,8,5,6,7,9,8,7,7,9,9,5,7,7,5,12,14,19,27,18,26,28,29,15,18,13,15,19,18,30,28,26,20,25,31,30,25,31,42,29,25,28,27,22,32,30,23,27,29,26,27,12,18,21,17,14,14,15]);
  const TOTAL_AYAH_COUNT = PAGE_AYAH_COUNTS.reduce((sum, count) => sum + count, 0);

  function pageAyahCount(page) {
    const number = Number(page);
    return Number.isInteger(number) && number >= 1 && number <= PAGE_AYAH_COUNTS.length
      ? PAGE_AYAH_COUNTS[number - 1] : 0;
  }

  function countRecordedWorkDays(storage, storagePrefix, firstDay, lastDay) {
    if (!storage || typeof storage.key !== 'function' || typeof storage.getItem !== 'function') return 0;
    const countedDays = new Set();
    const storageLength = Number(storage.length);
    if (!Number.isSafeInteger(storageLength) || storageLength < 1) return 0;
    for (let index = 0; index < storageLength; index += 1) {
      let key = '';
      try { key = storage.key(index) || ''; } catch (_) { continue; }
      if (!key.startsWith(storagePrefix)) continue;
      const date = key.slice(storagePrefix.length);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < firstDay || date > lastDay) continue;
      const [year, month, day] = date.split('-').map(Number);
      const validDate = new Date(Date.UTC(year, month - 1, day));
      if (validDate.toISOString().slice(0, 10) !== date) continue;
      try {
        const raw = storage.getItem(key);
        if (typeof raw !== 'string' || !raw) continue;
        const parsed = JSON.parse(raw);
        const names = Array.isArray(parsed)
          ? parsed
          : (parsed && Array.isArray(parsed.names) ? parsed.names : []);
        if (names.some((name) => typeof name === 'string' && name.trim().length > 0)) {
          countedDays.add(date);
        }
      } catch (_) {
        // Unreadable attendance entries are not counted as workdays.
      }
    }
    return countedDays.size;
  }

  function calculateStudentStatistics(records, attendanceStorage, storagePrefix, firstDay, lastDay, totalPages) {
    const students = Array.isArray(records) ? records : [];
    const pageLimit = Number.isSafeInteger(totalPages) && totalPages > 0 ? totalPages : 604;
    let totalPagesRead = 0;
    let totalAyahsRead = 0;
    for (const student of students) {
      const pages = Array.isArray(student && student.completedPages)
        ? new Set(student.completedPages.map(Number).filter(page =>
            Number.isInteger(page) && page >= 1 && page <= pageLimit
          ))
        : new Set();
      totalPagesRead += pages.size;
      for (const page of pages) totalAyahsRead += pageAyahCount(page);
    }
    return {
      totalStudents: students.length,
      totalPagesRead,
      workDays: countRecordedWorkDays(attendanceStorage, storagePrefix, firstDay, lastDay),
      totalAyahsRead
    };
  }

  return {countRecordedWorkDays, calculateStudentStatistics, pageAyahCount, totalAyahCount: TOTAL_AYAH_COUNT};
});
