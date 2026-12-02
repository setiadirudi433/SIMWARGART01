import React, { useEffect, useState } from 'react';
import { HandHeart, Lock, Plus, Trash2, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type {
  AssistanceRecipient,
  Household,
  Resident,
  SocialAssistanceProgram,
} from '../types';

export const AssistanceView: React.FC = () => {
  const { apiFetch, permissions } = useAuth();
  const [programs, setPrograms] = useState<SocialAssistanceProgram[]>([]);
  const [recipients, setRecipients] = useState<AssistanceRecipient[]>([]);
  const [households, setHouseholds] = useState<Household[]>([]);
  const [residents, setResidents] = useState<Resident[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [programModalOpen, setProgramModalOpen] = useState(false);
  const [recipientModalOpen, setRecipientModalOpen] = useState(false);

  const [progForm, setProgForm] = useState({
    programName: '',
    programCode: '',
    provider: 'Kemensos RI',
    assistanceType: 'Tunai',
    period: '2026',
    quota: 10,
    description: '',
  });

  const [recForm, setRecForm] = useState({
    programId: '',
    householdId: '',
    residentId: '',
    distributionDate: new Date().toISOString().slice(0, 10),
    amountOrValue: '',
    status: 'Terdaftar',
    notes: '',
  });

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [assistRes, hhRes, resData] = await Promise.all([
        apiFetch<{
          programs: SocialAssistanceProgram[];
          recipients: AssistanceRecipient[];
        }>('/api/assistance'),
        apiFetch<{ households: Household[] }>('/api/households'),
        apiFetch<{ residents: Resident[] }>('/api/residents?status=Aktif'),
      ]);
      setPrograms(assistRes.programs);
      setRecipients(assistRes.recipients);
      setHouseholds(hhRes.households);
      setResidents(resData.residents);
    } catch (err: any) {
      setError(err.message || 'Gagal memuat data bantuan sosial.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (permissions.canViewEconomic) {
      loadAll();
    } else {
      setLoading(false);
    }
  }, [permissions.canViewEconomic]);

  if (!permissions.canViewEconomic) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
        <Lock className="w-8 h-8 text-slate-400 mx-auto" />
        <h3 className="text-base font-semibold text-slate-900">
          Akses Data Bantuan Sosial Terbatas
        </h3>
        <p className="text-sm text-slate-600 max-w-md mx-auto">
          Daftar program dan penerima bantuan sosial hanya dapat dikelola oleh
          pengurus RT.01 RW.02 yang berwenang.
        </p>
      </div>
    );
  }

  const handleCreateProgram = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch('/api/assistance/programs', {
        method: 'POST',
        body: JSON.stringify(progForm),
      });
      setProgramModalOpen(false);
      setProgForm({
        programName: '',
        programCode: '',
        provider: 'Kemensos RI',
        assistanceType: 'Tunai',
        period: '2026',
        quota: 10,
        description: '',
      });
      await loadAll();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleCreateRecipient = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch('/api/assistance/recipients', {
        method: 'POST',
        body: JSON.stringify({
          ...recForm,
          programId: Number(recForm.programId),
          householdId: recForm.householdId ? Number(recForm.householdId) : null,
          residentId: recForm.residentId ? Number(recForm.residentId) : null,
        }),
      });
      setRecipientModalOpen(false);
      await loadAll();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleStatusChange = async (id: number, status: string) => {
    try {
      await apiFetch(`/api/assistance/recipients/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await loadAll();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleDeleteRecipient = async (id: number) => {
    try {
      await apiFetch(`/api/assistance/recipients/${id}`, { method: 'DELETE' });
      await loadAll();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const programNameById = new Map(programs.map((p) => [p.id, p.programName]));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            Program &amp; Penyaluran Bantuan Sosial
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Pencatatan penerima bantuan terhubung dengan Kartu Keluarga dan identitas
            warga.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setProgramModalOpen(true)}
            className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap"
          >
            + Program Baru
          </button>
          <button
            type="button"
            onClick={() => {
              setRecForm({
                ...recForm,
                programId: programs[0]?.id ? String(programs[0].id) : '',
                householdId: households[0]?.id ? String(households[0].id) : '',
                residentId: residents[0]?.id ? String(residents[0].id) : '',
              });
              setRecipientModalOpen(true);
            }}
            disabled={programs.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Penerima
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg">
          {error}
        </div>
      )}

      {loading ? (
        <div className="p-8 bg-white border border-slate-200 rounded-xl text-sm text-slate-500">
          Memuat program bantuan sosial...
        </div>
      ) : (
        <>
          {/* Program Summary Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {programs.length === 0 ? (
              <div className="md:col-span-3 bg-white border border-slate-200 rounded-xl p-8 text-center space-y-2">
                <HandHeart className="w-8 h-8 text-slate-300 mx-auto" />
                <div className="text-sm font-medium text-slate-900">
                  Belum ada program bantuan sosial
                </div>
                <p className="text-xs text-slate-500">
                  Tambahkan program bantuan (PKH, BPNT, BLT, Dana RT) terlebih dahulu.
                </p>
              </div>
            ) : (
              programs.map((p) => {
                const count = recipients.filter((r) => r.programId === p.id).length;
                return (
                  <div
                    key={p.id}
                    className="bg-white border border-slate-200 rounded-xl p-5 space-y-2"
                  >
                    <div className="text-xs font-mono text-teal-700 font-semibold">
                      {p.programCode} · {p.assistanceType}
                    </div>
                    <div className="text-sm font-semibold text-slate-900">
                      {p.programName}
                    </div>
                    <div className="text-xs text-slate-500">
                      {p.provider} · Periode {p.period}
                    </div>
                    <div className="pt-2 border-t border-slate-100 text-xs text-slate-700 font-mono tabular-nums">
                      Penerima: {count} / Kuota {p.quota}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Recipients Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 text-sm font-semibold text-slate-900">
              Daftar Penerima Bantuan ({recipients.length})
            </div>
            {recipients.length === 0 ? (
              <div className="p-6 text-xs text-slate-500">
                Belum ada penerima bantuan yang didaftarkan.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      <th className="py-3 px-4">Program</th>
                      <th className="py-3 px-4">Penerima &amp; KK</th>
                      <th className="py-3 px-4">Tanggal</th>
                      <th className="py-3 px-4">Nominal / Paket</th>
                      <th className="py-3 px-4">Status Penyaluran</th>
                      <th className="py-3 px-4 text-right">Hapus</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {recipients.map((rec) => (
                      <tr key={rec.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 text-xs font-medium text-slate-900">
                          {programNameById.get(rec.programId) ||
                            `Program #${rec.programId}`}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-900">
                            {rec.residentName || 'Perwakilan Keluarga'}
                          </div>
                          <div className="text-xs font-mono text-slate-500 tabular-nums">
                            KK: {rec.noKk || '-'} · {rec.address || ''}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs font-mono text-slate-600 tabular-nums">
                          {rec.distributionDate}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-800">
                          {rec.amountOrValue}
                        </td>
                        <td className="py-3 px-4">
                          <select
                            value={rec.status}
                            onChange={(e) =>
                              handleStatusChange(rec.id, e.target.value)
                            }
                            className="px-2.5 py-1 text-xs bg-white border border-slate-300 rounded-md"
                          >
                            <option value="Terdaftar">Terdaftar</option>
                            <option value="Disalurkan">Disalurkan</option>
                            <option value="Selesai">Selesai</option>
                          </select>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteRecipient(rec.id)}
                            className="p-1 text-slate-400 hover:text-red-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* Program Modal */}
      {programModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                Tambah Program Bantuan Sosial
              </h3>
              <button
                type="button"
                onClick={() => setProgramModalOpen(false)}
                className="p-1 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateProgram} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nama Program
                  </label>
                  <input
                    type="text"
                    required
                    value={progForm.programName}
                    onChange={(e) =>
                      setProgForm({ ...progForm, programName: e.target.value })
                    }
                    placeholder="Bansos Sembako RT"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Kode Program
                  </label>
                  <input
                    type="text"
                    required
                    value={progForm.programCode}
                    onChange={(e) =>
                      setProgForm({ ...progForm, programCode: e.target.value })
                    }
                    placeholder="BPNT-2026"
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Penyelenggara
                  </label>
                  <input
                    type="text"
                    value={progForm.provider}
                    onChange={(e) =>
                      setProgForm({ ...progForm, provider: e.target.value })
                    }
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Jenis
                  </label>
                  <select
                    value={progForm.assistanceType}
                    onChange={(e) =>
                      setProgForm({
                        ...progForm,
                        assistanceType: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Tunai">Tunai</option>
                    <option value="Sembako">Sembako</option>
                    <option value="Kesehatan">Kesehatan</option>
                    <option value="Pendidikan">Pendidikan</option>
                    <option value="Lainnya">Lainnya</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Kuota KPM
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={progForm.quota}
                    onChange={(e) =>
                      setProgForm({
                        ...progForm,
                        quota: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Periode Penyaluran
                </label>
                <input
                  type="text"
                  required
                  value={progForm.period}
                  onChange={(e) =>
                    setProgForm({ ...progForm, period: e.target.value })
                  }
                  placeholder="Triwulan IV 2026"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setProgramModalOpen(false)}
                  className="px-4 py-2 text-xs bg-slate-100 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 rounded-lg"
                >
                  Simpan Program
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Recipient Modal */}
      {recipientModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                Daftarkan Penerima Bantuan
              </h3>
              <button
                type="button"
                onClick={() => setRecipientModalOpen(false)}
                className="p-1 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateRecipient} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Program Bantuan
                </label>
                <select
                  required
                  value={recForm.programId}
                  onChange={(e) =>
                    setRecForm({ ...recForm, programId: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {programs.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.programName} ({p.period})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Kartu Keluarga Penerima
                </label>
                <select
                  value={recForm.householdId}
                  onChange={(e) =>
                    setRecForm({ ...recForm, householdId: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="">-- Pilih KK --</option>
                  {households.map((hh) => (
                    <option key={hh.id} value={hh.id}>
                      {hh.noKk} · {hh.headName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nama Warga Penerima
                </label>
                <select
                  value={recForm.residentId}
                  onChange={(e) =>
                    setRecForm({ ...recForm, residentId: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="">-- Pilih Warga --</option>
                  {residents.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.fullName} (NIK {r.nik})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tanggal Penyaluran
                  </label>
                  <input
                    type="date"
                    required
                    value={recForm.distributionDate}
                    onChange={(e) =>
                      setRecForm({
                        ...recForm,
                        distributionDate: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nominal / Bentuk Bantuan
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Rp 300.000 / Paket Beras 10kg"
                    value={recForm.amountOrValue}
                    onChange={(e) =>
                      setRecForm({ ...recForm, amountOrValue: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setRecipientModalOpen(false)}
                  className="px-4 py-2 text-xs bg-slate-100 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 rounded-lg"
                >
                  Simpan Penerima
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
