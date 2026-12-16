// =========================================================
// APP.JS — ROUTER SPA, MENÚ MÓVIL, PORTAFOLIO, COTIZADOR Y COOKIES
// =========================================================
(function () {
  'use strict';

  // Utilidades compartidas con portal.js
  function escapeHTML(str) {
    return String(str == null ? '' : str).replace(/[&<>"']/g, function (m) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m];
    });
  }

  const portalToast = document.getElementById('portalToast');
  const portalToastText = document.getElementById('portalToastText');
  let toastTimer = null;

  function showPortalToast(msg) {
    if (!portalToast || !portalToastText) return;
    portalToastText.textContent = msg;
    portalToast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      portalToast.classList.add('hidden');
    }, 3200);
  }

  const isLocalFileProtocol = window.location.protocol === 'file:' || window.location.protocol === 'content:';

  window.MCH_UTILS = {
    escapeHTML: escapeHTML,
    showPortalToast: showPortalToast,
    isLocalFileProtocol: isLocalFileProtocol
  };

  // =========================================================
  // 1. ROUTER SPA MULTIPÁGINA (100% INDEPENDIENTE DE FIREBASE)
  // =========================================================
  const VALID_ROUTES = ['inicio', 'servicios', 'portafolio', 'academia', 'contacto', 'portal', 'privacidad', 'cookies', 'terminos', '404'];

  function getCurrentRoute() {
    const hash = window.location.hash;
    if (!hash || hash === '#') return 'inicio';
    const raw = hash.replace('#', '').trim().toLowerCase();
    return VALID_ROUTES.includes(raw) ? raw : '404';
  }

  function renderRoute(route) {
    const activeRoute = VALID_ROUTES.includes(route) ? route : 'inicio';

    VALID_ROUTES.forEach(function (r) {
      const section = document.getElementById('view-' + r);
      if (section) {
        section.classList.toggle('is-active', r === activeRoute);
      }
    });

    document.querySelectorAll('.nav-link').forEach(function (link) {
      link.classList.toggle('is-active', link.dataset.route === activeRoute);
    });

    document.querySelectorAll('.mobile-nav-link[data-route]').forEach(function (link) {
      if (link.dataset.route === activeRoute) {
        link.classList.add('bg-mango-soft', 'text-carbon');
        link.classList.remove('text-tinta');
      } else {
        link.classList.remove('bg-mango-soft', 'text-carbon');
        link.classList.add('text-tinta');
      }
    });

    closeDrawer();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function navigateTo(route) {
    const target = VALID_ROUTES.includes(route) ? route : 'inicio';
    if (window.location.hash !== '#' + target) {
      try {
        window.location.hash = '#' + target;
      } catch (e) {
        // Respaldo por si el protocolo local restringe modificar hash
      }
    }
    renderRoute(target);
  }

  document.addEventListener('click', function (e) {
    const routeLink = e.target.closest('a[data-route]');
    if (routeLink) {
      e.preventDefault();
      navigateTo(routeLink.dataset.route);
    }
  });

  window.addEventListener('hashchange', function () {
    renderRoute(getCurrentRoute());
  });

  // =========================================================
  // 2. MENÚ DRAWER MÓVIL
  // =========================================================
  const mobileDrawer = document.getElementById('mobileDrawer');
  const openDrawerBtn = document.getElementById('openDrawerBtn');
  const closeDrawerBtn = document.getElementById('closeDrawerBtn');

  function openDrawer() {
    if (!mobileDrawer) return;
    mobileDrawer.classList.remove('drawer-closed');
    document.body.style.overflow = 'hidden';
  }

  function closeDrawer() {
    if (!mobileDrawer) return;
    mobileDrawer.classList.add('drawer-closed');
    document.body.style.overflow = '';
  }

  if (openDrawerBtn) openDrawerBtn.addEventListener('click', openDrawer);
  if (closeDrawerBtn) closeDrawerBtn.addEventListener('click', closeDrawer);
  if (mobileDrawer) {
    mobileDrawer.addEventListener('click', function (e) {
      if (e.target === mobileDrawer) closeDrawer();
    });
  }

  // =========================================================
  // 3. SWITCH INTERACTIVO HERO: LO DULCE / LO PICANTE
  // =========================================================
  const tabDulce = document.getElementById('tabDulce');
  const tabPicante = document.getElementById('tabPicante');
  const essenceCopy = document.getElementById('essenceCopy');

  if (tabDulce && tabPicante && essenceCopy) {
    tabDulce.addEventListener('click', function () {
      tabDulce.className = 'essence-tab px-3.5 py-2 rounded-xl font-display font-bold text-xs sm:text-sm bg-mango text-carbon transition-all';
      tabPicante.className = 'essence-tab px-3.5 py-2 rounded-xl font-display font-bold text-xs sm:text-sm text-tinta hover:text-carbon transition-all';
      essenceCopy.innerHTML = '<strong class="text-carbon">Cercanía y diseño claro:</strong> procesos transparentes, trato humano e interfaces limpias que se disfrutan desde el primer clic.';
    });

    tabPicante.addEventListener('click', function () {
      tabPicante.className = 'essence-tab px-3.5 py-2 rounded-xl font-display font-bold text-xs sm:text-sm bg-chile text-white transition-all';
      tabDulce.className = 'essence-tab px-3.5 py-2 rounded-xl font-display font-bold text-xs sm:text-sm text-tinta hover:text-carbon transition-all';
      essenceCopy.innerHTML = '<strong class="text-carbon">Código y estrategia que convierten:</strong> sistemas rápidos en la nube, marcas audaces y tecnología hecha a tu medida.';
    });
  }

  // =========================================================
  // 4. PORTAFOLIO & MODAL DE CASO DE ESTUDIO (usa projects.js)
  // =========================================================
  const PROJECTS = window.MCH_PROJECTS || [];

  function createProjectCardHTML(p) {
    return (
      '<article data-project-id="' + p.id + '" tabindex="0" role="button" aria-label="Ver caso de estudio ' + p.title + '" ' +
      'class="project-card card-lift glass-card rounded-3xl overflow-hidden flex flex-col justify-between cursor-pointer focus:outline-none focus:ring-2 focus:ring-morado/35">' +
        '<div>' +
          '<div class="aspect-[16/9] w-full overflow-hidden border-b border-carbon/5">' + p.coverSVG + '</div>' +
          '<div class="p-6">' +
            '<div class="flex items-center justify-between gap-2 mb-3">' +
              '<span class="px-3 py-1 rounded-full text-xs font-bold ' + p.pillClass + '">' + p.category + '</span>' +
              '<span class="text-[11px] font-semibold text-tinta">' + p.sector + '</span>' +
            '</div>' +
            '<h3 class="font-display font-extrabold text-xl text-carbon mb-2">' + p.title + '</h3>' +
            '<p class="text-sm text-tinta leading-relaxed">' + p.summary + '</p>' +
          '</div>' +
        '</div>' +
        '<div class="px-6 pb-6 pt-2 flex items-center justify-between text-xs font-bold text-morado">' +
          '<span>Explorar caso de estudio</span>' +
          '<span>&rarr;</span>' +
        '</div>' +
      '</article>'
    );
  }

  const featuredProjectsGrid = document.getElementById('featuredProjectsGrid');
  const portfolioGrid = document.getElementById('portfolioGrid');
  const filterBtns = document.querySelectorAll('.filter-btn');

  function renderFeatured() {
    if (!featuredProjectsGrid) return;
    featuredProjectsGrid.innerHTML = PROJECTS.filter(function (p) { return p.featured; })
      .map(createProjectCardHTML)
      .join('');
  }

  function renderPortfolio(category) {
    if (!portfolioGrid) return;
    const list = category === 'Todos'
      ? PROJECTS
      : PROJECTS.filter(function (p) { return p.category === category; });
    portfolioGrid.innerHTML = list.map(createProjectCardHTML).join('');
  }

  filterBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      filterBtns.forEach(function (b) { b.classList.remove('is-selected'); });
      btn.classList.add('is-selected');
      renderPortfolio(btn.dataset.filter);
    });
  });

  const caseModal = document.getElementById('caseModal');
  const modalContent = document.getElementById('modalContent');
  const closeModalBtn = document.getElementById('closeModalBtn');

  function openCaseModal(projectId) {
    const p = PROJECTS.find(function (item) { return item.id === projectId; });
    if (!p || !caseModal || !modalContent) return;

    modalContent.innerHTML =
      '<div class="rounded-2xl overflow-hidden aspect-[16/9] mb-6 border border-carbon/8">' + p.coverSVG + '</div>' +
      '<div class="flex flex-wrap items-center gap-2 mb-3">' +
        '<span class="px-3 py-1 rounded-full text-xs font-bold ' + p.pillClass + '">' + p.category + '</span>' +
        '<span class="text-xs font-semibold text-tinta">' + p.sector + '</span>' +
      '</div>' +
      '<h2 id="modalTitle" class="font-display font-extrabold text-2xl sm:text-3xl text-carbon mb-2">' + p.title + '</h2>' +
      '<p class="text-sm sm:text-base text-tinta leading-relaxed mb-6">' + p.summary + '</p>' +
      '<div class="space-y-4 mb-7">' +
        '<div class="rounded-2xl bg-mango-soft/65 p-5 border border-mango/20">' +
          '<h3 class="font-display font-bold text-xs uppercase tracking-[0.16em] text-carbon mb-1.5">El Reto</h3>' +
          '<p class="text-sm text-tinta leading-relaxed">' + p.challenge + '</p>' +
        '</div>' +
        '<div class="rounded-2xl bg-morado-soft/70 p-5 border border-morado/15">' +
          '<h3 class="font-display font-bold text-xs uppercase tracking-[0.16em] text-morado mb-1.5">La Solución</h3>' +
          '<p class="text-sm text-tinta leading-relaxed">' + p.solution + '</p>' +
        '</div>' +
        '<div class="rounded-2xl bg-white/90 p-5 border border-carbon/8">' +
          '<h3 class="font-display font-bold text-xs uppercase tracking-[0.16em] text-chile mb-2">Entregables &amp; Resultado</h3>' +
          '<p class="text-sm text-carbon font-medium mb-3">' + p.result + '</p>' +
          '<div class="flex flex-wrap gap-2">' +
            p.tech.map(function (t) {
              return '<span class="px-3 py-1 rounded-full bg-crema border border-carbon/10 text-xs font-bold text-carbon">' + t + '</span>';
            }).join('') +
          '</div>' +
        '</div>' +
      '</div>' +
      '<button type="button" data-similar-service="' + p.quoteService + '" data-similar-title="' + p.title + '" ' +
        'class="btn-morado w-full py-4 rounded-full font-display font-bold text-sm shadow-morado">' +
        'Cotizar un proyecto similar &rarr;' +
      '</button>';

    caseModal.classList.remove('modal-closed');
    document.body.style.overflow = 'hidden';
  }

  function closeCaseModal() {
    if (!caseModal) return;
    caseModal.classList.add('modal-closed');
    document.body.style.overflow = '';
  }

  if (closeModalBtn) closeModalBtn.addEventListener('click', closeCaseModal);
  if (caseModal) {
    caseModal.addEventListener('click', function (e) {
      if (e.target === caseModal) closeCaseModal();
    });
  }

  document.addEventListener('click', function (e) {
    const card = e.target.closest('.project-card');
    if (card && card.dataset.projectId) {
      openCaseModal(card.dataset.projectId);
      return;
    }

    const similarBtn = e.target.closest('[data-similar-service]');
    if (similarBtn) {
      const service = similarBtn.dataset.similarService;
      const title = similarBtn.dataset.similarTitle;
      closeCaseModal();
      setSingleService(service);
      const ideaField = document.getElementById('clientIdea');
      if (ideaField && !ideaField.value.trim()) {
        ideaField.value = 'Me interesa cotizar un proyecto similar a ' + title + '.';
      }
      updatePreview();
      navigateTo('contacto');
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      closeCaseModal();
      closeDrawer();
    }
    if ((e.key === 'Enter' || e.key === ' ') && document.activeElement && document.activeElement.classList.contains('project-card')) {
      e.preventDefault();
      openCaseModal(document.activeElement.dataset.projectId);
    }
  });

  // =========================================================
  // 5. COTIZADOR INTERACTIVO -> WHATSAPP 5546459918
  // =========================================================
  const serviceChips = document.querySelectorAll('.service-chip');
  const stageChips = document.querySelectorAll('.stage-chip');
  const clientNameInput = document.getElementById('clientName');
  const clientIdeaInput = document.getElementById('clientIdea');
  const livePreview = document.getElementById('livePreview');
  const quoteForm = document.getElementById('quoteForm');
  const formFeedback = document.getElementById('formFeedback');

  let selectedServices = ['Sitio Web a Medida'];
  let selectedStage = 'Tengo una idea inicial';

  function syncServiceChips() {
    serviceChips.forEach(function (chip) {
      chip.classList.toggle('is-selected', selectedServices.includes(chip.dataset.service));
    });
  }

  function setSingleService(serviceName) {
    selectedServices = [serviceName];
    syncServiceChips();
    updatePreview();
  }

  serviceChips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      const value = chip.dataset.service;
      if (selectedServices.includes(value)) {
        if (selectedServices.length > 1) {
          selectedServices = selectedServices.filter(function (item) { return item !== value; });
        }
      } else {
        selectedServices.push(value);
      }
      syncServiceChips();
      updatePreview();
    });
  });

  stageChips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      selectedStage = chip.dataset.stage;
      stageChips.forEach(function (c) { c.classList.remove('is-selected'); });
      chip.classList.add('is-selected');
      updatePreview();
    });
  });

  document.querySelectorAll('.preselect-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      const target = btn.dataset.preselectService;
      if (target) setSingleService(target);
      navigateTo('contacto');
    });
  });

  function buildMessage() {
    const name = (clientNameInput && clientNameInput.value.trim()) || '[Tu nombre]';
    const idea = (clientIdeaInput && clientIdeaInput.value.trim()) || '[Breve descripción de tu idea]';
    return [
      'Hola Mango con Chile, me gustaría solicitar una cotización personalizada:',
      '',
      '- Nombre: ' + name,
      '- Servicio(s): ' + selectedServices.join(', '),
      '- Etapa del proyecto: ' + selectedStage,
      '- Idea: ' + idea
    ].join('\n');
  }

  function updatePreview() {
    if (livePreview) livePreview.textContent = buildMessage();
  }

  if (clientNameInput) clientNameInput.addEventListener('input', updatePreview);
  if (clientIdeaInput) clientIdeaInput.addEventListener('input', updatePreview);

  if (quoteForm) {
    quoteForm.addEventListener('submit', function (e) {
      e.preventDefault();
      const name = clientNameInput.value.trim();
      const idea = clientIdeaInput.value.trim();

      formFeedback.classList.remove('hidden', 'bg-chile-soft', 'text-chile', 'bg-mango-soft', 'text-carbon');

      const privacyCheck = document.getElementById('privacyConsentCheck');
      if (!name || !idea) {
        formFeedback.textContent = 'Por favor escribe tu nombre y una breve idea para preparar tu cotización.';
        formFeedback.classList.add('bg-chile-soft', 'text-chile');
        return;
      }
      if (privacyCheck && !privacyCheck.checked) {
        formFeedback.textContent = 'Por favor acepta el Aviso de Privacidad y los Términos y Condiciones para continuar.';
        formFeedback.classList.add('bg-chile-soft', 'text-chile');
        return;
      }

      const waUrl = 'https://wa.me/525546459918?text=' + encodeURIComponent(buildMessage());
      formFeedback.textContent = 'Listo. Abriendo WhatsApp con tu cotización armada...';
      formFeedback.classList.add('bg-mango-soft', 'text-carbon');
      window.open(waUrl, '_blank', 'noopener,noreferrer');
    });
  }

  // =========================================================
  // 6. GESTIÓN DE COOKIES Y ANALÍTICA CONDICIONAL
  // =========================================================
  const COOKIE_KEY = 'mcc_cookie_consent_v1';
  const cookieBanner = document.getElementById('cookieBanner');
  const cookieModal = document.getElementById('cookieModal');
  const cookieAnalyticsToggle = document.getElementById('cookieAnalyticsToggle');
  let analyticsLoaded = false;

  function loadAnalyticsIfConsented(consent) {
    if (!consent || !consent.analytics || analyticsLoaded || isLocalFileProtocol) return;
    analyticsLoaded = true;
    const s = document.createElement('script');
    s.src = 'https://www.gstatic.com/firebasejs/10.12.2/firebase-analytics-compat.js';
    s.onload = function () {
      try {
        if (typeof firebase !== 'undefined' && firebase.analytics) {
          firebase.analytics();
        }
      } catch (e) {
        console.warn('Analytics no inicializado:', e);
      }
    };
    document.head.appendChild(s);
  }

  function saveCookieConsent(analyticsEnabled) {
    const payload = { essential: true, analytics: !!analyticsEnabled, updatedAt: new Date().toISOString() };
    try { localStorage.setItem(COOKIE_KEY, JSON.stringify(payload)); } catch (e) {}
    if (cookieBanner) cookieBanner.classList.add('hidden');
    if (cookieModal) cookieModal.classList.add('hidden');
    if (cookieAnalyticsToggle) cookieAnalyticsToggle.checked = !!analyticsEnabled;
    loadAnalyticsIfConsented(payload);
    showPortalToast(analyticsEnabled ? 'Preferencias guardadas (esenciales + analíticas)' : 'Preferencias guardadas (solo esenciales)');
  }

  function initCookies() {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(COOKIE_KEY)); } catch (e) {}
    if (!saved) {
      if (cookieBanner) cookieBanner.classList.remove('hidden');
    } else {
      if (cookieAnalyticsToggle) cookieAnalyticsToggle.checked = !!saved.analytics;
      loadAnalyticsIfConsented(saved);
    }
  }

  const btnAccAll = document.getElementById('cookieAcceptAllBtn');
  const btnOnlyEss = document.getElementById('cookieOnlyEssentialBtn');
  const btnCloseCM = document.getElementById('closeCookieModalBtn');
  const btnSaveCM = document.getElementById('saveCookiePrefsBtn');

  if (btnAccAll) btnAccAll.addEventListener('click', function () { saveCookieConsent(true); });
  if (btnOnlyEss) btnOnlyEss.addEventListener('click', function () { saveCookieConsent(false); });
  if (btnCloseCM) btnCloseCM.addEventListener('click', function () { cookieModal.classList.add('hidden'); });
  if (btnSaveCM) btnSaveCM.addEventListener('click', function () {
    saveCookieConsent(cookieAnalyticsToggle ? cookieAnalyticsToggle.checked : false);
  });

  document.querySelectorAll('.open-cookie-settings').forEach(function (btn) {
    btn.addEventListener('click', function () {
      let saved = null;
      try { saved = JSON.parse(localStorage.getItem(COOKIE_KEY)); } catch (e) {}
      if (cookieAnalyticsToggle) cookieAnalyticsToggle.checked = !!(saved && saved.analytics);
      if (cookieModal) cookieModal.classList.remove('hidden');
    });
  });

  // Inicializar UI principal inmediatamente
  renderFeatured();
  renderPortfolio('Todos');
  updatePreview();
  renderRoute(getCurrentRoute());
  initCookies();
})();
