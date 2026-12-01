// Reference data of this screen, served by the mock API as GET /api/safety. Invented.
// Weekly safety briefing: the foreman picks topics, the AI drafts the briefing in Serbian from the (invented) German site rules,
// every worker of the crew confirms on the foreman's phone. The rules are simplified examples, not legal or safety advice.
import type { Text } from "@/lib/contracts";
import type { PersonId, SiteId } from "@/screens/home/data";
import { okId } from "./logic";

export type TopicKey = "ppe" | "live" | "ladders" | "scaffold" | "drums" | "order";

export interface SafetyTopic {
  key: TopicKey;
  label: Text;
  /** The paragraph of the briefing for the crew, always in Serbian (Cyrillic). */
  brief: string;
  /** The invented German site rule the paragraph rests on: its number, the German text and the AI's Serbian summary. */
  rule: { ref: string; de: string; sr: string };
  /** How sure the AI is that its Serbian summary says what the German rule says. */
  conf: number;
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
}

export interface SafetyData {
  /** The week the briefing is for (ISO dates). */
  week: { from: string; to: string };
  topics: SafetyTopic[];
  crews: SiteCrew[];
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
  meta: { kind: "draft" | "confirm"; site: SiteId; worker?: PersonId; topics?: TopicKey[]; edited?: boolean };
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
];

const CREWS: SiteCrew[] = [
  { site: "P1", foreman: "marko", workers: ["marko", "stefan"], rules: "Baustellenordnung Bürohaus Leipzig" },
  { site: "P2", foreman: "nenad", workers: ["nenad", "ivan"], rules: "Baustellenordnung Krankenhausneubau Kassel" },
  { site: "P3", foreman: "dejan", workers: ["dejan", "milos"], rules: "Baustellenordnung Logistikzentrum Nürnberg" },
  { site: "P4", foreman: "petar", workers: ["petar"], rules: "Baustellenordnung Wohnanlage Dresden" },
];

export const DATA: SafetyData = {
  week: { from: "2026-11-23", to: "2026-11-29" },
  topics: TOPICS,
  crews: CREWS,
  queue: CREWS.flatMap((c) => c.workers.map((w) => ({ id: okId(c.site, w) }))),
};
