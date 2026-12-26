(function (global) {
  'use strict';
  const toArabicDigits = (value) => String(value).replace(/[0-9]/g, (digit) => '٠١٢٣٤٥٦٧٨٩'[Number(digit)]);
  function renderPage(target, page, digitFormatter = toArabicDigits) {
    if (!target || typeof target.replaceChildren !== 'function') throw new TypeError('عنصر عرض المصحف غير صالح.');
    if (!page || !Array.isArray(page.lines)) throw new TypeError('بيانات صفحة المصحف غير صالحة.');
    const fragment = document.createDocumentFragment();
    let renderedLines = 0;
    for (const line of page.lines) {
      if (!line || !['header', 'basmala', 'ayah-line'].includes(line.type)) throw new TypeError('نوع سطر غير معروف في بيانات المصحف.');
      const row = document.createElement('div');
      row.className = 'mushaf-line mushaf-line-' + line.type;
      if (line.type === 'header' || line.type === 'basmala') {
        row.textContent = String(line.text || '');
      } else {
        if (!Array.isArray(line.words)) throw new TypeError('كلمات سطر الآية غير صالحة.');
        line.words.forEach((word, index) => {
          if (!word || typeof word.text !== 'string') throw new TypeError('كلمة قرآنية غير صالحة.');
          const span = document.createElement('span');
          span.className = 'mushaf-word';
          span.textContent = word.text;
          if (typeof word.color === 'string' && /^#[0-9a-f]{6}$/i.test(word.color)) span.style.color = word.color;
          row.append(span);
          if (word.endVerse) {
            const mark = document.createElement('span');
            mark.className = 'mushaf-ayah-mark';
            mark.textContent = ' ﴿' + digitFormatter(word.ayah) + '﴾';
            row.append(mark);
          }
          if (index < line.words.length - 1) row.append(document.createTextNode(' '));
        });
      }
      fragment.append(row);
      renderedLines += 1;
    }
    target.replaceChildren(fragment);
    target.dataset.page = String(page.page || '');
    target.setAttribute('aria-label', 'صفحة المصحف ' + digitFormatter(page.page || ''));
    return { page: Number(page.page) || 0, renderedLines };
  }
  global.KhatmaMushaf = Object.freeze({ renderPage });
})(window);
