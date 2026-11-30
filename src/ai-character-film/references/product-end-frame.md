# המוצר ופריים הסיום

## התהליך של אלחנן
1. **הבקבוק:** לקח מהאינטרנט תמונה של הבקבוק ושם אותו על רקע לבן. זה @Image5 בפרומפט, הבקבוק שהברמן מגיש.
2. **המודעה:** נתן לצ'אט GPT את תמונת הבקבוק עם הפרומפט שלמטה, וקיבל את @Image6, פריים הסיום.
3. **הסדר:** המודעה הוכנה **לפני** הפרומפט של הסרט, "ידעתי שזה יהיה הסגיר של הסרט". בפרומפט כתב: "סיום ב-@Image6, צור
   הנפשה רכה שמציגה את המוצר, השתמש בפריים המדויק הזה לסיום הסרטון, זה הפריים הסופי".

## הפרומפט (באנגלית, להדבקה עם תמונת המוצר)
```
Minimalist premium beer advertisement, vertical 9:16 format.
Use the reference bottle as the hero product — centered,
photorealistic, sharp label clearly visible,
condensation droplets on glass, slight upward camera angle.
Background: pure deep black with one soft warm spotlight
falling from directly above onto the bottle only.
Vignette on all edges. No other objects, no people, no props.
Top: small clean logotype — "בירה הרצל" — white,
minimal serif font, centered above bottle.
Center below bottle: large bold headline —
"בירה עם חזון"
white, strong serif font, elegant and confident.
Bottom-left corner: a solid bright yellow rectangular bar
spanning the full bottom-left area, taking up at least 5%
of the total frame height. Inside it, bold black text reads:
"מכיל אלכוהול – מומלץ להימנע משתייה מופרזת"
High contrast — yellow background, black text,
clearly legible, font large enough to be readable at a glance.
Shot on Hasselblad, 85mm macro lens, single overhead key light,
no background, studio product photography.
Ultra sharp. No CGI look. Real bottle.
Make the aspect ratio 16:9
```

**הערה:** הפרומפט פותח ב-"vertical 9:16" ונגמר ב-"Make the aspect ratio 16:9". השורה האחרונה היא שקבעה. בסרט חדש
כותבים יחס אחד, זה של הסרט.

## כללים
- **טקסט עברי מדויק** (שם המוצר, הסלוגן): GPT Image (`gpt-image-2` ב-ElevenLabs) מוציא עברית טובה יותר מ-Gemini. בודקים
  כל אות ב-Read, כי אות הפוכה או חסרה היא כשל.
- **אזהרה על אלכוהול:** פס צהוב עם טקסט שחור, לפחות 5% מגובה הפריים, קריא במבט אחד. **הנוסח המחייב לפי החוק הישראלי
  נבדק לפני השימוש** (למשל בסקיל `il-law`). הנוסח של אלחנן ("מכיל אלכוהול - מומלץ להימנע משתייה מופרזת") לא אומת.
- **מוצר שאינו אלכוהול:** אותה נוסחה. רקע שחור, ספוט חם אחד מלמעלה, ויניטה, לוגו למעלה, סלוגן גדול מתחת, ובלי אביזרים
  ובלי אנשים.
- **מוצר אמיתי של המשתמש:** לוגו ולשון מותג מהמקור שהמשתמש נותן, ולא מנחשים.
