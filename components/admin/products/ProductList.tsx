'use client';
import { useMemo, useState } from 'react';
import { Search, Trash2 } from 'lucide-react';
import ProductRow from './ProductRow';
import type { ProductListProps } from './ProductTypes';
export default function ProductList({products,query,onQueryChange,onEdit,onDelete,onDeleteMany}: ProductListProps) {
  const [category, setCategory] = useState('all');
  const [selected, setSelected] = useState<string[]>([]);
  const categories = useMemo(() => Array.from(new Set(products.map(product => String(product.category || '')).filter(Boolean))).sort(), [products]);
  const visible = useMemo(() => products.filter(product => {
    if (category === 'wholesale') return product.isWholesale === true || String(product.category || '').toLowerCase().includes('wholesale');
    if (category !== 'all') return String(product.category || '') === category;
    return true;
  }), [products, category]);
  const selectedProducts = visible.filter(product => selected.includes(product.id));
  function toggleAll(checked: boolean) { setSelected(current => checked ? Array.from(new Set([...current.filter(id => !visible.some(product => product.id === id)), ...visible.map(product => product.id)])) : current.filter(id => !visible.some(product => product.id === id))); }
  function toggleOne(id: string, checked: boolean) { setSelected(current => checked ? [...current, id] : current.filter(item => item !== id)); }
  return <>
    <div className="mt-6 flex flex-wrap items-center gap-2 rounded-xl bg-white px-3 py-2 shadow-sm">
      <Search size={15}/><input value={query} onChange={event=>onQueryChange(event.target.value)} placeholder="Search products" className="min-w-[150px] flex-1 bg-transparent text-sm outline-none"/>
      <select value={category} onChange={event=>{setCategory(event.target.value);setSelected([])}} className="rounded-lg border border-black/10 bg-white px-2 py-2 text-xs font-bold">
        <option value="all">All categories</option><option value="wholesale">Wholesale</option>{categories.filter(item=>item.toLowerCase()!=='wholesale').map(item=><option key={item} value={item}>{item}</option>)}
      </select>
    </div>
    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-3 shadow-sm">
      <label className="flex items-center gap-2 text-xs font-bold"><input type="checkbox" checked={visible.length>0 && visible.every(product=>selected.includes(product.id))} onChange={event=>toggleAll(event.target.checked)}/> Select all {category==='wholesale'?'Wholesale':''} ({visible.length})</label>
      <button type="button" disabled={!selectedProducts.length} onClick={()=>void onDeleteMany(selectedProducts)} className="inline-flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-xs font-black text-[#E1352B] disabled:opacity-40"><Trash2 size={14}/> Delete selected ({selectedProducts.length})</button>
    </div>
    <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{visible.map(product=><div key={product.id} className="relative"><label className="absolute left-5 top-5 z-10 rounded-md bg-white/95 p-1 shadow"><input type="checkbox" checked={selected.includes(product.id)} onChange={event=>toggleOne(product.id,event.target.checked)} aria-label={`Select ${product.title}`}/></label><ProductRow product={product} onEdit={onEdit} onDelete={onDelete}/></div>)}</div>
    {!visible.length && <p className="mt-4 rounded-xl bg-white p-6 text-center text-sm text-black/45">No products found in this category.</p>}
  </>;
}
