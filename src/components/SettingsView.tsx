import React, { useEffect, useState } from 'react';
import { Database, Download, Shield, UserPlus, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { ActivityLog, Profile } from '../types';

export const SettingsView: React.FC = () => {
  const { apiFetch, permissions, profile: currentProfile } = useAuth();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteForm, setInviteForm] = useState({
    email: '',
    fullName: '',
    role: 'sekretaris',
    positionTitle: 'Sekretaris RT.01 RW.02',
    phone: '',
    canViewEconomic: true,
  });

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const logRes = await apiFetch<{ logs: ActivityLog[] }>('/api/activity-logs');
      setLogs(logRes.logs);

      if (permissions.canManageUsers) {
        const profRes = await apiFetch<{ profiles: Profile[] }>('/api/profiles');
        setProfiles(profRes.profiles);
      }
    } catch (err: any) {
      setError(err.message || 'Gagal memuat pengaturan pengurus.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [permissions.canManageUsers]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    try {
      await apiFetch('/api/profiles/invite', {
        method: 'POST',
        body: JSON.stringify(inviteForm),
      });
      setInviteOpen(false);
      setInviteForm({
        email: '',
        fullName: '',
        role: 'sekretaris',
        positionTitle: 'Sekretaris RT.01 RW.02',
        phone: '',
        canViewEconomic: true,
      });
      setNotice('Akun pengurus berhasil ditambahkan dan diaktifkan.');
      await loadAll();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleUpdateProfile = async (
    id: number,
    patch: Partial<{ role: string; canViewEconomic: boolean; isActive: boolean }>
  ) => {
    setError(null);
    try {
      await apiFetch(`/api/profiles/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      await loadAll();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleExportBackup = async () => {
    setError(null);
    try {
      const data = await apiFetch('/api/backup/export');
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `backup-sim-warga-rt01-rw02-${new Date()
        .toISOString()
        .slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setNotice('Salinan cadangan data warga berhasil diunduh.');
    } catch (err: any) {
      setError(err.message || 'Gagal mengunduh backup.');
    }
  };

  const handleSeedDemo = async () => {
    setError(null);
    setNotice(null);
    try {
      const res = await apiFetch<{ insertedCount: number }>('/api/seed-demo', {
        method: 'POST',
      });
      setNotice(
        `Berhasil memuat ${res.insertedCount} warga simulasi (3 generasi lengkap dengan KK, silsilah, surat, dan bansos).`
      );
      await loadAll();
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            Manajemen Pengurus, Hak Akses &amp; Audit
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Atur akun pengurus yang berhak masuk, izin akses data ekonomi/bansos,
            dan pencadangan database.
          </p>
        </div>
        {permissions.canManageUsers && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSeedDemo}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap"
            >
              <Database className="w-3.5 h-3.5" />
              Muat Data Simulasi Uji
            </button>
            <button
              type="button"
              onClick={handleExportBackup}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Ekspor Backup JSON
            </button>
            <button
              type="button"
              onClick={() => setInviteOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Tambah Pengurus
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="p-3.5 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg">
          {error}
        </div>
      )}
      {notice && (
        <div className="p-3.5 text-sm text-teal-800 bg-teal-50 border border-teal-200 rounded-lg">
          {notice}
        </div>
      )}

      {/* Pengurus Table (Admin Only) */}
      {permissions.canManageUsers && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Shield className="w-4 h-4 text-teal-700" />
            Daftar Akun Pengurus RT.01 RW.02 ({profiles.length})
          </div>
          {loading ? (
            <div className="p-6 text-sm text-slate-500">
              Memuat akun pengurus...
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Nama &amp; Email Google</th>
                    <th className="py-3 px-4">Peran</th>
                    <th className="py-3 px-4">Akses Ekonomi &amp; Bansos</th>
                    <th className="py-3 px-4">Status Akun</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {profiles.map((p) => {
                    const isSelf = p.uid === currentProfile?.uid;
                    return (
                      <tr key={p.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-900">
                            {p.fullName} {isSelf && '(Anda)'}
                          </div>
                          <div className="text-xs text-slate-500">
                            {p.email} · {p.positionTitle}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <select
                            disabled={isSelf}
                            value={p.role}
                            onChange={(e) =>
                              handleUpdateProfile(p.id, { role: e.target.value })
                            }
                            className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md disabled:opacity-60"
                          >
                            <option value="ketua_rt">Ketua RT</option>
                            <option value="sekretaris">Sekretaris</option>
                            <option value="bendahara">Bendahara</option>
                            <option value="seksi_sosial">Seksi Sosial</option>
                            <option value="pengurus">Pengurus Umum</option>
                            <option value="pending">Pending (Non-Aktif)</option>
                          </select>
                        </td>
                        <td className="py-3 px-4">
                          <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                            <input
                              type="checkbox"
                              disabled={isSelf}
                              checked={p.canViewEconomic}
                              onChange={(e) =>
                                handleUpdateProfile(p.id, {
                                  canViewEconomic: e.target.checked,
                                })
                              }
                            />
                            Berwenang
                          </label>
                        </td>
                        <td className="py-3 px-4">
                          <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                            <input
                              type="checkbox"
                              disabled={isSelf}
                              checked={p.isActive}
                              onChange={(e) =>
                                handleUpdateProfile(p.id, {
                                  isActive: e.target.checked,
                                })
                              }
                            />
                            {p.isActive ? 'Aktif' : 'Nonaktif'}
                          </label>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Activity Logs */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 text-sm font-semibold text-slate-900">
          Catatan Aktivitas Pengurus (Audit Log)
        </div>
        {logs.length === 0 ? (
          <div className="p-6 text-xs text-slate-500">
            Belum ada aktivitas tercatat.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Waktu</th>
                  <th className="py-3 px-4">Pengurus</th>
                  <th className="py-3 px-4">Aksi</th>
                  <th className="py-3 px-4">Ringkasan Perubahan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 font-mono text-slate-500 tabular-nums whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString('id-ID', {
                        dateStyle: 'short',
                        timeStyle: 'short',
                      })}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-900 whitespace-nowrap">
                      {log.actorName}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-teal-700 whitespace-nowrap">
                      {log.action} · {log.entityType}
                    </td>
                    <td className="py-2.5 px-4 text-slate-700">{log.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Invite Pengurus Modal */}
      {inviteOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                Tambah Akun Pengurus RT
              </h3>
              <button
                type="button"
                onClick={() => setInviteOpen(false)}
                className="p-1 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleInvite} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Email Akun Google Pengurus
                </label>
                <input
                  type="email"
                  required
                  value={inviteForm.email}
                  onChange={(e) =>
                    setInviteForm({ ...inviteForm, email: e.target.value })
                  }
                  placeholder="pengurus@gmail.com"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  required
                  value={inviteForm.fullName}
                  onChange={(e) =>
                    setInviteForm({ ...inviteForm, fullName: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Peran Sistem
                  </label>
                  <select
                    value={inviteForm.role}
                    onChange={(e) =>
                      setInviteForm({ ...inviteForm, role: e.target.value })
                    }
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="sekretaris">Sekretaris</option>
                    <option value="bendahara">Bendahara</option>
                    <option value="seksi_sosial">Seksi Sosial</option>
                    <option value="pengurus">Pengurus Umum</option>
                    <option value="ketua_rt">Ketua RT</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Jabatan
                  </label>
                  <input
                    type="text"
                    value={inviteForm.positionTitle}
                    onChange={(e) =>
                      setInviteForm({
                        ...inviteForm,
                        positionTitle: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={inviteForm.canViewEconomic}
                  onChange={(e) =>
                    setInviteForm({
                      ...inviteForm,
                      canViewEconomic: e.target.checked,
                    })
                  }
                />
                Izinkan melihat data ekonomi &amp; bantuan sosial
              </label>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setInviteOpen(false)}
                  className="px-4 py-2 text-xs bg-slate-100 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 rounded-lg"
                >
                  Simpan &amp; Aktifkan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
