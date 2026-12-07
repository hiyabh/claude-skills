// Hebrew/RTL patch for upstream assets/template.html: [old, new, expectedCount] + the rewritten share-card draw().
export const REPLACEMENTS = [
 [
  "<html lang=\"en\">",
  "<html lang=\"he\" dir=\"rtl\">",
  1
 ],
 [
  "<title>Claude Wrapped</title>",
  "<title>סיכום השנה שלי עם Claude</title>",
  1
 ],
 [
  "family=JetBrains+Mono:wght@400;700&display=swap",
  "family=JetBrains+Mono:wght@400;700&family=Rubik:wght@400..900&display=swap",
  1
 ],
 [
  "--display:\"Bricolage Grotesque\", \"Arial Black\", system-ui, sans-serif;",
  "--display:\"Bricolage Grotesque\", \"Rubik\", Arial, sans-serif;",
  1
 ],
 [
  "--mono:\"JetBrains Mono\", ui-monospace, Menlo, Consolas, monospace;",
  "--mono:\"Rubik\", Arial, sans-serif;",
  1
 ],
 [
  "</style>",
  "/* ---------- Hebrew / RTL ---------- */\n.kicker,.small,.chrome,.code small,.trait,.presented,.unofficial,.foot,.row .t small,.tile em,.mon .mn,.paused-ind span{letter-spacing:0;text-transform:none}\n.h1,.h2,.h3{letter-spacing:-.01em}\n.h1{line-height:1.02}.h2{line-height:1.08}\n.ring text{letter-spacing:0;text-transform:none}\n.barrow{grid-template-columns:30cqw 1fr 16cqw}\n.barrow .val,.trait span:last-child{text-align:left}\n.tm i{left:auto;right:0}\n.term pre{direction:rtl;text-align:right}\n@keyframes slideL{from{opacity:0;transform:translateX(30cqw)}to{opacity:1;transform:none}}\n</style>",
  1
 ],
 [
  "<button class=\"nav\" id=\"navPrev\" style=\"left:calc(50% - min(calc(100dvh - 28px),940px)*9/32 - 84px)\" aria-label=\"Previous\">&#8249;</button>",
  "<button class=\"nav\" id=\"navPrev\" style=\"right:calc(50% - min(calc(100dvh - 28px),940px)*9/32 - 84px)\" aria-label=\"הקודם\">&#8250;</button>",
  1
 ],
 [
  "<button class=\"nav\" id=\"navNext\" style=\"right:calc(50% - min(calc(100dvh - 28px),940px)*9/32 - 84px)\" aria-label=\"Next\">&#8250;</button>",
  "<button class=\"nav\" id=\"navNext\" style=\"left:calc(50% - min(calc(100dvh - 28px),940px)*9/32 - 84px)\" aria-label=\"הבא\">&#8249;</button>",
  1
 ],
 [
  "<span id=\"brandline\">Claude Wrapped</span>",
  "<span id=\"brandline\">סיכום השנה עם Claude</span>",
  1
 ],
 [
  "aria-label=\"Pause\"",
  "aria-label=\"השהיה\"",
  1
 ],
 [
  "aria-label=\"Sound\"",
  "aria-label=\"סאונד\"",
  1
 ],
 [
  "<span>PAUSED</span>",
  "<span>מושהה</span>",
  1
 ],
 [
  "+'T';",
  "+' טריליון';",
  1
 ],
 [
  "+'B';",
  "+' מיליארד';",
  1
 ],
 [
  "+'M';",
  "+' מיליון';",
  1
 ],
 [
  "toFixed(0)+'K';",
  "toFixed(0)+' אלף';",
  1
 ],
 [
  "const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];",
  "const MONTHS = ['ינואר','פברואר','מרץ','אפריל','מאי','יוני','יולי','אוגוסט','ספטמבר','אוקטובר','נובמבר','דצמבר'];",
  1
 ],
 [
  "const DAYS = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];",
  "const DAYS = ['יום ראשון','יום שני','יום שלישי','יום רביעי','יום חמישי','יום שישי','שבת'];\nconst DAYS_SHORT = ['ראשון','שני','שלישי','רביעי','חמישי','שישי','שבת'];",
  1
 ],
 [
  "return `${MONTHS[d.getMonth()]} ${d.getDate()}`;",
  "return `${d.getDate()} ב${MONTHS[d.getMonth()]}`;",
  1
 ],
 [
  "const sessWord = T.codeSessions === 0 && CH ? 'chats' : CH ? 'sessions and chats' : 'sessions';",
  "const sessWord = T.codeSessions === 0 && CH ? 'שיחות' : CH ? 'סשנים ושיחות' : 'סשנים';",
  1
 ],
 [
  "timeU = useMin ? 'minutes' : 'hours';",
  "timeU = useMin ? 'דקות' : 'שעות';",
  1
 ],
 [
  "claude wrapped ${YEAR} &#183; your year with claude &#183; claude wrapped ${YEAR} &#183; your year &#183;",
  "סיכום ${YEAR} &#183; השנה שלך עם claude &#183; סיכום ${YEAR} &#183; השנה שלך &#183;",
  1
 ],
 [
  "${firstName ? esc(firstName) + ', this is' : 'This is'}",
  "${firstName ? esc(firstName) + ', הנה' : 'הנה'}",
  1
 ],
 [
  "font-size:19cqw\">Your ${YEAR}<br>Claude<br>Wrapped</div>",
  "font-size:16cqw\">השנה שלך<br>עם Claude<br>${YEAR}</div>",
  1
 ],
 [
  "Every session, every prompt, and every late night with Claude, wrapped into one story.",
  "כל סשן, כל פרומפט וכל לילה ארוך עם Claude, בסיפור אחד.",
  1
 ],
 [
  "</svg>Let's go</button>",
  "</svg>יוצאים לדרך</button>",
  1
 ],
 [
  "Sound on for the full experience. Made from your Claude history on this computer. Nothing leaves it.",
  "כדאי להדליק סאונד. הכול נבנה מההיסטוריה של Claude במחשב הזה, ושום דבר לא יוצא ממנו.",
  1
 ],
 [
  "${YEAR} was a big year for you and Claude.",
  "${YEAR} הייתה שנה גדולה בשבילך ובשביל Claude.",
  1
 ],
 [
  ": '<1%'; };",
  ": '\\u200E<1%'; };",
  1
 ],
 [
  "<span class=\"lab\">${i+2}. ${esc(m.name)}</span>",
  "<span class=\"lab\"><bdi>${i+2}.</bdi> <bdi>${esc(m.name)}</bdi></span>",
  1
 ],
 [
  "You asked. Claude built.<br>Let's look back at all of it.",
  "אתה ביקשת, Claude בנה.<br>בוא נסתכל אחורה על הכול.",
  1
 ],
 [
  ">Where it started<",
  ">איפה זה התחיל<",
  1
 ],
 [
  "${dateLong(fp.date)}. Your first prompt of ${YEAR}${D.coverage && D.coverage.partial ? ' (as far back as your history goes)' : ''}:",
  "${dateLong(fp.date)}. הפרומפט הראשון שלך ב-${YEAR}${D.coverage && D.coverage.partial ? ' (עד כמה שההיסטוריה מגיעה)' : ''}:",
  1
 ],
 [
  "${fp.project ? 'In <b>' + esc(fp.project) + '</b>. ' : ''}Everything after this started with that one line.",
  "${fp.project ? 'בפרויקט <b>' + esc(fp.project) + '</b>. ' : ''}כל מה שבא אחר כך התחיל בשורה הזאת.",
  1
 ],
 [
  "<div class=\"mn\">${mn.slice(0,3)}</div>",
  "<div class=\"mn\">${mn}</div>",
  1
 ],
 [
  ">Showing up<",
  ">נוכחות<",
  1
 ],
 [
  "You opened Claude on <span style=\"color:#6C4BFF\">${fmt(T.activeDays)}</span> days this year.",
  "פתחת את Claude ב-<span style=\"color:#6C4BFF\">${fmt(T.activeDays)}</span> ימים השנה.",
  1
 ],
 [
  "Your longest streak: ${plural(T.longestStreak, 'day')} in a row${T.streakEnd ? ', ending ' + dateLong(T.streakEnd) : ''}.",
  "הרצף הארוך ביותר שלך: ${fmt(T.longestStreak)} ימים ברציפות${T.streakEnd ? ', עד ' + dateLong(T.streakEnd) : ''}.",
  1
 ],
 [
  ">Quick game<",
  ">משחק קטן<",
  1
 ],
 [
  "How many ${useHours ? 'hours do you think you spent with Claude' : 'prompts do you think you sent'} this year?",
  "${useHours ? 'כמה שעות לדעתך עבדת עם Claude' : 'כמה פרומפטים לדעתך שלחת'} השנה?",
  1
 ],
 [
  "'Nailed it. You know yourself.' : 'Not quite. Here is the real number.'",
  "'בול. אתה מכיר את עצמך.' : 'לא בדיוק. הנה המספר האמיתי.'",
  1
 ],
 [
  ">Time well spent<",
  ">זמן טוב<",
  1
 ],
 [
  ">You spent<",
  ">עבדת<",
  1
 ],
 [
  "${timeU} with Claude.</div>",
  "${timeU} עם Claude.</div>",
  1
 ],
 [
  "That's ${hours >= 48 ? fmt(Math.round(hours / 24)) + ' full days' : hours >= 8 ? Math.round(hours / 8) + ' full workdays' : 'a solid start'}.",
  "${hours >= 48 ? 'זה ' + fmt(Math.round(hours / 24)) + ' ימים שלמים' : hours >= 8 ? 'זה ' + Math.round(hours / 8) + ' ימי עבודה מלאים' : 'התחלה יפה'}.",
  1
 ],
 [
  "And because you ran sessions side by side, Claude itself logged <b>${fmt(T.claudeHours)} hours</b> of work for you.",
  "ובגלל שהרצת סשנים במקביל, Claude עצמו רשם <b>${fmt(T.claudeHours)} שעות</b> עבודה בשבילך.",
  1
 ],
 [
  ">The conversation<",
  ">השיחה<",
  1
 ],
 [
  "You sent <span data-count=\"${T.prompts}\">0</span> prompts.",
  "שלחת <span data-count=\"${T.prompts}\">0</span> פרומפטים.",
  1
 ],
 [
  "Claude wrote back ${short(T.claudeWords)} words.",
  "Claude כתב לך בחזרה ${short(T.claudeWords)} מילים.",
  1
 ],
 [
  "${novels >= 1 ? `That's about ${fmt(Math.round(novels))} novel${Math.round(novels) === 1 ? '' : 's'} worth of words.` : `That's ${fmt(T.claudeWords)} words, written just for you.`}",
  "${novels >= 1 ? (Math.round(novels) === 1 ? 'זה בערך רומן שלם של מילים.' : `זה בערך ${fmt(Math.round(novels))} רומנים של מילים.`) : `${fmt(T.claudeWords)} מילים, שנכתבו רק בשבילך.`}",
  1
 ],
 [
  "Out of every model you used this year,",
  "מכל המודלים שעבדת איתם השנה,",
  1
 ],
 [
  "one was your favorite.",
  "אחד היה האהוב עליך.",
  1
 ],
 [
  ">Your top model<",
  ">המודל המוביל שלך<",
  1
 ],
 [
  "${pct(topModel.share)} of everything Claude did for you ran on ${esc(topModel.name)}.",
  "${pct(topModel.share)} מכל מה ש-Claude עשה בשבילך רץ על ${esc(topModel.name)}.",
  1
 ],
 [
  ">The rest of your lineup<",
  ">שאר ההרכב<",
  1
 ],
 [
  ">Your top projects<",
  ">הפרויקטים המובילים<",
  1
 ],
 [
  "The places you kept coming back to.",
  "המקומות שחזרת אליהם שוב ושוב.",
  1
 ],
 [
  "${fmt(p1.hours)} hours &#183; ${plural(p1.sessions, 'session')}",
  "${fmt(p1.hours)} שעות &#183; ${fmt(p1.sessions)} סשנים",
  1
 ],
 [
  "${fmt(p.hours)} hours &#183; ${plural(p.prompts, 'prompt')}",
  "${fmt(p.hours)} שעות &#183; ${fmt(p.prompts)} פרומפטים",
  1
 ],
 [
  ">In the Claude app<",
  ">באפליקציה של Claude<",
  1
 ],
 [
  ">You started<",
  ">פתחת<",
  1
 ],
 [
  ">chats with Claude.<",
  ">שיחות עם Claude.<",
  1
 ],
 [
  "<span>messages back and forth</span>",
  "<span>הודעות הלוך ושוב</span>",
  1
 ],
 [
  "<span>artifacts Claude made for you</span>",
  "<span>ארטיפקטים ש-Claude הכין לך</span>",
  1
 ],
 [
  "<span>${CH.projects === 1 ? 'project' : 'projects'} you set up</span>",
  "<span>${CH.projects === 1 ? 'פרויקט שהקמת' : 'פרויקטים שהקמת'}</span>",
  1
 ],
 [
  "<span>files you shared</span>",
  "<span>קבצים ששיתפת</span>",
  1
 ],
 [
  "Your longest chat, \"${esc(CH.longest.name)}\", went ${fmt(CH.longest.messages)} messages deep.",
  "השיחה הארוכה ביותר שלך, \"${esc(CH.longest.name)}\", נמשכה ${fmt(CH.longest.messages)} הודעות.",
  1
 ],
 [
  ">On repeat<",
  ">בלופ<",
  1
 ],
 [
  "Your most-played ${(D.skills || []).length ? 'skills' : 'commands'}.",
  "ה${(D.skills || []).length ? 'סקילים' : 'פקודות'} שהפעלת הכי הרבה.",
  1
 ],
 [
  "<b>/${esc(s.name)}</b><small>played ${plural(s.count, 'time')}</small>",
  "<b><bdi dir=\"ltr\">/${esc(s.name)}</bdi></b><small>${s.count === 1 ? 'פעם אחת' : fmt(s.count) + ' פעמים'}</small>",
  1
 ],
 [
  "/${esc(list[0].name)} was your song of the year.",
  "<bdi dir=\"ltr\">/${esc(list[0].name)}</bdi> היה השיר של השנה שלך.",
  1
 ],
 [
  "n === 'MCP' ? 'Connectors (MCP)' : n === 'Task' || n === 'Agent' ? 'Subagents' : n;",
  "n === 'MCP' ? 'מחברים (MCP)' : n === 'Task' || n === 'Agent' ? 'סוכני משנה' : n;",
  1
 ],
 [
  ">Claude's toolbox<",
  ">ארגז הכלים של Claude<",
  1
 ],
 [
  "Your most-used tool was <span",
  "הכלי שהכי הופעל אצלך: <span",
  1
 ],
 [
  ">times Claude reached for it<",
  ">פעמים ש-Claude השתמש בו<",
  1
 ],
 [
  "'Everything else'",
  "'כל השאר'",
  3
 ],
 [
  ">Your genres<",
  ">הז'אנרים שלך<",
  1
 ],
 [
  "You used Claude for ${plural(D.useCases.length, 'kind')} of work. Your top genre was ${esc(top1.name)}.",
  "השתמשת ב-Claude ל-${fmt(D.useCases.length)} סוגי עבודה. הז'אנר המוביל: ${esc(top1.name)}.",
  1
 ],
 [
  ">Languages<",
  ">שפות<",
  1
 ],
 [
  "Your top language was ${esc(L[0].name)}.",
  "השפה המובילה שלך: ${esc(L[0].name)}.",
  1
 ],
 [
  ">Your Claude clock<",
  ">השעון שלך<",
  1
 ],
 [
  "You're ${/^[aeiou]/i.test(D.clock?.label || 'Builder') ? 'an' : 'a'} <span style=\"color:#FF7AB8\">${esc(D.clock?.label || 'Builder')}</span>.",
  "אתה <span style=\"color:#FF7AB8\">${esc(D.clock?.label || 'בונה')}</span>.",
  1
 ],
 [
  ">PEAK HOUR<",
  ">שעת השיא<",
  1
 ],
 [
  "[['12a',50,1.5],['6a',99,51],['12p',50,100],['6p',1,51]]",
  "[['00:00',50,1.5],['06:00',99,51],['12:00',50,100],['18:00',1,51]]",
  1
 ],
 [
  "Your busiest day of the week: ${topDay}.",
  "היום העמוס שלך בשבוע: ${topDay}.",
  1
 ],
 [
  "`${Math.floor(ls.minutes/60)} hours ${ls.minutes % 60} minutes` : `${ls.minutes} minutes`",
  "`${Math.floor(ls.minutes/60)} שעות ו-${ls.minutes % 60} דקות` : `${ls.minutes} דקות`",
  1
 ],
 [
  ">Your biggest day<",
  ">היום הגדול שלך<",
  1
 ],
 [
  "${dateLong(b.date)} was a big one.",
  "${dateLong(b.date)} היה יום גדול.",
  1
 ],
 [
  "<b data-count=\"${b.prompts}\">0</b><span>prompts</span>",
  "<b data-count=\"${b.prompts}\">0</b><span>פרומפטים</span>",
  1
 ],
 [
  "hours of Claude work${b.hours && b.claudeHours > b.hours * 1.2 ? ' in ' + b.hours + ' real hours' : ''}",
  "שעות עבודה של Claude${b.hours && b.claudeHours > b.hours * 1.2 ? ' בתוך ' + b.hours + ' שעות אמיתיות' : ''}",
  1
 ],
 [
  "<b>${DAYS[dt(b.date).getDay()].slice(0,3)}</b>",
  "<b>${DAYS_SHORT[dt(b.date).getDay()]}</b>",
  1
 ],
 [
  "Your longest session ran ${lsTxt}${ls.project ? ' in ' + esc(ls.project) : ''}.",
  "הסשן הארוך ביותר שלך נמשך ${lsTxt}${ls.project ? ', בפרויקט ' + esc(ls.project) : ''}.",
  1
 ],
 [
  "l: 'times Claude said \"You\\'re absolutely right\"', q: r.absolutelyRight ? (r.absolutelyRight > 50 ? 'It meant it every time.' : 'Claude has been working on it.') : 'Zero. Claude grew up this year.'",
  "l: 'פעמים ש-Claude אמר \"אתה צודק לגמרי\"', q: r.absolutelyRight ? (r.absolutelyRight > 50 ? 'והוא התכוון לזה כל פעם.' : 'Claude עובד על זה.') : 'אפס. Claude התבגר השנה.'",
  1
 ],
 [
  "l: 'times you said please', q: r.please ? 'Claude noticed.' : 'Not once. Bold.'",
  "l: 'פעמים שאמרת בבקשה', q: r.please ? 'Claude שם לב.' : 'אף פעם. נועז.'",
  1
 ],
 [
  "l: 'times you hit Esc mid-answer', q: 'You know what you want.'",
  "l: 'פעמים שעצרת תשובה באמצע', q: 'אתה יודע מה אתה רוצה.'",
  1
 ],
 [
  "l: 'times you said thank you', q: 'Manners never go out of style.'",
  "l: 'פעמים שאמרת תודה', q: 'נימוס לא יוצא מהאופנה.'",
  1
 ],
 [
  "l: 'times you told Claude it was wrong', q: 'Keeping it honest.'",
  "l: 'פעמים שאמרת ל-Claude שהוא טועה', q: 'שומר על יושר.'",
  1
 ],
 [
  "l: 'times Claude got a \"wow\" or \"perfect\"', q: 'Those were good days.'",
  "l: 'פעמים ש-Claude קיבל \"וואו\" או \"מושלם\"', q: 'אלה היו ימים טובים.'",
  1
 ],
 [
  "l: 'times you swore at Claude', q: 'It happens to the best of us.'",
  "l: 'פעמים שהתעצבנת על Claude', q: 'זה קורה גם לטובים.'",
  1
 ],
 [
  "l: 'commits Claude helped you ship', q: 'Out the door.'",
  "l: 'קומיטים ש-Claude עזר לך לשגר', q: 'יצא לאוויר.'",
  1
 ],
 [
  "l: 'subagents you put to work', q: 'Your own little team.'",
  "l: 'סוכני משנה שהפעלת', q: 'הצוות הקטן שלך.'",
  1
 ],
 [
  "l: 'lines of code and text Claude wrote', q: 'Line by line.'",
  "l: 'שורות קוד וטקסט ש-Claude כתב', q: 'שורה אחרי שורה.'",
  1
 ],
 [
  "l: 'prompts typed in ALL CAPS', q: 'WE HEARD YOU.'",
  "l: 'פרומפטים באותיות גדולות בלבד', q: 'שמענו אותך.'",
  1
 ],
 [
  ">The receipts<",
  ">הקבלות<",
  1
 ],
 [
  "We counted the little things too.",
  "ספרנו גם את הדברים הקטנים.",
  1
 ],
 [
  ">The bill you didn't pay<",
  ">החשבון שלא שילמת<",
  1
 ],
 [
  "At API prices, your year with Claude was worth",
  "לפי מחירי ה-API, השנה שלך עם Claude הייתה שווה",
  1
 ],
 [
  "That's about $${fmt(D.value.perActiveDay)} for every day you showed up, across ${short(T.tokens)} tokens.",
  "זה בערך $${fmt(D.value.perActiveDay)} על כל יום עבודה, על פני ${short(T.tokens)} טוקנים.",
  1
 ],
 [
  "Estimate: your token counts times Anthropic's list prices per model. If you're on a subscription, this is not what you paid.",
  "אומדן: כמות הטוקנים שלך כפול המחירון של Anthropic לכל מודל. אם יש לך מנוי, זה לא מה ששילמת.",
  1
 ],
 [
  ">How you stack up<",
  ">איפה אתה עומד<",
  1
 ],
 [
  ">You're in the<",
  ">אתה נמצא ב-<",
  1
 ],
 [
  "font-size:30cqw\">top ${tp}%</div>",
  "font-size:30cqw\">${tp}%</div>",
  1
 ],
 [
  ">of Claude Code users.<",
  ">העליונים מבין משתמשי Claude Code.<",
  1
 ],
 [
  "Estimated from your daily usage against Anthropic's published Claude Code benchmark (about $13 a day on average, under $30 for 90% of users). Each dot is 1 in 1,000.",
  "אומדן לפי השימוש היומי שלך מול הנתון ש-Anthropic פרסמה על Claude Code: בערך 13$ ליום בממוצע, ופחות מ-30$ אצל 90% מהמשתמשים. כל נקודה היא אחד מתוך אלף.",
  1
 ],
 [
  ">One more thing.<",
  ">עוד דבר אחד.<",
  1
 ],
 [
  "We figured out your Claude personality.",
  "זיהינו את האישיות שלך בעבודה עם Claude.",
  1
 ],
 [
  ">Your Claude personality<",
  ">האישיות שלך<",
  1
 ],
 [
  "${esc(p.name || 'The Builder')}",
  "${esc(p.name || 'הבונה')}",
  1
 ],
 [
  "Runner-up: ${esc(p.runnerUp)}",
  "במקום השני: ${esc(p.runnerUp)}",
  1
 ],
 [
  "text-align:center\">Your ${YEAR} Claude Wrapped</div>",
  "text-align:center\">סיכום ${YEAR} שלך עם Claude</div>",
  1
 ],
 [
  "alt=\"Your Claude Wrapped summary card\"",
  "alt=\"כרטיס הסיכום שלך\"",
  1
 ],
 [
  "<button id=\"saveBtn\">Save image</button><button class=\"ghost\" id=\"shareBtn\">Share</button><button class=\"ghost\" id=\"replayBtn\">Replay</button>",
  "<button id=\"saveBtn\">שמירת תמונה</button><button class=\"ghost\" id=\"shareBtn\">שיתוף</button><button class=\"ghost\" id=\"replayBtn\">מההתחלה</button>",
  1
 ],
 [
  "Your ${CH ? 'Claude Code ' : ''}history starts ${dateLong(D.coverage.codeFirstDay || D.coverage.firstDay)}. Claude Code clears old sessions after 30 days by default. Set \"cleanupPeriodDays\": 400 in ~/.claude/settings.json for a full Wrapped next year.",
  "ההיסטוריה ${CH ? 'של Claude Code ' : ''}שלך מתחילה ב-${dateLong(D.coverage.codeFirstDay || D.coverage.firstDay)}. Claude Code מוחק סשנים ישנים אחרי 30 יום, ולכן חלק מהשנה חסר.",
  1
 ],
 [
  "<div class=\"presented\">Presented by <img",
  "<div class=\"presented\">מוגש על ידי <img",
  1
 ],
 [
  "An unofficial fan project. Not affiliated with Anthropic or Spotify.",
  "פרויקט מעריצים לא רשמי, בלי קשר ל-Anthropic או ל-Spotify.",
  1
 ],
 [
  "aria-label=\"${t.name} theme\"",
  "aria-label=\"ערכת צבע ${t.name}\"",
  1
 ],
 [
  "title: `My ${YEAR} Claude Wrapped`, text: `My ${YEAR} Claude Wrapped. Make yours with /claude-wrapped`",
  "title: `סיכום ${YEAR} שלי עם Claude`, text: `סיכום ${YEAR} שלי עם Claude. אפשר להכין כזה עם /claude-wrapped`",
  1
 ],
 [
  "const back = d.x - r.left < r.width * .3;",
  "const back = r.right - d.x < r.width * .3;",
  1
 ],
 [
  "if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'Enter')",
  "if (e.key === 'ArrowLeft' || e.key === ' ' || e.key === 'Enter')",
  1
 ],
 [
  "if (e.key === 'ArrowLeft') started && prev();",
  "if (e.key === 'ArrowRight') started && prev();",
  1
 ]
];
export const CARD_DRAW = "  async function draw() {\n    const th = THEMES[theme]; const c = document.createElement('canvas'); c.width = 1080; c.height = 1920; const x = c.getContext('2d');\n    try { await document.fonts.load('800 100px \"Bricolage Grotesque\"'); await document.fonts.load('800 100px \"Rubik\"'); await document.fonts.load('700 30px \"Rubik\"'); } catch {}\n    imgs.dark ||= await load(LOGO_DARK); imgs.light ||= await load(LOGO_LIGHT);\n    const F = (w, s) => `${w} ${s}px \"Bricolage Grotesque\", \"Rubik\", Arial, sans-serif`;\n    const M = (w, s) => `${w} ${s}px \"Rubik\", Arial, sans-serif`;\n    const R = X => 1080 - X; // mirror an upstream left-anchored x into a right anchor\n    const latin = s => /^[\\x00-\\x7F]/.test(s);\n    const put = (txt, X, Y) => { x.direction = latin(txt) ? 'ltr' : 'rtl'; x.textAlign = 'right'; x.fillText(txt, X, Y); x.direction = 'rtl'; };\n    const fit = (txt, w, max, min, weight = 800) => { let s = max; x.font = F(weight, s); while (s > min && x.measureText(txt).width > w) { s -= 2; x.font = F(weight, s); } return s; };\n    const ell = (txt, w) => { if (x.measureText(txt).width <= w) return txt; while (txt.length > 1 && x.measureText(txt + '...').width > w) txt = txt.slice(0, -1); return txt + '...'; };\n    x.fillStyle = th.bg; x.fillRect(0, 0, 1080, 1920);\n    x.fillStyle = th.panel; x.globalAlpha = .9; x.beginPath(); x.arc(R(980), 170, 230, 0, Math.PI * 2); x.fill(); x.globalAlpha = 1;\n    x.fillStyle = th.ac; x.beginPath(); for (let i = 0; i <= 72; i++) { const a = i / 72 * Math.PI * 2, r = 70 + 16 * Math.sin(a * 6); x.lineTo(R(980) + r * Math.cos(a), 170 + r * Math.sin(a)); } x.fill();\n    x.fillStyle = th.fg; x.font = M(700, 32); put(`סיכום ${YEAR} עם Claude`, R(80), 120);\n    const nm = firstName ? `השנה של ${firstName}` : 'השנה שלי'; x.font = F(800, 96); put(ell(nm, 720), R(80), 230);\n    x.font = F(800, 96); put('עם Claude', R(80), 322);\n    const p = D.personality || {};\n    x.fillStyle = th.panel; roundRect(x, 70, 380, 940, 330, 44); x.fill();\n    x.fillStyle = th.pfg; x.font = M(700, 30); put('האישיות שלי', R(120), 450);\n    const pn = p.name || 'הבונה'; const ps = fit(pn, 840, 120, 60); x.font = F(800, ps); put(pn, R(120), 450 + ps + 10);\n    { const lg = (p.legend || []).map(l => `${l.letter} ${l.word}`).join('  ·  '); let fs = 36; x.font = M(700, fs); while (fs > 18 && x.measureText(lg).width > 840) { fs -= 1; x.font = M(700, fs); } put(lg, R(120), 668); }\n    const colY = 790; const col = (title, items, cx) => { x.fillStyle = th.fg; x.font = M(700, 30); put(title, R(cx), colY);\n      items.slice(0, 3).forEach((it, i) => { x.font = F(800, 46); put(`${i + 1}`, R(cx), colY + 80 + i * 74); x.font = F(700, 44); put(ell(it, 400), R(cx + 46), colY + 80 + i * 74); }); };\n    const genres = (D.useCases || []).filter(u => u.name !== 'כל השאר').map(u => u.name);\n    if ((D.models || []).length) col('המודלים המובילים', D.models.map(m => m.name), 80); else col('הז\\'אנרים המובילים', genres, 80);\n    const sk = (D.skills || []).length ? D.skills.map(s => '/' + s.name) : (D.slash || []).length ? D.slash.map(s => '/' + s.name) : (D.tools || []).map(t => t.name);\n    if (sk.length) col((D.skills || []).length || (D.slash || []).length ? 'הסקילים המובילים' : 'הכלים המובילים', sk, 560);\n    else if (CH) col('באפליקציה של Claude', [`${fmt(CH.conversations)} שיחות`, `${fmt(CH.artifacts)} ארטיפקטים`, `${fmt(CH.projects)} פרויקטים`], 560);\n    const stats = [[fmt(timeN), `${timeU} עם Claude`], [fmt(T.prompts), 'פרומפטים'], [fmt(T.activeDays), 'ימים פעילים'],\n      D.value?.topPct != null ? [`${D.value.topPct}%`, 'העליונים ב-Claude Code'] : T.tokens ? [short(T.tokens), 'טוקנים'] : [fmt(T.chats || T.sessions), CH ? 'שיחות' : 'סשנים']];\n    stats.forEach(([v, l], i) => { const sx = 80 + (i % 2) * 480, sy = 1140 + Math.floor(i / 2) * 230;\n      x.fillStyle = th.fg; x.globalAlpha = .12; roundRect(x, 640 - sx, sy - 10, 450, 200, 30); x.fill(); x.globalAlpha = 1;\n      const vs = fit(v, 400, 92, 44); x.font = F(800, vs); put(v, R(sx + 24), sy + 100); x.font = M(700, 30); put(l, R(sx + 24), sy + 160); });\n    const g = (D.useCases || []).find(u => u.name !== 'כל השאר');\n    x.fillStyle = th.fg; x.font = M(700, 30); put('הז\\'אנר המוביל', R(80), 1655); x.font = F(800, 52); put(ell(g ? g.name : 'בנייה', 920), R(80), 1718);\n    x.globalAlpha = .25; x.fillRect(80, 1770, 920, 3); x.globalAlpha = 1;\n    x.font = M(700, 28); put('מוגש על ידי', R(80), 1846);\n    const lw = x.measureText('מוגש על ידי').width;\n    const logo = th.logo === 'dark' ? imgs.dark : imgs.light; if (logo) { const h = 62, w = logo.width * h / logo.height; x.drawImage(logo, R(80) - lw - 30 - w, 1802, w, h); }\n    x.direction = 'ltr'; x.textAlign = 'left'; x.font = M(700, 26); x.fillText('/claude-wrapped', 80, 1846); x.direction = 'rtl'; x.textAlign = 'right';\n    return c;\n  }\n";
