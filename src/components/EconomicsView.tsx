import React, { useEffect, useState } from 'react';
import { Lock, Pencil, Wallet, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { EconomicProfile, Household } from '../types';

interface EconomicRow {
  household: Household;
  headName: string;
  activeMemberCount: number;
  economicProfile: EconomicProfile | null;
}

export const EconomicsView: React.FC = () => {
  const { apiFetch, permissions } = useAuth();
  const [items, setItems] = useState<EconomicRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingRow, setEditingRow] = useState<EconomicRow | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    incomeBracket: 'Rp 1.500.000 - Rp 3.000.000',
    monthlyIncomeEst: 2000000,
    welfareStatus: 'Sejahtera I',
    houseCondition: 'Permanen Baik',
    electricityWatt: '900 VA',
    waterSource: 'PDAM',
    assetsSummary: '',
    notes: '',
  });

  const loadEconomics = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ items: EconomicRow[] }>('/api/economics');
      setItems(res.items);
    } catch (err: any) {
      setError(err.message || 'Gagal memuat data ekonomi.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (permissions.canViewEconomic) {
      loadEconomics();
    } else {
      setLoading(false);
    }
  }, [permissions.canViewEconomic]);

  if (!permissions.canViewEconomic) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
        <Lock className="w-8 h-8 text-slate-400 mx-auto" />
        <h3 className="text-base font-semibold text-slate-900">
          Akses Data Ekonomi Terbatas
        </h3>
        <p className="text-sm text-slate-600 max-w-md mx-auto">
          Sesuai kebijakan privasi warga RT.01 RW.02, kondisi ekonomi keluarga
          hanya dapat dilihat oleh pengurus yang diberi wewenang.
        </p>
      </div>
    );
  }

  const openEdit = (row: EconomicRow) => {
    setEditingRow(row);
    const ep = row.economicProfile;
    setForm({
      incomeBracket: ep?.incomeBracket || 'Rp 1.500.000 - Rp 3.000.000',
      monthlyIncomeEst: ep?.monthlyIncomeEst ?? 2000000,
      welfareStatus: ep?.welfareStatus || 'Sejahtera I',
      houseCondition: ep?.houseCondition || 'Permanen Baik',
      electricityWatt: ep?.electricityWatt || '900 VA',
      waterSource: ep?.waterSource || 'PDAM',
      assetsSummary: ep?.assetsSummary || '',
      notes: ep?.notes || '',
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRow) return;
    setSaving(true);
    setError(null);
    try {
      await apiFetch(`/api/economics/${editingRow.household.id}`, {
        method: 'PUT',
        body: JSON.stringify(form),
      });
      setEditingRow(null);
      await loadEconomics();
    } catch (err: any) {
      setError(err.message || 'Gagal menyimpan kondisi ekonomi.');
    } finally {
      setSaving(false);
    }
  };

  const formatRupiah = (val: number) =>
    new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(val);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-slate-900">
          Kondisi Sosial Ekonomi Keluarga
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Data rahasia internal untuk pemetaan kesejahteraan dan ketepatan sasaran
          bantuan sosial warga.
        </p>
      </div>

      {error && (
        <div className="p-3.5 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg">
          {error}
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-sm text-slate-500">
            Memuat profil ekonomi keluarga...
          </div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Wallet className="w-8 h-8 text-slate-300 mx-auto" />
            <div className="text-sm font-medium text-slate-900">
              Belum ada Kartu Keluarga terdaftar
            </div>
            <p className="text-xs text-slate-500">
              Tambahkan Kartu Keluarga terlebih dahulu untuk mencatat profil ekonomi.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Kepala Keluarga &amp; No. KK</th>
                  <th className="py-3 px-4">Status Kesejahteraan</th>
                  <th className="py-3 px-4">Kisaran Penghasilan</th>
                  <th className="py-3 px-4">Kondisi Rumah &amp; Listrik</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {items.map((row) => {
                  const ep = row.economicProfile;
                  return (
                    <tr key={row.household.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">
                          {row.headName}
                        </div>
                        <div className="text-xs font-mono text-slate-500 tabular-nums">
                          {row.household.noKk} · {row.activeMemberCount} anggota
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs font-semibold">
                        {ep ? (
                          <span
                            className={
                              ep.welfareStatus === 'Pra-Sejahtera' ||
                              ep.welfareStatus === 'Rentan'
                                ? 'text-amber-700'
                                : 'text-teal-700'
                            }
                          >
                            {ep.welfareStatus}
                          </span>
                        ) : (
                          <span className="text-slate-400 font-normal">
                            Belum didata
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700 tabular-nums">
                        {ep ? (
                          <>
                            <div>{ep.incomeBracket}</div>
                            <div className="text-slate-500 font-mono">
                              Est. {formatRupiah(ep.monthlyIncomeEst)}/bln
                            </div>
                          </>
                        ) : (
                          '-'
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {ep
                          ? `${ep.houseCondition} · ${ep.electricityWatt} · ${ep.waterSource}`
                          : '-'}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEdit(row)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-700 hover:bg-teal-50 rounded-md cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          {ep ? 'Perbarui' : 'Isi Data'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editingRow && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Profil Ekonomi Keluarga
                </h3>
                <p className="text-xs text-slate-500">
                  {editingRow.headName} · KK {editingRow.household.noKk}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingRow(null)}
                className="p-1 text-slate-500 hover:text-slate-900"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Kategori Kesejahteraan
                  </label>
                  <select
                    value={form.welfareStatus}
                    onChange={(e) =>
                      setForm({ ...form, welfareStatus: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Pra-Sejahtera">Pra-Sejahtera</option>
                    <option value="Rentan">Rentan</option>
                    <option value="Sejahtera I">Sejahtera I</option>
                    <option value="Sejahtera II">Sejahtera II</option>
                    <option value="Mandiri">Mandiri</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Estimasi Penghasilan / Bulan (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={50000}
                    value={form.monthlyIncomeEst}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        monthlyIncomeEst: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Kisaran Penghasilan Keluarga
                </label>
                <select
                  value={form.incomeBracket}
                  onChange={(e) =>
                    setForm({ ...form, incomeBracket: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="< Rp 1.500.000">&lt; Rp 1.500.000</option>
                  <option value="Rp 1.500.000 - Rp 3.000.000">
                    Rp 1.500.000 - Rp 3.000.000
                  </option>
                  <option value="Rp 3.000.000 - Rp 5.000.000">
                    Rp 3.000.000 - Rp 5.000.000
                  </option>
                  <option value="> Rp 5.000.000">&gt; Rp 5.000.000</option>
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Kondisi Bangunan
                  </label>
                  <select
                    value={form.houseCondition}
                    onChange={(e) =>
                      setForm({ ...form, houseCondition: e.target.value })
                    }
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Permanen Baik">Permanen Baik</option>
                    <option value="Semi Permanen">Semi Permanen</option>
                    <option value="Perlu Renovasi">Perlu Renovasi</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Daya Listrik
                  </label>
                  <select
                    value={form.electricityWatt}
                    onChange={(e) =>
                      setForm({ ...form, electricityWatt: e.target.value })
                    }
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="450 VA">450 VA</option>
                    <option value="900 VA">900 VA</option>
                    <option value="1300 VA">1300 VA</option>
                    <option value="2200+ VA">2200+ VA</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Sumber Air
                  </label>
                  <select
                    value={form.waterSource}
                    onChange={(e) =>
                      setForm({ ...form, waterSource: e.target.value })
                    }
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="PDAM">PDAM</option>
                    <option value="Sumur Bor">Sumur Bor</option>
                    <option value="Sumur Gali">Sumur Gali</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Ringkasan Aset &amp; Tanggungan
                </label>
                <input
                  type="text"
                  value={form.assetsSummary}
                  onChange={(e) =>
                    setForm({ ...form, assetsSummary: e.target.value })
                  }
                  placeholder="Misal: 1 motor, 2 anak sekolah"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Catatan Survei Pengurus
                </label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingRow(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Profil Ekonomi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
