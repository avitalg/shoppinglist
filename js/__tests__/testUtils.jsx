import { act } from "react";
import { createRoot } from "react-dom/client";
import { LanguageContext } from "../i18n.js";

/** Mount a React tree in jsdom with the English language context. */
export async function mount(ui, lang = "en") {
  const el = document.createElement("div");
  document.body.appendChild(el);
  const root = createRoot(el);
  await act(async () => {
    root.render(<LanguageContext.Provider value={lang}>{ui}</LanguageContext.Provider>);
  });
  return {
    root,
    unmount() {
      act(() => root.unmount());
      el.remove();
    },
  };
}

/** Type into a controlled React input. */
export async function type(input, value) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
  await act(async () => {
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

export async function click(el) {
  await act(async () => {
    el.click();
  });
}

export const byLabel = (label) => document.querySelector(`[aria-label="${label}"]`);
export const byText = (selector, text) =>
  [...document.querySelectorAll(selector)].find((el) => el.textContent.trim() === text);
