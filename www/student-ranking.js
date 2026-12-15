'use strict';

function completedHeartCount(student, totalPages = 604) {
  if (!student || !Array.isArray(student.completedPages)) return 0;
  const completed = new Set();
  for (const rawPage of student.completedPages) {
    const page = Number(rawPage);
    if (Number.isInteger(page) && page >= 1 && page <= totalPages) completed.add(page);
  }
  return completed.size;
}

function normalizeStudentSearch(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي');
}

function rankStudents(students, totalPages = 604) {
  const source = Array.isArray(students) ? students : [];
  return source
    .map((student, originalIndex) => ({
      student,
      originalIndex,
      completedCount: completedHeartCount(student, totalPages)
    }))
    .sort((left, right) =>
      (right.completedCount - left.completedCount) ||
      (left.originalIndex - right.originalIndex)
    )
    .map((entry, index) => ({ ...entry, rank: index + 1 }));
}

function filterRankedStudents(rankedStudents, query) {
  const needle = normalizeStudentSearch(query);
  const ranked = Array.isArray(rankedStudents) ? rankedStudents : [];
  if (!needle) return ranked;
  return ranked.filter(({ student }) => normalizeStudentSearch(student && student.name).includes(needle));
}

const KhatmaStudentRanking = Object.freeze({
  completedHeartCount,
  normalizeStudentSearch,
  rankStudents,
  filterRankedStudents
});

if (typeof module !== 'undefined' && module.exports) {
  module.exports = KhatmaStudentRanking;
} else if (typeof globalThis !== 'undefined') {
  globalThis.KhatmaStudentRanking = KhatmaStudentRanking;
}
