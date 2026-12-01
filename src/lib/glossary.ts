// German–Serbian glossary of electrical and construction-site terms used on the screens and in the German documents.
// Each entry: the German term, the Serbian (Cyrillic) term and a short explanation in Serbian. Simplified, not a standard.

export interface GlossaryEntry {
  de: string;
  sr: string;
  /** Short explanation in Serbian. */
  note: string;
  topic: "documents" | "site" | "testing" | "installation";
}

export const GLOSSARY: GlossaryEntry[] = [
  // Documents and contract
  { de: "Bautagebuch", sr: "дневник градилишта", note: "Дневни запис о раду: екипа, сати, урађено, време, препреке. Иде надзору купца.", topic: "documents" },
  { de: "Regiebericht", sr: "regie извештај", note: "Запис о раду ван уговора који се наплаћује по сату; важи тек уз потпис надзора.", topic: "documents" },
  { de: "Regiearbeiten", sr: "regie радови", note: "Радови ван уговора по налогу купца, обрачунати по сату и материјалу.", topic: "documents" },
  { de: "Behinderungsanzeige", sr: "пријава ометања", note: "Писмено обавештење купцу да рад не може да се настави; штити фирму од пенала за кашњење.", topic: "documents" },
  { de: "Mängelliste", sr: "листа недостатака", note: "Списак грешака које надзор тражи да се отклоне пре пријема.", topic: "documents" },
  { de: "Mängelbeseitigung", sr: "отклањање недостатака", note: "Потврда надзору да је недостатак отклоњен, обично са сликом.", topic: "documents" },
  { de: "Abnahme", sr: "пријем радова", note: "Купац формално прима рад; од тада тече гаранција и може да се испостави коначни рачун.", topic: "documents" },
  { de: "Prüfprotokoll", sr: "записник о испитивању", note: "Документ са измереним вредностима по колу; потписује га овлашћени електричар.", topic: "documents" },
  { de: "Aufmaß", sr: "грађевинска књига (премер)", note: "Измерене количине изведеног рада (метри кабла, комади) као основ за рачун.", topic: "documents" },
  { de: "Nachtrag", sr: "анекс (додатни рад)", note: "Додатни посао ван првобитне понуде, уговорен посебно.", topic: "documents" },
  { de: "Vertragsstrafe", sr: "уговорна казна (пенал)", note: "Новчана казна за кашњење у односу на рок из уговора.", topic: "documents" },
  // Site
  { de: "Bauleitung", sr: "надзор / руководство градилишта", note: "Људи купца који воде градилиште, издају налоге и потписују regie извештаје.", topic: "site" },
  { de: "Auftraggeber", sr: "наручилац (купац)", note: "Фирма која је наручила рад и плаћа га.", topic: "site" },
  { de: "Vorarbeiter", sr: "пословођа", note: "Води екипу на градилишту и шаље дневни извештај.", topic: "site" },
  { de: "Gerüst", sr: "скела", note: "Привремена конструкција за рад на висини; док стоји, неки простори нису доступни.", topic: "site" },
  { de: "Baustellenordnung", sr: "правила градилишта", note: "Правила понашања и безбедности која важе на том градилишту.", topic: "site" },
  { de: "Sicherheitsunterweisung", sr: "обука о безбедности", note: "Обавезна обука пре рада на градилишту, обнавља се у редовним роковима.", topic: "site" },
  { de: "Inbetriebnahme", sr: "пуштање у рад", note: "Прво укључење инсталације после испитивања, често уз испитивача купца.", topic: "site" },
  { de: "Obergeschoss (OG)", sr: "спрат", note: "Спрат изнад приземља; „3. OG“ је трећи спрат.", topic: "site" },
  // Installation
  { de: "Stromkreis", sr: "струјно коло", note: "Део инсталације иза једног заштитног уређаја, нпр. утичнице у соби.", topic: "installation" },
  { de: "Hauptverteilung", sr: "главни разводни орман (ГРО)", note: "Орман у који долази напајање и из кога се развод грана по објекту.", topic: "installation" },
  { de: "Verteiler", sr: "разводни орман / табла", note: "Орман са заштитним уређајима из кога полазе струјна кола.", topic: "installation" },
  { de: "Unterverteiler (UV)", sr: "споредна разводна табла", note: "Разводна табла за спрат или стан, напаја се из главног ормана.", topic: "installation" },
  { de: "Abgang", sr: "извод", note: "Излаз из разводног ормана према једном потрошачу или колу.", topic: "installation" },
  { de: "Feld", sr: "поље (ормана)", note: "Један део разводног ормана са својом опремом.", topic: "installation" },
  { de: "Kabelzug", sr: "провлачење каблова", note: "Полагање и провлачење каблова кроз трасе и цеви.", topic: "installation" },
  { de: "Kabeltrasse", sr: "кабловска траса (регал)", note: "Носач по коме се воде каблови.", topic: "installation" },
  { de: "NYM-J", sr: "NYM-J кабл", note: "Немачка ознака за инсталациони кабл са заштитним проводником за унутрашњу употребу; нпр. 5×2,5 mm².", topic: "installation" },
  { de: "NYY-J", sr: "NYY-J кабл", note: "Енергетски кабл са заштитним проводником, за спољну употребу и полагање у земљу.", topic: "installation" },
  { de: "Kabelverschraubung", sr: "уводница", note: "Навојни увод који чврсто и заптивено уводи кабл у кутију или орман; нпр. M25.", topic: "installation" },
  { de: "LS-Schalter (Leitungsschutzschalter)", sr: "аутоматски осигурач", note: "Штити кабл од преоптерећења и кратког споја; нпр. B16 = карактеристика B, 16 A.", topic: "installation" },
  { de: "RCD / FI-Schutzschalter", sr: "заштитни уређај диференцијалне струје (ЗУДС)", note: "Искључује коло кад струја цури у земљу; штити људе од удара.", topic: "installation" },
  { de: "Schutzleiter (PE)", sr: "заштитни проводник", note: "Жуто-зелени проводник који уземљује метална кућишта.", topic: "installation" },
  { de: "Nennstrom (In)", sr: "називна струја", note: "Струја за коју је заштитни уређај направљен, нпр. 16 A.", topic: "installation" },
  // Testing
  { de: "Isolationswiderstand", sr: "отпор изолације", note: "Колико добро изолација раздваја проводнике; мери се у MΩ, већи је бољи.", topic: "testing" },
  { de: "Schleifenimpedanz (Zs)", sr: "импеданса петље квара", note: "Отпор пута струје квара; мора бити довољно мали да осигурач брзо искључи. Мери се у Ω.", topic: "testing" },
  { de: "Auslösezeit", sr: "време искључења", note: "Колико брзо ЗУДС искључи при квару; мери се у ms.", topic: "testing" },
  { de: "Messgerät", sr: "мерни уређај", note: "Инструмент за мерења; мора имати важећу калибрацију.", topic: "testing" },
  { de: "Nachmessung", sr: "поновно мерење", note: "Мерење се понавља кад је вредност сумњива или не пролази.", topic: "testing" },
  { de: "Elektrofachkraft", sr: "овлашћени електричар", note: "Стручно лице које сме да испита инсталацију и потпише записник.", topic: "testing" },
  { de: "DIN VDE 0100-600", sr: "стандард за прво испитивање", note: "Немачки стандард за испитивање нове инсталације пре пуштања у рад.", topic: "testing" },
];
