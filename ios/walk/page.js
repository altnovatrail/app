// The eyes of the walk, in the page of the app as it was built, before app's own script and after
// signin.js: it asks the walk's server what to look for, and answers with where that is and with what
// the page shows. The hand presses by those places; nothing is pressed here, but for a route the walk
// opens by its address. A widget's own parts are read from its messages on their way to the page.
{
  const SERVER = "https://localhost:8443";
  const asked = window.fetch;
  // What the browser says of a request of the app's that fails, or has had no answer for long: the app
  // makes of either its words of no connection.
  const lost = [];
  const LONG = 10_000;
  const waits = new Map();
  const waiting = () =>
    [...waits.values()]
      .map(({ name, began }) => ({ name, ms: Date.now() - began }))
      .filter(({ ms }) => ms > LONG)
      .map(({ name, ms }) => `${name}: none yet after ${ms} ms`);
  window.fetch = async (input, init) => {
    const { origin, pathname } = new URL(
      input instanceof Request ? input.url : input,
      location.href,
    );
    if (origin !== SERVER) return asked(input, init);
    const mark = Symbol(pathname);
    const began = Date.now();
    const name = pathname.split("/").slice(-2).join("/");
    waits.set(mark, { name, began });
    try {
      return await asked(input, init);
    } catch (reason) {
      // One the app called off itself is no loss.
      if (!init?.signal?.aborted || Date.now() - began > LONG)
        lost.push(`${name}: ${reason} after ${Date.now() - began} ms`);
      throw reason;
    } finally {
      waits.delete(mark);
    }
  };
  const page = Math.random().toString(36).slice(2);
  const later = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  // What was late, told at the next coming for a question: a timer of a page that stood still, a
  // frame the app did not draw while the page itself went on, and a call of the system's speech. A
  // page out of sight is stopped by the system, and is not late.
  const notes = [];
  const note = (what, at) => notes.push({ what, at, ms: Date.now() - at });
  const LATE = 2_000;
  let beat = Date.now();
  let stood = 0;
  let drawing;
  const beats = () => {
    if (document.visibilityState === "hidden") {
      drawing = undefined;
    } else if (Date.now() - beat > LATE) {
      note("the page stood still", beat);
      stood += Date.now() - beat;
    }
    beat = Date.now();
  };
  const anew = () => {
    beat = Date.now();
    drawing = undefined;
  };
  document.addEventListener("visibilitychange", anew);
  setInterval(() => {
    beats();
    if (drawing !== undefined || document.visibilityState === "hidden") return;
    const mine = { at: beat };
    drawing = mine;
    // One frame at a time: a page that draws without end is never still for XCTest.
    requestAnimationFrame(() => {
      if (drawing !== mine) return;
      drawing = undefined;
      if (Date.now() - mine.at > LATE) note("nothing was drawn", mine.at);
    });
  }, 500);
  const SLOW = 200;
  const speech = window.speechSynthesis;
  const calls = speech ? Object.getPrototypeOf(speech) : {};
  for (const name of speech ? ["speak", "cancel", "getVoices"] : []) {
    const call = calls[name];
    calls[name] = function (...given) {
      const at = Date.now();
      // One behind another waits for its turn, and is not late.
      if (name === "speak" && !this.speaking && !this.pending) {
        let heard = false;
        const word = ({ type }) => {
          if (!heard && Date.now() - at > SLOW) note(`speech.speak() to its "${type}"`, at);
          heard = true;
        };
        for (const type of ["start", "end", "error"]) given[0]?.addEventListener(type, word);
      }
      try {
        return call.apply(this, given);
      } finally {
        if (Date.now() - at > SLOW) note(`speech.${name}() to its return`, at);
      }
    };
  }

  // A widget says where its parts stand over the port the page hands it.
  let parts = [];
  let moving = false;
  let messages = 0;
  const heard = ({ data }) => {
    if (data?.jsonrpc !== "2.0") return;
    messages += 1;
    const told = data.params ?? data.result ?? {};
    if (Array.isArray(told.parts)) {
      parts = told.parts;
      moving = told.moving === true;
    }
  };
  // Each frame of the page: when it was placed, when its document came, when a widget in it first spoke.
  const frames = [];
  let loaded;
  const make = Document.prototype.createElement;
  Document.prototype.createElement = function (...named) {
    const element = make.apply(this, named);
    if (element.localName !== "iframe") return element;
    const frame = { element, placed: Date.now() };
    frames.push(frame);
    element.addEventListener("load", () => {
      frame.load ??= Date.now();
      loaded = frame;
    });
    return element;
  };
  const framed = ({ element, placed, load, spoke }) => {
    const after = (what, at) =>
      at === undefined ? `no ${what}` : `${what} after ${at - placed} ms`;
    const name = element.src.split("/").at(-1).split("?")[0];
    const now = element.isConnected ? "there" : "gone";
    return `${new Date(placed).toISOString().slice(14, 23)} ${name}: ${after("load", load)}, ${after("word", spoke)}, ${now}`;
  };
  const Channel = window.MessageChannel;
  window.MessageChannel = class extends Channel {
    constructor() {
      super();
      // The page makes one as a widget's frame loads.
      const frame = loaded;
      loaded = undefined;
      this.port1.addEventListener("message", () => {
        if (frame !== undefined) frame.spoke ??= Date.now();
      });
      this.port1.addEventListener("message", heard);
      this.port2.addEventListener("message", heard);
    }
  };

  const errors = [];
  // The browser's own notice that an observer goes on in the next frame, and no failure.
  const NOTICE = "ResizeObserver loop";
  addEventListener("error", ({ message }) => {
    if (!message.startsWith(NOTICE)) errors.push(message);
  });
  addEventListener("unhandledrejection", (event) => errors.push(`rejected: ${event.reason}`));
  addEventListener("securitypolicyviolation", (event) =>
    errors.push(`the policy refused ${event.violatedDirective} ${event.blockedURI}`),
  );

  /** Every element of the page, those in the shadow trees too, in order. */
  function* all(root = document) {
    for (const element of root.querySelectorAll("*")) {
      yield element;
      if (element.shadowRoot) yield* all(element.shadowRoot);
    }
  }
  const hidden = (element) =>
    element.closest("[inert]") !== null ||
    !element.checkVisibility({ visibilityProperty: true, opacityProperty: true });
  const squeezed = (text) => (text ?? "").replace(/\s+/g, " ").trim();
  const byIds = (element, ids) =>
    ids
      .split(/\s+/)
      .map((id) => element.getRootNode().getElementById?.(id)?.textContent)
      .join(" ");
  function nameOf(element) {
    const label = element.getAttribute("aria-label");
    if (label) return squeezed(label);
    const by = element.getAttribute("aria-labelledby");
    if (by) return squeezed(byIds(element, by));
    if (element.labels?.length)
      // biome-ignore lint/performance/useDomNodeTextContent: the words as they are drawn, the hidden ones left out.
      return squeezed([...element.labels].map((one) => one.innerText).join(" "));
    return squeezed(
      // biome-ignore lint/performance/useDomNodeTextContent: the words as they are drawn, the hidden ones left out.
      element.innerText ||
        element.textContent ||
        element.getAttribute("alt") ||
        element.placeholder,
    );
  }
  const PRESSED =
    'button, a[href], input, textarea, select, summary, label, [role="button"], [role="radio"], [role="tab"], [role="option"], [role="menuitem"], [role="menuitemradio"], [role="switch"], [role="checkbox"]';

  /** The element of a point, down through the shadow trees. */
  function at(x, y) {
    let found = document.elementFromPoint(x, y);
    while (found?.shadowRoot) {
      const inner = found.shadowRoot.elementFromPoint(x, y);
      if (inner === null || inner === found) break;
      found = inner;
    }
    return found;
  }
  const holds = (outer, inner) => {
    for (let one = inner; one; one = one.parentNode ?? one.host) if (one === outer) return true;
    return false;
  };
  const said = (element) =>
    element === null
      ? "nothing"
      : `${element.localName}.${element.className} "${nameOf(element).slice(0, 40)}"`;

  function matching({ name, how = "is", css, in: within }) {
    const wanted = name === undefined ? undefined : squeezed(name);
    const fits = (text) =>
      how === "is"
        ? text === wanted
        : how === "starts"
          ? text.startsWith(wanted)
          : text.includes(wanted);
    const found = [];
    for (const element of all()) {
      if (!element.matches(css ?? PRESSED)) continue;
      if (within !== undefined && element.closest(within) === null) continue;
      if (wanted !== undefined && !fits(nameOf(element))) continue;
      if (hidden(element)) continue;
      const { width, height } = element.getBoundingClientRect();
      if (width > 0 && height > 0) found.push(element);
    }
    return found;
  }
  /** What of the window's foot the keyboard covers, as app itself counts it. */
  const keys = () =>
    Number.parseFloat(document.documentElement.style.getPropertyValue("--nt-in-keys")) || 0;
  const covered = [];
  /** The part of an element within the window, and whether a press on its middle would reach it. */
  function place(element) {
    const box = element.getBoundingClientRect();
    const left = Math.max(box.left, 0);
    const top = Math.max(box.top, 0);
    const right = Math.min(box.right, innerWidth);
    const foot = Math.min(box.bottom, innerHeight - keys());
    const x = (left + right) / 2;
    const y = (top + foot) / 2;
    const seen = right - left > 4 && foot - top > Math.min(box.height, 24) * 0.6;
    const over = seen ? at(x, y) : null;
    // A tick that covers itself with its label's text is still reached by it.
    const own = [element, ...(element.labels ?? [])];
    const hit = seen && over !== null && own.some((one) => holds(one, over));
    return {
      x,
      y,
      box: [box.left, box.top, box.width, box.height].map(Math.round),
      hit,
      over: hit ? "" : said(over),
    };
  }
  const still = async (element) => {
    let before = "";
    for (let n = 0; n < 20; n += 1) {
      const { left, top } = element.getBoundingClientRect();
      const now = `${Math.round(left)} ${Math.round(top)}`;
      if (now === before) return;
      before = now;
      await later(120);
    }
  };

  const LOADING = '[aria-busy="true"], .nt-sk';
  /** What comes in or goes, as a window does once more where the device is turned: not the stars, which never end. */
  const comes = (one) =>
    one.playState === "running" && Number.isFinite(one.effect?.getComputedTiming().endTime);
  const calm = () =>
    !moving &&
    !document.getAnimations().some(comes) &&
    ![...document.querySelectorAll(LOADING)].some((one) => !hidden(one));

  /** What a person would call wrong with how the page stands: for the walk's list, each to be looked at. */
  function doubts() {
    const found = covered.splice(0);
    const root = document.scrollingElement;
    if (root.scrollWidth > root.clientWidth + 1)
      found.push(`the page is ${root.scrollWidth} wide in ${root.clientWidth}`);
    if (scrollX !== 0) found.push(`the page stands ${scrollX} to the side`);
    const kept = insets();
    for (const element of matching({})) {
      if (element.matches("label")) continue;
      const box = element.getBoundingClientRect();
      if (box.right <= 0 || box.left >= innerWidth || box.bottom <= 0 || box.top >= innerHeight)
        continue;
      const name = `${element.localName}.${String(element.className).split(" ")[0]} "${nameOf(element).slice(0, 40)}"`;
      if (box.left < -1 || box.right > innerWidth + 1) found.push(`${name} goes past the side`);
      else if (box.left < kept[3] - 1 || box.right > innerWidth - kept[1] + 1)
        found.push(`${name} is under the cutout`);
      const middle = at(box.left + box.width / 2, box.top + box.height / 2);
      if (!holds(element, middle)) continue;
      if (box.top < kept[0] - 1 && box.top >= 0 && !scrolls(element))
        found.push(`${name} is under the clock`);
      if (box.bottom > innerHeight - kept[2] + 1 && box.height < 90 && !scrolls(element))
        found.push(`${name} is over the home indicator`);
      if (
        element.scrollWidth > element.clientWidth + 2 &&
        getComputedStyle(element).overflowX === "hidden"
      )
        found.push(`${name} is cut`);
    }
    return found;
  }
  function insets() {
    const probe = document.createElement("i");
    probe.style.cssText =
      "position:fixed;visibility:hidden;padding:var(--nt-in-top) var(--nt-in-right) var(--nt-in-foot) var(--nt-in-left)";
    document.body.append(probe);
    const style = getComputedStyle(probe);
    const kept = [style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft].map(
      Number.parseFloat,
    );
    probe.remove();
    return kept;
  }

  /** Whether what an element stands in scrolls, so that what covers it now is no more than a scroll away. */
  function scrolls(element) {
    for (let one = element; one !== null; one = one.parentNode?.host ?? one.parentElement) {
      const style = getComputedStyle(one);
      if (/auto|scroll/.test(style.overflowY) && one.scrollHeight > one.clientHeight + 4)
        return true;
      if (style.position === "fixed") return false;
    }
    const root = document.scrollingElement;
    return root.scrollHeight > root.clientHeight + 4;
  }

  const looks = {
    /** Where an element is, brought into the window when `bring`; `count` of those that fit. */
    async find(asked) {
      const found = matching(asked);
      const element = asked.n === undefined ? found[0] : found.at(asked.n);
      if (element === undefined) return { count: found.length };
      await still(element);
      let where = place(element);
      if (!where.hit && asked.bring !== false) {
        element.scrollIntoView({ block: "center", inline: "nearest" });
        await still(element);
        where = place(element);
        // Under the keyboard, which a person puts away by its own key.
        if (!where.hit && keys() > 0 && document.activeElement !== element) {
          covered.push(`${said(element)} is reached with the keyboard put away alone`);
          document.activeElement?.blur();
          for (let n = 0; n < 40 && keys() > 0; n += 1) await later(250);
          await still(element);
          where = place(element);
        }
      }
      const off = element.disabled === true || element.getAttribute("aria-disabled") === "true";
      const on = ["aria-checked", "aria-selected", "aria-pressed", "aria-expanded"].find(
        (one) => element.getAttribute(one) === "true",
      );
      return {
        count: found.length,
        name: nameOf(element),
        off,
        on: element.checked === true || on !== undefined,
        ...where,
      };
    },
    /** The names of what may be pressed, in order. */
    names: async (asked) => matching(asked).map(nameOf),
    /** The parts of the widget, by their IDs, where they stand in the window. */
    async parts() {
      const frame = [...all()].find((one) => one.localName === "iframe" && !hidden(one));
      if (frame === undefined) return { moving, messages, parts: [] };
      const box = frame.getBoundingClientRect();
      const by = box.width / frame.offsetWidth;
      return {
        moving,
        messages,
        parts: parts.map(({ id, label, box: own }) => {
          const x = box.left + (own.x + own.width / 2) * by;
          const y = box.top + (own.y + own.height / 2) * by;
          const over = at(x, y);
          return {
            id,
            label,
            x,
            y,
            hit:
              over?.localName === "novatrail-canvas" ||
              holds(document.querySelector("novatrail-canvas"), over),
          };
        }),
      };
    },
    /** A word of the statement a pen may mark, from its left foot to its right one. */
    async word({ word: id }) {
      const canvas = document.querySelector("novatrail-canvas");
      const cover = [...all(canvas.shadowRoot)].find((one) => one.matches(".tracing-cover"));
      const word = canvas.paper?.words?.find((one) => one.id === id);
      if (word === undefined || cover === undefined) throw new Error(`no word ${id}`);
      const box = cover.getBoundingClientRect();
      const by = box.width / (await createImageBitmap(canvas.paper.statement)).width;
      const own = word.box ?? word;
      return {
        x: box.left + own.x * by,
        to: box.left + (own.x + own.width) * by,
        // Just under its letters, as one underlines.
        y: box.top + (own.y + own.height * 0.95) * by,
      };
    },
    async go({ hash }) {
      location.hash = hash;
      return {};
    },
    /** How the page stands; what went wrong since it was last asked for only by who is to `take` it. */
    async state({ take }) {
      return {
        page,
        hash: location.hash,
        lang: document.documentElement.lang,
        title: document.title,
        calm: calm(),
        shown: document.visibilityState,
        window: [innerWidth, innerHeight],
        kept: insets(),
        keys: keys(),
        // biome-ignore lint/performance/useDomNodeTextContent: the words as they are drawn, the hidden ones left out.
        text: document.body.innerText,
        errors: take ? errors.splice(0) : [],
        doubts: take ? doubts() : [],
        lost: take ? [...lost.splice(0), ...waiting()] : [],
      };
    },
    frames: async () => frames.map(framed),
    region: async ({ code }) =>
      new Intl.DisplayNames([document.documentElement.lang], { type: "region" }).of(code),
    calm: async () => ({ page, calm: calm(), hash: location.hash }),
  };

  let told = { page };
  /** One question of the walk's, answered with the next one's asking; then the next turn. */
  async function watch() {
    try {
      const taken = notes.length;
      // Of the type a form may send, so that it asks no preflight.
      const answer = await asked(`${SERVER}/walk/eyes`, {
        method: "POST",
        body: JSON.stringify({ ...told, notes }),
      });
      notes.splice(0, taken);
      told = { page };
      if (answer.status === 200) await answered(await answer.json());
    } catch {
      await later(500);
    }
    void watch();
  }
  async function answered({ id, look, ...wanted }) {
    beats();
    const began = Date.now();
    const before = stood;
    try {
      told = { page, id, seen: await looks[look](wanted) };
    } catch (reason) {
      told = { page, id, failed: String(reason) };
    }
    beats();
    // A look waits by itself for what moves: that is no stop of the page.
    told.own = Date.now() - began - (stood - before);
  }
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", watch);
  else void watch();
}
