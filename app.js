(() => {
  'use strict';

  const STORAGE_KEY = 'mon_suivi_fixe_pwa_v1';

  // État global de l'application
  let state = {
    bankBalance: '',
    transactions: []
  };

  let currentFilter = 'all';
  let selectedType = 'debit';

  // Éléments DOM
  const el = {
    remainingDebit: document.getElementById('remainingDebit'),
    remainingCredit: document.getElementById('remainingCredit'),
    netRemaining: document.getElementById('netRemaining'),
    bankBalanceInput: document.getElementById('bankBalanceInput'),
    statusBanner: document.getElementById('statusBanner'),
    txList: document.getElementById('txList'),
    countAll: document.getElementById('countAll'),
    countPending: document.getElementById('countPending'),
    countChecked: document.getElementById('countChecked'),
    filterTabs: document.querySelectorAll('.filter-tab'),
    resetMonthBtn: document.getElementById('resetMonthBtn'),
    // Modale Ajout/Édition
    txModal: document.getElementById('txModal'),
    txModalTitle: document.getElementById('txModalTitle'),
    openAddModalBtn: document.getElementById('openAddModalBtn'),
    closeTxModalBtn: document.getElementById('closeTxModalBtn'),
    txForm: document.getElementById('txForm'),
    txId: document.getElementById('txId'),
    btnTypeDebit: document.getElementById('btnTypeDebit'),
    btnTypeCredit: document.getElementById('btnTypeCredit'),
    txLabel: document.getElementById('txLabel'),
    txAmount: document.getElementById('txAmount'),
    txDay: document.getElementById('txDay'),
    // Modale Import/Export
    dataModal: document.getElementById('dataModal'),
    openDataModalBtn: document.getElementById('openDataModalBtn'),
    closeDataModalBtn: document.getElementById('closeDataModalBtn'),
    exportJsonBtn: document.getElementById('exportJsonBtn'),
    importJsonTriggerBtn: document.getElementById('importJsonTriggerBtn'),
    importJsonInput: document.getElementById('importJsonInput'),
    exportCsvBtn: document.getElementById('exportCsvBtn'),
    loadSampleBtn: document.getElementById('loadSampleBtn'),
    toast: document.getElementById('toast')
  };

  // Utilitaires
  function parseAmount(raw) {
    if (typeof raw === 'number') return isFinite(raw) ? raw : NaN;
    if (!raw) return NaN;
    const cleaned = String(raw).replace(/\s+/g, '').replace(',', '.');
    const val = parseFloat(cleaned);
    return isFinite(val) ? val : NaN;
  }

  function formatEuro(amount) {
    return new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency: 'EUR'
    }).format(amount || 0);
  }

  function formatSignedEuro(amount) {
    const val = Math.round((amount || 0) * 100) / 100;
    if (val > 0) return `+${formatEuro(val)}`;
    if (val < 0) return `−${formatEuro(Math.abs(val))}`;
    return formatEuro(0);
  }

  function showToast(message) {
    el.toast.textContent = message;
    el.toast.style.display = 'block';
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => {
      el.toast.style.display = 'none';
    }, 2600);
  }

  // Persistance locale
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.transactions)) {
          state.bankBalance = parsed.bankBalance ?? '';
          state.transactions = parsed.transactions;
        }
      }
    } catch (err) {
      console.error('Erreur lecture localStorage:', err);
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.error('Erreur écriture localStorage:', err);
    }
  }

  // Calculs et mise à jour de l'en-tête
  function updateSummary() {
    let remDebit = 0;
    let remCredit = 0;

    for (const tx of state.transactions) {
      if (!tx.checked) {
        if (tx.type === 'debit') {
          remDebit += Number(tx.amount) || 0;
        } else {
          remCredit += Number(tx.amount) || 0;
        }
      }
    }

    // Solde net des opérations à pointer (Crédits à venir − Débits à venir)
    const netPending = Math.round((remCredit - remDebit) * 100) / 100;

    el.remainingDebit.textContent = formatEuro(remDebit);
    el.remainingCredit.textContent = formatEuro(remCredit);
    el.netRemaining.textContent = formatSignedEuro(netPending);

    if (netPending > 0) {
      el.netRemaining.className = 'stat-value credit';
    } else if (netPending < 0) {
      el.netRemaining.className = 'stat-value debit';
    } else {
      el.netRemaining.className = 'stat-value neutral';
    }

    const bankVal = parseAmount(state.bankBalance);

    if (isNaN(bankVal)) {
      el.statusBanner.className = 'status-banner neutral';
      el.statusBanner.textContent =
        'Saisissez votre solde bancaire pour comparer avec le solde à pointer.';
      return;
    }

    // Solde final après passage de tous les débits et crédits restants
    const finalProjected = Math.round((bankVal + netPending) * 100) / 100;

    if (finalProjected >= 0) {
      el.statusBanner.className = 'status-banner ok';
      let msg = `Solde suffisant : il restera ${formatEuro(finalProjected)} après passage des opérations à pointer.`;
      if (bankVal < remDebit && remCredit > 0) {
        msg += ` (Veillez à ce que les crédits passent avant les ${formatEuro(remDebit)} de débits).`;
      }
      el.statusBanner.textContent = msg;
    } else {
      el.statusBanner.className = 'status-banner warn';
      el.statusBanner.textContent =
        `Solde insuffisant : il manque ${formatEuro(Math.abs(finalProjected))} pour couvrir le solde à pointer.`;
    }
  }

  // Rendu de la liste
  function render() {
    updateSummary();

    const total = state.transactions.length;
    const checkedCount = state.transactions.filter((t) => t.checked).length;
    const pendingCount = total - checkedCount;

    el.countAll.textContent = total;
    el.countPending.textContent = pendingCount;
    el.countChecked.textContent = checkedCount;

    // Tri par jour du mois puis par ordre de création
    const sorted = [...state.transactions].sort((a, b) => {
      const dayA = a.day ? Number(a.day) : 99;
      const dayB = b.day ? Number(b.day) : 99;
      if (dayA !== dayB) return dayA - dayB;
      return (a.createdAt || 0) - (b.createdAt || 0);
    });

    const filtered = sorted.filter((tx) => {
      if (currentFilter === 'pending') return !tx.checked;
      if (currentFilter === 'checked') return tx.checked;
      return true;
    });

    el.txList.innerHTML = '';

    if (filtered.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent =
        total === 0
          ? 'Aucune opération enregistrée. Appuyez sur « + Ajouter une opération fixe » pour commencer.'
          : 'Aucune opération dans cet onglet.';
      el.txList.appendChild(empty);
      return;
    }

    for (const tx of filtered) {
      const row = document.createElement('div');
      row.className = 'tx-item' + (tx.checked ? ' checked' : '');

      // Bouton case à cocher (pointage)
      const checkBtn = document.createElement('button');
      checkBtn.type = 'button';
      checkBtn.className = 'check-zone';
      checkBtn.setAttribute('aria-label', tx.checked ? 'Dépointer' : 'Pointer');
      checkBtn.innerHTML = `<span class="check-circle">${tx.checked ? '&#10003;' : ''}</span>`;
      checkBtn.addEventListener('click', () => toggleCheck(tx.id));

      // Infos (clic = éditer)
      const infoDiv = document.createElement('div');
      infoDiv.className = 'tx-info';
      infoDiv.addEventListener('click', () => openEditModal(tx));

      const titleDiv = document.createElement('div');
      titleDiv.className = 'tx-title';
      titleDiv.textContent = tx.label;

      const metaDiv = document.createElement('div');
      metaDiv.className = 'tx-meta';
      const badge = document.createElement('span');
      badge.className = 'badge ' + tx.type;
      badge.textContent = tx.type === 'debit' ? 'Débit' : 'Crédit';
      metaDiv.appendChild(badge);

      if (tx.day) {
        const daySpan = document.createElement('span');
        daySpan.textContent = `Le ${tx.day} du mois`;
        metaDiv.appendChild(daySpan);
      }

      if (tx.checked) {
        const statusSpan = document.createElement('span');
        statusSpan.textContent = '• Pointé';
        metaDiv.appendChild(statusSpan);
      }

      infoDiv.appendChild(titleDiv);
      infoDiv.appendChild(metaDiv);

      // Montant + Suppression
      const rightDiv = document.createElement('div');
      rightDiv.className = 'tx-right';

      const amountSpan = document.createElement('span');
      amountSpan.className = 'tx-amount ' + tx.type;
      const sign = tx.type === 'debit' ? '−' : '+';
      amountSpan.textContent = `${sign}${formatEuro(tx.amount)}`;

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'tx-del';
      delBtn.setAttribute('aria-label', 'Supprimer');
      delBtn.innerHTML = '&times;';
      delBtn.addEventListener('click', () => deleteTx(tx.id));

      rightDiv.appendChild(amountSpan);
      rightDiv.appendChild(delBtn);

      row.appendChild(checkBtn);
      row.appendChild(infoDiv);
      row.appendChild(rightDiv);

      el.txList.appendChild(row);
    }
  }

  // Actions métier
  function toggleCheck(id) {
    const item = state.transactions.find((t) => t.id === id);
    if (!item) return;
    item.checked = !item.checked;
    saveState();
    render();
  }

  function deleteTx(id) {
    const item = state.transactions.find((t) => t.id === id);
    if (!item) return;
    if (!confirm(`Supprimer « ${item.label} » ?`)) return;
    state.transactions = state.transactions.filter((t) => t.id !== id);
    saveState();
    render();
    showToast('Opération supprimée');
  }

  function setTransactionType(type) {
    selectedType = type;
    if (type === 'debit') {
      el.btnTypeDebit.className = 'type-btn active-debit';
      el.btnTypeCredit.className = 'type-btn';
    } else {
      el.btnTypeDebit.className = 'type-btn';
      el.btnTypeCredit.className = 'type-btn active-credit';
    }
  }

  function openAddModal() {
    el.txModalTitle.textContent = 'Nouvelle opération fixe';
    el.txId.value = '';
    el.txLabel.value = '';
    el.txAmount.value = '';
    el.txDay.value = '';
    setTransactionType('debit');
    el.txModal.classList.add('open');
    setTimeout(() => el.txLabel.focus(), 80);
  }

  function openEditModal(tx) {
    el.txModalTitle.textContent = 'Modifier l’opération';
    el.txId.value = tx.id;
    el.txLabel.value = tx.label;
    el.txAmount.value = String(tx.amount).replace('.', ',');
    el.txDay.value = tx.day || '';
    setTransactionType(tx.type);
    el.txModal.classList.add('open');
  }

  function closeTxModal() {
    el.txModal.classList.remove('open');
  }

  // Import / Export JSON et CSV
  function exportJson() {
    const payload = {
      app: 'Mon Suivi Fixe',
      version: 2,
      exportedAt: new Date().toISOString(),
      bankBalance: state.bankBalance,
      transactions: state.transactions
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json'
    });
    const dateStr = new Date().toISOString().slice(0, 10);
    triggerDownload(blob, `suivi-fixe-sauvegarde-${dateStr}.json`);
    showToast('Sauvegarde JSON téléchargée');
  }

  function importJsonFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const parsed = JSON.parse(e.target.result);
        if (!parsed || !Array.isArray(parsed.transactions)) {
          alert('Fichier JSON invalide : aucune opération trouvée.');
          return;
        }
        const sanitized = parsed.transactions
          .filter((t) => t && typeof t.label === 'string' && !isNaN(Number(t.amount)))
          .map((t) => ({
            id: t.id || crypto.randomUUID?.() || String(Date.now() + Math.random()),
            type: t.type === 'credit' ? 'credit' : 'debit',
            label: t.label.trim(),
            amount: Math.abs(Number(t.amount)),
            day: t.day ? Number(t.day) : null,
            checked: Boolean(t.checked),
            createdAt: t.createdAt || Date.now()
          }));

        state.transactions = sanitized;
        if (parsed.bankBalance !== undefined) {
          state.bankBalance = String(parsed.bankBalance);
          el.bankBalanceInput.value = state.bankBalance;
        }
        saveState();
        render();
        el.dataModal.classList.remove('open');
        showToast(`${sanitized.length} opération(s) importée(s)`);
      } catch (err) {
        alert('Impossible de lire ce fichier JSON.');
      }
    };
    reader.readAsText(file);
  }

  function exportCsv() {
    const headers = ['Jour', 'Type', 'Libellé', 'Montant (€)', 'Statut'];
    const rows = state.transactions.map((t) => [
      t.day || '',
      t.type === 'debit' ? 'Débit' : 'Crédit',
      `"${String(t.label).replace(/"/g, '""')}"`,
      String(t.amount).replace('.', ','),
      t.checked ? 'Pointé' : 'À pointer'
    ]);
    const csvContent =
      '\uFEFF' + [headers.join(';'), ...rows.map((r) => r.join(';'))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const dateStr = new Date().toISOString().slice(0, 10);
    triggerDownload(blob, `suivi-fixe-${dateStr}.csv`);
    showToast('Tableau CSV exporté');
  }

  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function loadSampleData() {
    if (
      state.transactions.length > 0 &&
      !confirm('Ajouter des opérations d’exemple à votre liste actuelle ?')
    ) {
      return;
    }
    const samples = [
      { type: 'credit', label: 'Salaire', amount: 2250, day: 1, checked: true },
      { type: 'debit', label: 'Loyer', amount: 820, day: 5, checked: true },
      { type: 'debit', label: 'Électricité / Gaz', amount: 95, day: 10, checked: false },
      { type: 'debit', label: 'Box Internet & Mobile', amount: 44.99, day: 14, checked: false },
      { type: 'debit', label: 'Assurance Auto & Habitation', amount: 68, day: 18, checked: false }
    ];
    for (const s of samples) {
      state.transactions.push({
        id: String(Date.now() + Math.random()),
        ...s,
        createdAt: Date.now()
      });
    }
    if (!state.bankBalance) {
      state.bankBalance = '1150,00';
      el.bankBalanceInput.value = state.bankBalance;
    }
    saveState();
    render();
    el.dataModal.classList.remove('open');
    showToast('Exemples ajoutés');
  }

  // Événements
  el.bankBalanceInput.addEventListener('input', (e) => {
    state.bankBalance = e.target.value;
    saveState();
    updateSummary();
  });

  el.filterTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      el.filterTabs.forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
      currentFilter = tab.dataset.filter;
      render();
    });
  });

  el.resetMonthBtn.addEventListener('click', () => {
    if (state.transactions.length === 0) return;
    if (!confirm('Démarrer un nouveau mois et dépointer toutes les opérations ?')) return;
    state.transactions.forEach((t) => {
      t.checked = false;
    });
    saveState();
    render();
    showToast('Nouveau mois prêt : tout est dépointé');
  });

  el.openAddModalBtn.addEventListener('click', openAddModal);
  el.closeTxModalBtn.addEventListener('click', closeTxModal);
  el.txModal.addEventListener('click', (e) => {
    if (e.target === el.txModal) closeTxModal();
  });

  el.btnTypeDebit.addEventListener('click', () => setTransactionType('debit'));
  el.btnTypeCredit.addEventListener('click', () => setTransactionType('credit'));

  el.txForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const label = el.txLabel.value.trim();
    const amount = parseAmount(el.txAmount.value);
    const dayRaw = parseInt(el.txDay.value, 10);
    const day = dayRaw >= 1 && dayRaw <= 31 ? dayRaw : null;

    if (!label || isNaN(amount) || amount <= 0) {
      alert('Veuillez saisir un libellé et un montant valide.');
      return;
    }

    const existingId = el.txId.value;
    if (existingId) {
      const item = state.transactions.find((t) => t.id === existingId);
      if (item) {
        item.type = selectedType;
        item.label = label;
        item.amount = Math.round(amount * 100) / 100;
        item.day = day;
      }
      showToast('Opération modifiée');
    } else {
      state.transactions.push({
        id: String(Date.now() + Math.random()),
        type: selectedType,
        label,
        amount: Math.round(amount * 100) / 100,
        day,
        checked: false,
        createdAt: Date.now()
      });
      showToast('Opération ajoutée');
    }

    saveState();
    render();
    closeTxModal();
  });

  // Événements Modale Données
  el.openDataModalBtn.addEventListener('click', () => {
    el.dataModal.classList.add('open');
  });
  el.closeDataModalBtn.addEventListener('click', () => {
    el.dataModal.classList.remove('open');
  });
  el.dataModal.addEventListener('click', (e) => {
    if (e.target === el.dataModal) el.dataModal.classList.remove('open');
  });

  el.exportJsonBtn.addEventListener('click', exportJson);
  el.importJsonTriggerBtn.addEventListener('click', () => {
    el.importJsonInput.value = '';
    el.importJsonInput.click();
  });
  el.importJsonInput.addEventListener('change', (e) => {
    importJsonFile(e.target.files[0]);
  });
  el.exportCsvBtn.addEventListener('click', exportCsv);
  el.loadSampleBtn.addEventListener('click', loadSampleData);

  // Enregistrement du Service Worker (PWA hors ligne)
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch((err) => {
        console.warn('Service Worker non enregistré:', err);
      });
    });
  }

  // Initialisation
  loadState();
  el.bankBalanceInput.value = state.bankBalance;
  render();
})();
