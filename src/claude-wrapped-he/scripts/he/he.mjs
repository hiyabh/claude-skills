// Hebrew localization of the Wrapped data: personalities, genres, clock and legend labels.
// Applied after the stats are computed, so the scoring stays identical to the English build.

const PERSONAS = {
  architect: ['האדריכל', 'באת לבנות, ובנית הרבה.',
    'רוב הזמן שלך עם Claude הלך על יצירה: קבצים חדשים, עריכות גדולות ומערכות שלמות. אתה חושב בשרטוטים, ו-Claude מניח את הלבנים.'],
  owl: ['ינשוף הלילה', 'הרעיונות הטובים שלך מגיעים אחרי שמחשיך.',
    'חלק גדול מהפרומפטים שלך נשלחו אחרי תשע בערב. כשכולם כבר ישנו, אתה ו-Claude עוד עבדתם.'],
  lark: ['המשכים קום', 'קפה, ואז Claude.',
    'את העבודה הטובה שלך אתה עושה לפני שרוב האנשים פותחים את המחשב. הבוקר הוא הזמן החזק שלך.'],
  delegator: ['המנהל', 'למה לעבוד לבד כשאפשר להפעיל צוות?',
    'הפעלת סוכני משנה כמו מנהל עם תקציב גיוס בלי תקרה. אצלך Claude הוא צוות שלם ולא עוד צ\'אט.'],
  shipper: ['המשגר', 'מה שלא נכנס לקומיט, לא קרה.',
    'הסשנים שלך נגמרים בקומיט. אתה עובד עם Claude כמו עם שותף שצריך להוציא דברים לאוויר.'],
  toolsmith: ['נפח הכלים', 'בנית את הכלים שבונים את כל השאר.',
    'סקילים, פקודות ומחברים מריצים את העבודה שלך. הפכת את Claude למכונה שתפורה עליך.'],
  marathoner: ['רץ המרתון', 'אתה לא פותח סשן, אתה עובר לגור בו.',
    'הסשנים שלך ארוכים ועמוקים. כשאתה תופס בעיה, אתה נשאר איתה עד שהיא נפתרת.'],
  speedrunner: ['הספרינטר', 'נכנס, גומר, הבא בתור.',
    'הרבה סשנים קצרים וחדים. אתה יודע מה אתה רוצה, מבקש אותו וממשיך הלאה.'],
  wordsmith: ['אמן המילים', 'למקלדת שלך יש קול.',
    'תסריטים, פוסטים, מיילים וראשי פרקים. Claude היה השנה שותף הכתיבה שלך יותר משהיה שותף הקוד.'],
  detective: ['הבלש', 'שום באג לא שורד אותך.',
    'השנה רדפת אחרי מה שנשבר ולמה. הודעת שגיאה לא מבהילה אותך, היא מראה לך איפה לחפש.'],
  explorer: ['החוקר', 'פרויקט חדש בכל מצמוץ.',
    'קפצת בין יותר פרויקטים ממה שרוב האנשים פוגשים בקריירה שלמה. הסקרנות מנהלת אצלך את העניינים.'],
  diplomat: ['הדיפלומט', 'נימוס, גם מול מכונה.',
    'אמרת בבקשה ותודה יותר כמעט מכל אחד. אם הבינה המלאכותית תשתלט יום אחד, אתה ברשימה הבטוחה.'],
};

const PERSONA_BY_EN = {
  'The Architect': 'architect', 'The Night Owl': 'owl', 'The Early Bird': 'lark', 'The Delegator': 'delegator',
  'The Shipper': 'shipper', 'The Toolsmith': 'toolsmith', 'The Marathoner': 'marathoner', 'The Speedrunner': 'speedrunner',
  'The Wordsmith': 'wordsmith', 'The Detective': 'detective', 'The Explorer': 'explorer', 'The Diplomat': 'diplomat',
};

const GENRES = {
  'Building apps & sites': 'בניית אפליקציות ואתרים', 'Fixing bugs': 'תיקון באגים', 'Automation & agents': 'אוטומציה וסוכנים',
  'Writing & content': 'כתיבה ותוכן', 'Data & analysis': 'נתונים וניתוח', 'Research & learning': 'מחקר ולמידה',
  'Design & media': 'עיצוב ומדיה', 'DevOps & setup': 'התקנה ופריסה', 'Refactoring & cleanup': 'סידור קוד',
  'Testing & review': 'בדיקות וסקירה', 'Everything else': 'כל השאר',
};

const LEGEND = { B: 'בונה', R: 'קורא', D: 'מנהל', S: 'סולו', O: 'ינשוף', L: 'משכים', M: 'מרתון', Q: 'זריז' };
const TRAITS = { 'Builder': 'בונה', 'Night owl': 'לילה', 'Delegator': 'ניהול', 'Marathoner': 'מרתון' };
const CLOCK = {
  'Night Owl': 'ינשוף לילה', 'Early Bird': 'משכים קום', 'Morning Builder': 'איש של בוקר',
  'Afternoon Grinder': 'איש של צהריים', 'Evening Shipper': 'איש של ערב',
};

const tr = (map, s) => map[s] ?? s;

function localizePersona(p) {
  if (!p) return p;
  const he = PERSONAS[p.key];
  const runner = PERSONAS[PERSONA_BY_EN[p.runnerUp]];
  return {
    ...p,
    ...(he ? { name: he[0], tagline: he[1], desc: he[2] } : {}),
    runnerUp: runner ? runner[0] : p.runnerUp,
    legend: (p.legend || []).map(l => ({ ...l, word: tr(LEGEND, l.letter) })),
    traits: (p.traits || []).map(t => ({ ...t, label: tr(TRAITS, t.label) })),
  };
}

export function localizeHe(data) {
  const clock = data.clock ? { ...data.clock, label: tr(CLOCK, data.clock.label), peakLabel: `${String(data.clock.peakHour).padStart(2, '0')}:00` } : data.clock;
  return {
    ...data,
    lang: 'he',
    useCases: (data.useCases || []).map(u => ({ ...u, name: tr(GENRES, u.name) })),
    langs: (data.langs || []).map(l => ({ ...l, name: l.name === 'Plain text' ? 'טקסט רגיל' : l.name })),
    projects: (data.projects || []).map(p => ({ ...p, name: p.name === 'Claude app chats' ? 'שיחות באפליקציה' : p.name })),
    firstPrompt: data.firstPrompt && data.firstPrompt.project === 'the Claude app'
      ? { ...data.firstPrompt, project: null } : data.firstPrompt,
    longestSession: data.longestSession && data.longestSession.project === 'Claude app chats'
      ? { ...data.longestSession, project: 'שיחות באפליקציה' } : data.longestSession,
    clock,
    personality: localizePersona(data.personality),
  };
}
