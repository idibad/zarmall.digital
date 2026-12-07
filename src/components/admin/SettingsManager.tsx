import React, { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Database, Save, ShieldCheck } from 'lucide-react';
import { StoreSettings } from '../../types';
import { saveSettings } from '../../lib/dataService';
import { isFirebaseConfigured } from '../../lib/firebase';

interface SettingsManagerProps {
  settings: StoreSettings;
  onOpenUsers?: () => void;
}

export const SettingsManager: React.FC<SettingsManagerProps> = ({ settings, onOpenUsers }) => {
  const [form, setForm] = useState<StoreSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveSettings(form);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h2 className="font-editorial text-3xl font-medium text-[#2e2e2e]">Store Settings</h2>
        <p className="text-xs text-[#62605b]">
          Configure WhatsApp COD confirmations, delivery charges in PKR, and storefront messaging.
        </p>
      </div>

      {/* Live Backend Mode Card */}
      <div
        className={`flex items-start gap-3 rounded-2xl border p-4 ${
          isFirebaseConfigured
            ? 'border-[#3a8241]/30 bg-[#e8f2ea]'
            : 'border-[#c49231]/30 bg-[#f4efe4]'
        }`}
      >
        <Database
          className={`mt-0.5 h-5 w-5 shrink-0 ${
            isFirebaseConfigured ? 'text-[#345837]' : 'text-[#876424]'
          }`}
        />
        <div className="text-xs leading-relaxed">
          <div className="font-semibold text-[#2e2e2e]">
            {isFirebaseConfigured
              ? 'Connected to Live Firebase Firestore (Free Spark Tier)'
              : 'Running in Local Demo Mode (Browser Storage)'}
          </div>
          <p className="mt-1 text-[#4f4d48]">
            {isFirebaseConfigured
              ? 'All COD orders, customers, products, and settings sync in real time across devices.'
              : 'Orders and edits are currently saved in this browser so you can test everything immediately. Follow SETUP_GUIDE.md to paste your free Firebase keys and go live on your domain.'}
          </p>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-[24px] border border-[#dedcd6] bg-white p-6"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase">Store Name</label>
            <input
              value={form.storeName}
              onChange={(e) => setForm({ ...form, storeName: e.target.value })}
              className="w-full rounded-xl border border-[#dedcd6] bg-[#f6f4f0] px-3.5 py-2.5 text-sm outline-none focus:border-[#345837]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase">
              WhatsApp Number (923XXXXXXXXX)
            </label>
            <input
              value={form.whatsappNumber}
              onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })}
              placeholder="923418126442"
              className="w-full rounded-xl border border-[#dedcd6] bg-[#f6f4f0] px-3.5 py-2.5 text-sm outline-none focus:border-[#345837]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase">
              Flat Delivery Charge (PKR)
            </label>
            <input
              type="number"
              min={0}
              value={form.deliveryFee}
              onChange={(e) => setForm({ ...form, deliveryFee: Number(e.target.value) })}
              className="w-full rounded-xl border border-[#dedcd6] bg-[#f6f4f0] px-3.5 py-2.5 text-sm outline-none focus:border-[#345837]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase">
              Free Delivery Above (PKR)
            </label>
            <input
              type="number"
              min={0}
              value={form.freeDeliveryThreshold}
              onChange={(e) => setForm({ ...form, freeDeliveryThreshold: Number(e.target.value) })}
              className="w-full rounded-xl border border-[#dedcd6] bg-[#f6f4f0] px-3.5 py-2.5 text-sm outline-none focus:border-[#345837]"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold uppercase">
            Top Announcement Bar Text
          </label>
          <input
            value={form.announcementText}
            onChange={(e) => setForm({ ...form, announcementText: e.target.value })}
            className="w-full rounded-xl border border-[#dedcd6] bg-[#f6f4f0] px-3.5 py-2.5 text-sm outline-none focus:border-[#345837]"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold uppercase">
            COD Checkout Reassurance Note
          </label>
          <textarea
            rows={2}
            value={form.codNote}
            onChange={(e) => setForm({ ...form, codNote: e.target.value })}
            className="w-full resize-none rounded-xl border border-[#dedcd6] bg-[#f6f4f0] px-3.5 py-2.5 text-sm outline-none focus:border-[#345837]"
          />
        </div>

        <div className="flex items-center justify-between pt-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#3a8241]">
            {saved && (
              <>
                <CheckCircle2 className="h-4 w-4" /> Settings updated
              </>
            )}
          </span>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#345837] px-6 py-3 text-xs font-medium text-white hover:bg-[#2a472c]"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? 'Saving...' : 'Save Store Settings'}
          </button>
        </div>
      </form>

      {onOpenUsers && (
        <button
          type="button"
          onClick={onOpenUsers}
          className="flex w-full cursor-pointer items-center justify-between gap-4 rounded-[24px] border border-[#dedcd6] bg-white p-5 text-left transition hover:border-[#345837]"
        >
          <div className="flex items-center gap-3.5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#e8f2ea] text-[#345837]">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <div className="text-sm font-semibold text-[#2e2e2e]">
                Dashboard Team & User Logins
              </div>
              <p className="mt-0.5 text-xs text-[#62605b]">
                Add staff, managers, or co-owners directly inside ZARMALL without opening Firebase Console.
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0 text-[#345837]" />
        </button>
      )}
    </div>
  );
};
