// Every word the viewer reads on screen. One note per beat; headlines stay under eight words.
// The narration itself lives in video/narration.he.json.
// A line wholly in parentheses is a stage direction: shown to the presenter, hidden from captions.

export const OPENING = {
  title: 'שם הסרטון',
  sceneTitle: 'פתיחה',
  subtitle: 'משפט אחד שאומר על מה זה ולמי.',
  notes: [
    'מה שאומרים בקול בשלב הזה. משפט או שניים.\n(הוראת בימוי בסוגריים, בשורה משלה.)',
    'וו הפתיחה: שאלה, תמונה או נתון שגורמים לקהל להקשיב.\n(לתת לכותרת להישאר רגע על המסך.)',
  ],
};

export const WORLD = {
  sceneTitle: 'העולם',
  headlines: [
    'כותרת קצרה,\nעד שמונה מילים.',
    'כותרת שנייה,\nקצרה גם היא.',
    'כותרת שלישית\nסוגרת את הרעיון.',
  ],
  label: 'תווית שעוקבת אחרי עצם',
  // The end card: no price and no counts, so the video does not go stale.
  endCard: { title: 'שם המוצר', line: 'מה מקבלים, במשפט אחד', cta: 'הקישור בתיאור' },
  notes: [
    'מה שאומרים בקול בשלב הזה. משפט או שניים.\n(הוראת בימוי בסוגריים, בשורה משלה.)',
    'הרעיון השני. כל שלב אומר דבר אחד בלבד.',
    'הסיום חוזר אל הפתיחה וסוגר מעגל.\n(ללחוץ הלאה כשהמצלמה נעצרת.)',
    'שקף הסיום: שם המוצר ואיפה מוצאים אותו.',
  ],
};
