export const fold = text => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd');

// Search is a literal substring match, including spaces, across Vietnamese NFC/NFD text.
const groups = {
  a: 'aáàảãạăắằẳẵặâấầẩẫậ', e: 'eéèẻẽẹêếềểễệ', i: 'iíìỉĩị',
  o: 'oóòỏõọôốồổỗộơớờởỡợ', u: 'uúùủũụưứừửữự', y: 'yýỳỷỹỵ', d: 'dđ'
};
const foldChar = Object.entries(groups).map(([base, chars]) =>
  "WHEN instr('" + chars + chars.toUpperCase() + "', ch) > 0 THEN '" + base + "'"
).join(' ');

// Column names originate in the route's fixed allowlist. Bind the user term separately.
export function containsFolded(column) {
  return `instr((WITH RECURSIVE letters(pos,ch) AS (
    SELECT 1,substr(${column},1,1) WHERE length(${column})>0
    UNION ALL SELECT pos+1,substr(${column},pos+1,1) FROM letters WHERE pos<length(${column})
  ) SELECT group_concat(CASE WHEN unicode(ch) BETWEEN 768 AND 879 THEN '' ${foldChar} ELSE lower(ch) END,'') FROM letters),?)>0`;
}
