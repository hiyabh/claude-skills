// Hebrew genre and receipt keywords for upstream scripts/common.mjs: [old, new].
export const MARK = "CATEGORIES_HE";
export const REPLACEMENTS = [
 [
  "export function categorize(text) {\n  if (!text) return 'Everything else';\n  const t = text.toLowerCase();\n  let cat = null, best = 0;\n  for (const [name, re] of CATEGORIES) { const m = t.match(re); if (m && m.length > best) { best = m.length; cat = name; } }\n  return cat || 'Everything else';\n}",
  "// Hebrew keywords per genre. No \\b: JS word boundaries are ASCII-only, and Hebrew prefixes glue onto words.\nexport const CATEGORIES_HE = {\n  'Building apps & sites': /(אתר|אפליקצי|דף נחיתה|ממשק|קומפוננט|דשבורד|משחק|פיצ'ר|תבנה|לבנות|בנה לי)/g,\n  'Fixing bugs': /(באג|שגיאה|שגיאות|תקלה|לא עובד|נשבר|תתקן|לתקן|תיקון)/g,\n  'Automation & agents': /(אוטומצי|סוכן|סוכנים|בוט|תזמון|מתוזמ)/g,\n  'Writing & content': /(תכתוב|לכתוב|כתיבה|מכתב|פוסט|מייל|מאמר|תסריט|דרשה|שיעור|ספר|פרק|תנסח|ניסוח|כותרת)/g,\n  'Data & analysis': /(נתונים|ניתוח|אקסל|גיליון|טבלה|דוח|דו\"ח|תזרים|סטטיסטיק)/g,\n  'Research & learning': /(מחקר|תסביר|הסבר|מה זה|ללמוד|השוואה|תסכם|סכם)/g,\n  'Design & media': /(עיצוב|תעצב|לוגו|תמונה|תמונות|סרטון|וידאו|אנימציה|פונט|מיתוג|הדמיה|מצגת)/g,\n  'DevOps & setup': /(פריסה|תפרוס|להתקין|התקנה|תתקין|הגדרות|שרת|דומיין)/g,\n  'Refactoring & cleanup': /(ריפקטור|לסדר|תסדר|לארגן|תארגן|שינוי שם|לפשט)/g,\n  'Testing & review': /(בדיקה|בדיקות|תבדוק|לבדוק|סקירה|אימות|תאמת)/g,\n};\n\nexport function categorize(text) {\n  if (!text) return 'Everything else';\n  const t = text.toLowerCase();\n  let cat = null, best = 0;\n  for (const [name, re] of CATEGORIES) {\n    const n = (t.match(re) || []).length + (t.match(CATEGORIES_HE[name]) || []).length;\n    if (n > best) { best = n; cat = name; }\n  }\n  return cat || 'Everything else';\n}"
 ],
 [
  "if (/\\b(please|pls|plz)\\b/.test(low)) A.please++;",
  "if (/\\b(please|pls|plz)\\b/.test(low) || /בבקשה/.test(low)) A.please++;"
 ],
 [
  "if (/\\b(thank you|thanks|thx|ty|appreciate it)\\b/.test(low)) A.thanks++;",
  "if (/\\b(thank you|thanks|thx|ty|appreciate it)\\b/.test(low) || /תודה/.test(low)) A.thanks++;"
 ],
 [
  "if (/\\b(sorry|my bad|apologies)\\b/.test(low)) A.sorry++;",
  "if (/\\b(sorry|my bad|apologies)\\b/.test(low) || /סליחה/.test(low)) A.sorry++;"
 ],
 [
  "|try again|you broke|nope)\\b/.test(low)) A.pushback++;",
  "|try again|you broke|nope)\\b/.test(low) || /(זה לא נכון|עדיין לא עובד|לא מה שביקשתי|טעית|זה לא עובד)/.test(low)) A.pushback++;"
 ],
 [
  "|awesome|insane)\\b/.test(low)) A.wow++;",
  "|awesome|insane)\\b/.test(low) || /(וואו|מדהים|מושלם|מעולה|יפהפה)/.test(low)) A.wow++;"
 ],
 [
  "if (/absolutely right/i.test(text)) A.absolutelyRight++;",
  "if (/absolutely right|צודק לגמרי|אתה צודק/i.test(text)) A.absolutelyRight++;"
 ]
];
