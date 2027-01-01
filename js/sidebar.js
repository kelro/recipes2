// BEGIN PUBLIC RECIPE WEB ANALYTICS v1
(() => {
  // Only measure the public GitHub Pages deployment; never the private Mac site.
  if (location.protocol !== 'https:' || location.hostname !== 'kelro.github.io') return;
  const path = location.pathname;
  if (!(path === '/recipes2' || path === '/recipes2/' || path === '/recipes2/index.html' ||
      /^\/recipes2\/recipes\/[^/]+\.html$/i.test(path))) return;
  // Browser-local opt-out (not an identifier, and never sent to Cloudflare).
  const key = 'recipes2-analytics-disabled';
  const url = new URL(location.href);
  const preference = url.searchParams.get('analytics');
  let disabled = false;
  try {
    if (preference === 'off') localStorage.setItem(key, '1');
    else if (preference === 'on') localStorage.removeItem(key);
    disabled = localStorage.getItem(key) === '1';
  } catch (_) {
    // Respect privacy settings if storage access is blocked.
    if (preference === 'off' || preference === 'on') {
      window.alert('Your browser prevented saving the analytics preference. Tracking is off for this page.');
    }
    return;
  }
  if (preference === 'off' || preference === 'on') {
    url.searchParams.delete('analytics');
    try { history.replaceState(history.state, '', url.href); } catch (_) {}
    window.alert(disabled ? 'Recipe analytics are now OFF for this browser.' : 'Recipe analytics are now ON for this browser.');
  }
  if (disabled) return;
  // Prevent duplicate loads and respect browser-level opt-outs.
  if (navigator.globalPrivacyControl === true || navigator.doNotTrack === '1' ||
      window.doNotTrack === '1') return;
  if (document.querySelector('script[src="https://static.cloudflareinsights.com/beacon.min.js"]')) return;
  const beacon = document.createElement('script');
  beacon.type = 'module';
  beacon.src = 'https://static.cloudflareinsights.com/beacon.min.js';
  beacon.setAttribute('data-cf-beacon', JSON.stringify({token: '0209307f26c14856b14c7f05d957519a'}));
  (document.body || document.head).appendChild(beacon);
})();
// END PUBLIC RECIPE WEB ANALYTICS v1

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

    // Keep the recipe-first mobile layout, but skip the redundant Browse button
    // whenever an All Recipes link already provides a route back to search.
    const hasAllRecipes = Array.from(nav.querySelectorAll('a[href]')).some(link =>
      link.textContent.trim().replace(/\s+/g, ' ').toLowerCase() === 'all recipes'
      && !link.getAttribute('href').startsWith('#'));
    if (hasAllRecipes) {
      document.body.dataset.recipeMobileView = 'recipe';
      document.documentElement.classList.add('recipe-mobile-ready');
      return mq;
    }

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

    search.placeholder = "Title, author, source, ingredient…";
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
          <li>Search by recipe title, ingredient, author, source, or category</li>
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

// BEGIN RECIPE NUTRITION FACTS v1
(() => {
  "use strict";
  // FDA adult/general label reference values, not personalized targets.
  // https://www.fda.gov/food/nutrition-facts-label/daily-value-nutrition-and-supplement-facts-labels
  const fields = [
    ["Calories", "calories|energy", "kcal", null, 0],
    ["Total Fat", "total fats?|fat", "g", 78, 0],
    ["Saturated Fat", "saturated fats?", "g", 20, 1],
    ["Trans Fat", "trans fats?", "g", null, 1],
    ["Cholesterol", "cholesterol", "mg", 300, 0],
    ["Sodium", "sodium", "mg", 2300, 0],
    ["Total Carbohydrate", "total carbohydrates?|carbohydrates?|carbs", "g", 275, 0],
    ["Dietary Fiber", "dietary fib(?:er|re)|fiber|fibre", "g", 28, 1],
    ["Total Sugars", "total sugars?|sugars?", "g", null, 1],
    ["Added Sugars", "(?:includes )?added sugars?", "g", 50, 2],
    ["Protein", "protein", "g", null, 0],
    ["Vitamin D", "vitamin d", "mcg", 20, 0],
    ["Calcium", "calcium", "mg", 1300, 0],
    ["Iron", "iron", "mg", 18, 0],
    ["Potassium", "potassium", "mg", 4700, 0],
    ["Vitamin A", "vitamin a", "mcg", 900, 0],
    ["Vitamin C", "vitamin c", "mg", 90, 0],
    ["Magnesium", "magnesium", "mg", 420, 0],
    ["Zinc", "zinc", "mg", 11, 0],
    ["Phosphorus", "phosphorus", "mg", 1250, 0],
    ["Thiamin (B1)", "thiamin(?:e)?(?: \\(b1\\))?", "mg", 1.2, 0],
    ["Riboflavin (B2)", "riboflavin(?: \\(b2\\))?", "mg", 1.3, 0],
    ["Niacin (B3)", "niacin(?: \\(b3\\))?", "mg", 16, 0],
    ["Vitamin B6", "vitamin b6", "mg", 1.7, 0],
    ["Folic Acid (B9)", "(?:folic acid|folate)(?: \\(b9\\))?", "mcg", null, 0],
    ["Vitamin B12", "vitamin b12", "mcg", 2.4, 0],
    ["Vitamin E", "vitamin e", "mg", 15, 0],
    ["Vitamin K", "vitamin k", "mcg", 120, 0]
  ];
  const aliases = fields.map(f => f[1]).join("|");
  const matchLine = new RegExp("^(" + aliases + ")\\s*:?\\s*(.+)$", "i");
  const num = "(?:[0-9]{1,3}(?:,[0-9]{3})+|[0-9]+)(?:\\.[0-9]+)?";
  const amountRE = new RegExp("^(" + num + ")\\s*(kcal|calories?|cal|mcg|µg|μg|mg|g|iu)?(?:\\s+(" + num + ")\\s*%)?$", "i");
  const pctOnlyRE = new RegExp("^(" + num + ")\\s*%$");
  const numeric = n => Number(n.replace(/,/g, ""));
  function parse(text, notes = "") {
    const result = { rows: {}, size: "", servings: "", perServing: false, source: [], estimated: false };
    // Split packed lists only before recognized nutrient names; do not split 1,000 mg.
    const lines = text.replace(/\r/g, "").replace(new RegExp(",\\s*(?=(?:" + aliases + ")\\s*:)", "gi"), "\n")
      .split(/[\n|]/).map(s => s.trim()).filter(Boolean);
    for (const line of lines) {
      let m;
      if (/^(?:nutrition(?:al)? (?:facts|information)|%\s*daily value\*?|[─━]+)$/i.test(line)) continue;
      if (m = line.match(/^(?:servings\s*:\s*|serves\s+)(\d+(?:\.\d+)?)$/i)) {
        if (result.servings && result.servings !== m[1]) return null;
        result.servings = m[1]; result.perServing = true; continue;
      }
      if (m = line.match(/^serving size\s*:?\s+(.+)$/i)) {
        if (result.size && result.size !== m[1]) return null;
        result.size = m[1]; result.perServing = true; continue;
      }
      if (m = line.match(/^(?:(estimated)\s+)?(?:nutrition\s+)?(?:amount\s+)?per\s+(?:published\s+)?serving(?:\s*\((.+)\))?\s*:?$/i)) {
        result.perServing = true; result.estimated ||= Boolean(m[1]);
        if (m[2]) { if (result.size && result.size !== m[2]) return null; result.size = m[2]; }
        continue;
      }
      if (/^Source:\s+.+$/i.test(line)) { result.source.push(line); continue; }
      m = line.match(matchLine);
      // Deliberately retain legacy display for ranges, mixed serving bases,
      // alternate preparations, unclear notes, or unsupported units.
      if (!m) return null;
      const f = fields.find(field => new RegExp("^(?:" + field[1] + ")$", "i").test(m[1]));
      if (!f || Object.prototype.hasOwnProperty.call(result.rows, f[0])) return null;
      const raw = m[2].trim();
      const a = raw.match(amountRE), p = raw.match(pctOnlyRE);
      if (!a && !p) return null;
      if (p) { if (f[0] === "Calories") return null; result.rows[f[0]] = { amount: "", dv: numeric(p[1]), supplied: true }; continue; }
      const n = numeric(a[1]);
      if (!Number.isFinite(n) || n < 0) return null;
      let unit = (a[2] || "").toLowerCase().replace(/[µμ]g/, "mcg");
      if (f[0] === "Calories") {
        if (unit && !/^(kcal|calories?|cal)$/.test(unit) || a[3]) return null;
        result.rows.Calories = { amount: a[1] }; continue;
      }
      if (!unit) return null;
      const factor = {g: 1000, mg: 1, mcg: 0.001};
      let dv = a[3] ? numeric(a[3]) : null;
      if (dv === null && f[3] !== null && factor[unit] && factor[f[2]]) {
        dv = Math.round((n * factor[unit] / factor[f[2]]) / f[3] * 100);
      }
      result.rows[f[0]] = { amount: a[1] + " " + unit, dv, supplied: Boolean(a[3]) };
    }
    if (!result.rows.Calories || Object.keys(result.rows).length < 3) return null;
    if (!result.perServing) {
      for (const row of Object.values(result.rows)) if (!row.supplied) row.dv = null;
    }
    if (!result.servings && result.perServing) {
      const servings = [...notes.matchAll(/^\s*Servings:\s*(\d+(?:\.\d+)?)\s*$/gim)];
      if (servings.length === 1) result.servings = servings[0][1];
    }
    return result;
  }
  function fromBox(box) {
    const copy = box.cloneNode(true);
    copy.querySelectorAll("br").forEach(br => br.replaceWith("\n"));
    return copy.textContent;
  }
  const css = `
    html body .recipe-nf {
      box-sizing:border-box; max-width:350px; width:100%; margin:4px 0 10px;
      background:var(--home-surface,#fff) !important; color:var(--home-text,#111) !important;
      border:3px solid currentColor !important; padding:9px 10px; font-family:Arial,Helvetica,sans-serif;
      font-size:15px; line-height:1.27; border-radius:2px; text-align:left;
    }
    html body .recipe-nf * { color:inherit !important; box-sizing:border-box; }
    .recipe-nf .nf-heading {font-size:clamp(29px,8vw,42px); font-weight:900; line-height:1.02; letter-spacing:-1.4px; margin:0; padding:0 0 5px; border-bottom:1px solid currentColor;}
    .recipe-nf .nf-serving {padding:4px 0; }
    .recipe-nf .nf-size {font-weight:700; }
    .recipe-nf .nf-calories {border-top:10px solid currentColor; border-bottom:5px solid currentColor; padding:5px 0 4px;}
    .recipe-nf .nf-amount {font-size:13px;font-weight:700;}
    .recipe-nf .nf-calrow {display:flex;align-items:baseline;justify-content:space-between;gap:6px;font-size:27px;font-weight:800;}
    .recipe-nf .nf-calrow strong {font-size:39px;line-height:1.1;}
    .recipe-nf .nf-dv {font-size:12px;text-align:right;font-weight:700;padding:5px 0 2px;}
    .recipe-nf .nf-row {display:flex;justify-content:space-between;gap:7px;align-items:baseline;border-top:1px solid currentColor;padding:4px 0;}
    .recipe-nf .nf-row.nf-indent-1 {margin-left:14px;}
    .recipe-nf .nf-row.nf-indent-2 {margin-left:26px;}
    .recipe-nf .nf-row.nf-vitamins {border-top:5px solid currentColor;}
    .recipe-nf .nf-pct {font-weight:700;flex-shrink:0;}
    .recipe-nf .nf-foot {border-top:5px solid currentColor;font-size:11px;padding-top:5px;line-height:1.35;}
    .recipe-nf-original {margin-top:8px; font-size:13px;}
    .recipe-nf-original summary {cursor:pointer;}
    .recipe-nf-source {font-size:12px; margin:4px 0 8px; max-width:60ch;}
    @media print {
      html body .recipe-nf {background:#fff !important;color:#000 !important;border-color:#000 !important; max-width:3.15in; break-inside:avoid; page-break-inside:avoid; font-size:10pt;}
      .recipe-nf .nf-heading {font-size:27pt;}
      .recipe-nf .nf-calrow {font-size:20pt;}
      .recipe-nf .nf-calrow strong {font-size:28pt;}
      .recipe-nf .nf-row {padding:2px 0;}
      .recipe-nf-original {display:none !important;}
    }
  `;
  function elt(tag, cls, text) {
    const element = document.createElement(tag);
    if (cls) element.className = cls;
    if (text != null) element.textContent = text;
    return element;
  }
  function render(parsed) {
    const panel = elt("section", "recipe-nf");
    panel.setAttribute("aria-label", "Nutrition Facts");
    panel.append(elt("h3", "nf-heading", "Nutrition Facts"));
    const serving = elt("div", "nf-serving");
    if (parsed.servings) serving.append(elt("div", "", parsed.servings + " servings"));
    if (parsed.size) serving.append(elt("div", "nf-size", "Serving size  " + parsed.size));
    else if (parsed.perServing) serving.append(elt("div", "nf-size", "Serving size not specified"));
    else serving.append(elt("div", "nf-size", "Serving basis not specified"));
    panel.append(serving);
    const calories = elt("div", "nf-calories");
    calories.append(elt("div", "nf-amount", parsed.perServing ? "Amount per serving" : "Amount as provided"));
    const calrow = elt("div", "nf-calrow");
    calrow.append(elt("span", "", "Calories"), elt("strong", "", parsed.rows.Calories.amount));
    calories.append(calrow); panel.append(calories, elt("div", "nf-dv", "% Daily Value*"));
    let vitaminDivider = false;
    for (const [index, f] of fields.entries()) {
      const name = f[0], data = parsed.rows[name];
      if (index === 0 || !data) continue;
      const row = elt("div", "nf-row" + (f[4] ? " nf-indent-" + f[4] : ""));
      if (index >= 11 && !vitaminDivider) { row.classList.add("nf-vitamins"); vitaminDivider = true; }
      const left = elt("span");
      left.append(elt(f[4] ? "span" : "strong", "", name));
      if (data.amount) left.append(document.createTextNode(" " + data.amount));
      row.append(left);
      if (data.dv !== null && data.dv !== undefined) row.append(elt("span", "nf-pct", data.dv + "%"));
      panel.append(row);
    }
    panel.append(elt("div", "nf-foot", "* Daily values are as supplied or estimated from FDA reference values. Missing nutrients are not listed; this does not mean zero." + (!parsed.perServing ? " Serving basis was not provided." : "")));
    return panel;
  }
  function mount() {
    const cards = [...document.querySelectorAll("main.layout .card")];
    const title = card => (card.querySelector(".card-title")?.textContent || "").trim();
    const notes = cards.find(c => /^notes$/i.test(title(c)));
    const notesText = notes?.querySelector(".card-info-box") ? fromBox(notes.querySelector(".card-info-box")) : "";
    for (const card of cards) {
      if (!/^(?:nutrition facts|nutritional information|nutrition information)$/i.test(title(card))) continue;
      const original = card.querySelector(".card-info-box");
      if (!original || card.querySelector(".recipe-nf")) continue;
      const parsed = parse(fromBox(original), notesText);
      if (!parsed) continue;
      if (!document.getElementById("recipe-nf-style")) {
        const style = elt("style"); style.id = "recipe-nf-style"; style.textContent = css; document.head.append(style);
      }
      const panel = render(parsed);
      const details = elt("details", "recipe-nf-original");
      details.append(elt("summary", "", "Original nutrition information"));
      original.before(panel);
      if (parsed.source.length) panel.after(elt("div", "recipe-nf-source", parsed.source.join(" ")));
      original.before(details);
      details.append(original);
    }
  }
  // Run after recipe HTML (including nutrition and notes) has been parsed.
  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount, {once:true});
    else mount();
  }
  if (typeof module !== "undefined" && module.exports) module.exports = {parse};
})();
// END RECIPE NUTRITION FACTS v1
