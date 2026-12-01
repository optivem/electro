// Reference data of this screen, served by the mock API as GET /api/safety. Invented.
// Weekly safety briefing: the foreman picks topics, the AI drafts the briefing in Serbian from the (invented) German site rules,
// every worker of the crew confirms on the foreman's phone. Second section: the first-week induction of each new worker on a site,
// drafted the same way, accepted by the foreman and confirmed by the worker on his own phone.
// The rules are simplified examples, not legal or safety advice.
import type { Text } from "@/lib/contracts";
import type { PersonId, SiteId } from "@/screens/home/data";
import { okId } from "./logic";

export type TopicKey = "ppe" | "live" | "ladders" | "scaffold" | "drums" | "order" | "dust" | "medgas" | "crane" | "hall";

/** What a site is being built as; extra briefing topics (safety) and a check note (tests) depend on it. Invented, simplified. */
export type BuildingType = "office" | "hospital" | "industrial";

/** The building type of each site, keyed by the site ids of the shared list on /. */
export const BUILDING: Record<SiteId, BuildingType> = { P1: "office", P2: "hospital", P3: "industrial", P4: "office" };

export interface SafetyTopic {
  key: TopicKey;
  label: Text;
  /** The paragraph of the briefing for the crew, always in Serbian (Cyrillic). */
  brief: string;
  /** The invented German site rule the paragraph rests on: its number, the German text and the AI's Serbian summary. */
  rule: { ref: string; de: string; sr: string };
  /** How sure the AI is that its Serbian summary says what the German rule says. */
  conf: number;
  /** Extra topic that is offered only on sites of this building type; without it the topic is offered everywhere. */
  building?: BuildingType;
  /** Why the confidence is lower (only under 90%). */
  doubt?: Text;
}

/** The crew of one site: everyone on the site confirms, the foreman too. */
export interface SiteCrew {
  site: SiteId;
  foreman: PersonId;
  workers: PersonId[];
  /** The German site rules the AI read (invented). */
  rules: string;
  /** The building type of the site (see BUILDING). */
  building: BuildingType;
}

export type InductionKey = "access" | "emergency" | "firstaid" | "switching" | "report";

/** One topic of the first-week induction: same shape as a briefing topic. */
export type InductionTopic = Omit<SafetyTopic, "key"> & { key: InductionKey };

/** A worker who is new on a site this week and still needs the first-week induction. */
export interface Newcomer {
  worker: PersonId;
  site: SiteId;
  /** First day on the site (ISO date). */
  since: string;
}

export interface SafetyData {
  /** The week the briefing is for (ISO dates). */
  week: { from: string; to: string };
  topics: SafetyTopic[];
  crews: SiteCrew[];
  /** First-week induction: the topics every new worker hears, and who is new. */
  induction: { topics: InductionTopic[]; newcomers: Newcomer[] };
  /** Items waiting for a person (one confirmation per worker and site), counted in "needs attention". */
  queue: { id: string }[];
}

/** A saved decision: the briefing (with its topics and, if the foreman changed it, his text) or a worker's confirmation. */
export interface SafetyDecision {
  action: "confirmed" | "rejected";
  at: Date;
  topics?: TopicKey[];
  text?: string;
}

export interface SafetyLog {
  at: Date;
  id: string;
  action: "confirmed" | "rejected" | "undone" | "cancelled";
  meta: { kind: "draft" | "confirm" | "induction" | "inducted"; site: SiteId; worker?: PersonId; topics?: TopicKey[]; edited?: boolean };
}

/** The saved state: decisions, audit log and the topics the foreman picked per site. */
export interface SafetyState {
  decisions: Record<string, SafetyDecision>;
  log: SafetyLog[];
  picks: Partial<Record<SiteId, TopicKey[]>>;
}

const TOPICS: SafetyTopic[] = [
  {
    key: "ppe",
    label: { en: "Personal protective equipment", de: "Persönliche Schutzausrüstung", sr: "Лична заштитна опрема" },
    brief: "На градилишту увек: шлем, заштитне ципеле S3 и прслук упадљиве боје. Наочаре при бушењу и штемовању. Изолационе рукавице и штитник за лице само уз налог пословође.",
    rule: { ref: "§ 2.1", de: "Auf der gesamten Baustelle besteht Helm-, Sicherheitsschuh- und Warnwestenpflicht.", sr: "На целом градилишту обавезни су шлем, заштитне ципеле и прслук." },
    conf: 97,
  },
  {
    key: "live",
    label: { en: "Working on or near live parts", de: "Arbeiten an und nahe aktiven Teilen", sr: "Рад на деловима под напоном и у близини" },
    brief: "Радимо само у беспонапонском стању, по пет правила: искључи, обезбеди од поновног укључења, провери да нема напона, уземљи и кратко споји, покриј или огради суседне делове под напоном. Прекидач закључај својим катанцем и окачи таблу са именом.",
    rule: { ref: "§ 5.2", de: "Arbeiten an elektrischen Anlagen nur im spannungsfreien Zustand nach den fünf Sicherheitsregeln. Die Schaltberechtigung erteilt die Bauleitung.", sr: "Рад само у беспонапонском стању по пет правила; дозволу за искључење даје руководство градилишта." },
    conf: 92,
  },
  {
    key: "ladders",
    label: { en: "Ladders and steps", de: "Leitern und Tritte", sr: "Мердевине и платформе" },
    brief: "Мердевине користимо само за кратке радове. Пре употребе провери пречке и ногаре; оштећене мердевине одмах склони и обележи. Увек три тачке ослонца, алат у торбици, не стој на последње две пречке.",
    rule: { ref: "§ 3.1", de: "Leitern dürfen nur für Arbeiten geringen Umfangs benutzt werden. Schadhafte Leitern sind sofort der Benutzung zu entziehen und zu kennzeichnen.", sr: "Мердевине само за мање радове; оштећене се одмах повлаче и обележавају." },
    conf: 95,
  },
  {
    key: "scaffold",
    label: { en: "Scaffolds and mobile towers", de: "Gerüste und fahrbare Arbeitsbühnen", sr: "Скеле и покретне платформе" },
    brief: "Скелу користимо само ако на улазу има зелену ознаку о пријему. Покретну скелу закочи пре пењања и не померај је док је неко горе. Отворе и ивице без ограде одмах пријави пословођи.",
    rule: { ref: "§ 4.3", de: "Gerüste dürfen erst nach Freigabe durch den Gerüstersteller benutzt werden (Kennzeichnung am Zugang). Einzelheiten regelt der Gerüstplan der Bauleitung.", sr: "Скела се користи тек после пријема и ознаке на улазу; детаље одређује план скела градилишта." },
    conf: 82,
    doubt: {
      en: "The rule points to the site's scaffold plan, which is not in the documents; the foreman checks it on site.",
      de: "Die Regel verweist auf den Gerüstplan der Baustelle, der nicht in den Unterlagen ist; der Polier prüft ihn vor Ort.",
      sr: "Правило упућује на план скела градилишта, који није међу документима; пословођа га проверава на лицу места.",
    },
  },
  {
    key: "drums",
    label: { en: "Cable drums and cable pulling", de: "Kabeltrommeln und Kabelzug", sr: "Добоши са каблом и провлачење каблова" },
    brief: "Добош постави на стабилан носач и закочи га. Док се кабл вуче, не стој иза добоша ни у правцу кабла. Тешке добоше померамо виљушкаром, никад котрљањем низ рампу. Рукавице су обавезне.",
    rule: { ref: "§ 6.4", de: "Kabeltrommeln sind gegen Wegrollen zu sichern. Der Aufenthalt im Zugbereich ist während des Kabelzugs verboten.", sr: "Добоши се осигуравају од котрљања; док траје вучење забрањено је стајати у зони вучења." },
    conf: 93,
  },
  {
    key: "order",
    label: { en: "Escape routes, tidiness and fire", de: "Fluchtwege, Ordnung und Brandschutz", sr: "Путеви за евакуацију, ред и пожар" },
    brief: "Путеви за евакуацију и ходници остају слободни, без добоша и палета. Отпад свако вече у контејнер. Рад са брусилицом или пламеном само уз писану дозволу и са апаратом за гашење поред себе.",
    rule: { ref: "§ 7.2", de: "Flucht- und Rettungswege sind jederzeit freizuhalten. Heißarbeiten nur mit schriftlichem Erlaubnisschein und bereitgestelltem Feuerlöscher.", sr: "Путеви за евакуацију увек слободни; рад са пламеном само уз писану дозволу и апарат за гашење." },
    conf: 87,
    doubt: {
      en: "The permit form for hot work is only named in the rules, not attached; the AI summarised it from the rule text.",
      de: "Der Erlaubnisschein für Heißarbeiten wird in der Ordnung nur genannt, nicht beigefügt; die KI hat aus dem Regeltext zusammengefasst.",
      sr: "Образац дозволе за рад са пламеном се у правилима само помиње, није приложен; AI је сажео текст правила.",
    },
  },
  {
    key: "dust",
    building: "hospital",
    label: { en: "Hospital: dust, infection control and open ceilings", de: "Krankenhaus: Staub, Infektionsschutz und offene Decken", sr: "Болница: прашина, заштита од инфекција и отворени плафони" },
    brief: "У болничком крилу прашина је ризик за пацијенте. Пре бушења или отварања плафона постави заштитну баријеру и усисивач са филтером. Отворен плафон не остављај преко ноћи без пословође. Радне просторије напуштај чисте, а отпад износи затворен у врећама.",
    rule: { ref: "§ 11.2", de: "In Bauteilen mit Krankenhausbetrieb sind Staubschutzwände und Absaugung mit Filter vorzusehen. Offene Decken sind nach Arbeitsende zu verschließen.", sr: "У деловима са болничким радом обавезни су заштитни зидови од прашине и усисавање са филтером; отворени плафони се затварају на крају рада." },
    conf: 90,
  },
  {
    key: "medgas",
    building: "hospital",
    label: { en: "Hospital: medical gas pipes and emergency power", de: "Krankenhaus: Medizinische Gase und Notstrom", sr: "Болница: медицински гасови и нужно напајање" },
    brief: "Цеви медицинских гасова (кисеоник) не додирујеш, не бушиш у њиховој близини и не качиш каблове на њих. Кругове нужног напајања не искључујеш без писмене дозволе техничког вођства. Обележене црвене утичнице нису за алат.",
    rule: { ref: "§ 11.5", de: "An Leitungen für medizinische Gase sind keine Arbeiten und Befestigungen zulässig. Ersatzstromkreise dürfen nur mit schriftlicher Freigabe der technischen Leitung abgeschaltet werden.", sr: "На цевима за медицинске гасове нема радова ни причвршћивања; кругови нужног напајања се искључују само уз писмену дозволу техничког вођства." },
    conf: 83,
    doubt: {
      en: "The rule refers to the clinic's technical manager, who is not named in the documents; the foreman asks on site.",
      de: "Die Regel verweist auf die technische Leitung der Klinik, die in den Unterlagen nicht genannt ist; der Polier fragt vor Ort nach.",
      sr: "Правило упућује на техничко вођство клинике које није именовано у документима; пословођа пита на лицу места.",
    },
  },
  {
    key: "crane",
    building: "industrial",
    label: { en: "Industrial: cranes, forklifts and traffic routes", de: "Industrie: Kran, Stapler und Verkehrswege", sr: "Индустрија: дизалице, виљушкари и саобраћајни путеви" },
    brief: "У хали возе виљушкари и мосна дизалица. Хода се само по обележеним пешачким стазама. Под терет никад не стој. Кад радиш испод дизалице, пословођа договара са руковаоцем да је искључена и закључана.",
    rule: { ref: "§ 12.1", de: "In Hallen gelten gekennzeichnete Fußwege. Der Aufenthalt unter Lasten ist verboten. Arbeiten unter Kranbahnen nur nach Absprache mit dem Kranführer.", sr: "У халама важе обележене пешачке стазе; боравак испод терета је забрањен; радови испод кранске стазе само по договору са руковаоцем." },
    conf: 92,
  },
  {
    key: "hall",
    building: "industrial",
    label: { en: "Industrial: large switchgear and arc flash", de: "Industrie: Großverteiler und Störlichtbogen", sr: "Индустрија: велики разводни блокови и електрични лук" },
    brief: "На великим разводним блоковима (6300 A) радиш само у беспонапонском стању. Пре укључења сви напусте простор испред ормана, врата су затворена, а ти стојиш са стране. Користи заштитну одећу за електрични лук и штитник за лице.",
    rule: { ref: "§ 12.4", de: "Vor dem Einschalten von Großverteilern ist der Gefahrenbereich zu räumen. Störlichtbogen-Schutzkleidung ist beim Schalten Pflicht.", sr: "Пре укључења великих разводника опасна зона се празни; заштитна одећа за електрични лук је обавезна при прекључивању." },
    conf: 85,
    doubt: {
      en: "The rule does not give the distance of the danger zone; the AI left it out and the foreman adds it from the board's manual.",
      de: "Die Regel nennt den Abstand des Gefahrenbereichs nicht; die KI hat ihn weggelassen, der Polier ergänzt ihn aus der Anleitung des Verteilers.",
      sr: "Правило не наводи удаљеност опасне зоне; AI је изоставио, а пословођа је додаје из упутства за разводник.",
    },
  },
];

const INDUCTION: InductionTopic[] = [
  {
    key: "access",
    label: { en: "Site access and sign-in", de: "Zugang und Anmeldung", sr: "Улаз на градилиште и пријава" },
    brief: "Првог дана се пријављујеш у контејнеру руководства градилишта и добијаш пропусницу. Пропусницу носиш видљиво. На градилиште улазиш и излазиш само кроз главну капију.",
    rule: { ref: "§ 1.2", de: "Jede Person meldet sich vor Arbeitsbeginn im Baucontainer der Bauleitung an und trägt den Baustellenausweis sichtbar.", sr: "Свако се пре почетка рада пријављује у контејнеру руководства и видљиво носи пропусницу." },
    conf: 96,
  },
  {
    key: "emergency",
    label: { en: "Emergencies and assembly point", de: "Notfall und Sammelplatz", sr: "Хитни случајеви и збирно место" },
    brief: "Збирно место и путеви за евакуацију су на плану на огласној табли поред контејнера; пословођа ти их покаже уживо. Број за хитне случајеве у Немачкој је 112. После позива одмах обавести пословођу.",
    rule: { ref: "§ 8.1", de: "Im Notfall ist der Notruf 112 zu wählen und die Bauleitung zu informieren. Der Sammelplatz ist im Aushang angegeben.", sr: "У хитном случају позвати 112 и обавестити руководство; збирно место је на огласној табли." },
    conf: 94,
  },
  {
    key: "firstaid",
    label: { en: "First aid and the first-aid book", de: "Erste Hilfe und Verbandbuch", sr: "Прва помоћ и књига прве помоћи" },
    brief: "Кутија прве помоћи је у контејнеру и у сваком возилу. Ко пружа прву помоћ пише на огласној табли. И најмања повреда се уписује у књигу прве помоћи, истог дана.",
    rule: { ref: "§ 8.3", de: "Ersthelfer und Verbandkasten sind im Aushang benannt. Jede Verletzung ist in das Verbandbuch einzutragen.", sr: "Пружаоци прве помоћи и кутија су наведени на огласној табли; свака повреда се уписује у књигу прве помоћи." },
    conf: 88,
    doubt: {
      en: "The list of first aiders on the notice board is not in the documents; the foreman shows it on site.",
      de: "Die Liste der Ersthelfer im Aushang ist nicht in den Unterlagen; der Polier zeigt sie vor Ort.",
      sr: "Списак пружалаца прве помоћи са огласне табле није међу документима; пословођа га показује на лицу места.",
    },
  },
  {
    key: "switching",
    label: { en: "Switching only with permission", de: "Schalten nur mit Freigabe", sr: "Укључење и искључење само уз дозволу" },
    brief: "Прве недеље сам не укључујеш и не искључујеш ништа на разводним ормарима. Радиш уз искусног колегу кога одреди пословођа. Пре сваког рада на инсталацији питај да ли је тај део без напона.",
    rule: { ref: "§ 5.1", de: "Schalthandlungen an Verteilungen nur durch benannte Elektrofachkräfte mit Freigabe der Bauleitung.", sr: "Укључења и искључења на разводним ормарима врше само именовани електричари уз дозволу руководства." },
    conf: 84,
    doubt: {
      en: "The rule does not say who names the electricians; the AI assumed the foreman names the colleague. The foreman checks.",
      de: "Die Regel sagt nicht, wer die Fachkräfte benennt; die KI hat angenommen, dass der Polier den Kollegen bestimmt. Der Polier prüft das.",
      sr: "Правило не каже ко именује електричаре; AI је претпоставио да колегу одређује пословођа. Пословођа то проверава.",
    },
  },
  {
    key: "report",
    label: { en: "Reporting defects and near misses", de: "Mängel und Beinaheunfälle melden", sr: "Пријава недостатака и скоро-незгода" },
    brief: "Оштећен алат, кабл или скелу и сваку ситуацију у којој је скоро дошло до незгоде одмах пријави пословођи. Пријава није кривица; тако се спречава следећа незгода.",
    rule: { ref: "§ 9.1", de: "Mängel, Beinaheunfälle und Unfälle sind unverzüglich dem Vorgesetzten zu melden.", sr: "Недостаци, скоро-незгоде и незгоде одмах се пријављују претпостављеном." },
    conf: 95,
  },
];

/** New this week: first days on the site (the people come from the shared list on /). */
const NEWCOMERS: Newcomer[] = [
  { worker: "milos", site: "P3", since: "2026-11-23" },
  { worker: "stefan", site: "P1", since: "2026-11-25" },
];

const CREWS: SiteCrew[] = [
  { site: "P1", foreman: "marko", workers: ["marko", "stefan"], rules: "Baustellenordnung Bürohaus Leipzig", building: BUILDING.P1 },
  { site: "P2", foreman: "nenad", workers: ["nenad", "ivan"], rules: "Baustellenordnung Krankenhausneubau Kassel", building: BUILDING.P2 },
  { site: "P3", foreman: "dejan", workers: ["dejan", "milos"], rules: "Baustellenordnung Logistikzentrum Nürnberg", building: BUILDING.P3 },
  { site: "P4", foreman: "petar", workers: ["petar"], rules: "Baustellenordnung Wohnanlage Dresden", building: BUILDING.P4 },
];

export const DATA: SafetyData = {
  week: { from: "2026-11-23", to: "2026-11-29" },
  topics: TOPICS,
  crews: CREWS,
  induction: { topics: INDUCTION, newcomers: NEWCOMERS },
  queue: CREWS.flatMap((c) => c.workers.map((w) => ({ id: okId(c.site, w) }))),
};
