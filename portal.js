// =========================================================
// PORTAL.JS — PORTAL DEL CLIENTE & PANEL ADMIN (FIREBASE COMPAT)
// =========================================================
(function () {
  'use strict';

  const utils = window.MCH_UTILS || {};
  const escapeHTML = utils.escapeHTML || function (str) {
    return String(str == null ? '' : str).replace(/[&<>"']/g, function (m) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m];
    });
  };
  const showPortalToast = utils.showPortalToast || function () {};
  const isLocalFileProtocol = typeof utils.isLocalFileProtocol === 'boolean'
    ? utils.isLocalFileProtocol
    : (window.location.protocol === 'file:' || window.location.protocol === 'content:');

  const firebaseConfig = {
    apiKey: "AIzaSyCsVdqGuV9mpnXP-01U51LIv8XgpxVgco8",
    authDomain: "mango-con.firebaseapp.com",
    projectId: "mango-con",
    storageBucket: "mango-con.firebasestorage.app",
    messagingSenderId: "1086411718097",
    appId: "1:1086411718097:web:82c08a43761360080e34f0",
    measurementId: "G-9RBN77W6KS"
  };

  let auth = null;
  let db = null;
  let firebaseReady = false;

  try {
    if (typeof firebase !== 'undefined' && firebase.initializeApp) {
      if (!firebase.apps.length) {
        firebase.initializeApp(firebaseConfig);
      }
      auth = firebase.auth();
      db = firebase.firestore();
      firebaseReady = true;
    }
  } catch (err) {
    console.warn('Firebase no pudo inicializarse en este entorno:', err);
    firebaseReady = false;
  }

  let portalProjects = [];
  let isAdminAuthenticated = false;
  let managingProjectId = null;
  let pendingDeleteId = null;
  let unsubscribeClientDoc = null;
  let unsubscribeAdminCol = null;

  function formatMXN(num) {
    const val = Number(num) || 0;
    return '$' + val.toLocaleString('es-MX') + ' MXN';
  }

  function calcFinancials(project) {
    const total = Number(project.totalAmount) || 0;
    const paid = (project.payments || [])
      .filter(function (p) { return p.status !== 'Pendiente'; })
      .reduce(function (acc, p) { return acc + (Number(p.amount) || 0); }, 0);
    const pending = Math.max(0, total - paid);
    return { total: total, paid: paid, pending: pending };
  }

  function getStatusBadgeClass(status) {
    if (status === 'Completado') return 'bg-hoja/15 text-hoja';
    if (status === 'En Desarrollo') return 'bg-morado-soft text-morado';
    if (status === 'En Revisión') return 'bg-dorado-soft text-carbon';
    return 'bg-mango-soft text-carbon';
  }

  function generateRandomCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let suffix = '';
    for (let i = 0; i < 6; i++) {
      suffix += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return 'MCH-' + suffix;
  }

  function copyTextSafe(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showPortalToast('Copiado al portapapeles');
    } catch (err) {
      showPortalToast('No se pudo copiar automáticamente');
    }
    document.body.removeChild(ta);
  }

  function getFriendlyFirebaseError(err) {
    if (isLocalFileProtocol || !firebaseReady) {
      return 'Para activar la conexión segura con Firebase, sube este archivo a Netlify o Vercel (en archivos locales de Descargas el navegador bloquea la red).';
    }
    const code = (err && err.code) || '';
    if (code === 'auth/unauthorized-domain' || code === 'auth/operation-not-supported-in-this-environment') {
      return 'Este dominio no está autorizado en Firebase. Sube el archivo a Netlify o Vercel y autoriza el dominio en Firebase Authentication.';
    }
    if (code === 'auth/network-request-failed' || code === 'unavailable') {
      return 'Sin conexión con Firebase. Verifica tu internet o sube la web a Netlify / Vercel.';
    }
    return null;
  }

  // Persistencia en Firestore Compat
  async function saveProjectRecord(project) {
    if (!firebaseReady || !db) {
      showPortalToast('Sube el archivo a Netlify o Vercel para guardar en Firebase.');
      return;
    }
    try {
      await db.collection('proyectos').doc(project.code).set(project);
    } catch (err) {
      console.error('Error guardando proyecto:', err);
      showPortalToast(getFriendlyFirebaseError(err) || 'Error al guardar en Firebase. Verifica permisos.');
      throw err;
    }
  }

  async function deleteProjectRecord(projectCode) {
    if (!firebaseReady || !db) {
      showPortalToast('Sube el archivo a Netlify o Vercel para eliminar en Firebase.');
      return;
    }
    try {
      await db.collection('proyectos').doc(projectCode).delete();
    } catch (err) {
      console.error('Error eliminando proyecto:', err);
      showPortalToast(getFriendlyFirebaseError(err) || 'Error al eliminar en Firebase.');
      throw err;
    }
  }

  // ---------------------------------------------------------
  // PORTAL DEL CLIENTE (onSnapshot en documento exacto)
  // ---------------------------------------------------------
  const trackingSearchForm = document.getElementById('trackingSearchForm');
  const trackingCodeInput = document.getElementById('trackingCodeInput');
  const trackingError = document.getElementById('trackingError');
  const clientDashboard = document.getElementById('clientDashboard');

  function renderClientProjectData(project) {
    trackingError.classList.add('hidden');
    clientDashboard.classList.remove('hidden');

    const fin = calcFinancials(project);

    document.getElementById('clientProjectCodeBadge').textContent = project.code;
    document.getElementById('clientProjectCategory').textContent = project.category || 'Proyecto';

    const statusEl = document.getElementById('clientProjectStatus');
    statusEl.textContent = project.status || 'En Diseño';
    statusEl.className = 'px-3 py-1 rounded-full text-xs font-bold ' + getStatusBadgeClass(project.status);

    document.getElementById('clientProjectName').textContent = project.projectName;
    document.getElementById('clientOwnerName').textContent = project.clientName;
    document.getElementById('clientEstDate').textContent = project.estDate || 'Por definir';

    const pct = Math.min(100, Math.max(0, Number(project.progress) || 0));
    document.getElementById('clientProgressPercent').textContent = pct + '%';
    document.getElementById('clientProgressBar').style.width = pct + '%';

    document.getElementById('clientTotalAmount').textContent = formatMXN(fin.total);
    document.getElementById('clientPaidAmount').textContent = formatMXN(fin.paid);
    document.getElementById('clientPendingAmount').textContent = formatMXN(fin.pending);
    document.getElementById('clientNextPaymentNote').textContent =
      fin.pending === 0
        ? 'Proyecto liquidado al 100%. Gracias por tu confianza.'
        : (project.nextPaymentNote || 'Consulta fechas de abono con tu asesor.');

    const waMsg = 'Hola Mango con Chile, tengo una consulta sobre el avance o pagos de mi proyecto ' + project.projectName + ' (Código: ' + project.code + ').';
    document.getElementById('clientWhatsappBtn').href = 'https://wa.me/525546459918?text=' + encodeURIComponent(waMsg);

    const milestonesEl = document.getElementById('clientMilestonesList');
    const milestones = project.milestones || [];
    milestonesEl.innerHTML = milestones.length
      ? milestones.map(function (m) {
          const isDone = m.status === 'Completado' || m.status === 'Completada';
          const isCurrent = m.status === 'En curso';
          const dotClass = isDone ? 'bg-hoja text-white' : (isCurrent ? 'bg-mango text-carbon' : 'bg-carbon/10 text-tinta');
          const badgeClass = isDone ? 'bg-hoja/15 text-hoja' : (isCurrent ? 'bg-mango-soft text-carbon' : 'bg-crema text-tinta');
          return (
            '<div class="flex items-start gap-3.5">' +
              '<div class="w-7 h-7 rounded-full ' + dotClass + ' flex items-center justify-center shrink-0 mt-0.5 text-xs font-bold">' +
                (isDone ? '<svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>' : (isCurrent ? '•' : '')) +
              '</div>' +
              '<div class="flex-1 pb-3 border-b border-carbon/8">' +
                '<div class="flex flex-wrap items-center justify-between gap-2">' +
                  '<p class="font-display font-bold text-sm text-carbon">' + escapeHTML(m.title) + '</p>' +
                  '<span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold ' + badgeClass + '">' + escapeHTML(m.status) + '</span>' +
                '</div>' +
              '</div>' +
            '</div>'
          );
        }).join('')
      : '<p class="text-sm text-tinta">Aún no hay etapas registradas.</p>';

    const paymentsEl = document.getElementById('clientPaymentsTable');
    const payments = project.payments || [];
    paymentsEl.innerHTML = payments.length
      ? payments.map(function (pay) {
          return (
            '<tr>' +
              '<td class="py-3 pr-3 text-xs text-tinta whitespace-nowrap">' + escapeHTML(pay.date || '-') + '</td>' +
              '<td class="py-3 px-3 font-medium text-carbon">' + escapeHTML(pay.concept) + '</td>' +
              '<td class="py-3 px-3 text-right font-display font-bold text-carbon whitespace-nowrap">' + formatMXN(pay.amount) + '</td>' +
              '<td class="py-3 pl-3 text-right whitespace-nowrap">' +
                '<span class="px-2.5 py-1 rounded-full text-[11px] font-bold ' + (pay.status === 'Pendiente' ? 'bg-chile-soft text-chile' : 'bg-hoja/15 text-hoja') + '">' +
                  escapeHTML(pay.status || 'Pagado') +
                '</span>' +
              '</td>' +
            '</tr>'
          );
        }).join('')
      : '<tr><td colspan="4" class="py-6 text-center text-sm text-tinta">Aún no se registran abonos.</td></tr>';
  }

  let failedCodeAttempts = 0;
  let codeLockUntil = 0;

  function subscribeToClientProject(rawCode) {
    const now = Date.now();
    if (now < codeLockUntil) {
      const secs = Math.ceil((codeLockUntil - now) / 1000);
      trackingError.textContent = 'Demasiados intentos fallidos. Por seguridad espera ' + secs + ' segundos e intenta nuevamente.';
      trackingError.classList.remove('hidden');
      return;
    }
    const cleanCode = (rawCode || '').trim().toUpperCase();
    if (!cleanCode) {
      trackingError.textContent = 'Ingresa un código de seguimiento para consultar.';
      trackingError.classList.remove('hidden');
      return;
    }
    if (!/^MCH-[A-Z0-9]{4,10}$/.test(cleanCode)) {
      trackingError.textContent = 'Formato de código no válido. Debe iniciar con MCH- seguido de letras o números (ej. MCH-8F4K9A).';
      trackingError.classList.remove('hidden');
      return;
    }

    if (!firebaseReady || !db) {
      clientDashboard.classList.add('hidden');
      trackingError.textContent = getFriendlyFirebaseError(null);
      trackingError.classList.remove('hidden');
      return;
    }

    if (unsubscribeClientDoc) {
      unsubscribeClientDoc();
      unsubscribeClientDoc = null;
    }

    trackingError.classList.add('hidden');

    try {
      unsubscribeClientDoc = db.collection('proyectos').doc(cleanCode).onSnapshot(
        function (docSnap) {
          if (docSnap.exists) {
            const data = docSnap.data();
            renderClientProjectData(Object.assign({ id: docSnap.id, code: docSnap.id }, data));
          } else {
            failedCodeAttempts++;
            if (failedCodeAttempts >= 5) {
              codeLockUntil = Date.now() + 30000;
              failedCodeAttempts = 0;
            }
            clientDashboard.classList.add('hidden');
            trackingError.textContent = 'No encontramos ningún proyecto con el código "' + cleanCode + '". Verifica con tu asesor de Mango con Chile.';
            trackingError.classList.remove('hidden');
          }
        },
        function (err) {
          console.error('Error consultando proyecto:', err);
          clientDashboard.classList.add('hidden');
          trackingError.textContent = getFriendlyFirebaseError(err) || 'No fue posible consultar el proyecto. Revisa tu conexión o el código ingresado.';
          trackingError.classList.remove('hidden');
        }
      );
    } catch (err) {
      clientDashboard.classList.add('hidden');
      trackingError.textContent = getFriendlyFirebaseError(err) || 'Error al conectar con Firebase.';
      trackingError.classList.remove('hidden');
    }
  }

  if (trackingSearchForm) {
    trackingSearchForm.addEventListener('submit', function (e) {
      e.preventDefault();
      subscribeToClientProject(trackingCodeInput.value);
    });
  }

  // ---------------------------------------------------------
  // PANEL ADMINISTRATIVO (FIREBASE AUTH + FIRESTORE COMPAT)
  // ---------------------------------------------------------
  const clientPortalContainer = document.getElementById('clientPortalContainer');
  const adminPanelContainer = document.getElementById('adminPanelContainer');
  const adminToggleBtn = document.getElementById('adminToggleBtn');
  const adminToggleLabel = document.getElementById('adminToggleLabel');
  const adminLoginModal = document.getElementById('adminLoginModal');
  const adminLoginForm = document.getElementById('adminLoginForm');
  const adminEmailInput = document.getElementById('adminEmailInput');
  const adminPasswordInput = document.getElementById('adminPasswordInput');
  const adminLoginError = document.getElementById('adminLoginError');
  const adminLoginSubmitBtn = document.getElementById('adminLoginSubmitBtn');

  function setAdminMode(active) {
    if (!clientPortalContainer || !adminPanelContainer) return;
    clientPortalContainer.classList.toggle('hidden', active);
    adminPanelContainer.classList.toggle('hidden', !active);
    if (adminToggleLabel) adminToggleLabel.textContent = active ? 'Vista Cliente' : 'Acceso Admin';
    if (active) renderAdminPanel();
  }

  function subscribeToAdminProjects() {
    if (!firebaseReady || !db) return;
    if (unsubscribeAdminCol) unsubscribeAdminCol();

    unsubscribeAdminCol = db.collection('proyectos').onSnapshot(
      function (snapshot) {
        portalProjects = snapshot.docs
          .map(function (d) { return Object.assign({ id: d.id, code: d.id }, d.data()); })
          .sort(function (a, b) { return (a.code || '').localeCompare(b.code || ''); });
        renderAdminPanel();
        if (managingProjectId) {
          const current = portalProjects.find(function (p) { return p.id === managingProjectId; });
          if (current) renderManageSubLists(current);
        }
      },
      function (err) {
        console.error('Error leyendo proyectos (Admin):', err);
        showPortalToast(getFriendlyFirebaseError(err) || 'Error de permisos al cargar proyectos en Firestore.');
      }
    );
  }

  if (firebaseReady && auth) {
    auth.onAuthStateChanged(async function (user) {
      if (user) {
        try {
          const userDoc = await db.collection('suite_usuarios').doc(user.uid).get();
          if (userDoc.exists) {
            const profile = userDoc.data();
            if (profile.activo === false || profile.rol !== 'admin') {
              await auth.signOut();
              showPortalToast('Acceso denegado: solo el Administrador puede ingresar al Panel Admin.');
              return;
            }
          }
        } catch (roleErr) {
          console.warn('Verificación de rol:', roleErr);
        }
        isAdminAuthenticated = true;
        subscribeToAdminProjects();
        setAdminMode(true);
      } else {
        isAdminAuthenticated = false;
        if (unsubscribeAdminCol) {
          unsubscribeAdminCol();
          unsubscribeAdminCol = null;
        }
        portalProjects = [];
        setAdminMode(false);
      }
    });
  }

  if (adminToggleBtn) {
    adminToggleBtn.addEventListener('click', function () {
      if (isAdminAuthenticated) {
        const showingAdmin = !adminPanelContainer.classList.contains('hidden');
        setAdminMode(!showingAdmin);
      } else {
        adminLoginError.classList.add('hidden');
        adminPasswordInput.value = '';
        adminLoginModal.classList.remove('hidden');
        setTimeout(function () { adminEmailInput.focus(); }, 60);
      }
    });
  }

  const closeAdminLoginBtn = document.getElementById('closeAdminLoginBtn');
  if (closeAdminLoginBtn) {
    closeAdminLoginBtn.addEventListener('click', function () {
      adminLoginModal.classList.add('hidden');
    });
  }

  if (adminLoginForm) {
    adminLoginForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      const email = adminEmailInput.value.trim();
      const password = adminPasswordInput.value;

      if (!email || !password) {
        adminLoginError.textContent = 'Ingresa tu correo y contraseña de administrador.';
        adminLoginError.classList.remove('hidden');
        return;
      }

      if (!firebaseReady || !auth) {
        adminLoginError.textContent = getFriendlyFirebaseError(null);
        adminLoginError.classList.remove('hidden');
        return;
      }

      adminLoginError.classList.add('hidden');
      adminLoginSubmitBtn.disabled = true;
      adminLoginSubmitBtn.textContent = 'Verificando...';

      try {
        await auth.signInWithEmailAndPassword(email, password);
        adminLoginModal.classList.add('hidden');
        showPortalToast('Sesión iniciada en el Panel Administrativo');
      } catch (err) {
        console.error('Error de autenticación:', err);
        adminLoginError.textContent = getFriendlyFirebaseError(err) || 'Correo o contraseña incorrectos. Verifica tus credenciales en Firebase.';
        adminLoginError.classList.remove('hidden');
      } finally {
        adminLoginSubmitBtn.disabled = false;
        adminLoginSubmitBtn.textContent = 'Iniciar sesión';
      }
    });
  }

  const adminLogoutBtn = document.getElementById('adminLogoutBtn');
  if (adminLogoutBtn) {
    adminLogoutBtn.addEventListener('click', async function () {
      try {
        if (auth) await auth.signOut();
        showPortalToast('Sesión administrativa cerrada');
      } catch (err) {
        showPortalToast('Error al cerrar sesión');
      }
    });
  }

  function renderAdminPanel() {
    let activeCount = 0;
    let sumTotal = 0;
    let sumPaid = 0;
    let sumPending = 0;

    portalProjects.forEach(function (p) {
      if (p.status !== 'Completado') activeCount++;
      const fin = calcFinancials(p);
      sumTotal += fin.total;
      sumPaid += fin.paid;
      sumPending += fin.pending;
    });

    document.getElementById('kpiActiveCount').textContent = activeCount;
    document.getElementById('kpiTotalContracted').textContent = formatMXN(sumTotal);
    document.getElementById('kpiTotalPaid').textContent = formatMXN(sumPaid);
    document.getElementById('kpiTotalPending').textContent = formatMXN(sumPending);

    const listEl = document.getElementById('adminProjectsList');
    if (!portalProjects.length) {
      listEl.innerHTML = '<p class="text-sm text-tinta py-6 text-center">No hay proyectos registrados todavía. Crea el primero con "Nuevo Proyecto".</p>';
      return;
    }

    listEl.innerHTML = portalProjects.map(function (p) {
      const fin = calcFinancials(p);
      const pct = Math.min(100, Math.max(0, Number(p.progress) || 0));
      return (
        '<div class="rounded-2xl p-5 bg-white/90 border border-carbon/10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">' +
          '<div class="flex-1 min-w-0">' +
            '<div class="flex flex-wrap items-center gap-2 mb-1.5">' +
              '<span class="px-2.5 py-0.5 rounded-full bg-carbon text-dorado font-display font-bold text-[11px] tracking-wider">' + escapeHTML(p.code) + '</span>' +
              '<span class="px-2.5 py-0.5 rounded-full text-[11px] font-bold ' + getStatusBadgeClass(p.status) + '">' + escapeHTML(p.status) + '</span>' +
              '<span class="text-xs font-semibold text-tinta">' + escapeHTML(p.clientName) + '</span>' +
            '</div>' +
            '<h4 class="font-display font-extrabold text-lg text-carbon truncate">' + escapeHTML(p.projectName) + '</h4>' +
            '<div class="mt-2.5 flex flex-wrap items-center gap-4 text-xs">' +
              '<div class="flex items-center gap-2 min-w-[160px]">' +
                '<div class="w-28 h-2 rounded-full bg-crema overflow-hidden border border-carbon/10">' +
                  '<div class="h-full rounded-full bg-gradient-to-r from-mango via-chile to-morado" style="width:' + pct + '%"></div>' +
                '</div>' +
                '<span class="font-bold text-carbon">' + pct + '%</span>' +
              '</div>' +
              '<span class="text-tinta">Pagado: <strong class="text-carbon">' + formatMXN(fin.paid) + '</strong> / ' + formatMXN(fin.total) + '</span>' +
              '<span class="font-bold ' + (fin.pending > 0 ? 'text-chile' : 'text-hoja') + '">Por cobrar: ' + formatMXN(fin.pending) + '</span>' +
            '</div>' +
          '</div>' +
          '<div class="flex flex-wrap items-center gap-2 shrink-0">' +
            '<button type="button" data-copy-project="' + p.id + '" class="px-3.5 py-2 rounded-xl bg-mango-soft hover:bg-mango/25 text-carbon font-bold text-xs transition-colors">Copiar para WhatsApp</button>' +
            '<button type="button" data-manage-project="' + p.id + '" class="btn-morado px-4 py-2 rounded-xl font-display font-bold text-xs">Gestionar</button>' +
            '<button type="button" data-delete-project="' + p.id + '" class="px-3.5 py-2 rounded-xl bg-chile-soft hover:bg-chile text-chile hover:text-white font-bold text-xs transition-colors">Eliminar</button>' +
          '</div>' +
        '</div>'
      );
    }).join('');
  }

  // Nuevo Proyecto Modal
  const newProjectModal = document.getElementById('newProjectModal');
  const newProjectForm = document.getElementById('newProjectForm');
  const npError = document.getElementById('npError');

  document.getElementById('openNewProjectModalBtn').addEventListener('click', function () {
    newProjectForm.reset();
    document.getElementById('npCode').value = generateRandomCode();
    npError.classList.add('hidden');
    newProjectModal.classList.remove('hidden');
  });

  document.getElementById('closeNewProjectBtn').addEventListener('click', function () { newProjectModal.classList.add('hidden'); });
  document.getElementById('cancelNewProjectBtn').addEventListener('click', function () { newProjectModal.classList.add('hidden'); });

  newProjectForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    const clientName = document.getElementById('npClientName').value.trim();
    const code = document.getElementById('npCode').value.trim().toUpperCase();
    const projectName = document.getElementById('npProjectName').value.trim();
    const category = document.getElementById('npService').value;
    const totalAmount = Number(document.getElementById('npTotal').value);
    const status = document.getElementById('npStatus').value;
    const estDate = document.getElementById('npEstDate').value;
    const nextPaymentNote = document.getElementById('npNote').value.trim();

    if (!clientName || !code || !projectName || isNaN(totalAmount)) {
      npError.textContent = 'Completa todos los campos obligatorios.';
      npError.classList.remove('hidden');
      return;
    }

    const newProj = {
      id: code,
      code: code,
      clientName: clientName,
      projectName: projectName,
      category: category,
      status: status,
      progress: status === 'Completado' ? 100 : 10,
      totalAmount: totalAmount,
      estDate: estDate,
      nextPaymentNote: nextPaymentNote || 'Anticipo inicial acordado',
      milestones: [
        { title: 'Descubrimiento y planeación', status: 'En curso' },
        { title: 'Diseño UI/UX', status: 'Pendiente' },
        { title: 'Desarrollo e integración', status: 'Pendiente' },
        { title: 'Revisión y entrega final', status: 'Pendiente' }
      ],
      payments: []
    };

    await saveProjectRecord(newProj);
    newProjectModal.classList.add('hidden');
    showPortalToast('Proyecto ' + code + ' creado con éxito');
  });

  // Gestionar Proyecto Individual Modal
  const manageProjectModal = document.getElementById('manageProjectModal');
  const mpProgressSlider = document.getElementById('mpProgressSlider');
  const mpProgressValue = document.getElementById('mpProgressValue');

  mpProgressSlider.addEventListener('input', function () {
    mpProgressValue.textContent = mpProgressSlider.value + '%';
  });

  function openManageModal(projectId) {
    const project = portalProjects.find(function (p) { return p.id === projectId; });
    if (!project) return;
    managingProjectId = projectId;

    document.getElementById('mpCodeBadge').textContent = project.code;
    document.getElementById('manageProjectTitle').textContent = project.projectName;
    document.getElementById('mpClientSubtitle').textContent = 'Cliente: ' + project.clientName + ' · ' + project.category;

    mpProgressSlider.value = project.progress || 0;
    mpProgressValue.textContent = (project.progress || 0) + '%';
    document.getElementById('mpStatusSelect').value = project.status || 'En Diseño';
    document.getElementById('mpNextNoteInput').value = project.nextPaymentNote || '';
    document.getElementById('mpEstDateInput').value = project.estDate || '';
    document.getElementById('payDateInput').value = new Date().toISOString().slice(0, 10);

    renderManageSubLists(project);
    manageProjectModal.classList.remove('hidden');
  }

  function renderManageSubLists(project) {
    const fin = calcFinancials(project);
    document.getElementById('mpTotalLabel').textContent = formatMXN(fin.total);
    document.getElementById('mpPaidLabel').textContent = formatMXN(fin.paid);
    document.getElementById('mpPendingLabel').textContent = formatMXN(fin.pending);

    const mList = document.getElementById('mpMilestonesList');
    mList.innerHTML = (project.milestones || []).map(function (m, idx) {
      const cls = m.status === 'Completado' ? 'bg-hoja/15 text-hoja' : (m.status === 'En curso' ? 'bg-mango-soft text-carbon' : 'bg-crema text-tinta');
      return (
        '<div class="flex items-center justify-between gap-2 bg-white/90 rounded-xl px-3.5 py-2.5 border border-carbon/8">' +
          '<span class="text-sm font-medium text-carbon">' + escapeHTML(m.title) + '</span>' +
          '<div class="flex items-center gap-2 shrink-0">' +
            '<button type="button" data-cycle-milestone="' + idx + '" class="px-2.5 py-1 rounded-full text-[11px] font-bold ' + cls + '">' + escapeHTML(m.status) + '</button>' +
            '<button type="button" data-remove-milestone="' + idx + '" class="text-xs font-bold text-chile hover:underline">Quitar</button>' +
          '</div>' +
        '</div>'
      );
    }).join('');

    const pList = document.getElementById('mpPaymentsList');
    const payments = project.payments || [];
    pList.innerHTML = payments.length
      ? payments.map(function (pay, idx) {
          return (
            '<div class="flex flex-wrap items-center justify-between gap-2 bg-white/90 rounded-xl px-3.5 py-2.5 border border-carbon/8 text-sm">' +
              '<div><span class="font-bold text-carbon">' + escapeHTML(pay.concept) + '</span><span class="text-xs text-tinta ml-2">' + escapeHTML(pay.date) + '</span></div>' +
              '<div class="flex items-center gap-3">' +
                '<span class="font-display font-bold text-hoja">' + formatMXN(pay.amount) + '</span>' +
                '<button type="button" data-remove-payment="' + idx + '" class="text-xs font-bold text-chile hover:underline">Eliminar</button>' +
              '</div>' +
            '</div>'
          );
        }).join('')
      : '<p class="text-xs text-tinta">Aún no hay abonos registrados.</p>';
  }

  document.getElementById('closeManageModalBtn').addEventListener('click', function () {
    manageProjectModal.classList.add('hidden');
    managingProjectId = null;
  });

  document.getElementById('saveProjectMetaBtn').addEventListener('click', async function () {
    const project = portalProjects.find(function (p) { return p.id === managingProjectId; });
    if (!project) return;
    const updated = Object.assign({}, project, {
      progress: Number(mpProgressSlider.value),
      status: document.getElementById('mpStatusSelect').value,
      nextPaymentNote: document.getElementById('mpNextNoteInput').value.trim(),
      estDate: document.getElementById('mpEstDateInput').value
    });
    await saveProjectRecord(updated);
    showPortalToast('Avance y estado actualizados');
  });

  document.getElementById('addMilestoneForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    const input = document.getElementById('newMilestoneInput');
    const title = input.value.trim();
    const project = portalProjects.find(function (p) { return p.id === managingProjectId; });
    if (!title || !project) return;
    const updated = Object.assign({}, project, {
      milestones: (project.milestones || []).concat([{ title: title, status: 'Pendiente' }])
    });
    input.value = '';
    await saveProjectRecord(updated);
    renderManageSubLists(updated);
  });

  document.getElementById('addPaymentForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    const concept = document.getElementById('payConceptInput').value.trim();
    const amount = Number(document.getElementById('payAmountInput').value);
    const date = document.getElementById('payDateInput').value;
    const project = portalProjects.find(function (p) { return p.id === managingProjectId; });
    if (!concept || !amount || !project) return;

    const updated = Object.assign({}, project, {
      payments: (project.payments || []).concat([
        { id: 'pay-' + Date.now(), concept: concept, amount: amount, date: date, status: 'Pagado' }
      ])
    });
    document.getElementById('payConceptInput').value = '';
    document.getElementById('payAmountInput').value = '';
    await saveProjectRecord(updated);
    renderManageSubLists(updated);
    showPortalToast('Abono registrado y saldo recalculado');
  });

  // Delegación de eventos en Admin y Modal de Gestión
  const deleteConfirmModal = document.getElementById('deleteConfirmModal');

  document.addEventListener('click', async function (e) {
    const copyBtn = e.target.closest('[data-copy-project]');
    if (copyBtn) {
      const p = portalProjects.find(function (x) { return x.id === copyBtn.dataset.copyProject; });
      if (p) {
        const msg = 'Hola ' + p.clientName + ', ya puedes consultar el avance y pagos de tu proyecto "' + p.projectName + '" en nuestro portal con tu código: ' + p.code;
        copyTextSafe(msg);
      }
      return;
    }

    const manageBtn = e.target.closest('[data-manage-project]');
    if (manageBtn) {
      openManageModal(manageBtn.dataset.manageProject);
      return;
    }

    const delBtn = e.target.closest('[data-delete-project]');
    if (delBtn) {
      const p = portalProjects.find(function (x) { return x.id === delBtn.dataset.deleteProject; });
      if (p) {
        pendingDeleteId = p.id;
        document.getElementById('deleteConfirmText').textContent = 'Se eliminará "' + p.projectName + '" (' + p.code + ') de forma permanente.';
        deleteConfirmModal.classList.remove('hidden');
      }
      return;
    }

    const cycleBtn = e.target.closest('[data-cycle-milestone]');
    if (cycleBtn && managingProjectId) {
      const idx = Number(cycleBtn.dataset.cycleMilestone);
      const project = portalProjects.find(function (p) { return p.id === managingProjectId; });
      if (project && project.milestones[idx]) {
        const order = ['Pendiente', 'En curso', 'Completado'];
        const next = order[(order.indexOf(project.milestones[idx].status) + 1) % order.length];
        const milestones = project.milestones.map(function (m, i) {
          return i === idx ? { title: m.title, status: next } : m;
        });
        const updated = Object.assign({}, project, { milestones: milestones });
        await saveProjectRecord(updated);
        renderManageSubLists(updated);
      }
      return;
    }

    const remMilestoneBtn = e.target.closest('[data-remove-milestone]');
    if (remMilestoneBtn && managingProjectId) {
      const idx = Number(remMilestoneBtn.dataset.removeMilestone);
      const project = portalProjects.find(function (p) { return p.id === managingProjectId; });
      if (project) {
        const updated = Object.assign({}, project, {
          milestones: project.milestones.filter(function (_, i) { return i !== idx; })
        });
        await saveProjectRecord(updated);
        renderManageSubLists(updated);
      }
      return;
    }

    const remPayBtn = e.target.closest('[data-remove-payment]');
    if (remPayBtn && managingProjectId) {
      const idx = Number(remPayBtn.dataset.removePayment);
      const project = portalProjects.find(function (p) { return p.id === managingProjectId; });
      if (project) {
        const updated = Object.assign({}, project, {
          payments: project.payments.filter(function (_, i) { return i !== idx; })
        });
        await saveProjectRecord(updated);
        renderManageSubLists(updated);
        showPortalToast('Registro de pago eliminado');
      }
    }
  });

  document.getElementById('cancelDeleteProjectBtn').addEventListener('click', function () {
    deleteConfirmModal.classList.add('hidden');
    pendingDeleteId = null;
  });

  document.getElementById('confirmDeleteProjectBtn').addEventListener('click', async function () {
    if (pendingDeleteId) {
      await deleteProjectRecord(pendingDeleteId);
      showPortalToast('Proyecto eliminado');
      pendingDeleteId = null;
    }
    deleteConfirmModal.classList.add('hidden');
  });
})();
