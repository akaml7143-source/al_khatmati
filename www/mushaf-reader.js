(function (global) {
  'use strict';
  const DEFAULT_DIGITS = '٠١٢٣٤٥٦٧٨٩';
  const defaultDigits = (value) => String(value).replace(/[0-9]/g, (digit) => DEFAULT_DIGITS[Number(digit)]);

  function renderPage(target, page, digitFormatter = defaultDigits) {
    if (!target || typeof target.querySelector !== 'function') throw new TypeError('عنصر المصحف غير صالح.');
    if (!page || !Array.isArray(page.lines)) throw new TypeError('بيانات صفحة المصحف غير صالحة.');
    const linesTarget = target.querySelector('#mushaf-page-lines');
    const surahTitle = target.querySelector('#mushaf-surah-title');
    const juzLabel = target.querySelector('#mushaf-juz-label');
    const pageNumber = target.querySelector('#mushaf-page-number');
    const pageLabel = target.querySelector('#mushaf-page-label');
    if (!linesTarget || !surahTitle || !juzLabel || !pageNumber || !pageLabel) {
      throw new TypeError('هيكل صفحة المصحف غير مكتمل.');
    }

    const fragment = document.createDocumentFragment();
    let renderedLines = 0;
    let renderedWords = 0;
    for (const line of page.lines) {
      if (!line || !['header', 'basmala', 'ayah-line'].includes(line.type)) {
        throw new TypeError('نوع سطر غير معروف في بيانات المصحف.');
      }
      const row = document.createElement('div');
      row.className = 'mushaf-line mushaf-line-' + line.type;
      row.dir = 'rtl';
      if (line.type === 'header' || line.type === 'basmala') {
        row.textContent = String(line.text || '');
      } else {
        if (!Array.isArray(line.words) || line.words.length === 0) throw new TypeError('كلمات سطر الآية غير صالحة.');
        line.words.forEach((word, index) => {
          if (!word || typeof word.text !== 'string' || !word.text) throw new TypeError('كلمة قرآنية غير صالحة.');
          const span = document.createElement('span');
          span.className = 'mushaf-word';
          span.textContent = word.text;
          if (typeof word.color === 'string' && /^#[0-9a-f]{6}$/i.test(word.color)) span.style.color = word.color;
          row.append(span);
          renderedWords += 1;
          if (word.endVerse) {
            const marker = document.createElement('span');
            marker.className = 'mushaf-ayah-mark';
            marker.textContent = ' ۝' + digitFormatter(word.ayah);
            row.append(marker);
          }
          if (index < line.words.length - 1) row.append(document.createTextNode('  '));
        });
      }
      fragment.append(row);
      renderedLines += 1;
    }

    linesTarget.replaceChildren(fragment);
    const fittedLines = [];
    for (const row of linesTarget.querySelectorAll('.mushaf-line-ayah-line')) {
      let size = Number.parseFloat(getComputedStyle(row).fontSize) || 16;
      const initial = size;
      while (row.scrollWidth > row.clientWidth + 1 && size > 12) {
        size = Math.max(12, size - 0.5);
        row.style.fontSize = size + 'px';
      }
      if (row.scrollWidth > row.clientWidth + 1) {
        row.style.letterSpacing = '-0.35px';
        while (row.scrollWidth > row.clientWidth + 1 && size > 11) {
          size = Math.max(11, size - 0.5);
          row.style.fontSize = size + 'px';
        }
      }
      fittedLines.push({ baseSize: initial, finalSize: size, width: row.clientWidth, scrollWidth: row.scrollWidth });
    }
    const surahName = String(page.surahName || (page.lines.find((item) => item.type === 'header')?.text || 'الفاتحة')).replace(/^سورة\s*/,'').trim();
    surahTitle.textContent = 'سورة ' + surahName;
    const juz = Number(page.juzNumber || 1);
    const juzNames = ['الأول','الثاني','الثالث','الرابع','الخامس','السادس','السابع','الثامن','التاسع','العاشر','الحادي عشر','الثاني عشر','الثالث عشر','الرابع عشر','الخامس عشر','السادس عشر','السابع عشر','الثامن عشر','التاسع عشر','العشرون','الحادي والعشرون','الثاني والعشرون','الثالث والعشرون','الرابع والعشرون','الخامس والعشرون','السادس والعشرون','السابع والعشرون','الثامن والعشرون','التاسع والعشرون','الثلاثون'];
    juzLabel.textContent = 'الجزء ' + (juzNames[juz - 1] || digitFormatter(juz));
    pageNumber.textContent = digitFormatter(page.page);
    pageLabel.textContent = 'الصفحة ' + digitFormatter(page.page) + ' من ٦٠٤';
    target.dataset.page = String(page.page || '');
    target.setAttribute('aria-label', 'صفحة المصحف ' + digitFormatter(page.page || ''));
    linesTarget.dataset.lineCount = String(renderedLines);
    return { page: Number(page.page) || 0, renderedLines, renderedWords, surahName, juzNumber: juz, fittedLines };
  }

  global.KhatmaMushaf = Object.freeze({ renderPage });
})(window);
