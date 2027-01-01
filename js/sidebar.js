/* Recipe theme sync: honor the dashboard mode on embedded and standalone pages. */
(() => {
  const key = 'home-server-color-mode';
  const valid = ['light', 'soft-gray', 'dark'];
  function sync() {
    let mode = 'soft-gray';
    try { mode = localStorage.getItem(key) || mode; } catch (_) {}
    try {
      if (parent !== window) mode = parent.document.documentElement.dataset.homeColorMode || mode;
    } catch (_) {}
    document.documentElement.dataset.homeColorMode = valid.includes(mode) ? mode : 'soft-gray';
  }
  sync();
  window.addEventListener('storage', e => { if (e.key === key || e.key === null) sync(); });
  window.addEventListener('pageshow', sync);
  try {
    if (parent !== window) new MutationObserver(sync).observe(parent.document.documentElement, {
      attributes: true, attributeFilter: ['data-home-color-mode']
    });
  } catch (_) {}
})();

(async function () {
  const sidebar = document.getElementById("sidebarContent");
  const search = document.getElementById("recipeSearch");
  const all = document.getElementById("allRecipes"); // index page only

  if (!sidebar || !search) return;

  // BEGIN MOBILE RECIPE NAVIGATION v1
  // Recipe index keeps its directory visible. Individual recipes start in reading view.
  const mobileRecipe = (() => {
    if (all) return null;
    const layout = document.querySelector('main.layout');
    const browse = search.closest('aside.sidebar');
    const nav = document.querySelector('.link-row');
    if (!layout || !browse || browse.parentElement !== layout || !nav) return null;
    const content = Array.from(layout.children).find(el => el !== browse && el.matches('section, article, div'));
    if (!content || nav.querySelector('.recipe-mobile-browse')) return null;

    const mq = window.matchMedia('(max-width: 600px), (max-width: 900px) and (pointer: coarse)');
    const style = document.createElement('style');
    style.textContent = `
      .recipe-mobile-browse { display: none !important; }
      @media screen and (max-width: 600px), screen and (max-width: 900px) and (pointer: coarse) {
        html body[data-recipe-mobile-view] .link-row .recipe-mobile-browse {
          display: inline-flex !important;
          min-height: 44px;
          height: auto;
          line-height: 1.3;
          padding: 9px 13px;
          white-space: nowrap;
          align-items: center;
          justify-content: center;
          flex: 0 0 auto;
        }
        html body[data-recipe-mobile-view="recipe"] .layout > .recipe-mobile-directory {
          display: none !important;
        }
        html body[data-recipe-mobile-view="browse"] .layout > .recipe-mobile-content,
        html body[data-recipe-mobile-view="browse"] > .page-footer {
          display: none !important;
        }
        html body[data-recipe-mobile-view] .layout > .recipe-mobile-directory {
          position: static;
          max-height: none;
          overflow: visible;
        }
        /* Prevent a new view from smoothly scrolling past the intended starting point. */
        html.recipe-mobile-ready { scroll-behavior: auto !important; }
      }
      @media print {
        .recipe-mobile-browse { display: none !important; }
      }
    `;
    document.head.append(style);
    browse.classList.add('recipe-mobile-directory');
    content.classList.add('recipe-mobile-content');
    if (!browse.id) browse.id = 'recipeBrowsePanel';

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'recipe-mobile-browse';
    button.setAttribute('aria-controls', browse.id);
    button.setAttribute('aria-expanded', 'false');
    button.textContent = 'Browse Recipes';
    nav.prepend(button);
    document.body.dataset.recipeMobileView = 'recipe';
    document.documentElement.classList.add('recipe-mobile-ready');

    button.addEventListener('click', () => {
      if (!mq.matches) return;
      const isBrowsing = document.body.dataset.recipeMobileView === 'browse';
      document.body.dataset.recipeMobileView = isBrowsing ? 'recipe' : 'browse';
      button.setAttribute('aria-expanded', String(!isBrowsing));
      button.textContent = isBrowsing ? 'Browse Recipes' : '← Back to recipe';
      if (isBrowsing) {
        const header = document.querySelector('.page-header');
        if (header) header.scrollIntoView({ block: 'start', behavior: 'auto' });
        else window.scrollTo(0, 0);
      } else {
        // Put the search box immediately below the sticky navigation without
        // automatically opening the iPhone keyboard. scrollIntoView also works
        // when the recipe is embedded in the Home Server's page viewer.
        browse.style.scrollMarginTop = (nav.getBoundingClientRect().height + 8) + 'px';
        browse.scrollIntoView({ block: 'start', behavior: 'auto' });
      }
    });
    // If an iPhone rotates to the desktop layout and then back, keep the current view.
    return mq;
  })();
  // END MOBILE RECIPE NAVIGATION v1


  const collapseByDefault = document.body.dataset.sidebarCollapsed === "true";

  async function fetchJsonWithFallbacks(urls) {
    let lastErr = null;
    for (const url of urls) {
      try {
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) throw new Error(`Fetch failed: ${res.status} ${res.statusText}`);
        return { items: await res.json(), usedUrl: url };
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr || new Error("Unable to load recipes.json");
  }

  try {
    const { items, usedUrl } = await fetchJsonWithFallbacks([
      "../data/recipes.json",
      "data/recipes.json"
    ]);

    const isRecipePage = usedUrl.startsWith("..");
    const linkPrefix = isRecipePage ? "../" : "";

    const byCat = new Map();
    for (const r of items) {
      const cat = r.category || "Uncategorized";
      if (!byCat.has(cat)) byCat.set(cat, []);
      byCat.get(cat).push(r);
    }

    const cats = Array.from(byCat.keys()).sort((a, b) => a.localeCompare(b));
    for (const c of cats) {
      byCat.get(c).sort((a, b) => (a.title || "").localeCompare(b.title || ""));
    }

    const currentPath = location.pathname.split("/").slice(-2).join("/");
    const currentItem = items.find(r => (r.path || "").endsWith(currentPath));
    const currentCategory = currentItem ? (currentItem.category || "Uncategorized") : null;

    if (isRecipePage && currentItem) {
      const nav = document.querySelector(".link-row");
      if (nav && !nav.querySelector(".recipe-edit-link")) {
        const edit = document.createElement("a");
        edit.className = "recipe-edit-link";
        edit.hidden = true;
        edit.textContent = "Edit Recipe";
        nav.append(edit);
      }
    }

    function escapeHtml(s) {
      return String(s ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");
    }

    // BEGIN EXPANDED RECIPE SEARCH v1
    // Metadata is available immediately; ingredients are indexed only when needed.
    // Nothing is written to the recipe catalog, and every new page load sees new recipes.
    const normalizeSearch = value => String(value ?? "")
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

    const metadata = new Map(items.map(r => [r, normalizeSearch([
      r.title, r.slug, r.author, r.category || "Uncategorized", r.source
    ].filter(Boolean).join(" "))]));
    const pageIndex = new Map();
    let ingredientState = "idle";
    let ingredientFailures = 0;

    function recipeMatches(r, terms) {
      if (!terms.length) return true;
      const haystack = (metadata.get(r) || "") + " " + (pageIndex.get(r) || "");
      return terms.every(term => haystack.includes(term));
    }

    async function loadRecipeSearchText(r) {
      const url = new URL(linkPrefix + r.path, location.href);
      const recipeDirectory = new URL(linkPrefix + "recipes/", location.href);
      if (url.origin !== location.origin || !url.pathname.startsWith(recipeDirectory.pathname)
          || !url.pathname.endsWith(".html")) throw new Error("Unexpected recipe path");

      // Let the server revalidate cached recipe pages so edits remain searchable.
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12000);
      try {
        const response = await fetch(url.href, { cache: "no-cache", signal: controller.signal });
        if (!response.ok) throw new Error("Recipe could not be loaded");
        const doc = new DOMParser().parseFromString(await response.text(), "text/html");
        const ingredientText = Array.from(doc.querySelectorAll(".ingredients")).map(section => {
          const list = Array.from(section.querySelectorAll("li"));
          return list.length ? list.map(li => li.textContent).join(" ") : section.textContent;
        }).join(" ");
        // Older recipes sometimes list the author only in the footer.
        const footerFields = Array.from(doc.querySelectorAll(".page-footer .footer-note span"))
          .map(span => span.textContent).join(" ");
        pageIndex.set(r, normalizeSearch(ingredientText + " " + footerFields));
      } finally {
        clearTimeout(timeout);
      }
    }

    async function indexIngredients() {
      if (ingredientState !== "idle") return;
      ingredientState = "loading";
      let next = 0;
      // Bound concurrent requests to keep the iPhone and local web server responsive.
      async function worker() {
        while (next < items.length) {
          const recipe = items[next++];
          try { await loadRecipeSearchText(recipe); }
          catch (_) { ingredientFailures++; }
        }
      }
      await Promise.all(Array.from({ length: Math.min(6, items.length) }, worker));
      ingredientState = "done";
      if (search.value.trim()) render(search.value);
    }

    search.placeholder = "Search title, author, ingredient…";
    search.setAttribute("aria-label", "Search recipes by title, author, ingredient, category, or source");
    // END EXPANDED RECIPE SEARCH v1

    function render(filterText = "") {
      const q = normalizeSearch(filterText);
      const terms = q ? q.split(/\s+/) : [];

      sidebar.innerHTML =
        cats.map((cat) => {
          const rows = byCat.get(cat).filter(r => recipeMatches(r, terms));

          if (!rows.length) return "";

          let shouldOpen = false;
          if (q.length > 0) {
            shouldOpen = true;
          } else if (!collapseByDefault && isRecipePage && currentCategory === cat) {
            shouldOpen = true;
          }

          const listHtml = rows.map(r => {
            const href = `${linkPrefix}${r.path}`;
            const isCurrent = isRecipePage && (r.path || "").endsWith(currentPath);
            return `
              <li>
                <a href="${escapeHtml(href)}" ${isCurrent ? 'aria-current="page"' : ""}>
                  ${escapeHtml(r.title)}
                </a>
              </li>
            `;
          }).join("");

          return `
            <details class="collapsible" ${shouldOpen ? "open" : ""}>
              <summary>${escapeHtml(cat)} <span class="cat-count">(${rows.length})</span></summary>
              <div class="collapsible-body">
                <ul>${listHtml}</ul>
              </div>
            </details>
          `;
        }).join("") || (q && ingredientState === "loading" ? "" : `<div class="text-muted">No matches.</div>`);

      if (q && ingredientState === "loading") {
        sidebar.insertAdjacentHTML("beforeend", '<div class="text-muted" role="status">Checking ingredients…</div>');
      } else if (q && ingredientFailures) {
        sidebar.insertAdjacentHTML("beforeend", '<div class="text-muted" role="status">Some recipe pages could not be checked. Ingredient results may be incomplete.</div>');
      }

      if (isRecipePage && q.length === 0) {
        const currentLink = sidebar.querySelector('a[aria-current="page"]');
        if (currentLink && !(mobileRecipe && mobileRecipe.matches)) {
          currentLink.scrollIntoView({ block: "center" });
        }
      }
    }

    if (all) {
      all.innerHTML = `
        <p>Ingredients first. Procedures second.</p>
        <p class="text-muted">
          This collection focuses on simple, whole-food recipes inspired by longevity traditions and everyday cooking.
        </p>
        <ul class="text-muted">
          <li>Browse by category on the left</li>
          <li>Search by name or ingredient</li>
          <li>Click any recipe for a clean, printable format</li>
        </ul>
      `;
    }

    search.addEventListener("input", () => {
      if (normalizeSearch(search.value) && ingredientState === "idle") indexIngredients();
      render(search.value);
    });
    if (normalizeSearch(search.value)) indexIngredients();
    render(search.value);

  } catch (err) {
    console.error(err);
    sidebar.innerHTML = `
      <div class="text-muted">
        Sidebar failed to load.<br />
        <code>${String(err).replaceAll("<","&lt;").replaceAll(">","&gt;")}</code>
      </div>
    `;
    if (all) {
      all.innerHTML = `<div class="text-muted">Failed to load recipes.</div>`;
    }
  }
})();

/* =====================================================
   Cook Mode — Screen Wake Lock (secure context, feature detection)
   ===================================================== */
document.addEventListener("DOMContentLoaded", () => {
  if (document.getElementById("cookModeBtn")) return;

  const btn = document.createElement("button");
  btn.id = "cookModeBtn";
  btn.type = "button";
  btn.textContent = "🍳 Cook Mode";

  btn.style.position = "fixed";
  btn.style.right = "16px";
  btn.style.bottom = "calc(16px + env(safe-area-inset-bottom))";
  btn.style.zIndex = "2147483647";
  btn.style.padding = "10px 14px";
  btn.style.borderRadius = "999px";
  btn.style.border = "none";
  btn.style.background = "#2ecc71";
  btn.style.color = "#000";
  btn.style.fontSize = "16px";
  btn.style.fontWeight = "600";
  btn.style.boxShadow = "0 4px 12px rgba(0,0,0,.4)";
  btn.style.cursor = "pointer";

  let wakeLock = null;
  let wanted = false;
  let pending = false;
  let detail = "";

  const unsupported = () => !window.isSecureContext
    ? "HTTPS required"
    : !navigator.wakeLock || typeof navigator.wakeLock.request !== "function"
      ? "Not supported" : "";
  const locked = () => !!wakeLock && !wakeLock.released;

  function render() {
    const unavailable = unsupported();
    const state = unavailable || (locked() ? "ON" : wanted
      ? (pending ? "Starting…" : "Paused") : "OFF");
    btn.textContent = "🍳 Cook Mode: " + state;
    btn.setAttribute("aria-pressed", String(locked()));
    btn.title = detail || (locked()
      ? "Screen stays awake while this page is visible. Tap to turn off."
      : wanted ? "Wake lock paused. Tap to turn off, or return to this tab to retry."
      : unavailable || "Tap to keep the screen awake.");
  }

  async function release() {
    const old = wakeLock;
    wakeLock = null;
    render();
    if (old && !old.released) {
      try { await old.release(); }
      catch (err) { console.warn("Cook Mode release:", err); }
    }
  }

  async function acquire() {
    if (!wanted || pending || locked() || unsupported()
        || document.visibilityState !== "visible") return;
    pending = true;
    detail = "";
    render();
    try {
      const next = await navigator.wakeLock.request("screen");
      if (!wanted || document.visibilityState !== "visible") {
        if (!next.released) await next.release();
        return;
      }
      wakeLock = next;
      next.addEventListener("release", () => {
        if (wakeLock !== next) return;
        wakeLock = null;
        detail = "Wake lock released by the device. Toggle off and on to retry.";
        render();
      });
    } catch (err) {
      console.warn("Cook Mode request:", err);
      if (wanted && document.visibilityState === "visible") {
        wanted = false;
        detail = "Wake lock was not granted. Check Low Power Mode, battery, and browser settings.";
        alert(detail + " (" + (err.name || "Error") + ")");
      }
    } finally {
      pending = false;
      render();
    }
  }

  btn.addEventListener("click", () => {
    const unavailable = unsupported();
    if (unavailable) {
      alert(unavailable === "HTTPS required"
        ? "Open this recipe using its HTTPS address to enable Cook Mode."
        : "This browser does not expose Screen Wake Lock. Update Chrome and iOS, or temporarily adjust Auto-Lock in Settings.");
      return;
    }
    wanted = !wanted;
    detail = "";
    if (wanted) acquire();
    else release();
    render();
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") acquire();
    else release();
  });
  window.addEventListener("pagehide", () => {
    wanted = false;
    detail = "";
    release();
  });
  window.addEventListener("pageshow", render);

  render();
  document.body.appendChild(btn);
});

/* RECIPE MOBILE PRINT HELP V1 — leave desktop printing unchanged */
;(() => {
  const isAppleMobile = /iPhone|iPad|iPod/i.test(navigator.userAgent || "") ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (!isAppleMobile || window.__recipeMobilePrintHelpV1) return;
  window.__recipeMobilePrintHelpV1 = true;

  // Existing recipe templates call window.print() in an inline handler.
  // Intercept only that handler on iOS/iPadOS; leave every other control alone.
  document.addEventListener("click", event => {
    const target = event.target;
    const button = target && target.closest &&
      target.closest('button[onclick],a[onclick],input[onclick],[role="button"][onclick]');
    if (!button || !/^\s*(?:return\s+)?window\.print\s*\(\s*\)\s*;?\s*$/.test(button.getAttribute("onclick") || "")) return;

    event.preventDefault();
    event.stopImmediatePropagation();
    window.alert(
      "Print this recipe from your iPhone or iPad:\n\n" +
      "1. Tap the browser's Share icon (or open its menu and choose Share).\n" +
      "2. Scroll down and select Print.\n" +
      "3. Select your AirPrint printer and tap Print."
    );
  }, true);
})();

/* RECIPE PRINT FINAL V5 — activated only while printing */
;(() => {
  if (window.__recipePrintFinalV5) return;
  window.__recipePrintFinalV5 = true;
  // The shared theme is linked after print.css on older recipes.
  // Move only the print-only stylesheet to the end of the head.
  function prepare() {
    const head = document.head;
    if (!head) return;
    const link = Array.from(head.querySelectorAll('link[rel~="stylesheet"]'))
      .find(el => { try { return new URL(el.href).pathname.endsWith('/print.css'); }
                    catch (_) { return false; } });
    if (link) {
      link.media = 'print';
      head.appendChild(link);
    }
  }
  let saved = null;
  const style = (el, key, value) => {
    if (!saved.has(el)) saved.set(el, new Map());
    const props = saved.get(el);
    if (!props.has(key)) props.set(key, [el.style.getPropertyValue(key), el.style.getPropertyPriority(key)]);
    el.style.setProperty(key, value, 'important');
  };
  const normalize = s => (s || '').replace(/\s+/g, ' ').trim().toLowerCase();
  const hide = el => {
    // V4 already owns the temporary display style for its tagged Cook Mode button.
    if (el && el.style && !el.hasAttribute('data-recipe-cook-control')) style(el, 'display', 'none');
  };
  const plain = el => {
    if (!el || !el.style) return;
    for (const [k,v] of Object.entries({
      'background': 'transparent', 'border': '0', 'box-shadow': 'none', 'border-radius': '0'
    })) style(el,k,v);
  };
  function category() {
    const el = document.getElementById('recipe-data');
    if (!el) return '';
    try {
      const raw = el.textContent;
      let data;
      try { data = JSON.parse(raw); }
      catch (_) { data = JSON.parse(raw.replace(/&quot;/g,'"').replace(/&#x27;|&#39;|&apos;/g,"'").replace(/&amp;/g,'&')); }
      return normalize(data.category);
    } catch (_) { return ''; }
  }
  function enter() {
    if (saved || !document.body) return;
    saved = new Map();
    const body = document.body;
    for (const el of [body, ...body.querySelectorAll('*')]) {
      if (!(el instanceof HTMLElement)) continue;
      style(el, 'color', '#000');
      style(el, '-webkit-text-fill-color', '#000');
      style(el, 'text-shadow', 'none');
      style(el, 'box-shadow', 'none');
      style(el, 'opacity', '1');
    }
    body.querySelectorAll('button,[role="button"],nav,aside,.sidebar,.controls,.actions,.screen-only,.no-print,[data-recipe-cook-control]').forEach(hide);
    // The actual Cook Mode button can be injected after page load.
    body.querySelectorAll('a,button,[role="button"],span').forEach(el => {
      if (/^(?:🍳\s*)?cook mode(?::\s*on)?$/i.test((el.textContent || '').trim())) {
        hide(el.closest('button,a,[role="button"]') || el);
      }
    });
    const cat = category();
    const title = body.querySelector('h1');
    const headingNodes = Array.from(body.querySelectorAll('h2,h3,h4,.card-title'));
    const ingredients = headingNodes.find(el => normalize(el.textContent) === 'ingredients');
    // Limit exact category matches to elements between title and ingredients.
    // Never remove ingredient lines or recipe content.
    if (cat && title && ingredients) {
      body.querySelectorAll('a,span,div,p').forEach(el => {
        if (el.children.length === 0 && normalize(el.textContent) === cat &&
            (title.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) &&
            (el.compareDocumentPosition(ingredients) & Node.DOCUMENT_POSITION_FOLLOWING)) hide(el);
      });
    }
    body.querySelectorAll('.recipe-notes,.card-info-box,.notes-box,.notes-panel').forEach(plain);
    const notes = headingNodes.find(el => normalize(el.textContent) === 'notes');
    if (notes) {
      // Older recipes: Notes are in the next sibling box.
      const content = notes.nextElementSibling;
      if (content && !/^H[1-6]$/.test(content.tagName) && !content.querySelector('h1,h2,h3,h4')) {
        plain(content);
        content.querySelectorAll('.card,.box,.panel,.recipe-notes,.card-info-box').forEach(plain);
      }
    }
  }
  function leave() {
    if (!saved) return;
    for (const [el, props] of saved) {
      for (const [key,[value,priority]] of props) {
        if (value) el.style.setProperty(key,value,priority);
        else el.style.removeProperty(key);
      }
    }
    saved = null;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',prepare,{once:true});
  else prepare();
  window.addEventListener('beforeprint',enter);
  window.addEventListener('afterprint',leave);
  const media = window.matchMedia('print');
  if (media.addEventListener) media.addEventListener('change',e => e.matches ? enter() : leave());
})();
