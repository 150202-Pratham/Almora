import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import productService from '../api/productService';
import { Button, Input, Modal, Card } from '../components/ui';
import { FiPlus, FiEdit2, FiTrash2, FiUpload, FiSearch, FiX } from 'react-icons/fi';

const EMPTY_FORM = {
  name: '',
  category: 'MEN',
  subCategory: 'Shirt',
  brand: '',
  color: '',
  price: '',
  stock: '',
  description: '',
  sizes: 'S, M, L, XL',
  imageUrls: '',
  active: true,
};

const toForm = (p) => ({
  name: p?.name ?? '',
  category: p?.category ?? 'MEN',
  subCategory: p?.subCategory ?? 'Shirt',
  brand: p?.brand ?? '',
  color: p?.color ?? '',
  price: p?.price ?? '',
  stock: p?.stock ?? '',
  description: p?.description ?? '',
  sizes: (p?.sizes ?? []).join(', '),
  imageUrls: (p?.imageUrls ?? []).join(', '),
  active: p?.active !== false,
});

const fromForm = (f) => ({
  name: f.name.trim(),
  category: f.category,
  subCategory: f.subCategory.trim(),
  brand: f.brand.trim() || null,
  color: f.color.trim() || null,
  price: Number(f.price),
  stock: f.stock === '' ? 0 : Number(f.stock),
  description: f.description.trim() || null,
  sizes: f.sizes.split(',').map((s) => s.trim()).filter(Boolean),
  imageUrls: f.imageUrls.split(',').map((s) => s.trim()).filter(Boolean),
  active: f.active,
});

const AdminProducts = () => {
  const [page, setPage] = useState({ content: [], totalElements: 0, totalPages: 0, page: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const load = useCallback(async (pageNum = 0, term = search) => {
    setLoading(true);
    setError(null);
    try {
      const data = await productService.getProducts({
        page: pageNum,
        size: 12,
        keyword: term.trim() || undefined,
        sort: 'id,desc',
      });
      setPage(data);
    } catch (err) {
      setError(err?.message || 'Failed to load products');
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    load(0);
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (p) => {
    setEditing(p);
    setForm(toForm(p));
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.name.trim() || !form.subCategory.trim() || form.price === '') {
      toast.error('Name, subcategory and price are required');
      return;
    }
    setSaving(true);
    try {
      const payload = fromForm(form);
      if (editing) {
        await productService.updateProduct(editing.id, payload);
        toast.success('Product updated');
      } else {
        await productService.createProduct(payload);
        toast.success('Product created');
      }
      setModalOpen(false);
      load(page.page);
    } catch (err) {
      toast.error(err?.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (p) => {
    if (!window.confirm(`Delete "${p.name}"?`)) return;
    try {
      await productService.deleteProduct(p.id);
      toast.success('Product deleted');
      load(page.page);
    } catch (err) {
      toast.error(err?.message || 'Delete failed');
    }
  };

  const handleUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const res = await productService.uploadImage(file);
      const url = res?.url;
      if (url) {
        setForm((f) => ({
          ...f,
          imageUrls: f.imageUrls ? `${f.imageUrls}, ${url}` : url,
        }));
        toast.success('Image uploaded');
      }
    } catch (err) {
      toast.error(err?.message || 'Upload failed');
    } finally {
      setUploading(false);
      event.target.value = '';
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-ink">Products</h1>
        <Button size="sm" onClick={openCreate}>
          <FiPlus aria-hidden="true" /> New product
        </Button>
      </div>

      <div className="mt-4 flex gap-2">
        <div className="relative flex-1">
          <FiSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') load(0); }}
            placeholder="Search products"
            className="h-10 w-full rounded-xl border border-line bg-surface pl-9 pr-3 text-sm text-ink outline-none focus:border-accent focus:ring-2 focus:ring-accent/20"
          />
        </div>
        <Button variant="outline" size="sm" onClick={() => load(0)}>
          Search
        </Button>
      </div>

      {error && (
        <p className="mt-4 rounded-xl border border-danger/30 bg-danger/5 px-4 py-3 text-sm text-danger">{error}</p>
      )}

      <Card className="mt-4 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead className="border-b border-line bg-surface-alt text-[11px] uppercase tracking-[0.14em] text-muted">
              <tr>
                <th className="px-4 py-3">Image</th>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Brand</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Stock</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} className="px-4 py-8 text-center text-muted">Loading…</td></tr>
              ) : page.content.length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-8 text-center text-muted">No products found.</td></tr>
              ) : (
                page.content.map((p) => (
                  <tr key={p.id} className="border-b border-line last:border-0">
                    <td className="px-4 py-2">
                      <img src={p.imageUrls?.[0]} alt="" className="h-12 w-10 rounded-md bg-surface-alt object-cover" />
                    </td>
                    <td className="px-4 py-2 font-medium text-ink">{p.name}</td>
                    <td className="px-4 py-2 text-muted">{p.category} / {p.subCategory}</td>
                    <td className="px-4 py-2 text-muted">{p.brand || '—'}</td>
                    <td className="px-4 py-2 text-ink">₹{Number(p.price).toLocaleString('en-IN')}</td>
                    <td className="px-4 py-2 text-muted">{p.stock}</td>
                    <td className="px-4 py-2 text-right">
                      <button onClick={() => openEdit(p)} className="mr-2 inline-flex items-center gap-1 rounded-lg px-2 py-1 text-accent hover:bg-accent/5">
                        <FiEdit2 aria-hidden="true" className="h-3.5 w-3.5" /> Edit
                      </button>
                      <button onClick={() => handleDelete(p)} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-danger hover:bg-danger/5">
                        <FiTrash2 aria-hidden="true" className="h-3.5 w-3.5" /> Delete
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {page.totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between">
          <p className="text-[12px] text-muted">
            Page {page.page + 1} of {page.totalPages} ({page.totalElements} products)
          </p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page.page <= 0} onClick={() => load(page.page - 1)}>
              Prev
            </Button>
            <Button variant="outline" size="sm" disabled={page.page >= page.totalPages - 1} onClick={() => load(page.page + 1)}>
              Next
            </Button>
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit product' : 'New product'}
        size="lg"
        footer={
          <>
            <Button variant="ghost" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="text-[12px] font-medium text-ink">Name</label>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <label className="text-[12px] font-medium text-ink">Category</label>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="mt-1 h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink"
            >
              <option value="MEN">MEN</option>
              <option value="WOMEN">WOMEN</option>
            </select>
          </div>
          <div>
            <label className="text-[12px] font-medium text-ink">Subcategory</label>
            <Input value={form.subCategory} onChange={(e) => setForm({ ...form, subCategory: e.target.value })} />
          </div>
          <div>
            <label className="text-[12px] font-medium text-ink">Brand</label>
            <Input value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} />
          </div>
          <div>
            <label className="text-[12px] font-medium text-ink">Color</label>
            <Input value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} />
          </div>
          <div>
            <label className="text-[12px] font-medium text-ink">Price (INR)</label>
            <Input type="number" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
          </div>
          <div>
            <label className="text-[12px] font-medium text-ink">Stock</label>
            <Input type="number" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <label className="text-[12px] font-medium text-ink">Sizes (comma separated)</label>
            <Input value={form.sizes} onChange={(e) => setForm({ ...form, sizes: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <label className="text-[12px] font-medium text-ink">Image URLs (comma separated)</label>
            <Input value={form.imageUrls} onChange={(e) => setForm({ ...form, imageUrls: e.target.value })} />
            <div className="mt-2 flex items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line px-3 py-1.5 text-[12px] font-medium text-ink hover:bg-ink/[0.05]">
                <FiUpload aria-hidden="true" className="h-3.5 w-3.5" />
                {uploading ? 'Uploading…' : 'Upload image'}
                <input type="file" accept="image/*" className="hidden" onChange={handleUpload} disabled={uploading} />
              </label>
            </div>
          </div>
          <div className="sm:col-span-2">
            <label className="text-[12px] font-medium text-ink">Description</label>
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              rows={3}
              className="mt-1 w-full rounded-xl border border-line bg-canvas p-3 text-sm text-ink outline-none focus:border-accent focus:ring-4 focus:ring-accent/15"
            />
          </div>
          <div className="sm:col-span-2 flex items-center gap-2">
            <input
              id="active"
              type="checkbox"
              checked={form.active}
              onChange={(e) => setForm({ ...form, active: e.target.checked })}
            />
            <label htmlFor="active" className="text-[12px] font-medium text-ink">Active (visible in store)</label>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default AdminProducts;