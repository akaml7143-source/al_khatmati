(function attachKhatmaAttendanceStatistics(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.KhatmaAttendanceStatistics = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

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
    let completedStudents = 0;
    for (const student of students) {
      const pages = Array.isArray(student && student.completedPages)
        ? new Set(student.completedPages.map(Number).filter(page =>
            Number.isInteger(page) && page >= 1 && page <= pageLimit
          ))
        : new Set();
      totalPagesRead += pages.size;
      if (pages.size === pageLimit) completedStudents += 1;
    }
    return {
      totalStudents: students.length,
      totalPagesRead,
      workDays: countRecordedWorkDays(attendanceStorage, storagePrefix, firstDay, lastDay),
      completedStudents
    };
  }

  return {countRecordedWorkDays, calculateStudentStatistics};
});
