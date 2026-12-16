import { useEffect } from "react";
import { Link } from "react-router-dom";
import { useT } from "../i18n.js";
import { termsJsonLd, marketingHomePath } from "../seoPages.js";
import { MarketingPage, usePageMeta } from "./InfoPage.jsx";
import "./InfoPage.css";

const TERMS_LD_ID = "terms-jsonld";

const SECTIONS = [
  { id: "using", titleKey: "termsUsingTitle", bodyKey: "termsUsing" },
  { id: "content", titleKey: "termsContentTitle", bodyKey: "termsContent" },
  { id: "rules", titleKey: "termsRulesTitle", bodyKey: "termsRules" },
  { id: "cookies", titleKey: "termsCookiesTitle", bodyKey: "termsCookies" },
  { id: "availability", titleKey: "termsAvailabilityTitle", bodyKey: "termsAvailability" },
  { id: "changes", titleKey: "termsChangesTitle", bodyKey: "termsChanges" },
];

export default function TermsPage({ lang, onLangChange, session }) {
  const t = useT();
  usePageMeta({
    title: t("termsDocTitle"),
    description: t("termsDocDesc"),
    path: "/terms",
    lang,
  });
  const homeTo = marketingHomePath(session, lang);
  const ctaLabel = session ? t("backToLists") : t("aboutCta");

  useEffect(() => {
    document.getElementById(TERMS_LD_ID)?.remove();
    const script = document.createElement("script");
    script.id = TERMS_LD_ID;
    script.type = "application/ld+json";
    script.textContent = JSON.stringify(termsJsonLd());
    document.head.appendChild(script);
    return () => document.getElementById(TERMS_LD_ID)?.remove();
  }, []);

  return (
    <MarketingPage lang={lang} onLangChange={onLangChange} homeTo={homeTo} layout="wide">
      <article className="blog-post privacy-doc">
        <header className="blog-post-hero">
          <p className="blog-kicker">{t("termsNav")}</p>
          <h1 className="blog-page-title">{t("termsTitle")}</h1>
          <p className="blog-post-lead">{t("termsLead")}</p>
          <p className="privacy-updated">{t("termsUpdated")}</p>
        </header>

        <div className="blog-post-body">
          <div className="blog-article">
            {SECTIONS.map(section => (
              <section key={section.id} id={section.id} className="privacy-section">
                <h2>{t(section.titleKey)}</h2>
                <p>{t(section.bodyKey)}</p>
              </section>
            ))}
          </div>

          <aside className="blog-post-aside privacy-aside" aria-label={t("termsNav")}>
            <nav className="privacy-toc">
              <p className="privacy-toc-label">{t("termsTocLabel")}</p>
              <ol>
                {SECTIONS.map(section => (
                  <li key={section.id}>
                    <a href={`#${section.id}`}>{t(section.titleKey)}</a>
                  </li>
                ))}
              </ol>
            </nav>
            <div className="blog-aside-panel">
              <p className="blog-aside-kicker">{t("blogAsideKicker")}</p>
              <p className="blog-aside-text">{t("blogAsideText")}</p>
              <Link to={homeTo} className="btn btn-green blog-aside-cta">
                {ctaLabel}
              </Link>
            </div>
          </aside>
        </div>

        <div className="blog-post-mobile-cta">
          <Link to={homeTo} className="btn btn-green blog-cta">
            {ctaLabel}
          </Link>
        </div>
      </article>
    </MarketingPage>
  );
}
