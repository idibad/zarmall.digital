import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CloudUpload,
  Edit3,
  Plus,
  Save,
  Search,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import { ColorVariant, Product, ProductCategory } from '../../types';
import { formatPKR } from '../../lib/format';
import {
  deleteProduct,
  saveProduct,
  seedProductsToFirebase,
  syncSeoProductNamesToFirebase,
} from '../../lib/dataService';
import { SEED_PRODUCTS } from '../../data/seedProducts';
import { isFirebaseConfigured } from '../../lib/firebase';

interface ProductsManagerProps {
  products: Product[];
}

const IMAGE_PRESETS = [
  { label: 'Porcelain Tea & Coffee Mugs (6 Pc)', path: './images/products/438303754-1.jpg' },
  { label: 'Large 500ml Tea & Soup Mugs', path: './images/products/438224278-1.jpg' },
  { label: 'Bone China Green Tea Cups (100ml)', path: './images/products/927467311-1.jpg' },
  { label: 'Fine Bone China Tea Cups (130ml)', path: './images/products/497139902-1.jpg' },
  { label: 'Stoneware Tumbler & Glass Set', path: './images/products/497205819-1.jpg' },
  { label: '10" Porcelain Rice Dinner Plates', path: './images/products/456070262-1.jpg' },
  { label: '8" Embossed Quarter Plates', path: './images/products/927461667-1.jpg' },
  { label: '7" Black Square Dessert Plates', path: './images/products/537808447-1.jpg' },
  { label: '6" Floral Bone China Plates', path: './images/products/537815295-1.jpg' },
  { label: 'Golden Printed Saucers Set', path: './images/products/620866844-1.jpg' },
];

function createBlankProduct(): Product {
  const ts = Date.now();
  return {
    id: `zrm-prod-${ts}`,
    sku: `ZRM-${String(ts).slice(-4)}`,
    name: '',
    subtitle: 'Set of 2 · Stoneware',
    category: 'cups',
    price: 2400,
    description: '',
    material: 'High-fired lead-free stoneware',
    dimensions: '',
    care: 'Microwave & dishwasher safe',
    image: './images/products/438303754-1.jpg',
    badge: '',
    featured: false,
    inStock: true,
    colors: [
      { id: 'ivory', name: 'Ivory Stone', hex: '#dedcd6', inStock: true },
      { id: 'forest', name: 'Forest Matte', hex: '#345837', inStock: true },
    ],
    createdAt: new Date().toISOString(),
  };
}

export const ProductsManager: React.FC<ProductsManagerProps> = ({ products }) => {
  const [catFilter, setCatFilter] = useState<'all' | ProductCategory>('all');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Product | null>(null);
  const [isNewProduct, setIsNewProduct] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState('');
  const [seeding, setSeeding] = useState(false);
  const [updatingSeo, setUpdatingSeo] = useState(false);
  const [seedMessage, setSeedMessage] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (catFilter !== 'all' && p.category !== catFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.subtitle.toLowerCase().includes(q)
      );
    });
  }, [products, catFilter, search]);

  const openAddPage = () => {
    setIsNewProduct(true);
    setEditing(createBlankProduct());
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openEditPage = (product: Product) => {
    setIsNewProduct(false);
    setEditing(JSON.parse(JSON.stringify(product)));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleStock = async (product: Product) => {
    await saveProduct({ ...product, inStock: !product.inStock });
  };

  const handleToggleFeatured = async (product: Product) => {
    await saveProduct({ ...product, featured: !product.featured });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.name.trim()) return;
    setSaving(true);
    try {
      await saveProduct(editing);
      setEditing(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!window.confirm(`Delete "${name}" from the catalog?`)) return;
    setActionError('');
    setDeletingId(id);
    try {
      await deleteProduct(id);
      if (editing?.id === id) setEditing(null);
      setSeedMessage(`Deleted "${name}" from catalog.`);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? `Could not delete product: ${err.message}`
          : 'Could not delete product. Please verify you are signed in.'
      );
    } finally {
      setDeletingId(null);
    }
  };

  const handleAddColor = () => {
    if (!editing) return;
    const newColor: ColorVariant = {
      id: `col-${Date.now()}`,
      name: 'Sage Glaze',
      hex: '#3a8241',
      inStock: true,
    };
    setEditing({ ...editing, colors: [...editing.colors, newColor] });
  };

  const handleUpdateColor = (idx: number, patch: Partial<ColorVariant>) => {
    if (!editing) return;
    const next = editing.colors.map((c, i) => (i === idx ? { ...c, ...patch } : c));
    setEditing({ ...editing, colors: next });
  };

  const handleRemoveColor = (idx: number) => {
    if (!editing) return;
    setEditing({ ...editing, colors: editing.colors.filter((_, i) => i !== idx) });
  };

  const handleSeedFirebase = async () => {
    setSeeding(true);
    setSeedMessage('');
    try {
      const count = await seedProductsToFirebase();
      setSeedMessage(`Synced ${count} crockery products to Firestore.`);
    } catch (err) {
      setSeedMessage(err instanceof Error ? err.message : 'Failed to sync products.');
    } finally {
      setSeeding(false);
    }
  };

  // ==================== FULL-PAGE ADD / EDIT PRODUCT VIEW ====================
  if (editing) {
    return (
      <form onSubmit={handleSave} className="animate-fade-up space-y-6 pb-10">
        {/* Top Clean Page Header */}
        <div className="flex flex-col gap-4 border-b border-[#dedcd6] pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#62605b] transition hover:text-[#2e2e2e]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Products
            </button>
            <h1 className="mt-2 font-editorial text-3xl font-medium text-[#2e2e2e] sm:text-4xl">
              {isNewProduct ? 'Add New Crockery Piece' : `Edit ${editing.name || 'Product'}`}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {!isNewProduct && (
              <button
                type="button"
                onClick={() => handleDelete(editing.id, editing.name)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#b8463f]/30 bg-white px-4 py-2.5 text-xs font-medium text-[#8a322d] hover:bg-[#f5e7e6]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
            )}
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="cursor-pointer rounded-full border border-[#dedcd6] bg-white px-5 py-2.5 text-xs font-medium text-[#2e2e2e] hover:border-[#2e2e2e]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#345837] px-6 py-2.5 text-xs font-semibold text-[#f6f4f0] transition hover:bg-[#2a472c] disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Saving...' : isNewProduct ? 'Publish Product' : 'Save Changes'}
            </button>
          </div>
        </div>

        {/* Clean 2-Column Workspace: Left Form Sections, Right Live Preview & Availability */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Main Form Column */}
          <div className="space-y-6 lg:col-span-8">
            {/* Section 1: Product Basics */}
            <section className="rounded-[24px] border border-[#dedcd6] bg-white p-5 sm:p-6">
              <h2 className="font-editorial text-2xl font-medium text-[#2e2e2e]">
                Basic Details
              </h2>
              <p className="mt-0.5 text-xs text-[#62605b]">
                Name, category, and stoneware description shown on the storefront.
              </p>

              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-semibold tracking-[0.06em] text-[#2e2e2e] uppercase">
                    Product Name *
                  </label>
                  <input
                    required
                    value={editing.name}
                    onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                    placeholder="e.g., Noor Speckled Chai Cup & Saucer Duo"
                    className="w-full rounded-xl border border-[#dedcd6] bg-[#f6f4f0]/70 px-4 py-3 text-base outline-none transition focus:border-[#345837] focus:bg-white sm:text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold tracking-[0.06em] text-[#2e2e2e] uppercase">
                    Subtitle
                  </label>
                  <input
                    value={editing.subtitle}
                    onChange={(e) => setEditing({ ...editing, subtitle: e.target.value })}
                    placeholder="Set of 2 · 180ml Stoneware"
                    className="w-full rounded-xl border border-[#dedcd6] bg-[#f6f4f0]/70 px-4 py-3 text-base outline-none transition focus:border-[#345837] focus:bg-white sm:text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold tracking-[0.06em] text-[#2e2e2e] uppercase">
                    Category
                  </label>
                  <select
                    value={editing.category}
                    onChange={(e) =>
                      setEditing({ ...editing, category: e.target.value as ProductCategory })
                    }
                    className="w-full rounded-xl border border-[#dedcd6] bg-[#f6f4f0]/70 px-4 py-3 text-base outline-none transition focus:border-[#345837] focus:bg-white sm:text-sm"
                  >
                    <option value="cups">Cups</option>
                    <option value="plates">Plates</option>
                    <option value="bowls">Bowls</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-semibold tracking-[0.06em] text-[#2e2e2e] uppercase">
                    Description
                  </label>
                  <textarea
                    rows={3}
                    value={editing.description}
                    onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                    placeholder="Short, serene editorial description of the piece..."
                    className="w-full resize-none rounded-xl border border-[#dedcd6] bg-[#f6f4f0]/70 px-4 py-3 text-base outline-none transition focus:border-[#345837] focus:bg-white sm:text-sm"
                  />
                </div>
              </div>
            </section>

            {/* Section 2: Pricing & Inventory */}
            <section className="rounded-[24px] border border-[#dedcd6] bg-white p-5 sm:p-6">
              <h2 className="font-editorial text-2xl font-medium text-[#2e2e2e]">
                Pricing (PKR) & SKU
              </h2>

              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold tracking-[0.06em] text-[#2e2e2e] uppercase">
                    Price (PKR) *
                  </label>
                  <input
                    type="number"
                    required
                    min={100}
                    value={editing.price}
                    onChange={(e) => setEditing({ ...editing, price: Number(e.target.value) })}
                    className="w-full rounded-xl border border-[#dedcd6] bg-[#f6f4f0]/70 px-4 py-3 text-base outline-none transition focus:border-[#345837] focus:bg-white sm:text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold tracking-[0.06em] text-[#62605b] uppercase">
                    Compare-At Price
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={editing.compareAtPrice ?? ''}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        compareAtPrice: e.target.value ? Number(e.target.value) : undefined,
                      })
                    }
                    placeholder="Optional original price"
                    className="w-full rounded-xl border border-[#dedcd6] bg-[#f6f4f0]/70 px-4 py-3 text-base outline-none transition focus:border-[#345837] focus:bg-white sm:text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold tracking-[0.06em] text-[#2e2e2e] uppercase">
                    SKU Code
                  </label>
                  <input
                    value={editing.sku}
                    onChange={(e) => setEditing({ ...editing, sku: e.target.value })}
                    className="w-full rounded-xl border border-[#dedcd6] bg-[#f6f4f0]/70 px-4 py-3 font-mono text-base outline-none transition focus:border-[#345837] focus:bg-white sm:text-sm"
                  />
                </div>
              </div>
            </section>

            {/* Section 3: Photography */}
            <section className="rounded-[24px] border border-[#dedcd6] bg-white p-5 sm:p-6">
              <h2 className="font-editorial text-2xl font-medium text-[#2e2e2e]">
                Product Photo
              </h2>
              <p className="mt-0.5 text-xs text-[#62605b]">
                Pick a built-in Zarmall studio photo or paste any hosted image URL.
              </p>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <select
                  value={IMAGE_PRESETS.some((p) => p.path === editing.image) ? editing.image : ''}
                  onChange={(e) => {
                    if (e.target.value) setEditing({ ...editing, image: e.target.value });
                  }}
                  className="rounded-xl border border-[#dedcd6] bg-[#f6f4f0]/70 px-4 py-3 text-base outline-none focus:border-[#345837] sm:text-sm"
                >
                  <option value="">Choose Studio Photo...</option>
                  {IMAGE_PRESETS.map((p) => (
                    <option key={p.path} value={p.path}>
                      {p.label}
                    </option>
                  ))}
                </select>
                <input
                  value={editing.image}
                  onChange={(e) => setEditing({ ...editing, image: e.target.value })}
                  placeholder="./images/... or https://..."
                  className="rounded-xl border border-[#dedcd6] bg-[#f6f4f0]/70 px-4 py-3 text-base outline-none focus:border-[#345837] focus:bg-white sm:text-sm"
                />
              </div>
            </section>

            {/* Section 4: Color Variants Only */}
            <section className="rounded-[24px] border border-[#dedcd6] bg-white p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-editorial text-2xl font-medium text-[#2e2e2e]">
                    Color Variants
                  </h2>
                  <p className="mt-0.5 text-xs text-[#62605b]">
                    Glaze colors only—leave empty if this piece comes in a single finish.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddColor}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#dedcd6] bg-[#f6f4f0] px-4 py-2 text-xs font-medium text-[#2e2e2e] hover:border-[#345837]"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Glaze Color
                </button>
              </div>

              {editing.colors.length === 0 ? (
                <div className="mt-4 rounded-2xl border border-dashed border-[#dedcd6] px-4 py-6 text-center text-xs text-[#62605b]">
                  No color variants added (single standard finish).
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  {editing.colors.map((c, idx) => (
                    <div
                      key={c.id}
                      className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#dedcd6]/80 bg-[#f6f4f0]/55 p-3"
                    >
                      <input
                        type="color"
                        value={c.hex}
                        onChange={(e) => handleUpdateColor(idx, { hex: e.target.value })}
                        aria-label="Glaze hex color"
                        className="h-10 w-10 shrink-0 cursor-pointer rounded-xl border border-[#dedcd6] bg-white p-1"
                      />
                      <input
                        value={c.name}
                        onChange={(e) => handleUpdateColor(idx, { name: e.target.value })}
                        placeholder="Glaze Name (e.g., Forest Matte)"
                        className="min-w-[140px] flex-1 rounded-xl border border-[#dedcd6] bg-white px-3.5 py-2 text-base outline-none focus:border-[#345837] sm:text-sm"
                      />
                      <select
                        value={c.image ?? ''}
                        onChange={(e) =>
                          handleUpdateColor(idx, { image: e.target.value || undefined })
                        }
                        className="rounded-xl border border-[#dedcd6] bg-white px-3 py-2 text-xs outline-none"
                      >
                        <option value="">Default Photo</option>
                        {IMAGE_PRESETS.map((p) => (
                          <option key={p.path} value={p.path}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                      <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#2e2e2e]">
                        <input
                          type="checkbox"
                          checked={c.inStock}
                          onChange={(e) => handleUpdateColor(idx, { inStock: e.target.checked })}
                          className="accent-[#345837]"
                        />
                        In Stock
                      </label>
                      <button
                        type="button"
                        onClick={() => handleRemoveColor(idx)}
                        aria-label="Remove color"
                        className="cursor-pointer rounded-full p-2 text-[#62605b] hover:bg-[#f5e7e6] hover:text-[#8a322d]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Section 5: Ceramic Specs */}
            <section className="rounded-[24px] border border-[#dedcd6] bg-white p-5 sm:p-6">
              <h2 className="font-editorial text-2xl font-medium text-[#2e2e2e]">
                Specifications & Care
              </h2>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase">Material</label>
                  <input
                    value={editing.material}
                    onChange={(e) => setEditing({ ...editing, material: e.target.value })}
                    className="w-full rounded-xl border border-[#dedcd6] bg-[#f6f4f0]/70 px-3.5 py-2.5 text-base outline-none focus:border-[#345837] focus:bg-white sm:text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase">Dimensions</label>
                  <input
                    value={editing.dimensions}
                    onChange={(e) => setEditing({ ...editing, dimensions: e.target.value })}
                    placeholder="e.g., 27 cm diameter"
                    className="w-full rounded-xl border border-[#dedcd6] bg-[#f6f4f0]/70 px-3.5 py-2.5 text-base outline-none focus:border-[#345837] focus:bg-white sm:text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase">Care</label>
                  <input
                    value={editing.care}
                    onChange={(e) => setEditing({ ...editing, care: e.target.value })}
                    className="w-full rounded-xl border border-[#dedcd6] bg-[#f6f4f0]/70 px-3.5 py-2.5 text-base outline-none focus:border-[#345837] focus:bg-white sm:text-sm"
                  />
                </div>
              </div>
            </section>
          </div>

          {/* Right Sidebar Column: Live Card Preview & Status */}
          <div className="space-y-6 lg:col-span-4">
            {/* Visibility & Badge */}
            <section className="rounded-[24px] border border-[#dedcd6] bg-white p-5">
              <h3 className="font-editorial text-xl font-medium text-[#2e2e2e]">
                Status & Highlight
              </h3>

              <div className="mt-4 space-y-3">
                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#dedcd6] bg-[#f6f4f0]/60 px-4 py-3 text-xs font-medium">
                  <span>Available in Stock</span>
                  <input
                    type="checkbox"
                    checked={editing.inStock}
                    onChange={(e) => setEditing({ ...editing, inStock: e.target.checked })}
                    className="h-4 w-4 accent-[#345837]"
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#dedcd6] bg-[#f6f4f0]/60 px-4 py-3 text-xs font-medium">
                  <span>Show First (Featured)</span>
                  <input
                    type="checkbox"
                    checked={Boolean(editing.featured)}
                    onChange={(e) => setEditing({ ...editing, featured: e.target.checked })}
                    className="h-4 w-4 accent-[#345837]"
                  />
                </label>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase">
                    Editorial Badge (Optional)
                  </label>
                  <input
                    value={editing.badge ?? ''}
                    onChange={(e) => setEditing({ ...editing, badge: e.target.value })}
                    placeholder="Bestseller, Signature, New"
                    className="w-full rounded-xl border border-[#dedcd6] bg-[#f6f4f0]/70 px-3.5 py-2.5 text-base outline-none focus:border-[#345837] focus:bg-white sm:text-sm"
                  />
                </div>
              </div>
            </section>

            {/* Live Storefront Card Preview */}
            <section className="rounded-[24px] border border-[#dedcd6] bg-white p-5">
              <div className="mb-3 text-[11px] font-semibold tracking-[0.12em] text-[#62605b] uppercase">
                Live Card Preview
              </div>
              <div className="overflow-hidden rounded-[20px] border border-[#dedcd6] bg-[#efede7]/70">
                <div className="relative aspect-[4/4] bg-[#dedcd6]">
                  <img
                    src={editing.image || './images/products/438303754-1.jpg'}
                    alt="Preview"
                    className="h-full w-full object-cover"
                  />
                  {editing.badge && (
                    <span className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full bg-[#f6f4f0]/95 px-2.5 py-1 text-[10px] font-semibold uppercase">
                      <span className="h-1.5 w-1.5 rotate-45 bg-[#40ad4b]" />
                      {editing.badge}
                    </span>
                  )}
                </div>
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[10px] tracking-[0.12em] text-[#62605b] uppercase">
                        {editing.subtitle || 'Stoneware'}
                      </p>
                      <h4 className="mt-0.5 font-editorial text-xl font-medium text-[#2e2e2e]">
                        {editing.name || 'Untitled Crockery Piece'}
                      </h4>
                    </div>
                    <span className="shrink-0 text-sm font-semibold text-[#2e2e2e]">
                      {formatPKR(editing.price || 0)}
                    </span>
                  </div>
                  {editing.colors.length > 0 && (
                    <div className="mt-3 flex items-center gap-1.5 border-t border-[#dedcd6] pt-3">
                      {editing.colors.map((c) => (
                        <span
                          key={c.id}
                          className="h-4 w-4 rounded-full border border-black/15"
                          style={{ backgroundColor: c.hex }}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </section>
          </div>
        </div>
      </form>
    );
  }

  // ==================== CLEAN CATALOG LIST VIEW ====================
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-editorial text-3xl font-medium text-[#2e2e2e] sm:text-4xl">
            Products ({products.length})
          </h1>
          <p className="text-xs text-[#62605b]">
            Manage your stoneware catalog, PKR pricing, stock, and glaze color variants.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isFirebaseConfigured && (
            <>
              <button
                type="button"
                disabled={updatingSeo}
                onClick={async () => {
                  setActionError('');
                  setUpdatingSeo(true);
                  try {
                    const count = await syncSeoProductNamesToFirebase();
                    setSeedMessage(
                      `Updated SEO names & descriptions on ${count} live product(s) without restoring deleted items.`
                    );
                  } catch (err) {
                    setActionError(
                      err instanceof Error ? err.message : 'Could not update SEO titles.'
                    );
                  } finally {
                    setUpdatingSeo(false);
                  }
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#345837]/35 bg-[#e8f2ea]/70 px-4 py-2.5 text-xs font-semibold text-[#345837] hover:bg-[#e8f2ea] disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {updatingSeo ? 'Updating SEO...' : 'Apply SEO Titles'}
              </button>
              <button
                type="button"
                disabled={seeding}
                onClick={handleSeedFirebase}
                className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#dedcd6] bg-white px-4 py-2.5 text-xs font-medium text-[#2e2e2e] hover:border-[#345837]"
              >
                <CloudUpload className="h-3.5 w-3.5 text-[#345837]" />
                {seeding ? 'Syncing...' : `Sync All ${SEED_PRODUCTS.length} Products`}
              </button>
            </>
          )}
          <button
            type="button"
            onClick={openAddPage}
            className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#345837] px-5 py-2.5 text-xs font-semibold text-[#f6f4f0] hover:bg-[#2a472c]"
          >
            <Plus className="h-4 w-4" />
            Add Product
          </button>
        </div>
      </div>

      {actionError && (
        <div className="rounded-xl border border-[#b8463f]/30 bg-[#f5e7e6] px-4 py-2.5 text-xs font-medium text-[#8a322d]">
          {actionError}
        </div>
      )}

      {seedMessage && (
        <div className="rounded-xl border border-[#3a8241]/30 bg-[#e8f2ea] px-4 py-2.5 text-xs font-medium text-[#345837]">
          {seedMessage}
        </div>
      )}

      {/* Filter & Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1 sm:pb-0">
          {(['all', 'cups', 'plates', 'bowls'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCatFilter(cat)}
              className={`shrink-0 cursor-pointer rounded-full px-4 py-1.5 text-xs font-medium capitalize transition ${
                catFilter === cat
                  ? 'bg-[#2e2e2e] text-[#f6f4f0]'
                  : 'border border-[#dedcd6] bg-white text-[#62605b] hover:text-[#2e2e2e]'
              }`}
            >
              {cat} (
              {cat === 'all' ? products.length : products.filter((p) => p.category === cat).length})
            </button>
          ))}
        </div>

        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#62605b]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search SKU or name..."
            className="w-full rounded-full border border-[#dedcd6] bg-white py-2 pr-4 pl-10 text-base outline-none focus:border-[#345837] sm:text-sm"
          />
        </div>
      </div>

      {/* Product Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {filtered.map((product) => (
          <div
            key={product.id}
            className="flex gap-4 rounded-[22px] border border-[#dedcd6] bg-white p-4 transition hover:border-[#b9b5aa]"
          >
            <img
              src={product.image}
              alt={product.name}
              className="h-28 w-24 shrink-0 rounded-2xl object-cover bg-[#dedcd6]"
            />

            <div className="flex min-w-0 flex-1 flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-mono text-[10px] font-semibold text-[#62605b] uppercase">
                      {product.sku} · {product.category}
                    </span>
                    <h3 className="truncate font-editorial text-xl font-medium text-[#2e2e2e]">
                      {product.name}
                    </h3>
                  </div>
                  <div className="shrink-0 text-right text-sm font-semibold text-[#2e2e2e]">
                    {formatPKR(product.price)}
                  </div>
                </div>

                {/* Color dots */}
                <div className="mt-2 flex items-center gap-1.5">
                  {product.colors.map((c) => (
                    <span
                      key={c.id}
                      title={c.name}
                      className="h-4 w-4 rounded-full border border-black/15"
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                  <span className="ml-1 text-[11px] text-[#62605b]">
                    {product.colors.length} color(s)
                  </span>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#dedcd6]/70 pt-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggleStock(product)}
                    className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-semibold ${
                      product.inStock
                        ? 'bg-[#e2f5e6] text-[#24632b]'
                        : 'bg-[#f5e7e6] text-[#8a322d]'
                    }`}
                  >
                    {product.inStock ? 'In Stock' : 'Sold Out'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleFeatured(product)}
                    title="Toggle Featured"
                    className={`cursor-pointer rounded-full p-1.5 ${
                      product.featured
                        ? 'bg-[#f4efe4] text-[#c49231]'
                        : 'bg-[#efede7] text-[#9a968d]'
                    }`}
                  >
                    <Star className="h-3.5 w-3.5 fill-current" />
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEditPage(product)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#dedcd6] bg-[#f6f4f0] px-3.5 py-1.5 text-xs font-medium text-[#2e2e2e] hover:border-[#2e2e2e]"
                  >
                    <Edit3 className="h-3 w-3" />
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={deletingId === product.id}
                    onClick={() => handleDelete(product.id, product.name)}
                    aria-label="Delete product"
                    className="cursor-pointer rounded-full p-1.5 text-[#62605b] hover:bg-[#f5e7e6] hover:text-[#8a322d] disabled:opacity-40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
