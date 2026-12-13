(() => {
  'use strict';
  const $ = (selector, root = document) => root.querySelector(selector);
  const tab = $('#chaptersTab');
  if (!tab) return;

  const store = window.NocturneStore;
  const api = window.NocturneChapters;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[char]));

  let rows = [];
  let pages = [];
  let editing = null;
  let busy = false;

  const PDFJS_BASE = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf';
  const JSZIP_URL = 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';
  const IMAGE_EXTENSIONS = /\.(avif|bmp|gif|jpe?g|png|webp)$/i;
  const PDF_EXTENSION = /\.pdf$/i;
  const ZIP_EXTENSION = /\.(zip|cbz)$/i;

  const toast = (message, kind = 'info') => {
    const element = $('#toast');
    if (!element) return;
    element.textContent = message;
    element.dataset.kind = kind;
    element.classList.add('show');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => element.classList.remove('show'), 3600);
  };

  function loadScript(src, isReady, errorMessage) {
    if (isReady()) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const existing = [...document.scripts].find(script => script.src === src);
      const script = existing || document.createElement('script');
      const onLoad = () => isReady() ? resolve() : reject(new Error(errorMessage));
      const onError = () => reject(new Error(errorMessage));
      script.addEventListener('load', onLoad, { once: true });
      script.addEventListener('error', onError, { once: true });
      if (!existing) {
        script.src = src;
        document.head.append(script);
      }
    });
  }

  async function loadPdfJs() {
    await loadScript(`${PDFJS_BASE}.min.js`, () => Boolean(window.pdfjsLib), 'Não foi possível carregar o leitor de PDF. Verifique sua conexão com a internet.');
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = `${PDFJS_BASE}.worker.min.js`;
    return window.pdfjsLib;
  }

  async function loadJsZip() {
    await loadScript(JSZIP_URL, () => Boolean(window.JSZip), 'Não foi possível abrir o ZIP. Verifique sua conexão com a internet e tente novamente.');
    return window.JSZip;
  }

  const naturalCompare = (a, b) => String(a).localeCompare(String(b), 'pt-BR', { numeric: true, sensitivity: 'base' });
  const fileTypeFromName = name => {
    const ext = String(name).split('.').pop().toLowerCase();
    return ({
      avif: 'image/avif', bmp: 'image/bmp', gif: 'image/gif', jpg: 'image/jpeg', jpeg: 'image/jpeg',
      png: 'image/png', webp: 'image/webp', pdf: 'application/pdf'
    })[ext] || '';
  };
  const isImage = item => (item.file.type || fileTypeFromName(item.orderName)).startsWith('image/') || IMAGE_EXTENSIONS.test(item.orderName);
  const isPdf = item => (item.file.type === 'application/pdf') || PDF_EXTENSION.test(item.orderName);

  async function readEntry(entry) {
    if (entry.isFile) {
      const file = await new Promise((resolve, reject) => entry.file(resolve, reject));
      return [{ file, orderName: entry.fullPath || file.name }];
    }
    if (!entry.isDirectory) return [];

    const reader = entry.createReader();
    const children = [];
    // Chromium pode entregar diretórios em lotes; leia até o lote vir vazio.
    while (true) {
      const batch = await new Promise((resolve, reject) => reader.readEntries(resolve, reject));
      if (!batch.length) break;
      children.push(...batch);
    }
    const nested = await Promise.all(children.map(readEntry));
    return nested.flat();
  }

  async function droppedFiles(dataTransfer) {
    const items = [...(dataTransfer?.items || [])];
    const entries = items
      .filter(item => item.kind === 'file' && typeof item.webkitGetAsEntry === 'function')
      .map(item => item.webkitGetAsEntry())
      .filter(Boolean);

    if (entries.length) {
      const nested = await Promise.all(entries.map(readEntry));
      return nested.flat();
    }

    return [...(dataTransfer?.files || [])].map(file => ({
      file,
      orderName: file.webkitRelativePath || file.name
    }));
  }

  async function expandZip(item) {
    const JSZip = await loadJsZip();
    const archive = await JSZip.loadAsync(item.file);
    const entries = Object.values(archive.files)
      .filter(entry => !entry.dir && !entry.name.startsWith('__MACOSX/') && (IMAGE_EXTENSIONS.test(entry.name) || PDF_EXTENSION.test(entry.name)))
      .sort((a, b) => naturalCompare(a.name, b.name));

    const extracted = [];
    for (const entry of entries) {
      const blob = await entry.async('blob');
      const fileName = entry.name.split('/').pop() || 'pagina';
      const type = blob.type || fileTypeFromName(fileName);
      extracted.push({ file: new File([blob], fileName, { type }), orderName: entry.name });
    }
    if (!extracted.length) toast(`O ZIP “${item.file.name}” não contém imagens ou PDFs compatíveis.`, 'error');
    return extracted;
  }

  async function pdfToFiles(file, progress) {
    const pdfjs = await loadPdfJs();
    const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
    const output = [];
    const base = file.name.replace(/\.pdf$/i, '');

    for (let number = 1; number <= pdf.numPages; number++) {
      progress?.(number, pdf.numPages);
      const page = await pdf.getPage(number);
      const originalViewport = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: Math.min(2, 1400 / originalViewport.width) });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(viewport.width));
      canvas.height = Math.max(1, Math.round(viewport.height));
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Não foi possível preparar as páginas do PDF neste navegador.');
      await page.render({ canvasContext: context, viewport }).promise;
      const blob = await new Promise((resolve, reject) => canvas.toBlob(result => result ? resolve(result) : reject(new Error('Não foi possível converter uma página do PDF.')), 'image/webp', .85));
      const pageFile = new File([blob], `${base}-${String(number).padStart(3, '0')}.webp`, { type: 'image/webp' });
      output.push({ file: pageFile, orderName: `${itemSortName(file)}-${String(number).padStart(3, '0')}` });
      canvas.width = 0;
      canvas.height = 0;
    }
    return output;
  }

  function itemSortName(file) {
    return file.webkitRelativePath || file.name.replace(/\.pdf$/i, '');
  }

  function releasePreviews() {
    pages.forEach(page => {
      if (page.preview) URL.revokeObjectURL(page.preview);
    });
  }

  function renderPages() {
    const grid = $('#chPages');
    grid.innerHTML = pages.map((page, index) => `
      <article class="ch-page">
        <img src="${esc(page.url || page.preview)}" alt="Prévia da página ${index + 1}" loading="lazy">
        <div class="ch-page-tools">
          <span class="ch-page-number">${String(index + 1).padStart(2, '0')}</span>
          <span class="ch-page-actions">
            <button type="button" data-mv="${index},-1" aria-label="Mover página ${index + 1} para cima" ${index === 0 ? 'disabled' : ''}><i class="fa-solid fa-chevron-left"></i></button>
            <button type="button" data-mv="${index},1" aria-label="Mover página ${index + 1} para baixo" ${index === pages.length - 1 ? 'disabled' : ''}><i class="fa-solid fa-chevron-right"></i></button>
            <button type="button" data-rm="${index}" aria-label="Remover página ${index + 1}"><i class="fa-solid fa-xmark"></i></button>
          </span>
        </div>
      </article>`).join('');
    $('#chPagesCount').textContent = pages.length
      ? `${pages.length} ${pages.length === 1 ? 'página adicionada' : 'páginas adicionadas'} · arraste mais arquivos para acrescentar`
      : 'Nenhuma página adicionada ainda.';
  }

  function setBusy(value, message = '') {
    busy = value;
    const zone = $('#chDrop');
    const save = $('#chSave');
    zone.classList.toggle('is-busy', value);
    zone.setAttribute('aria-busy', String(value));
    $('#chUploadStatus').textContent = message;
    $('#chFiles').disabled = value;
    $('#chFolder').disabled = value;
    $('#chSave').disabled = value;
    $('#chCancel').disabled = value;
    save.classList.toggle('is-loading', value);
  }

  async function addFiles(inputFiles) {
    if (busy) return;
    let incoming = [...inputFiles].map(item => item?.file ? item : ({
      file: item,
      orderName: item.webkitRelativePath || item.name
    }));
    if (!incoming.length) return;

    setBusy(true, 'Preparando arquivos...');
    const additions = [];
    try {
      const expanded = [];
      for (const item of incoming) {
        if (ZIP_EXTENSION.test(item.orderName || item.file.name)) {
          setBusy(true, `Abrindo ${item.file.name}...`);
          expanded.push(...await expandZip(item));
        } else {
          expanded.push(item);
        }
      }

      expanded.sort((a, b) => naturalCompare(a.orderName, b.orderName));
      const supported = expanded.filter(item => isImage(item) || isPdf(item));
      const ignored = expanded.length - supported.length;
      if (!supported.length) {
        toast('Não encontrei imagens, PDFs ou páginas dentro do ZIP. Tente novamente.', 'error');
        return;
      }

      for (const item of supported) {
        const file = item.file;
        if (isPdf(item)) {
          const pdfPages = await pdfToFiles(file, (page, total) => setBusy(true, `Convertendo ${file.name}: página ${page} de ${total}...`));
          for (const page of pdfPages) additions.push({ file: page.file, preview: URL.createObjectURL(page.file) });
        } else if (isImage(item)) {
          additions.push({ file, preview: URL.createObjectURL(file) });
        }
        setBusy(true, `Preparando ${Math.min(supported.indexOf(item) + 1, supported.length)} de ${supported.length} arquivo(s)...`);
      }

      if (!$('#chNumber').value) {
        const firstName = supported[0]?.orderName || supported[0]?.file?.name || '';
        const match = firstName.match(/(?:cap(?:itulo)?[\s_-]*)?(\d+(?:[.,]\d+)?)/i);
        if (match) $('#chNumber').value = match[1].replace(',', '.');
      }

      pages.push(...additions);
      renderPages();
      const suffix = ignored ? ` ${ignored} arquivo(s) incompatível(is) foram ignorados.` : '';
      toast(`${additions.length} ${additions.length === 1 ? 'página adicionada' : 'páginas adicionadas'} à prévia.${suffix}`);
    } catch (error) {
      additions.forEach(page => URL.revokeObjectURL(page.preview));
      toast(error.message || 'Não foi possível ler os arquivos.', 'error');
    } finally {
      setBusy(false, '');
    }
  }

  tab.innerHTML = `
    <div class="admin-page-heading">
      <div><div class="eyebrow">LEITURA</div><h1>Gerenciar <span>capítulos</span></h1><p>Escolha a obra e solte os arquivos do capítulo na área de adição.</p></div>
    </div>
    <section class="admin-panel ch-editor-panel">
      <div class="panel-heading"><div><h2 id="chFormTitle">Novo capítulo</h2><p>Você pode enviar imagens, PDF, uma pasta inteira ou um ZIP.</p></div></div>
      <form id="chForm" class="admin-form">
        <div class="form-grid">
          <label class="field field-full"><span>Obra <b>*</b></span><select id="chWork" required></select></label>
          <label class="field"><span>Número do capítulo <b>*</b></span><input id="chNumber" type="number" step="any" min="0" required placeholder="Ex.: 12"></label>
          <label class="field"><span>Título <small>(opcional)</small></span><input id="chTitle" maxlength="120" placeholder="Nome do capítulo"></label>
          <div class="field field-full">
            <span>Adicionar páginas</span>
            <label class="ch-drop" id="chDrop" for="chFiles" tabindex="0" role="button" aria-label="Arraste arquivos, uma pasta ou ZIP para adicionar páginas; ou clique para escolher arquivos">
              <span class="ch-drop-icon"><i class="fa-solid fa-cloud-arrow-up"></i></span>
              <strong>Arraste e solte aqui os arquivos do capítulo</strong>
              <span>Imagens, PDFs, pastas, ZIP ou CBZ · as páginas serão organizadas pelo nome</span>
              <span class="ch-drop-cta"><i class="fa-regular fa-folder-open"></i> Escolher arquivos</span>
            </label>
            <input id="chFiles" type="file" accept="image/*,application/pdf,.pdf,.zip,.cbz,application/zip" multiple hidden>
            <div class="ch-upload-actions">
              <label class="button button-outline ch-folder-button" for="chFolder"><i class="fa-solid fa-folder-plus"></i> Selecionar uma pasta</label>
              <span>Ex.: 001.jpg, 002.jpg, 003.jpg...</span>
            </div>
            <input id="chFolder" type="file" accept="image/*,application/pdf,.pdf" webkitdirectory directory multiple hidden>
            <p class="ch-upload-status" id="chUploadStatus" role="status" aria-live="polite"></p>
            <p class="ch-pages-count" id="chPagesCount">Nenhuma página adicionada ainda.</p>
            <div class="ch-pages" id="chPages" aria-live="polite"></div>
          </div>
        </div>
        <div class="form-actions"><button type="button" class="button button-outline" id="chCancel">Cancelar</button><button type="submit" class="button button-primary" id="chSave"><i class="fa-solid fa-cloud-arrow-up"></i> Publicar capítulo</button></div>
      </form>
    </section>
    <section class="admin-panel">
      <div class="panel-heading"><div><h2>Capítulos da obra</h2><p id="chCount"></p></div></div>
      <div class="admin-work-list" id="chList"></div>
      <div class="admin-empty" id="chEmpty" hidden><i class="fa-regular fa-folder-open"></i><h3>Nenhum capítulo</h3><p>Os capítulos publicados aparecerão aqui.</p></div>
    </section>`;

  function reset() {
    releasePreviews();
    editing = null;
    pages = [];
    $('#chNumber').value = '';
    $('#chTitle').value = '';
    $('#chFormTitle').textContent = 'Novo capítulo';
    $('#chSave').innerHTML = '<i class="fa-solid fa-cloud-arrow-up"></i> Publicar capítulo';
    renderPages();
  }

  function fillWorks() {
    const select = $('#chWork');
    const current = select.value;
    const works = store.read().works;
    select.innerHTML = works.length
      ? works.map(work => `<option value="${esc(work.id)}">${esc(work.title)}</option>`).join('')
      : '<option value="">Cadastre uma obra primeiro</option>';
    if (works.some(work => work.id === current)) select.value = current;
  }

  async function load() {
    const workId = $('#chWork').value;
    rows = [];
    if (workId) {
      try { rows = await api.adminList(workId); }
      catch (error) { toast(error.message, 'error'); }
    }
    $('#chCount').textContent = `${rows.length} ${rows.length === 1 ? 'capítulo publicado' : 'capítulos publicados'}`;
    $('#chEmpty').hidden = rows.length > 0;
    $('#chList').innerHTML = [...rows].reverse().map(row => `
      <article class="admin-work-item">
        <div class="admin-work-cover"><i class="fa-solid fa-file-image"></i></div>
        <div class="admin-work-info"><strong>Capítulo ${esc(row.number)}${row.title ? ` — ${esc(row.title)}` : ''}</strong><small>${row.pages.length} páginas</small></div>
        <div class="admin-work-actions">
          <button type="button" class="icon-button" data-edit="${esc(row.id)}" aria-label="Editar capítulo ${esc(row.number)}"><i class="fa-solid fa-pen"></i></button>
          <button type="button" class="icon-button delete-icon" data-del="${esc(row.id)}" aria-label="Excluir capítulo ${esc(row.number)}"><i class="fa-regular fa-trash-can"></i></button>
        </div>
      </article>`).join('');
  }

  async function syncWork(workId) {
    const all = await api.adminList(workId);
    const state = store.read();
    const work = state.works.find(item => item.id === workId);
    if (!work) return;
    work.latestChapter = all.length ? String(Math.max(...all.map(chapter => Number(chapter.number)))) : '';
    work.updatedAt = new Date().toISOString();
    store.write(state);
  }

  // Captura o arrastar/soltar na fase de captura do painel: o navegador não abre
  // o arquivo por conta própria e o drop continua funcionando mesmo sobre ícones/textos.
  const dropZone = $('#chDrop');
  let dragDepth = 0;
  const carriesFiles = event => Array.from(event.dataTransfer?.types || []).includes('Files');
  const isUploadTarget = event => Boolean(event.target?.closest?.('#chDrop'));

  tab.addEventListener('dragenter', event => {
    if (!carriesFiles(event) || !isUploadTarget(event)) return;
    event.preventDefault();
    dragDepth += 1;
    dropZone.classList.add('is-dragging');
  }, true);
  tab.addEventListener('dragover', event => {
    if (!carriesFiles(event) || !isUploadTarget(event)) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
    dropZone.classList.add('is-dragging');
  }, true);
  tab.addEventListener('dragleave', event => {
    if (!carriesFiles(event) || !isUploadTarget(event)) return;
    if (dropZone.contains(event.relatedTarget)) return;
    dragDepth = Math.max(0, dragDepth - 1);
    if (!dragDepth) dropZone.classList.remove('is-dragging');
  }, true);
  tab.addEventListener('drop', async event => {
    if (!carriesFiles(event) || !isUploadTarget(event)) return;
    event.preventDefault();
    event.stopPropagation();
    dragDepth = 0;
    dropZone.classList.remove('is-dragging');
    try {
      const items = await droppedFiles(event.dataTransfer);
      if (items.length) await addFiles(items);
      else toast('Não consegui acessar os arquivos soltos. Tente selecionar a pasta ou os arquivos.', 'error');
    } catch (error) {
      toast(error.message || 'Não foi possível ler os arquivos soltos.', 'error');
    }
  }, true);
  dropZone.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      $('#chFiles').click();
    }
  });

  // Evita que o navegador abra o arquivo se ele for solto fora da área correta.
  window.addEventListener('dragover', event => {
    if (Array.from(event.dataTransfer?.types || []).includes('Files')) event.preventDefault();
  });
  window.addEventListener('drop', event => {
    if (Array.from(event.dataTransfer?.types || []).includes('Files')) event.preventDefault();
  });

  $('#chFiles').addEventListener('change', async event => {
    await addFiles([...event.target.files]);
    event.target.value = '';
  });
  $('#chFolder').addEventListener('change', async event => {
    const files = [...event.target.files].map(file => ({ file, orderName: file.webkitRelativePath || file.name }));
    await addFiles(files);
    event.target.value = '';
  });

  tab.addEventListener('click', async event => {
    const button = event.target.closest('button');
    if (!button) return;

    if (button.dataset.mv) {
      const [index, direction] = button.dataset.mv.split(',').map(Number);
      const target = index + direction;
      if (pages[target]) {
        [pages[index], pages[target]] = [pages[target], pages[index]];
        renderPages();
      }
    }

    if (button.dataset.rm !== undefined) {
      const [removed] = pages.splice(Number(button.dataset.rm), 1);
      if (removed?.preview) URL.revokeObjectURL(removed.preview);
      renderPages();
    }

    if (button.dataset.edit) {
      reset();
      editing = rows.find(row => row.id === button.dataset.edit);
      if (!editing) return;
      $('#chNumber').value = editing.number;
      $('#chTitle').value = editing.title || '';
      pages = editing.pages.map(url => ({ url }));
      $('#chFormTitle').textContent = `Editar capítulo ${editing.number}`;
      $('#chSave').innerHTML = '<i class="fa-solid fa-check"></i> Salvar alterações';
      renderPages();
      $('#chForm').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    if (button.dataset.del) {
      const row = rows.find(item => item.id === button.dataset.del);
      if (!row || !confirm(`Excluir o capítulo ${row.number}? As páginas também serão apagadas.`)) return;
      try {
        await api.remove(row);
        await syncWork(row.work_id);
        reset();
        await load();
        toast('Capítulo excluído.');
      } catch (error) {
        toast(error.message, 'error');
      }
    }
  });

  $('#chWork').addEventListener('change', async () => {
    reset();
    await load();
  });
  $('#chCancel').addEventListener('click', reset);

  $('#chForm').addEventListener('submit', async event => {
    event.preventDefault();
    if (busy) return;
    const workId = $('#chWork').value;
    const number = Number($('#chNumber').value);
    const button = $('#chSave');
    if (!workId) return toast('Escolha uma obra.', 'error');
    if (!Number.isFinite(number) || !$('#chNumber').value) return toast('Informe o número do capítulo.', 'error');
    if (!pages.length) return toast('Adicione ao menos uma página.', 'error');

    button.disabled = true;
    try {
      const id = editing?.id || crypto.randomUUID();
      const urls = [];
      for (const [index, page] of pages.entries()) {
        button.innerHTML = `<i class="fa-solid fa-cloud-arrow-up"></i> Enviando página ${index + 1} de ${pages.length}...`;
        const url = page.url || await api.upload(page.file, `${workId}/${id}/${Date.now()}-${index}`);
        urls.push(url);
      }

      await api.save({ id, work_id: workId, number, title: $('#chTitle').value.trim(), pages: urls });
      if (editing) await api.removeFiles(editing.pages.filter(url => !urls.includes(url)));
      await syncWork(workId);
      reset();
      await load();
      toast('Capítulo publicado com sucesso!');
    } catch (error) {
      toast(error.message || 'Não foi possível publicar o capítulo.', 'error');
    } finally {
      button.disabled = false;
      button.innerHTML = editing
        ? '<i class="fa-solid fa-check"></i> Salvar alterações'
        : '<i class="fa-solid fa-cloud-arrow-up"></i> Publicar capítulo';
    }
  });

  document.querySelector('[data-tab="chapters"]')?.addEventListener('click', () => {
    fillWorks();
    load();
  });
  window.addEventListener('nocturne:changed', fillWorks);
  fillWorks();
  renderPages();
})();
