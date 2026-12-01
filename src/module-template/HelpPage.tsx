import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import "./help.css";

interface HelpText {
  title: string;
  lead: string;
  steps: { t: string; d: string }[];
  /** A plain line, or a [term, explanation] pair (then shown as a list of terms). */
  cheat: (string | [string, string])[];
  faq: { q: string; a: string }[];
}

const print = () => {
  document.body.classList.add("print-cheat");
  window.print();
  document.body.classList.remove("print-cheat");
};

/**
 * The "How to use this" page of every module. It reads the module's `help.*` keys
 * (title, lead, steps[{t,d}], cheat[], faq[{q,a}]) and the shared chrome from `common:help.*`.
 * Step N links to `#step-N` of the module (the module page clamps it to its last step).
 */
export function HelpPage({ slug }: { slug: string }) {
  const { t } = useTranslation("common");
  const H = t("help", { ns: slug, returnObjects: true }) as unknown as HelpText;
  const home = `/${slug}`;
  const pairs = H.cheat.length > 0 && Array.isArray(H.cheat[0]);
  // A module may keep its own footer line (a note about its invented data); otherwise the shared one.
  const footer = t("footer", { ns: slug, defaultValue: t("footer", { ns: "common" }) });
  return (
    <>
      <main className="help-page">
        <p className="helpbar noprint"><Link className="helplink" to={home}>{t("common:help.back")}</Link></p>
        <h1 className="help-title">{H.title}</h1>
        <p className="lead">{H.lead}</p>
        <section className="card noprint" aria-labelledby="hSteps">
          <h2 className="as-h3" id="hSteps">{t("common:help.stepsTitle")}</h2>
          <ol className="help-steps">
            {H.steps.map((s, i) => (
              <li key={i}>
                <strong>{s.t}</strong>
                <p>{s.d}</p>
                <Link to={{ pathname: home, hash: `#step-${i + 1}` }}>{t("common:help.go")} {i + 1} →</Link>
              </li>
            ))}
          </ol>
        </section>
        <section className="card" id="cheatCard" aria-labelledby="hCheat">
          <h2 className="as-h3" id="hCheat">{t("common:help.cheatTitle")}</h2>
          {pairs
            ? <dl className="cheat-terms">{(H.cheat as [string, string][]).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
            : <ul className="cheat">{(H.cheat as string[]).map((c) => <li key={c}>{c}</li>)}</ul>}
          <Button className="printbtn noprint" onClick={print}>{t("common:help.print")}</Button>
        </section>
        <section className="card noprint" aria-labelledby="hFaq">
          <h2 className="as-h3" id="hFaq">{t("common:help.faqTitle")}</h2>
          {H.faq.map((f) => <details className="faq" key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}
        </section>
        <div className="actions noprint"><Link className="btnlink" to={home}>{t("common:help.open")}</Link></div>
      </main>
      <footer><span>{footer}</span></footer>
    </>
  );
}
