export const SITE = "https://www.grocerypair.com";

export function isHePath(pathname = "") {
  return pathname === "/he" || pathname.startsWith("/he/");
}

export function marketingHomePath(session, lang) {
  if (session) return "/lists";
  return lang === "he" ? "/he" : "/";
}

export function pageHreflang(enPath, hePath) {
  return {
    en: `${SITE}${enPath}`,
    he: `${SITE}${hePath}`,
    "x-default": `${SITE}${enPath}`,
  };
}

export const PILLAR_SLUG = "grocery-shopping-tips";
export const SHARED_LIST_SLUG = "shared-shopping-list";

const RICH_LINK = /\[([^\]]+)\]\((!?)([^)\s]+)\)/g;

export function parseRichText(text) {
  const value = String(text ?? "");
  const parts = [];
  let last = 0;
  const re = new RegExp(RICH_LINK.source, "g");
  let match;
  while ((match = re.exec(value)) !== null) {
    if (match.index > last) parts.push({ text: value.slice(last, match.index) });
    parts.push({ text: match[1], href: match[3], exact: match[2] === "!" });
    last = match.index + match[0].length;
  }
  if (last < value.length) parts.push({ text: value.slice(last) });
  return parts.length ? parts : [{ text: value }];
}

export function stripRichText(text) {
  return String(text ?? "").replace(RICH_LINK, "$1");
}

export function resolveBlogHref(href, lang, exact = false) {
  return exact ? href : localizeHref(href, lang);
}

export function blogIndexPath(lang = "en") {
  return lang === "he" ? "/he/blog" : "/blog";
}

export function blogPostPath(slug, lang = "en") {
  return lang === "he" ? `/he/blog/${slug}` : `/blog/${slug}`;
}

export function localizeHref(href, lang = "en") {
  if (!href || lang !== "he" || href.startsWith("http") || href.startsWith("#")) {
    return href;
  }
  if (href === "/") return "/he";
  if (href === "/blog" || href.startsWith("/blog/")) return `/he${href}`;
  return href;
}

export function blogIndexHreflang() {
  return pageHreflang(blogIndexPath("en"), blogIndexPath("he"));
}

export function blogPostHreflang(slug) {
  return pageHreflang(blogPostPath(slug, "en"), blogPostPath(slug, "he"));
}

/** Map a public URL to the same page in `lang`. App routes without a pair stay put. */
export function localizedPath(pathname, lang) {
  const he = lang === "he";
  const clean = pathname.replace(/\/+$/, "") || "/";
  if (clean === "/" || clean === "/he") return he ? "/he" : "/";
  if (clean === "/blog" || clean === "/he/blog") return he ? "/he/blog" : "/blog";
  const article = clean.match(/^\/(?:he\/)?blog\/([^/]+)$/);
  if (article) return he ? `/he/blog/${article[1]}` : `/blog/${article[1]}`;
  return pathname;
}

export const HOME_SEO = {
  path: "/",
  title: "GroceryPair – Free Shared Shopping List App",
  description:
    "Free shared shopping list app for families. Create a shopping space, share a code, and shop together in real time — everyone sees every change instantly. רשימת קניות משותפת בזמן אמת למשפחות.",
  ogTitle: "GroceryPair – Free Shared Shopping List App",
  ogDescription:
    "Create a shared grocery list, invite your family with a code, and shop together in real time. Free, instant, no sign-up.",
  he: {
    path: "/he",
    title: "רשימת קניות משותפת בחינם | GroceryPair",
    description:
      "רשימת קניות משותפת בחינם למשפחה. יוצרים חלל קניות, שולחים קוד, וכולם רואים כל שינוי בזמן אמת — בלי הרשמה.",
    h1: "רשימת קניות משותפת בחינם שהמשפחה באמת משתפת.",
  },
};

export const FAQ_ITEMS = {
  en: [
    {
      q: "What is GroceryPair?",
      a: "A free web app for a shared grocery list. Everyone in your shopping space sees adds, checks, and deletes in real time.",
    },
    {
      q: "Is it free?",
      a: "Yes. GroceryPair is free to use — no subscription and no ads in the list.",
    },
    {
      q: "Do I need to create an account?",
      a: "No. You create or join a shopping space with a short code. Nothing to register.",
    },
    {
      q: "How do I invite my family?",
      a: "Open the space and tap “Send space via WhatsApp”, or tell them the space code and the site: grocerypair.com.",
    },
    {
      q: "What if I forget the space code?",
      a: "The code is shown at the top of your lists. After you leave, the app can offer to rejoin the last space on this device.",
    },
    {
      q: "Who can see my lists?",
      a: "Anyone with your space code. Treat it like a house key — only share it with people who should shop with you.",
    },
    {
      q: "Does it work on iPhone and Android?",
      a: "Yes. It runs in the browser and can be added to your home screen as an app.",
    },
    {
      q: "Can I use it without internet?",
      a: "Yes. You can keep using the list offline; changes sync automatically when you reconnect.",
    },
    {
      q: "How does voice input work?",
      a: "On the list screen, tap the microphone and say items (you can switch between Hebrew and English). They are added for everyone in the space.",
    },
    {
      q: "How do I delete a list?",
      a: "On the lists screen tap ✕, or open a list and tap the trash icon. You’ll be asked to confirm. Archiving keeps it in List History instead.",
    },
    {
      q: "Is there Hebrew support?",
      a: "Yes. Switch עב / EN at the top. The layout flips for Hebrew (right-to-left).",
    },
    {
      q: "How do I get started?",
      a: "Go to the home page, name your shopping space, and share the space code. That’s it.",
    },
  ],
  he: [
    {
      q: "מה זה GroceryPair\u200f?",
      a: "אפליקציית ווב חינמית לרשימת קניות משותפת. כולם בחלל הקניות רואים הוספות, סימונים ומחיקות בזמן אמת.",
    },
    {
      q: "זה בחינם?",
      a: "כן. GroceryPair חינמית לשימוש — בלי מנוי ובלי פרסומות ברשימה.",
    },
    {
      q: "צריך לפתוח חשבון?",
      a: "לא. יוצרים או מצטרפים לחלל קניות עם קוד קצר. אין הרשמה.",
    },
    {
      q: "איך מזמינים את המשפחה?",
      a: "בחלל לוחצים על «שלח חלל בוואטסאפ», או מוסרים את קוד החלל ואת הכתובת grocerypair.com.",
    },
    {
      q: "שכחתי את קוד החלל. מה עושים?",
      a: "הקוד מופיע בראש מסך הרשימות. אחרי יציאה, האפליקציה יכולה להציע לחזור לחלל האחרון במכשיר הזה.",
    },
    {
      q: "מי יכול לראות את הרשימות שלי?",
      a: "כל מי שיש לו את קוד החלל. התייחסו אליו כמו למפתח הבית — רק למי שקונה איתכם.",
    },
    {
      q: "זה עובד באייפון ובאנדרואיד?",
      a: "כן. זה רץ בדפדפן, ואפשר להוסיף למסך הבית כאפליקציה.",
    },
    {
      q: "אפשר בלי אינטרנט?",
      a: "כן. אפשר להמשיך להשתמש ברשימה בלי חיבור; השינויים יסתנכרנו אוטומטית כשתחזרו אונליין.",
    },
    {
      q: "איך עובד קלט קולי?",
      a: "במסך הרשימה לוחצים על המיקרופון ואומרים פריטים (אפשר לעבור בין עברית לאנגלית). הם נוספים לכולם בחלל.",
    },
    {
      q: "איך מוחקים רשימה?",
      a: "במסך הרשימות לוחצים ✕, או בתוך רשימה על אייקון הפח. תופיע בקשת אישור. ארכיון שומר אותה בהיסטוריה במקום למחוק.",
    },
    {
      q: "יש תמיכה בעברית?",
      a: "כן. מחליפים עב / EN למעלה. הפריסה מתהפכת לעברית (מימין לשמאל).",
    },
    {
      q: "איך מתחילים?",
      a: "בדף הבית נותנים שם לחלל הקניות ומשתפים את קוד החלל. זה הכל.",
    },
  ],
};

export const PAGE_SEO = {
  about: {
    path: "/about",
    en: {
      title: "About GroceryPair – Shared Shopping List App",
      description:
        "GroceryPair is a free shared shopping list for families. Create a shopping space, share a code, and shop together in real time.",
      h1: "About GroceryPair",
    },
    he: {
      title: "אודות GroceryPair – רשימת קניות משותפת",
      description:
        "GroceryPair היא רשימת קניות משותפת חינמית למשפחות. צרו חלל קניות, שתפו קוד, וקנו ביחד בזמן אמת.",
      h1: "אודות GroceryPair",
    },
  },
  faq: {
    path: "/faq",
    en: {
      title: "GroceryPair FAQ – Shared Shopping List Help",
      description:
        "Answers about GroceryPair: space codes, sharing, offline use, voice input, and how to get started.",
      h1: "GroceryPair FAQ",
    },
    he: {
      title: "שאלות נפוצות – GroceryPair רשימת קניות משותפת",
      description:
        "תשובות על GroceryPair: קוד חלל, שיתוף, שימוש בלי אינטרנט, קלט קולי ואיך מתחילים.",
      h1: "שאלות נפוצות",
    },
  },
  privacy: {
    path: "/privacy",
    en: {
      title: "Privacy Policy – GroceryPair",
      description:
        "How GroceryPair handles shopping space data, cookies, and analytics. No accounts — access is your space code.",
      h1: "Privacy Policy",
    },
    he: {
      title: "מדיניות פרטיות – GroceryPair",
      description:
        "איך GroceryPair מטפלת בנתוני חללי קניות, עוגיות ואנליטיקה. אין חשבונות — הגישה היא קוד החלל.",
      h1: "מדיניות פרטיות",
    },
  },
  terms: {
    path: "/terms",
    en: {
      title: "Terms of Use – GroceryPair",
      description:
        "The terms for using GroceryPair: shared shopping spaces without accounts, your content, acceptable use, and how analytics cookies work.",
      h1: "Terms of Use",
    },
    he: {
      title: "תנאי שימוש – GroceryPair",
      description:
        "תנאי השימוש ב-GroceryPair: חללי קניות משותפים בלי חשבונות, התוכן שלכם, שימוש הוגן, ואיך עובדות עוגיות אנליטיקה.",
      h1: "תנאי שימוש",
    },
  },
};

export function faqJsonLd(items) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map(item => ({
      "@type": "Question",
      name: item.q.replace(/\u200f/g, ""),
      acceptedAnswer: { "@type": "Answer", text: item.a },
    })),
  };
}

export function aboutJsonLd() {
  const en = PAGE_SEO.about.en;
  return {
    "@context": "https://schema.org",
    "@type": "AboutPage",
    name: en.h1,
    url: `${SITE}${PAGE_SEO.about.path}`,
    description: en.description,
    inLanguage: ["en", "he"],
    isPartOf: {
      "@type": "WebApplication",
      name: "GroceryPair",
      url: `${SITE}/`,
    },
  };
}

export function termsJsonLd() {
  const en = PAGE_SEO.terms.en;
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: en.h1,
    url: `${SITE}${PAGE_SEO.terms.path}`,
    description: en.description,
    inLanguage: ["en", "he"],
    isPartOf: {
      "@type": "WebApplication",
      name: "GroceryPair",
      url: `${SITE}/`,
    },
  };
}

export function privacyJsonLd() {
  const en = PAGE_SEO.privacy.en;
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: en.h1,
    url: `${SITE}${PAGE_SEO.privacy.path}`,
    description: en.description,
    inLanguage: ["en", "he"],
    isPartOf: {
      "@type": "WebApplication",
      name: "GroceryPair",
      url: `${SITE}/`,
    },
  };
}
