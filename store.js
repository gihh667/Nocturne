(() => {
  'use strict';
  const STORAGE_KEY = 'nocturne_catalog_v1';
  const EMPTY_STATE = { works: [], genres: [], scans: [], scanLogos: {} };
  const asText = (value, max = 2000) => String(value ?? '').trim().slice(0, max);
  const uniqueNames = values => [...new Map(values.map(v => asText(v)).filter(Boolean).map(name => [name.toLocaleLowerCase('pt-BR'), name])).values()];

  function normalize(data) {
    if (!data || typeof data !== 'object') return structuredClone(EMPTY_STATE);
    const works = Array.isArray(data.works) ? data.works
      .filter(w => w && typeof w === 'object' && typeof w.id === 'string' && typeof w.title === 'string' && w.title.trim())
      .map(w => ({
        ...w,
        id: asText(w.id, 120),
        title: asText(w.title, 100),
        altTitle: asText(w.altTitle, 140),
        type: asText(w.type, 40),
        status: ['ongoing', 'completed', 'hiatus'].includes(w.status) ? w.status : 'ongoing',
        author: asText(w.author, 140),
        artist: asText(w.artist, 140),
        year: asText(w.year, 12),
        classification: asText(w.classification, 40),
        scan: asText(w.scan, 100),
        releaseInfo: asText(w.releaseInfo, 140),
        latestChapter: asText(w.latestChapter, 40),
        synopsis: asText(w.synopsis, 1200),
        genres: uniqueNames(Array.isArray(w.genres) ? w.genres : []),
        cover: typeof w.cover === 'string' && (w.cover.startsWith('data:image/') || /^https:\/\//i.test(w.cover)) ? w.cover : '',
        createdAt: asText(w.createdAt, 40),
        updatedAt: asText(w.updatedAt, 40)
      })) : [];
    const genres = uniqueNames(Array.isArray(data.genres) ? data.genres : []);
    // Migra automaticamente as scans antigas que antes eram somente texto livre nas obras.
    const scans = uniqueNames([...(Array.isArray(data.scans) ? data.scans : []), ...works.map(w => w.scan || '')]);
    const scanLogos = {};
    scans.forEach(name => { const v = data.scanLogos && data.scanLogos[name]; if (typeof v === 'string' && (v.startsWith('data:image/') || /^https:\/\//i.test(v))) scanLogos[name] = v; });
    return { works, genres, scans, scanLogos };
  }

  function read() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? normalize(JSON.parse(raw)) : structuredClone(EMPTY_STATE);
    } catch (error) {
      console.error('Não foi possível ler o catálogo Nocturne:', error);
      return structuredClone(EMPTY_STATE);
    }
  }

  function write(data) {
    const clean = normalize(data);
    const serialized = JSON.stringify(clean);
    try {
      localStorage.setItem(STORAGE_KEY, serialized);
    } catch (error) {
      if (error && (error.name === 'QuotaExceededError' || error.name === 'NS_ERROR_DOM_QUOTA_REACHED')) {
        throw new Error('O armazenamento deste navegador está cheio. Exporte um backup e reduza o tamanho de algumas capas.');
      }
      throw error;
    }
    window.dispatchEvent(new CustomEvent('nocturne:changed', { detail: { ...clean, source: 'local' } }));
    return clean;
  }

  function dateKey(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  function todayKey() { return dateKey(new Date()); }
  function formatDate(value) {
    if (!value) return 'Data não informada';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return 'Data não informada';
    return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }).format(date);
  }
  function uid() { return (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : `work-${Date.now()}-${Math.random().toString(16).slice(2)}`; }
  function storageUsage() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY) || '';
      return { bytes: new Blob([raw]).size, kilobytes: Math.round(new Blob([raw]).size / 1024) };
    } catch { return { bytes: 0, kilobytes: 0 }; }
  }

  function replaceFromCloud(data) {
    const clean = normalize(data);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
    window.dispatchEvent(new CustomEvent('nocturne:changed', { detail: { ...clean, source: 'cloud' } }));
    return clean;
  }

  window.NocturneStore = { read, write, replaceFromCloud, normalize, dateKey, todayKey, formatDate, uid, storageUsage, storageKey: STORAGE_KEY, ready: Promise.resolve() };
})();
