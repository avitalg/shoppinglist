import { lazy, Suspense, useState, useEffect, useRef } from "react";
import {
  BrowserRouter, Routes, Route, Navigate, useNavigate, useParams, useLocation,
} from "react-router-dom";
import { Analytics } from "@vercel/analytics/react";
import { LS } from "./utils.js";
import { LanguageContext, useT } from "./i18n.js";
import { isHePath, localizedPath } from "./seoPages.js";
import JoinScreen  from "./components/JoinScreen.jsx";

import CookieBar, { CookieConsentContext, DoNotSellBar } from "./components/CookieBar.jsx";
import {
  clearGoogleAnalyticsDisable,
  disableGoogleAnalytics,
  fetchPrivacyRegion,
  getCookieConsent,
  hasAnalyticsConsent,
  loadGoogleTag,
  setCookieConsent,
  setPrivacyRegime,
  trackEvent,
} from "./analytics.js";

// Everything except the landing page loads on demand so the first visit doesn't
// download Firestore, the blog content, or screens it never opens.
const ListsView          = lazy(() => import("./components/ListsView.jsx"));
const ListDetail         = lazy(() => import("./components/ListDetail.jsx"));
const HistoryView        = lazy(() => import("./components/HistoryView.jsx"));
const AboutPage          = lazy(() => import("./components/AboutPage.jsx"));
const FaqPage            = lazy(() => import("./components/FaqPage.jsx"));
const PrivacyPage        = lazy(() => import("./components/PrivacyPage.jsx"));
const TermsPage          = lazy(() => import("./components/TermsPage.jsx"));
const BlogIndexPage      = lazy(() => import("./components/BlogIndexPage.jsx"));
const BlogArticlePage    = lazy(() => import("./components/BlogArticlePage.jsx"));

// ── Online status hook ────────────────────────────────────────────────────────

function useOnlineStatus() {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const on  = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online",  on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online",  on);
      window.removeEventListener("offline", off);
    };
  }, []);
  return online;
}

// ── Route guards ──────────────────────────────────────────────────────────────

/** Redirect to / if there is no active session. */
function RequireSession({ session, children }) {
  if (!session) return <Navigate to="/" replace />;
  return children;
}

// ── Screen components (wired to router) ──────────────────────────────────────

function ListDetailRoute({ session, lists, onBack }) {
  const { listId } = useParams();
  // Find the list from the in-memory list cache, or fall back to a minimal
  // stub so the component can load the live data from Firestore itself.
  const list = lists.find(l => l.id === listId) ?? { id: listId, name: "", items: [] };
  return <ListDetail list={list} session={session} onBack={onBack} />;
}

// ── Root app (manages session + language) ────────────────────────────────────

export default function App() {
  const [session, setSession] = useState(() => LS.get("fc_session", null));
  const [lists,   setLists]   = useState([]);   // shared cache for deep-linked list detail
  const [lang,    setLang]    = useState(() => {
    const path = window.location.pathname;
    if (isHePath(path)) return "he";
    if (path === "/blog" || path.startsWith("/blog/")) return "en";
    const saved = LS.get("fc_lang", null);
    if (saved) return saved;
    return navigator.language?.startsWith("he") ? "he" : "en";
  });
  const [consent, setConsent] = useState(() => getCookieConsent());
  const [regime, setRegime] = useState(null);
  const [regionReady, setRegionReady] = useState(false);
  const [cookieSettingsOpen, setCookieSettingsOpen] = useState(false);
  const online = useOnlineStatus();
  const navigateRef = useRef(null);

  useEffect(() => {
    if (!session?.roomId) return;
    const flush = () => {
      if (document.visibilityState === "hidden") return;
      if (navigator.onLine) {
        import("./syncPendingChecks.js").then(m => m.syncRoomPendingChecks(session.roomId));
      }
    };
    window.addEventListener("online", flush);
    document.addEventListener("visibilitychange", flush);
    flush();
    return () => {
      window.removeEventListener("online", flush);
      document.removeEventListener("visibilitychange", flush);
    };
  }, [session?.roomId]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir  = lang === "he" ? "rtl" : "ltr";
  }, [lang]);

  useEffect(() => {
    let cancelled = false;
    fetchPrivacyRegion()
      .then(result => {
        if (cancelled) return;
        setRegime(result.regime);
        setRegionReady(true);
      })
      .catch(() => {
        if (cancelled) return;
        setPrivacyRegime(null);
        setRegime(null);
        setRegionReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!regionReady) return;
    if (hasAnalyticsConsent(regime)) {
      clearGoogleAnalyticsDisable();
      loadGoogleTag();
    } else {
      disableGoogleAnalytics();
    }
  }, [regionReady, regime, consent]);

  function handleCookieAccept() {
    setCookieConsent("granted");
    clearGoogleAnalyticsDisable();
    loadGoogleTag();
    setConsent("granted");
    setCookieSettingsOpen(false);
  }

  function handleCookieReject() {
    setCookieConsent("denied");
    disableGoogleAnalytics();
    setConsent("denied");
    setCookieSettingsOpen(false);
  }

  function handleLangChange(newLang) {
    const path = window.location.pathname;
    const next = localizedPath(path, newLang);
    if (newLang === lang && path === next) return;
    trackEvent("change_language", {
      from: lang,
      to: newLang,
      path,
    });
    LS.set("fc_lang", newLang);
    setLang(newLang);
    if (next !== path) navigateRef.current?.(next);
  }

  function handleJoin(sessionData) {
    LS.set("fc_session", sessionData);
    setSession(sessionData);
  }

  function handleLeave() {
    const activeLists = lists.filter(l => l.status == null || l.status === "active").length;
    trackEvent("leave_room", { active_lists: activeLists });
    LS.set("fc_last_room", {
      roomId:   session.roomId,
      roomName: session.roomName || session.roomId,
    });
    LS.set("fc_session", null);
    setSession(null);
  }

  const needsConsentBar = regionReady && (regime == null || regime === "consent");
  const showCookieBar = needsConsentBar && (consent == null || cookieSettingsOpen);
  const showDoNotSell = regionReady && regime === "us" && cookieSettingsOpen;
  const analyticsOn = regionReady && hasAnalyticsConsent(regime);

  return (
    <LanguageContext.Provider value={lang}>
      <CookieConsentContext.Provider value={{
        openSettings: () => setCookieSettingsOpen(true),
        regime: regionReady ? regime : undefined,
        regionReady,
        consent,
        grantAnalytics: handleCookieAccept,
      }}>
        <BrowserRouter>
          <CaptureNavigate navigateRef={navigateRef} />
          <SyncLangFromPath setLang={setLang} />
          <GoogleAnalytics />
          {analyticsOn && <Analytics />}
          <OfflineBanner online={online} />
          {showCookieBar && (
            <CookieBar onAccept={handleCookieAccept} onReject={handleCookieReject} />
          )}
          {showDoNotSell && (
            <DoNotSellBar
              optedOut={!analyticsOn}
              onOptOut={handleCookieReject}
              onAllow={handleCookieAccept}
              onClose={() => setCookieSettingsOpen(false)}
            />
          )}
          <Suspense fallback={<RouteFallback />}>
          <Routes>
          {/* Public: join / login */}
          <Route
            path="/"
            element={
              session
                ? <Navigate to="/lists" replace />
                : <JoinScreen onJoin={handleJoin} lang={lang} onLangChange={handleLangChange} />
            }
          />

          <Route
            path="/he"
            element={
              session
                ? <Navigate to="/lists" replace />
                : (
                  <HebrewHome
                    onJoin={handleJoin}
                    onLangChange={handleLangChange}
                    setLang={setLang}
                  />
                )
            }
          />

          <Route
            path="/about"
            element={
              <AboutPage lang={lang} onLangChange={handleLangChange} session={session} />
            }
          />

          <Route
            path="/faq"
            element={
              <FaqPage lang={lang} onLangChange={handleLangChange} session={session} />
            }
          />

          <Route
            path="/privacy"
            element={
              <PrivacyPage lang={lang} onLangChange={handleLangChange} session={session} />
            }
          />

          <Route
            path="/terms"
            element={
              <TermsPage lang={lang} onLangChange={handleLangChange} session={session} />
            }
          />

          <Route
            path="/he/blog"
            element={
              <BlogIndexPage lang={lang} onLangChange={handleLangChange} session={session} />
            }
          />

          <Route
            path="/he/blog/:slug"
            element={
              <BlogArticlePage lang={lang} onLangChange={handleLangChange} session={session} />
            }
          />

          <Route
            path="/blog"
            element={
              <BlogIndexPage lang={lang} onLangChange={handleLangChange} session={session} />
            }
          />

          <Route
            path="/blog/:slug"
            element={
              <BlogArticlePage lang={lang} onLangChange={handleLangChange} session={session} />
            }
          />

          {/* Protected: lists */}
          <Route
            path="/lists"
            element={
              <RequireSession session={session}>
                <ListsViewRoute
                  session={session}
                  onLeave={handleLeave}
                  onListsLoaded={setLists}
                />
              </RequireSession>
            }
          />

          {/* Protected: list detail */}
          <Route
            path="/list/:listId"
            element={
              <RequireSession session={session}>
                <ListDetailRouteWrapper session={session} lists={lists} />
              </RequireSession>
            }
          />

          {/* Protected: history */}
          <Route
            path="/history"
            element={
              <RequireSession session={session}>
                <HistoryViewRoute session={session} />
              </RequireSession>
            }
          />

          {/* Fallback */}
          <Route path="*" element={<Navigate to={session ? "/lists" : "/"} replace />} />
          </Routes>
          </Suspense>
        </BrowserRouter>
      </CookieConsentContext.Provider>
    </LanguageContext.Provider>
  );
}

/**
 * Shown while a route chunk loads. App screens get an empty phone-width column so
 * the page doesn't reflow when the screen arrives; marketing pages render nothing.
 */
function RouteFallback() {
  const { pathname } = useLocation();
  const isAppScreen = pathname === "/lists" || pathname === "/history" || pathname.startsWith("/list/");
  return isAppScreen ? <div className="lists-view" aria-busy="true" /> : null;
}

// ── Small inline wrappers to connect router navigation ────────────────────────

function CaptureNavigate({ navigateRef }) {
  const navigate = useNavigate();
  navigateRef.current = navigate;
  return null;
}

function SyncLangFromPath({ setLang }) {
  const { pathname } = useLocation();

  useEffect(() => {
    if (isHePath(pathname)) {
      LS.set("fc_lang", "he");
      setLang("he");
      return;
    }
    if (pathname === "/blog" || pathname.startsWith("/blog/")) {
      LS.set("fc_lang", "en");
      setLang("en");
    }
  }, [pathname, setLang]);

  return null;
}

function HebrewHome({ onJoin, onLangChange, setLang }) {
  useEffect(() => {
    LS.set("fc_lang", "he");
    setLang("he");
  }, [setLang]);

  return (
    <JoinScreen onJoin={onJoin} lang="he" onLangChange={onLangChange} />
  );
}

function GoogleAnalytics() {
  const { pathname, search } = useLocation();
  const isFirst = useRef(true);

  useEffect(() => {
    if (isFirst.current) {
      isFirst.current = false;
      return;
    }
    if (!hasAnalyticsConsent()) return;
    if (typeof window.gtag !== "function") return;
    window.gtag("event", "page_view", {
      page_path: pathname + search,
      page_title: document.title,
    });
  }, [pathname, search]);

  return null;
}

function OfflineBanner({ online }) {
  const t = useT();
  if (online) return null;
  return (
    <div style={{
      position: "fixed", top: 0, left: 0, right: 0, zIndex: 9999,
      background: "#92400e", color: "#fef3c7",
      textAlign: "center", fontSize: "0.8rem",
      padding: "6px 16px", letterSpacing: "0.01em",
    }}>
      {t("offlineBanner")}
    </div>
  );
}

function ListsViewRoute({ session, onLeave, onListsLoaded }) {
  const navigate = useNavigate();
  return (
    <ListsView
      session={session}
      onOpen={list => navigate(`/list/${list.id}`, { state: { list } })}
      onHistory={() => navigate("/history")}
      onLeave={onLeave}
      onListsLoaded={onListsLoaded}
    />
  );
}

function ListDetailRouteWrapper({ session, lists }) {
  const navigate  = useNavigate();
  const { listId } = useParams();
  const list = lists.find(l => l.id === listId) ?? { id: listId, name: "", items: [] };
  return (
    <ListDetail
      list={list}
      session={session}
      onBack={() => navigate("/lists")}
    />
  );
}

function HistoryViewRoute({ session }) {
  const navigate = useNavigate();
  return <HistoryView session={session} onBack={() => navigate("/lists")} />;
}
