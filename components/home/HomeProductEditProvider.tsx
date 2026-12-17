'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Pencil, X } from 'lucide-react';
import ProductForm from '@/components/admin/products/ProductForm';
import { useProductsManager } from '@/components/admin/products/useProductsManager';
import type { Product } from '@/components/admin/products/ProductTypes';

type HomeProduct = { id: string; [key: string]: unknown };
type EditorContext = { enabled: boolean; open: (product: HomeProduct) => void };
const HomeProductEditorContext = createContext<EditorContext | null>(null);

function HomeProductEditDialog({ product, onClose }: { product: HomeProduct; onClose: () => void }) {
  const manager = useProductsManager();
  const { categoriesLoaded, settingsLoaded, startEdit, editing } = manager;
  const initializedFor = useRef('');
  const wasEditing = useRef(false);

  useEffect(() => {
    if (initializedFor.current === product.id || !categoriesLoaded || !settingsLoaded) return;
    initializedFor.current = product.id;
    startEdit(product as unknown as Product, { scroll: false });
  }, [product, categoriesLoaded, settingsLoaded, startEdit]);

  useEffect(() => {
    if (editing) wasEditing.current = true;
    else if (wasEditing.current) onClose();
  }, [editing, onClose]);

  return (
    <div className="fixed inset-0 z-[220] flex items-center justify-center bg-black/65 p-3 sm:p-6" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !manager.busy) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="home-product-edit-title" className="max-h-[92dvh] w-full max-w-4xl overflow-y-auto rounded-3xl bg-[#F4F4F1] p-4 shadow-2xl sm:p-6">
        <header className="mb-2 flex items-center justify-between gap-3 rounded-2xl bg-white p-4">
          <div><p className="text-[10px] font-black uppercase tracking-widest text-emerald-700">PrimeHubMall Admin · Existing Product Editor</p><h2 id="home-product-edit-title" className="text-xl font-black">Edit Product</h2><p className="mt-1 text-xs text-black/45">Wohi Admin form, category list aur variants workflow.</p></div>
          <button type="button" disabled={manager.busy} onClick={onClose} className="rounded-full bg-black/5 p-2" aria-label="Close editor"><X size={18}/></button>
        </header>
        {manager.message && <p role="status" className="mt-3 rounded-xl bg-white p-3 text-xs font-bold text-black/65">{manager.message}</p>}
        {!editing ? <div className="mt-4 rounded-2xl bg-white p-8 text-center text-sm font-bold text-black/55">Admin product form, categories aur deal settings load ho rahi hain…</div> : <ProductForm
          form={manager.form}
          categories={manager.categories}
          priceBuckets={manager.priceBuckets}
          deal={manager.deal}
          bucketIds={manager.bucketIds}
          colors={manager.colors}
          colorDraft={manager.colorDraft}
          sizes={manager.sizes}
          customSize={manager.customSize}
          variantRows={manager.variantRows}
          busy={manager.busy}
          uploadingSlot={manager.uploadingSlot}
          uploadingColor={manager.uploadingColor}
          editing={manager.editing}
          showGallery={manager.showGallery}
          gallerySearch={manager.gallerySearch}
          gallery={manager.gallery}
          onSubmit={manager.save}
          onChange={manager.change}
          onUpload={manager.upload}
          onSetMainImage={manager.setMainImage}
          onRemoveImage={manager.removeImage}
          onColorDraftChange={manager.setColorDraft}
          onColorKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); manager.addColor(); } }}
          onAddColor={manager.addColor}
          onRemoveColor={manager.removeColor}
          onSetColorImage={manager.setColorImage}
          onUploadColorPhoto={manager.uploadColorPhoto}
          onToggleSize={manager.toggleSize}
          onCustomSizeChange={manager.setCustomSize}
          onCustomSizeKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); manager.addCustomSize(); } }}
          onAddCustomSize={manager.addCustomSize}
          onRemoveVariantRow={manager.removeVariantRow}
          onUpdateVariantStock={manager.updateVariantStock}
          onDealChange={manager.setDeal}
          onBucketToggle={(id, checked) => manager.setBucketIds(current => checked ? [...current, id] : current.filter(item => item !== id))}
          onGallerySearchChange={manager.setGallerySearch}
          onToggleGallery={() => manager.setShowGallery(current => !current)}
          onReset={() => { manager.reset(); onClose(); }}
        />}
      </section>
    </div>
  );
}

export function HomeProductEditProvider({ children }: { children: ReactNode }) {
  const [enabled, setEnabled] = useState(false);
  const [selected, setSelected] = useState<HomeProduct | null>(null);
  useEffect(() => {
    let active = true;
    const checkSession = () => {
      // Only devices that have signed in to Admin carry this hint; skip the
      // server call for ordinary shoppers (saves a function call per visit).
      let hinted = false;
      try { hinted = window.localStorage.getItem('primehub-admin-session-hint-v1') === '1'; } catch {}
      if (!hinted) { if (active) setEnabled(false); return; }
      fetch('/api/admin/session', { credentials: 'same-origin', cache: 'no-store' })
        .then(response => response.ok ? response.json() : null)
        .then(result => { if (active) setEnabled(result?.authenticated === true); })
        .catch(() => { if (active) setEnabled(false); });
    };
    const onVisibility = () => { if (document.visibilityState === 'visible') checkSession(); };
    checkSession();
    window.addEventListener('focus', checkSession);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      active = false;
      window.removeEventListener('focus', checkSession);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);
  const close = useCallback(() => setSelected(null), []);
  const open = useCallback((product: HomeProduct) => setSelected(product), []);
  return (
    <HomeProductEditorContext.Provider value={{ enabled, open }}>
      {children}
      {enabled && selected && <HomeProductEditDialog key={selected.id} product={selected} onClose={close}/>}
    </HomeProductEditorContext.Provider>
  );
}

/** Admin-only helpers for other home widgets (e.g. the shopping player). Disabled for customers. */
export function useHomeProductEditor() {
  const editor = useContext(HomeProductEditorContext);
  return { enabled: Boolean(editor?.enabled), open: editor?.open || (() => undefined) };
}

export function HomeProductEditButton({ product, clone = false }: { product: HomeProduct; clone?: boolean }) {
  const editor = useContext(HomeProductEditorContext);
  if (!editor?.enabled || clone) return null;
  return <button type="button" onClick={event => { event.preventDefault(); event.stopPropagation(); editor.open(product); }}
    className="absolute right-2 top-2 z-30 inline-flex items-center gap-1.5 rounded-full border border-white/70 bg-white/95 px-3 py-2 text-[10px] font-black text-[#064E3B] shadow-lg"
    aria-label={`Edit ${product.title || product.name || 'product'}`}><Pencil size={12}/> Edit</button>;
}
