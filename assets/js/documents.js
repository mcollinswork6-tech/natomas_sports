// Public Organization Document Portal Controller
import {
  db,
  storage,
  collection,
  getDocs,
  query,
  where,
  ref,
  getDownloadURL
} from './firebase-config.js';

const loadingEl = document.getElementById('public-docs-loading');
const emptyEl = document.getElementById('public-docs-empty');
const gridEl = document.getElementById('public-docs-grid');
const searchInput = document.getElementById('public-doc-search');
const categoryButtons = document.querySelectorAll('.doc-cat-btn');

const previewModal = document.getElementById('doc-preview-modal');
const previewTitle = document.getElementById('preview-modal-title');
const previewMeta = document.getElementById('preview-modal-meta');
const previewDownload = document.getElementById('preview-modal-download');
const previewClose = document.getElementById('preview-modal-close');
const previewBody = document.getElementById('preview-modal-body');

let allPublicDocs = [];
let activeCategory = 'all';

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatBytes(bytes) {
  if (!bytes || isNaN(bytes)) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDate(ts) {
  if (!ts) return '';
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

async function resolveDocUrl(docItem) {
  if (docItem.downloadUrl) return docItem.downloadUrl;
  if (docItem.storagePath) {
    const url = await getDownloadURL(ref(storage, docItem.storagePath));
    docItem.downloadUrl = url;
    return url;
  }
  return '#';
}

function renderDocs() {
  const term = (searchInput?.value || '').trim().toLowerCase();

  const filtered = allPublicDocs.filter((d) => {
    const catMatch = activeCategory === 'all' || (d.category || '') === activeCategory;
    if (!catMatch) return false;
    if (!term) return true;
    const hay = `${d.title || ''} ${d.description || ''} ${d.category || ''} ${d.fileName || ''}`.toLowerCase();
    return hay.includes(term);
  });

  loadingEl.classList.add('hidden');

  if (filtered.length === 0) {
    gridEl.classList.add('hidden');
    emptyEl.classList.remove('hidden');
    return;
  }

  emptyEl.classList.add('hidden');
  gridEl.classList.remove('hidden');

  gridEl.innerHTML = filtered
    .map((item) => {
      const isPdf = (item.mimeType || '').includes('pdf') || (item.fileName || '').toLowerCase().endsWith('.pdf');
      const badgeColor = isPdf
        ? 'bg-[#F02AA8]/15 text-[#F02AA8] border-[#F02AA8]/30'
        : 'bg-[#67DDF2]/15 text-[#67DDF2] border-[#67DDF2]/30';
      const typeLabel = isPdf ? 'PDF' : 'IMAGE';
      const sizeStr = formatBytes(item.fileSize);
      const dateStr = formatDate(item.createdAt);

      return `
        <article class="bg-[#151821] border border-slate-800 hover:border-[#67DDF2]/50 rounded-3xl p-6 flex flex-col justify-between transition-all shadow-lg space-y-5">
          <div class="space-y-3">
            <div class="flex items-center justify-between gap-2">
              <span class="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-[#17243B] text-[#67DDF2] border border-[#67DDF2]/30 truncate">
                ${escapeHtml(item.category || 'General')}
              </span>
              <span class="px-2 py-0.5 rounded-md text-[10px] font-black uppercase border ${badgeColor}">
                ${typeLabel}
              </span>
            </div>
            <h3 class="font-heading text-lg font-black text-white leading-snug">
              ${escapeHtml(item.title || item.fileName || 'Document')}
            </h3>
            ${
              item.description
                ? `<p class="text-xs text-slate-400 leading-relaxed">${escapeHtml(item.description)}</p>`
                : ''
            }
          </div>

          <div class="pt-4 border-t border-slate-800/80 space-y-3">
            <div class="flex items-center justify-between text-[11px] text-slate-500 font-medium">
              <span>${escapeHtml(dateStr || 'Official Copy')}</span>
              <span>${escapeHtml(sizeStr)}</span>
            </div>
            <div class="grid grid-cols-2 gap-2.5">
              <button type="button" data-preview-id="${escapeHtml(item.id)}"
                class="py-2.5 px-3 rounded-xl bg-[#17243B] hover:bg-[#213354] text-[#67DDF2] border border-[#67DDF2]/30 text-xs font-black uppercase tracking-wider transition-colors">
                Preview
              </button>
              <button type="button" data-download-id="${escapeHtml(item.id)}"
                class="py-2.5 px-3 rounded-xl bg-[#B7F52A] hover:bg-[#a6e31e] text-[#111317] text-xs font-black uppercase tracking-wider transition-colors">
                Download
              </button>
            </div>
          </div>
        </article>
      `;
    })
    .join('');
}

async function loadPublicDocuments() {
  try {
    const q = query(collection(db, 'org_documents'), where('visibility', '==', 'public'));
    const snap = await getDocs(q);
    allPublicDocs = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => {
        const ta = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
        const tb = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
        return tb - ta;
      });
  } catch (err) {
    console.warn('Could not load public documents:', err);
    allPublicDocs = [];
  }
  renderDocs();
}

gridEl?.addEventListener('click', async (e) => {
  const previewBtn = e.target.closest('[data-preview-id]');
  const downloadBtn = e.target.closest('[data-download-id]');

  if (previewBtn) {
    const docId = previewBtn.getAttribute('data-preview-id');
    const docItem = allPublicDocs.find((d) => d.id === docId);
    if (!docItem) return;

    previewTitle.textContent = docItem.title || docItem.fileName || 'Document Preview';
    previewMeta.textContent = `${docItem.category || 'Organization Document'} • ${formatBytes(docItem.fileSize)}`;
    previewBody.innerHTML = `<div class="text-xs text-slate-400">Loading document preview...</div>`;
    previewModal.classList.remove('hidden');

    try {
      const url = await resolveDocUrl(docItem);
      previewDownload.href = url;
      const isPdf = (docItem.mimeType || '').includes('pdf') || (docItem.fileName || '').toLowerCase().endsWith('.pdf');
      if (isPdf) {
        previewBody.innerHTML = `<iframe src="${escapeHtml(url)}" class="w-full h-full border-0" title="PDF Preview"></iframe>`;
      } else {
        previewBody.innerHTML = `<img src="${escapeHtml(url)}" alt="${escapeHtml(docItem.title)}" class="max-w-full max-h-full object-contain p-4">`;
      }
    } catch (err) {
      previewBody.innerHTML = `<div class="text-xs text-red-400 p-6">Unable to load preview. Please try downloading instead.</div>`;
    }
  }

  if (downloadBtn) {
    const docId = downloadBtn.getAttribute('data-download-id');
    const docItem = allPublicDocs.find((d) => d.id === docId);
    if (!docItem) return;
    try {
      const url = await resolveDocUrl(docItem);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      alert('Unable to open document right now.');
    }
  }
});

previewClose?.addEventListener('click', () => {
  previewModal.classList.add('hidden');
  previewBody.innerHTML = '';
});

previewModal?.addEventListener('click', (e) => {
  if (e.target === previewModal) {
    previewModal.classList.add('hidden');
    previewBody.innerHTML = '';
  }
});

categoryButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    activeCategory = btn.getAttribute('data-category') || 'all';
    categoryButtons.forEach((b) => {
      const isSelected = b === btn;
      b.className = isSelected
        ? 'doc-cat-btn px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all bg-[#67DDF2] text-[#111317]'
        : 'doc-cat-btn px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all bg-[#17243B] text-slate-300 hover:text-white border border-slate-700';
    });
    renderDocs();
  });
});

searchInput?.addEventListener('input', renderDocs);

loadPublicDocuments();
