(() => {
  'use strict';
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const store = window.NocturneStore;
  const toast = $('#toast');
  let toastTimer;
  let coverData = '';
  const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[char]);
  const data = () => store.read();
  const unique = values => [...new Map(values.map(v => String(v || '').trim()).filter(Boolean).map(v => [v.toLocaleLowerCase('pt-BR'), v])).values()];

  function toastMessage(message, kind = 'info') {
    toast.textContent = message;
    toast.dataset.kind = kind;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 3200);
  }
  function save(next) {
    try { store.write(next); return true; }
    catch (error) { console.error(error); toastMessage(error.message || 'Não foi possível salvar. Exporte um backup e tente novamente.', 'error'); return false; }
  }
  function setPreview(src) {
    const preview = $('#coverPreview'), remove = $('#removeCoverButton');
    if (src) { preview.innerHTML = `<img src="${escapeHTML(src)}" alt="Prévia da capa">`; remove.hidden = false; }
    else { preview.innerHTML = '<i class="fa-regular fa-image"></i><span>Prévia da capa</span>'; remove.hidden = true; }
    updateWorkPreview();
  }
  function previewText(id, value, fallback = 'Não informado') {
    const node = $('#' + id);
    if (node) node.textContent = value || fallback;
  }
  function updateWorkPreview() {
    const title = $('#workTitle')?.value.trim() || '';
    const alt = $('#workAltTitle')?.value.trim() || '';
    const type = $('#workType')?.value || '';
    const status = $('#workStatus')?.value || 'ongoing';
    const classification = $('#workClassification')?.value.trim() || '';
    const author = $('#workAuthor')?.value.trim() || '';
    const artist = $('#workArtist')?.value.trim() || '';
    const year = $('#workYear')?.value.trim() || '';
    const scan = $('#workScan')?.value || '';
    const release = $('#workReleaseInfo')?.value.trim() || '';
    const latest = $('#workLatest')?.value.trim() || '';
    const synopsis = $('#workSynopsis')?.value.trim() || '';
    previewText('livePreviewTitle', title, 'Título da obra');
    previewText('livePreviewAlt', alt, 'O título alternativo aparecerá aqui.');
    previewText('livePreviewType', type, 'Tipo não informado');
    previewText('livePreviewStatus', status === 'completed' ? 'Concluída' : status === 'hiatus' ? 'Hiatus' : 'Em andamento');
    previewText('livePreviewClassification', classification, 'Classificação não informada');
    previewText('livePreviewAuthor', author);
    previewText('livePreviewArtist', artist);
    previewText('livePreviewYear', year);
    previewText('livePreviewScan', scan, 'Não informada');
    previewText('livePreviewRelease', release);
    previewText('livePreviewChapter', latest ? `Capítulo ${latest}` : '', 'Não informado');
    previewText('livePreviewSynopsis', synopsis, 'A sinopse que você escrever será exibida nesta área.');
    const cover = $('#livePreviewCover');
    if (cover) {
      if (coverData) cover.innerHTML = `<img src="${escapeHTML(coverData)}" alt="Prévia da capa de ${escapeHTML(title || 'obra')}">`;
      else cover.innerHTML = '<i class="fa-regular fa-image"></i><span>Sem capa</span>';
    }
    const selectedGenres = $$('.genre-check input:checked').map(input => input.value);
    const genreHost = $('#livePreviewGenres');
    if (genreHost) genreHost.innerHTML = selectedGenres.length
      ? selectedGenres.map(genre => `<span class="preview-genre-chip">${escapeHTML(genre)}</span>`).join('')
      : '<span class="preview-muted">Nenhum gênero selecionado</span>';
  }

  function renderGenreCheckboxes(selected = []) {
    const genres = data().genres;
    $('#genreCheckboxes').innerHTML = genres.length
      ? genres.map(genre => `<label class="genre-check"><input type="checkbox" value="${escapeHTML(genre)}" ${selected.includes(genre) ? 'checked' : ''}><span>${escapeHTML(genre)}</span></label>`).join('')
      : '<span class="field-hint">Nenhum gênero cadastrado. Adicione-os na aba Gêneros.</span>';
    $$('.genre-check input').forEach(input => input.addEventListener('change', updateWorkPreview));
    updateWorkPreview();
  }
  function renderScanSelect(selected = '') {
    const select = $('#workScan');
    if (!select) return;
    const scans = data().scans;
    select.innerHTML = '<option value="">Sem scan selecionada</option>' + scans.map(scan => `<option value="${escapeHTML(scan)}">${escapeHTML(scan)}</option>`).join('');
    if (selected && !scans.includes(selected)) select.insertAdjacentHTML('beforeend', `<option value="${escapeHTML(selected)}">${escapeHTML(selected)} (legada)</option>`);
    select.value = selected || '';
  }
  function resetWorkForm() {
    $('#workForm').reset();
    $('#workId').value = '';
    $('#workCover').value = '';
    coverData = '';
    $('#workFormTitle').textContent = 'Cadastrar uma obra';
    $('#saveWorkButton').innerHTML = '<i class="fa-solid fa-check"></i> Cadastrar obra';
    $('#updateTodayWrap').hidden = true;
    setPreview('');
    renderGenreCheckboxes();
    renderScanSelect();
    $('#workFormPanel').classList.remove('form-visible');
    updateWorkPreview();
  }
  function showWorkForm() {
    $('#workFormPanel').classList.add('form-visible');
    $('#workFormPanel').scrollIntoView({ behavior: 'smooth', block: 'start' });
    $('#workTitle').focus({ preventScroll: true });
  }
  function renderStats() {
    const state = data();
    $('#statWorks').textContent = state.works.length;
    $('#statOngoing').textContent = state.works.filter(w => w.status === 'ongoing').length;
    $('#statCompleted').textContent = state.works.filter(w => w.status === 'completed').length;
    $('#statGenres').textContent = state.genres.length;
    $('#statScans').textContent = state.scans.length;
    const usage = store.storageUsage();
    const storageDetail = $('#storageUsage');
    if (storageDetail) storageDetail.textContent = `Uso local aproximado: ${usage.kilobytes.toLocaleString('pt-BR')} KB`;
  }
  function renderWorkList() {
    const state = data();
    const term = $('#adminSearch').value.trim().toLocaleLowerCase('pt-BR');
    const status = $('#adminStatusFilter')?.value || 'all';
    const scan = $('#adminScanFilter')?.value || 'all';
    const list = state.works.filter(work => {
      const searchable = [work.title, work.altTitle, work.author, work.artist, work.scan, work.type, work.synopsis, ...(work.genres || [])].join(' ').toLocaleLowerCase('pt-BR');
      return (!term || searchable.includes(term)) && (status === 'all' || work.status === status) && (scan === 'all' || (work.scan || '') === scan);
    }).sort((a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0));
    $('#adminWorkList').innerHTML = list.map(work => `<article class="admin-work-item">
      <div class="admin-work-cover">${work.cover ? `<img src="${escapeHTML(work.cover)}" alt="Capa de ${escapeHTML(work.title)}" loading="lazy">` : '<i class="fa-solid fa-book-open"></i>'}</div>
      <div class="admin-work-info"><strong>${escapeHTML(work.title)}</strong>${work.altTitle ? `<span>${escapeHTML(work.altTitle)}</span>` : ''}<small>${work.status === 'completed' ? 'Concluída' : work.status === 'hiatus' ? 'Hiatus' : 'Em andamento'}${work.type ? ` · ${escapeHTML(work.type)}` : ''}${work.scan ? ` · ${escapeHTML(work.scan)}` : ''}${work.latestChapter ? ` · Cap. ${escapeHTML(work.latestChapter)}` : ''}</small></div>
      <div class="admin-work-date">Atualizada<br><strong>${escapeHTML(store.formatDate(work.updatedAt))}</strong></div>
      <div class="admin-work-actions"><button type="button" class="icon-button edit-work" data-edit-work="${escapeHTML(work.id)}" title="Editar obra" aria-label="Editar ${escapeHTML(work.title)}"><i class="fa-solid fa-pen"></i></button><button type="button" class="icon-button delete-icon" data-delete-work="${escapeHTML(work.id)}" title="Excluir obra" aria-label="Excluir ${escapeHTML(work.title)}"><i class="fa-regular fa-trash-can"></i></button></div>
    </article>`).join('');
    $('#adminWorkEmpty').hidden = list.length > 0;
    $('#adminWorkEmpty').querySelector('h3').textContent = state.works.length ? 'Nenhum resultado encontrado' : 'Nenhuma obra cadastrada';
    $('#adminWorkEmpty').querySelector('p').textContent = state.works.length ? 'Tente alterar a pesquisa ou os filtros.' : 'Use o botão “Nova obra” para adicionar a primeira.';
    $$('[data-edit-work]').forEach(button => button.addEventListener('click', () => editWork(button.dataset.editWork)));
    $$('[data-delete-work]').forEach(button => button.addEventListener('click', () => deleteWork(button.dataset.deleteWork)));
  }
  function renderGenres() {
    const state = data(), genres = state.genres;
    $('#genreManagerCount').textContent = `${genres.length} ${genres.length === 1 ? 'categoria' : 'categorias'}`;
    $('#genreManagerList').innerHTML = genres.map(genre => {
      const usage = state.works.filter(w => (w.genres || []).includes(genre)).length;
      return `<article class="genre-manager-item"><span class="genre-manager-icon">✦</span><div><strong>${escapeHTML(genre)}</strong><small>${usage} ${usage === 1 ? 'obra associada' : 'obras associadas'}</small></div><div class="genre-manager-actions"><button type="button" class="icon-button" data-rename-genre="${escapeHTML(genre)}" title="Renomear" aria-label="Renomear ${escapeHTML(genre)}"><i class="fa-solid fa-pen"></i></button><button type="button" class="icon-button delete-icon" data-remove-genre="${escapeHTML(genre)}" title="Excluir" aria-label="Excluir ${escapeHTML(genre)}"><i class="fa-regular fa-trash-can"></i></button></div></article>`;
    }).join('');
    $('#genreManagerEmpty').hidden = genres.length > 0;
    $$('[data-rename-genre]').forEach(button => button.addEventListener('click', () => renameGenre(button.dataset.renameGenre)));
    $$('[data-remove-genre]').forEach(button => button.addEventListener('click', () => deleteGenre(button.dataset.removeGenre)));
    renderGenreCheckboxes([...$$('.genre-check input:checked')].map(input => input.value));
  }
  function renderScans() {
    const state = data(), scans = state.scans;
    $('#scanManagerCount').textContent = `${scans.length} ${scans.length === 1 ? 'scan' : 'scans'}`;
    $('#scanManagerList').innerHTML = scans.map(scan => {
      const usage = state.works.filter(w => w.scan === scan).length;
      return `<article class="genre-manager-item"><span class="genre-manager-icon">${state.scanLogos?.[scan] ? `<img class="scan-logo-thumb" src="${escapeHTML(state.scanLogos[scan])}" alt="">` : '<i class="fa-solid fa-people-group"></i>'}</span><div><strong>${escapeHTML(scan)}</strong><small>${usage} ${usage === 1 ? 'obra associada' : 'obras associadas'}</small></div><div class="genre-manager-actions"><button type="button" class="icon-button" data-logo-scan="${escapeHTML(scan)}" title="Alterar foto da scan" aria-label="Alterar foto de ${escapeHTML(scan)}"><i class="fa-regular fa-image"></i></button><button type="button" class="icon-button" data-rename-scan="${escapeHTML(scan)}" title="Renomear" aria-label="Renomear ${escapeHTML(scan)}"><i class="fa-solid fa-pen"></i></button><button type="button" class="icon-button delete-icon" data-remove-scan="${escapeHTML(scan)}" title="Excluir" aria-label="Excluir ${escapeHTML(scan)}"><i class="fa-regular fa-trash-can"></i></button></div></article>`;
    }).join('');
    $('#scanManagerEmpty').hidden = scans.length > 0;
    $('#adminScanFilter').innerHTML = '<option value="all">Todas</option>' + scans.map(scan => `<option value="${escapeHTML(scan)}">${escapeHTML(scan)}</option>`).join('');
    $('#adminScanFilter').value = selectedScanFilter && scans.includes(selectedScanFilter) ? selectedScanFilter : 'all';
    renderScanSelect($('#workScan').value);
    $$('[data-rename-scan]').forEach(button => button.addEventListener('click', () => renameScan(button.dataset.renameScan)));
    $$('[data-remove-scan]').forEach(button => button.addEventListener('click', () => deleteScan(button.dataset.removeScan)));
    $$('[data-logo-scan]').forEach(button => button.addEventListener('click', () => { logoTarget = button.dataset.logoScan; logoPicker.click(); }));
  }
  let selectedScanFilter = 'all';
  function renderAll() { renderStats(); renderGenres(); renderScans(); renderWorkList(); }

  function editWork(id) {
    const work = data().works.find(item => item.id === id);
    if (!work) return;
    $('#workId').value = work.id;
    $('#workTitle').value = work.title;
    $('#workAltTitle').value = work.altTitle || '';
    $('#workType').value = work.type || '';
    $('#workStatus').value = work.status || 'ongoing';
    $('#workLatest').value = work.latestChapter || '';
    $('#workAuthor').value = work.author || '';
    $('#workArtist').value = work.artist || '';
    $('#workYear').value = work.year || '';
    $('#workClassification').value = work.classification || '';
    $('#workReleaseInfo').value = work.releaseInfo || '';
    $('#workSynopsis').value = work.synopsis || '';
    coverData = work.cover || '';
    setPreview(coverData);
    renderGenreCheckboxes(work.genres || []);
    renderScanSelect(work.scan || '');
    $('#workFormTitle').textContent = 'Editar obra';
    $('#saveWorkButton').innerHTML = '<i class="fa-solid fa-check"></i> Salvar alterações';
    $('#updateTodayWrap').hidden = false;
    $('#markUpdatedToday').checked = false;
    updateWorkPreview();
    showWorkForm();
  }
  function deleteWork(id) {
    const state = data(), work = state.works.find(item => item.id === id);
    if (!work || !confirm(`Excluir “${work.title}” do catálogo? Essa ação não pode ser desfeita sem um backup.`)) return;
    state.works = state.works.filter(item => item.id !== id);
    if (save(state)) { renderAll(); resetWorkForm(); toastMessage('Obra excluída.'); }
  }
  function renameGenre(oldName) { openRenameDialog('genre', oldName); }
  function deleteGenre(name) {
    const state = data();
    if (!confirm(`Excluir o gênero “${name}”? Ele também será removido das obras associadas.`)) return;
    state.genres = state.genres.filter(g => g !== name);
    state.works = state.works.map(w => ({ ...w, genres: (w.genres || []).filter(g => g !== name) }));
    if (save(state)) { renderAll(); toastMessage('Gênero excluído.'); }
  }
  function renameScan(oldName) { openRenameDialog('scan', oldName); }
  function deleteScan(name) {
    if (!confirm(`Excluir a scan “${name}”? As obras associadas ficarão sem scan.`)) return;
    const state = data();
    state.scans = state.scans.filter(s => s !== name);
    if (state.scanLogos) delete state.scanLogos[name];
    state.works = state.works.map(w => ({ ...w, scan: w.scan === name ? '' : w.scan }));
    if (save(state)) { renderAll(); toastMessage('Scan excluída.'); }
  }

  let renameContext = null;
  function openRenameDialog(kind, oldName) {
    renameContext = { kind, oldName };
    $('#renameDialogTitle').textContent = kind === 'genre' ? 'Renomear gênero' : 'Renomear scan';
    $('#renameDialogDescription').textContent = kind === 'genre'
      ? 'O novo nome será atualizado também nas obras que usam este gênero.'
      : 'O novo nome será atualizado também nas obras associadas a esta scan.';
    $('#renameInputLabel').textContent = kind === 'genre' ? 'Nome do gênero' : 'Nome da scan';
    $('#renameInput').value = oldName;
    $('#renameDialog').showModal();
    $('#renameInput').focus();
    $('#renameInput').select();
  }
  $('#cancelRenameButton').addEventListener('click', () => $('#renameDialog').close());
  $('#renameForm').addEventListener('submit', event => {
    event.preventDefault();
    if (!renameContext) return;
    const clean = $('#renameInput').value.trim();
    const { kind, oldName } = renameContext;
    if (!clean) return toastMessage('Digite um nome antes de salvar.', 'error');
    const state = data();
    if (kind === 'genre') {
      if (state.genres.some(name => name.toLocaleLowerCase('pt-BR') === clean.toLocaleLowerCase('pt-BR') && name !== oldName)) return toastMessage('Esse gênero já existe.', 'error');
      state.genres = state.genres.map(name => name === oldName ? clean : name);
      state.works = state.works.map(work => ({ ...work, genres: (work.genres || []).map(name => name === oldName ? clean : name) }));
    } else {
      if (state.scans.some(name => name.toLocaleLowerCase('pt-BR') === clean.toLocaleLowerCase('pt-BR') && name !== oldName)) return toastMessage('Essa scan já existe.', 'error');
      state.scans = state.scans.map(name => name === oldName ? clean : name);
      if (state.scanLogos?.[oldName]) { state.scanLogos[clean] = state.scanLogos[oldName]; delete state.scanLogos[oldName]; }
      state.works = state.works.map(work => ({ ...work, scan: work.scan === oldName ? clean : work.scan }));
      if (selectedScanFilter === oldName) selectedScanFilter = clean;
    }
    if (save(state)) {
      $('#renameDialog').close();
      renameContext = null;
      renderAll();
      updateWorkPreview();
      toastMessage(kind === 'genre' ? 'Gênero renomeado.' : 'Scan renomeada.');
    }
  });

  async function imageToDataURL(file) {
    if (!file || !file.type.startsWith('image/')) throw new Error('Escolha um arquivo de imagem válido.');
    if (file.size > 12 * 1024 * 1024) throw new Error('A imagem original precisa ter menos de 12 MB.');
    const source = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Não foi possível ler a imagem.'));
      reader.readAsDataURL(file);
    });
    const image = await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Imagem inválida ou formato não suportado.'));
      img.src = source;
    });
    const maxWidth = 720, maxHeight = 1080;
    const ratio = Math.min(1, maxWidth / image.width, maxHeight / image.height);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * ratio));
    canvas.height = Math.max(1, Math.round(image.height * ratio));
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('Não foi possível processar a imagem neste navegador.');
    context.fillStyle = '#ffffff'; context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', .76);
  }

  // ---- Arrastar e soltar + foto da scan
  let scanLogoData = '', logoTarget = '';
  const logoPicker = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*', hidden: true });
  document.body.append(logoPicker);
  async function logoToDataURL(file) {
    if (!file || !file.type.startsWith('image/')) throw new Error('Escolha um arquivo de imagem válido.');
    const url = URL.createObjectURL(file);
    const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Imagem inválida ou formato não suportado.')); i.src = url; });
    const size = 192, side = Math.min(img.width, img.height), canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    canvas.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
    URL.revokeObjectURL(url);
    return canvas.toDataURL('image/webp', .85);
  }
  function setScanLogoPreview(src) { $('#scanLogoPreview').innerHTML = src ? `<img src="${escapeHTML(src)}" alt="Prévia da foto da scan">` : '<i class="fa-regular fa-image"></i>'; }
  const dropOn = (el, onFiles) => {
    ['dragenter', 'dragover'].forEach(t => el.addEventListener(t, e => { e.preventDefault(); el.classList.add('is-dragging'); }));
    ['dragleave', 'drop'].forEach(t => el.addEventListener(t, e => { e.preventDefault(); el.classList.remove('is-dragging'); }));
    el.addEventListener('drop', e => { const files = [...(e.dataTransfer?.files || [])]; if (files.length) onFiles(files); });
  };
  window.NocturneDrop = dropOn;
  ['dragover', 'drop'].forEach(t => window.addEventListener(t, e => e.preventDefault()));
  async function pickScanLogo(file) {
    try { scanLogoData = await logoToDataURL(file); setScanLogoPreview(scanLogoData); }
    catch (error) { toastMessage(error.message, 'error'); }
  }
  $('#scanLogoInput').addEventListener('change', e => { if (e.target.files[0]) pickScanLogo(e.target.files[0]); e.target.value = ''; });
  dropOn($('#scanLogoDrop'), files => pickScanLogo(files[0]));
  logoPicker.addEventListener('change', async () => {
    const file = logoPicker.files[0]; logoPicker.value = '';
    if (!file || !logoTarget) return;
    try {
      const state = data(); state.scanLogos = { ...(state.scanLogos || {}), [logoTarget]: await logoToDataURL(file) };
      if (save(state)) { renderAll(); toastMessage('Foto da scan atualizada.'); }
    } catch (error) { toastMessage(error.message, 'error'); }
  });
  dropOn($('.cover-upload-area'), files => {
    const dt = new DataTransfer(); dt.items.add(files[0]);
    $('#workCover').files = dt.files; $('#workCover').dispatchEvent(new Event('change'));
  });

  $('#newWorkButton').addEventListener('click', () => { resetWorkForm(); showWorkForm(); });
  $('#closeFormButton').addEventListener('click', resetWorkForm);
  $('#cancelWorkButton').addEventListener('click', resetWorkForm);
  $('#removeCoverButton').addEventListener('click', () => { coverData = ''; $('#workCover').value = ''; setPreview(''); });
  $('#workCover').addEventListener('change', async event => {
    const file = event.target.files?.[0]; if (!file) return;
    const picker = event.target;
    const uploadLabel = $('.upload-button');
    uploadLabel.setAttribute('aria-busy', 'true');
    try { coverData = await imageToDataURL(file); setPreview(coverData); toastMessage('Capa preparada e otimizada.'); }
    catch (error) { toastMessage(error.message || 'Erro ao carregar a capa.', 'error'); picker.value = ''; }
    finally { uploadLabel.removeAttribute('aria-busy'); }
  });

  $('#workForm').addEventListener('input', updateWorkPreview);
  $('#workForm').addEventListener('change', updateWorkPreview);
  $('#workForm').addEventListener('submit', event => {
    event.preventDefault();
    const state = data(), id = $('#workId').value;
    const existing = state.works.find(w => w.id === id);
    const title = $('#workTitle').value.trim();
    if (!title) return toastMessage('O nome da obra é obrigatório.', 'error');
    const duplicate = state.works.find(w => w.id !== id && w.title.toLocaleLowerCase('pt-BR') === title.toLocaleLowerCase('pt-BR'));
    if (duplicate && !confirm(`Já existe uma obra chamada “${duplicate.title}”. Deseja cadastrar outra com o mesmo título?`)) return;
    const now = new Date().toISOString();
    const genres = $$('.genre-check input:checked').map(input => input.value);
    const latestChapter = $('#workLatest').value.trim();
    const work = {
      id: existing?.id || store.uid(), title,
      altTitle: $('#workAltTitle').value.trim(), type: $('#workType').value,
      status: $('#workStatus').value, author: $('#workAuthor').value.trim(), artist: $('#workArtist').value.trim(),
      year: $('#workYear').value.trim(), classification: $('#workClassification').value.trim(),
      scan: $('#workScan').value.trim(), releaseInfo: $('#workReleaseInfo').value.trim(),
      latestChapter, synopsis: $('#workSynopsis').value.trim(), genres,
      cover: coverData || existing?.cover || '', createdAt: existing?.createdAt || now,
      updatedAt: (!existing || $('#markUpdatedToday').checked || latestChapter !== (existing.latestChapter || '') || $('#workStatus').value !== (existing.status || 'ongoing')) ? now : (existing.updatedAt || now)
    };
    if (existing) state.works = state.works.map(item => item.id === id ? work : item);
    else state.works.unshift(work);
    state.scans = unique([...state.scans, work.scan]);
    if (save(state)) { renderAll(); resetWorkForm(); toastMessage(existing ? 'Obra atualizada com sucesso.' : 'Obra adicionada ao catálogo.'); }
  });

  $('#genreForm').addEventListener('submit', event => {
    event.preventDefault();
    const name = $('#genreName').value.trim(); if (!name) return;
    const state = data();
    if (state.genres.some(g => g.toLocaleLowerCase('pt-BR') === name.toLocaleLowerCase('pt-BR'))) return toastMessage('Esse gênero já está cadastrado.', 'error');
    state.genres.push(name);
    if (save(state)) { $('#genreName').value = ''; renderAll(); toastMessage('Gênero adicionado.'); }
  });
  $('#scanForm').addEventListener('submit', event => {
    event.preventDefault();
    const name = $('#scanName').value.trim(); if (!name) return;
    const state = data();
    if (state.scans.some(s => s.toLocaleLowerCase('pt-BR') === name.toLocaleLowerCase('pt-BR'))) return toastMessage('Essa scan já está cadastrada.', 'error');
    state.scans.push(name);
    if (scanLogoData) state.scanLogos = { ...(state.scanLogos || {}), [name]: scanLogoData };
    if (save(state)) { $('#scanName').value = ''; scanLogoData = ''; setScanLogoPreview(''); renderAll(); toastMessage('Scan adicionada.'); }
  });

  function activateTab(name) {
    $$('.sidebar-link[data-tab]').forEach(button => button.classList.toggle('active', button.dataset.tab === name));
    $$('.admin-tab').forEach(tab => tab.classList.toggle('active', tab.id === `${name}Tab`));
  }
  $$('[data-tab]').forEach(button => button.addEventListener('click', () => activateTab(button.dataset.tab)));
  if (location.hash === '#genres') activateTab('genres');
  if (location.hash === '#scans') activateTab('scans');
  $('#adminSearch').addEventListener('input', renderWorkList);
  $('#adminStatusFilter').addEventListener('change', renderWorkList);
  $('#adminScanFilter').addEventListener('change', () => { selectedScanFilter = $('#adminScanFilter').value; renderWorkList(); });
  window.addEventListener('nocturne:changed', () => { renderAll(); updateWorkPreview(); });
  window.addEventListener('storage', event => { if (event.key === store.storageKey) renderAll(); });

  $('#exportBackup').addEventListener('click', () => {
    const state = data();
    const backup = { app: 'Nocturne', version: 2, exportedAt: new Date().toISOString(), ...state };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = `nocturne-backup-${store.todayKey()}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    toastMessage('Backup exportado. Guarde o arquivo em um local seguro.');
  });
  $('#importBackup').addEventListener('change', async event => {
    const file = event.target.files?.[0]; if (!file) return;
    try {
      if (file.size > 30 * 1024 * 1024) throw new Error('O backup ultrapassa 30 MB.');
      const parsed = JSON.parse(await file.text());
      if (!parsed || !Array.isArray(parsed.works) || !Array.isArray(parsed.genres)) throw new Error('O arquivo não parece ser um backup do Nocturne.');
      if (!confirm('Importar este backup vai substituir as obras, gêneros e scans salvos neste navegador. Continuar?')) return;
      const next = store.normalize(parsed);
      if (save(next)) { renderAll(); resetWorkForm(); toastMessage('Backup importado com sucesso.'); }
    } catch (error) { toastMessage(error.message || 'Não foi possível importar esse arquivo.', 'error'); }
    finally { event.target.value = ''; }
  });

  renderAll();
})();
