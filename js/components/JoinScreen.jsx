import { useState, useContext } from "react";
import { Link, useLocation } from "react-router-dom";
import "./JoinScreen.css";
import "./ListDetail.css";
import { genCode, LS } from "../utils.js";
import { useT, LanguageContext } from "../i18n.js";
import { CATEGORIES, CATEGORY_BY_ID } from "../categories.js";
import { HOME_SEO, PILLAR_SLUG, SHARED_LIST_SLUG, blogPostPath, pageHreflang } from "../seoPages.js";
import { trackEvent } from "../analytics.js";
import {
  codeShape, createFailureReason, describeThrown, normalizeRoomCode, roomCodeProblem,
} from "../roomFailures.js";
import { SiteFooter, SiteHeader, usePageMeta } from "./InfoPage.jsx";
import { useCookieConsent } from "./CookieBar.jsx";
import Icon, { CategoryIcon } from "./Icon.jsx";

const PREVIEW_CATEGORIES = ["produce", "meat", "dairy"];

const PREVIEW_GROUPS = [
  {
    id: "produce",
    left: 2,
    items: [
      { key: "homePreviewItem1", checked: false },
      { key: "homePreviewItem2", checked: false },
    ],
  },
  {
    id: "meat",
    left: 1,
    items: [
      { key: "homePreviewItem3", checked: false },
    ],
  },
  {
    id: "dairy",
    left: 1,
    items: [
      { key: "homePreviewItem4", checked: true },
      { key: "homePreviewItem5", checked: false, noteKey: "homePreviewNote" },
    ],
  },
];

function StartPanel({
  t, lastRoom, setLastRoom, busy, error,
  code, setCode, spaceName, setSpaceName, newCode,
  onQuickRejoin, onJoin, onCreate,
  askAnalytics, allowAnalytics, setAllowAnalytics,
}) {
  return (
    <aside className="home-form" id="start" aria-labelledby="home-start-title">
      <h2 id="home-start-title" className="home-form-title">{t("homeStartTitle")}</h2>

      {lastRoom && (
        <div className="quick-rejoin-card">
          <div className="quick-rejoin-header">
            <span className="quick-rejoin-icon"><Icon name="users" size="1em" /></span>
            <div>
              <div className="quick-rejoin-title">{t("welcomeBack")}</div>
              <div className="quick-rejoin-room">{lastRoom.roomName}</div>
            </div>
            <span className="quick-rejoin-code">{lastRoom.roomId}</span>
          </div>
          <button type="button" className="btn btn-green btn-full" onClick={onQuickRejoin} disabled={busy}>
            {t("rejoin")} {lastRoom.roomName}
          </button>
          <button
            type="button"
            className="quick-rejoin-dismiss"
            onClick={() => { setLastRoom(null); LS.set("fc_last_room", null); }}
          >
            {t("differentRoom")}
          </button>
        </div>
      )}

      {!lastRoom && (
        <>
          <div className="card">
            <h3>{t("joinRoom")}</h3>
            <div className="input-row">
              <input
                onFocus={warmFirebase}
                type="text"
                placeholder={t("roomCodePlaceholder")}
                value={code}
                onChange={e => setCode(e.target.value.toUpperCase())}
                onKeyDown={e => e.key === "Enter" && onJoin()}
                style={{ textTransform: "uppercase", letterSpacing: ".1em", fontWeight: 700 }}
                autoComplete="off"
                autoCapitalize="characters"
              />
              <button type="button" className="btn btn-green" onClick={onJoin} disabled={busy}>
                {t("joinBtn")}
              </button>
            </div>
          </div>

          <div className="or-divider">{t("orDivider")}</div>

          <div className="card">
            <h3>{t("createRoom")}</h3>
            <input
              onFocus={warmFirebase}
              type="text"
              placeholder={t("spaceNamePlaceholder")}
              value={spaceName}
              onChange={e => setSpaceName(e.target.value)}
              onKeyDown={e => e.key === "Enter" && onCreate()}
            />
            <p className="input-hint">{t("spaceNameHint")}</p>
            <p className="room-code-preview">
              {t("yourRoomCode")} <strong className="room-code-highlight">{newCode}</strong>
              <span>{t("shareWithFamily")}</span>
            </p>
            <button type="button" className="btn btn-outline btn-full" onClick={onCreate} disabled={busy}>
              {t("createBtn")}
            </button>
          </div>
        </>
      )}

      {askAnalytics && (
        <label className="home-consent">
          <input
            type="checkbox"
            checked={allowAnalytics}
            onChange={e => setAllowAnalytics(e.target.checked)}
          />
          <span>{t("analyticsOptIn")}</span>
        </label>
      )}

      <p className="home-terms">
        {t("termsAgreeLead")}
        <Link to="/terms">{t("termsLinkText")}</Link>
        {t("termsAgreeAnd")}
        <Link to="/privacy">{t("privacyLinkText")}</Link>.
      </p>

      {error && <p className="error-msg">{error}</p>}
    </aside>
  );
}

function ListPreview() {
  const t = useT();
  const lang = useContext(LanguageContext);

  return (
    <div className="home-preview" aria-hidden="true">
      <div className="home-phone">
        <div className="list-detail home-phone-demo">
          <div className="header">
            <span className="back-btn"><Icon name="back" size="1.4rem" /></span>
            <h1 className="editable">
              {t("homePreviewTitle")}
              <span className="rename-hint"><Icon name="pencil" size="0.9em" /></span>
            </h1>
            <span className="btn btn-gray btn-sm">{t("clearChecked")}</span>
            <span className="btn btn-gray btn-sm"><Icon name="share" size="1.1em" /></span>
            <span className="btn btn-gray btn-sm"><Icon name="archive" size="1.1em" /></span>
            <span className="btn btn-gray btn-sm"><Icon name="trash" size="1.1em" /></span>
          </div>

          <div className="body">
            {PREVIEW_GROUPS.map(group => {
              const category = CATEGORY_BY_ID[group.id];
              const catLabel = lang === "en"
                ? (category.labelEn || category.label)
                : category.label;

              return (
                <div className="category-section" key={group.id}>
                  <div
                    className="category-header"
                    style={{ "--cat-color": `var(${category.color})` }}
                  >
                    <span className="category-icon"><CategoryIcon category={category} size="1.1em" /></span>
                    <span className="category-label">{catLabel}</span>
                    <span className="category-count">{t("leftCount", group.left)}</span>
                    <span className="category-chevron"><Icon name="chevronDown" size="1em" /></span>
                  </div>
                  <div className="category-items">
                    {group.items.map(item => (
                      <div className="item-row" key={item.key}>
                        <span className={`item-check ${item.checked ? "checked" : ""}`} />
                        <div className="item-body">
                          <div className={`item-text ${item.checked ? "checked" : ""}`}>
                            {t(item.key)}
                          </div>
                          {item.noteKey && (
                            <div className="item-note"><Icon name="note" size="0.9em" /> {t(item.noteKey)}</div>
                          )}
                        </div>
                        <span className="item-delete"><Icon name="x" size="1.1em" /></span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="add-bar">
            <div className="add-bar-row">
              <div className="home-phone-input">{t("addItemPlaceholder")}</div>
              <span className="btn btn-green"><Icon name="plus" size="1.2em" strokeWidth={2.5} /></span>
            </div>

            <div className="category-picker-row">
              <span className="category-pill-label">{t("categoryLabel")}</span>
              <div className="category-pills">
                {CATEGORIES.filter(cat => PREVIEW_CATEGORIES.includes(cat.id)).map(cat => (
                  <span key={cat.id} className="category-pill">
                    <CategoryIcon category={cat} size="1em" />{" "}
                    {lang === "en" ? (cat.labelEn || cat.label) : cat.label}
                  </span>
                ))}
              </div>
            </div>

            <div>
              <span className="btn btn-gray btn-details">{t("addDetails")}</span>
            </div>
          </div>
        </div>
        <p className="home-phone-sync">{t("homePreviewSync")}</p>
      </div>
    </div>
  );
}

/** Firestore is big and only needed once someone joins, so it loads on demand. */
const loadFirebase = () => import("../firebase.js");
// Start the download as soon as someone touches the form, before they press Join.
const warmFirebase = () => { loadFirebase().catch(() => {}); };

export default function JoinScreen({ onJoin, lang, onLangChange }) {
  const t = useT();
  const { pathname } = useLocation();
  const hebrewHome = pathname === "/he";
  const seo = hebrewHome ? HOME_SEO.he : HOME_SEO;
  usePageMeta({
    title: seo.title,
    description: seo.description,
    path: seo.path,
    lang: hebrewHome ? "he" : "en",
    hreflang: pageHreflang("/", "/he"),
  });
  const [lastRoom,  setLastRoom]  = useState(() => LS.get("fc_last_room", null));
  const [spaceName, setSpaceName] = useState("");
  const [code,      setCode]      = useState("");
  const [newCode] = useState(genCode);
  const [error,     setError]     = useState("");
  const [busy,      setBusy]      = useState(false);
  const { regime, regionReady, consent, grantAnalytics } = useCookieConsent();
  const [allowAnalytics, setAllowAnalytics] = useState(false);
  // EU/EEA/UK (and unknown) visitors need an explicit opt-in; offer it here, unticked,
  // while no cookie choice has been made yet. Elsewhere analytics already follows the
  // privacy policy, so there is nothing to ask.
  const askAnalytics = regionReady && (regime == null || regime === "consent") && consent == null;

  /** Ticking the box counts as "accept", exactly like the cookie bar's Accept button. */
  function applyAnalyticsChoice() {
    if (askAnalytics && allowAnalytics) grantAnalytics();
  }

  async function handleQuickRejoin() {
    setBusy(true);
    setError("");

    try {
      const { db, doc, getDoc } = await loadFirebase();
      const snap = await getDoc(doc(db, "rooms", lastRoom.roomId));
      if (!snap.exists()) {
        setError(t("roomNoLongerExists"));
        setLastRoom(null);
        LS.set("fc_last_room", null);
        trackEvent("join_room_failed", { reason: "gone", method: "rejoin" });
        return;
      }
      applyAnalyticsChoice();
      trackEvent("join_room", { method: "rejoin" });
      onJoin({ roomId: lastRoom.roomId, roomName: lastRoom.roomName });
    } catch (err) {
      trackEvent("join_room_failed", { method: "rejoin", ...describeThrown(err) });
      setError(t("connectFailed"));
    } finally {
      setBusy(false);
    }
  }

  async function handleJoin() {
    const problem = roomCodeProblem(code);
    if (problem) {
      // Malformed codes can never exist (rooms are exactly 6 A-Z/0-9), so don't ask Firestore.
      trackEvent("join_room_failed", { reason: "invalid", detail: problem, method: "code", ...codeShape(code) });
      return setError(t("invalidCode"));
    }

    setBusy(true);
    setError("");

    try {
      const roomId = normalizeRoomCode(code);
      const { db, doc, getDoc } = await loadFirebase();
      const snap   = await getDoc(doc(db, "rooms", roomId));

      if (!snap.exists()) {
        trackEvent("join_room_failed", { reason: "not_found", method: "code", ...codeShape(code) });
        return setError(t("roomNotFound"));
      }

      applyAnalyticsChoice();
      trackEvent("join_room", { method: "code" });
      onJoin({ roomId, roomName: snap.data().name || roomId });
    } catch (err) {
      trackEvent("join_room_failed", { method: "code", ...describeThrown(err) });
      setError(t("connectFailed"));
    } finally {
      setBusy(false);
    }
  }

  async function handleCreate() {
    if (!spaceName.trim()) {
      trackEvent("create_room_failed", { reason: "empty_name", name_length: 0 });
      return setError(t("enterSpaceName"));
    }

    setBusy(true);
    setError("");

    try {
      const res = await fetch("/api/create-room", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: spaceName.trim() }),
      });

      let data = null;
      try {
        data = await res.json();
      } catch {
        data = null;
      }

      if (!res.ok) {
        trackEvent("create_room_failed", {
          reason: createFailureReason(res.status),
          status: res.status,
          name_length: spaceName.trim().length,
        });
        setError(data?.error || t("createRoomFailed"));
        return;
      }

      if (!data?.roomId) {
        trackEvent("create_room_failed", { reason: "bad_response", status: res.status });
        setError(t("createRoomFailed"));
        return;
      }

      applyAnalyticsChoice();
      trackEvent("create_room");
      onJoin({ roomId: data.roomId, roomName: data.name || spaceName.trim() });
    } catch (err) {
      trackEvent("create_room_failed", { ...describeThrown(err) });
      setError(t("createRoomFailed"));
    } finally {
      setBusy(false);
    }
  }

  const formProps = {
    t, lastRoom, setLastRoom, busy, error,
    code, setCode, spaceName, setSpaceName, newCode,
    onQuickRejoin: handleQuickRejoin,
    onJoin: handleJoin,
    onCreate: handleCreate,
    askAnalytics, allowAnalytics, setAllowAnalytics,
  };

  return (
    <div className="home-page">
      <SiteHeader lang={lang} onLangChange={onLangChange} homeTo={hebrewHome ? "/he" : "/"} />

      <main className="home-main">
        <section className="home-hero">
          <div className="home-copy">
            <div className="home-intro">
              <p className="home-eyebrow">{t("homeEyebrow")}</p>
              <h1>{t("homeHeadline")}</h1>
              <p className="home-lead">{t("homeLead")}</p>
              <p className="home-note">{t("homeNoAccount")}</p>
            </div>

            <ol className="home-steps">
              <li>
                <span className="home-step-num">1</span>
                <div>
                  <strong>{t("homeStep1Title")}</strong>
                  <span className="home-step-text">{t("aboutStep1")}</span>
                </div>
              </li>
              <li>
                <span className="home-step-num">2</span>
                <div>
                  <strong>{t("homeStep2Title")}</strong>
                  <span className="home-step-text">{t("aboutStep2")}</span>
                </div>
              </li>
              <li>
                <span className="home-step-num">3</span>
                <div>
                  <strong>{t("homeStep3Title")}</strong>
                  <span className="home-step-text">{t("aboutStep3")}</span>
                </div>
              </li>
            </ol>

            {!lastRoom && <ListPreview />}
          </div>

          <StartPanel {...formProps} />
        </section>

        <section className="home-features" aria-labelledby="home-features-title">
          <h2 id="home-features-title">{t("aboutFeaturesTitle")}</h2>
          <ul className="home-feature-grid">
            <li>
              <span className="home-feature-icon" aria-hidden="true"><Icon name="cart" size="1.4em" /></span>
              <span className="home-feature-text">
                <Link to={blogPostPath(SHARED_LIST_SLUG, hebrewHome ? "he" : "en")}>
                  {t("homeFeatureSync")}
                </Link>
              </span>
            </li>
            <li>
              <span className="home-feature-icon" aria-hidden="true"><Icon name="produce" size="1.4em" /></span>
              <span className="home-feature-text">{t("homeFeatureCategories")}</span>
            </li>
            <li>
              <span className="home-feature-icon" aria-hidden="true"><Icon name="offline" size="1.4em" /></span>
              <span className="home-feature-text">{t("homeFeatureOffline")}</span>
            </li>
          </ul>
        </section>

        <section className="home-guide" aria-labelledby="home-guide-title">
          <p className="home-eyebrow">{t("blogNav")}</p>
          <h2 id="home-guide-title">{t("homeGuideTitle")}</h2>
          <p className="home-lead">{t("homeGuideLead")}</p>
          <Link
            to={blogPostPath(PILLAR_SLUG, hebrewHome ? "he" : "en")}
            className="home-guide-link"
          >
            {t("homeGuideLink")}
          </Link>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
