import React, { useEffect, useState } from 'react';
import { ArrowRight, Database, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { ActivityLog, NavTab } from '../types';

interface DashboardResponse {
  stats: {
    totalActiveResidents: number;
    totalHouseholds: number;
    maleCount: number;
    femaleCount: number;
    deceasedCount: number;
    movedCount: number;
    ageBuckets: {
      balita: number;
      anakRemaja: number;
      produktif: number;
      lansia: number;
    };
  };
  educationDistribution: Array<{ label: string; count: number }>;
  occupationDistribution: Array<{ label: string; count: number }>;
  recentEvents: Array<{
    id: number;
    eventType: string;
    eventDate: string;
    place: string;
    residentId: number;
    residentName: string | null;
  }>;
  recentLetters: Array<{
    id: number;
    letterNumber: string;
    letterType: string;
    issuedDate: string;
    residentName: string | null;
    status: string;
  }>;
  recentLogs: ActivityLog[];
  economicSummary: {
    totalProfiles: number;
    welfareDistribution: Record<string, number>;
    activeProgramsCount: number;
    recipientsCount: number;
  } | null;
}

interface DashboardViewProps {
  onNavigate: (tab: NavTab) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({ onNavigate }) => {
  const { apiFetch, permissions } = useAuth();
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  const loadDashboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<DashboardResponse>('/api/dashboard');
      setData(res);
    } catch (err: any) {
      setError(err.message || 'Gagal memuat data dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const handleSeedDemo = async () => {
    setSeeding(true);
    setError(null);
    try {
      await apiFetch('/api/seed-demo', { method: 'POST' });
      await loadDashboard();
    } catch (err: any) {
      setError(err.message || 'Gagal memuat data simulasi.');
    } finally {
      setSeeding(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 bg-white border border-slate-200 rounded-xl p-5 animate-pulse"
            />
          ))}
        </div>
        <div className="h-64 bg-white border border-slate-200 rounded-xl p-6 animate-pulse" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white border border-red-200 rounded-xl p-6 text-sm text-red-700">
        {error}
      </div>
    );
  }

  if (!data) return null;

  const { stats } = data;
  const isEmpty =
    stats.totalHouseholds === 0 &&
    stats.totalActiveResidents === 0 &&
    stats.deceasedCount === 0 &&
    stats.movedCount === 0;

  const totalAge =
    stats.ageBuckets.balita +
    stats.ageBuckets.anakRemaja +
    stats.ageBuckets.produktif +
    stats.ageBuckets.lansia;

  return (
    <div className="space-y-8">
      {/* Header Intro */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-teal-700">
            RT.01 RW.02 · Kelurahan Singotrunan · Banyuwangi
          </p>
          <h2 className="text-2xl font-semibold text-slate-900 mt-1">
            Ringkasan Kependudukan &amp; Administrasi
          </h2>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('residents')}
            className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            Kelola Warga
          </button>
          <button
            type="button"
            onClick={() => onNavigate('households')}
            className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            Kelola Kartu Keluarga
          </button>
        </div>
      </div>

      {/* Empty State Banner when starting clean */}
      {isEmpty && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Users className="w-4 h-4 text-teal-700" />
              Basis Data Kependudukan Masih Kosong
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              Mulai dengan mendaftarkan Kartu Keluarga dan anggota warga secara
              bertahap, atau muat data simulasi pengujian (7 warga lintas 3
              generasi) untuk mencoba pohon silsilah, surat RT, dan bantuan sosial
              terlebih dahulu sebelum memasukkan data asli warga.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('households')}
              className="px-4 py-2.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              Tambah KK Pertama
            </button>
            {permissions.canManageUsers && (
              <button
                type="button"
                disabled={seeding}
                onClick={handleSeedDemo}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                <Database className="w-3.5 h-3.5" />
                {seeding ? 'Memuat Data Uji...' : 'Muat Data Simulasi Uji'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Primary KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">
            Warga Domisili Aktif
          </div>
          <div className="mt-2 text-3xl font-bold text-slate-900 tabular-nums">
            {stats.totalActiveResidents}
          </div>
          <div className="mt-2 text-xs text-slate-600 tabular-nums">
            Laki-laki {stats.maleCount} · Perempuan {stats.femaleCount}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">
            Total Kartu Keluarga
          </div>
          <div className="mt-2 text-3xl font-bold text-slate-900 tabular-nums">
            {stats.totalHouseholds}
          </div>
          <div className="mt-2 text-xs text-slate-600">
            RT.01 RW.02 Singotrunan
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">
            Arsip Status Non-Aktif
          </div>
          <div className="mt-2 text-3xl font-bold text-slate-900 tabular-nums">
            {stats.deceasedCount + stats.movedCount}
          </div>
          <div className="mt-2 text-xs text-slate-600 tabular-nums">
            Meninggal {stats.deceasedCount} · Pindah {stats.movedCount}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs font-medium text-slate-500">
            Usia Produktif &amp; Lansia
          </div>
          <div className="mt-2 text-3xl font-bold text-slate-900 tabular-nums">
            {stats.ageBuckets.produktif}
          </div>
          <div className="mt-2 text-xs text-slate-600 tabular-nums">
            Produktif (18–59 th) · Lansia {stats.ageBuckets.lansia}
          </div>
        </div>
      </div>

      {/* Demographics & Distribution Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Age Groups */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Komposisi Kelompok Usia
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Berdasarkan warga berstatus aktif saat ini
            </p>
          </div>

          <div className="space-y-4">
            {[
              { label: 'Balita (0–5 tahun)', value: stats.ageBuckets.balita },
              {
                label: 'Anak & Remaja (6–17 tahun)',
                value: stats.ageBuckets.anakRemaja,
              },
              {
                label: 'Usia Produktif (18–59 tahun)',
                value: stats.ageBuckets.produktif,
              },
              { label: 'Lansia (60+ tahun)', value: stats.ageBuckets.lansia },
            ].map((row) => {
              const pct = totalAge > 0 ? Math.round((row.value / totalAge) * 100) : 0;
              return (
                <div key={row.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">{row.label}</span>
                    <span className="font-mono text-slate-600 tabular-nums">
                      {row.value} jiwa ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-teal-700 rounded-full transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Education & Occupation Breakdown */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div>
            <h3 className="text-base font-semibold text-slate-900 mb-3">
              Tingkat Pendidikan
            </h3>
            {data.educationDistribution.length === 0 ? (
              <p className="text-xs text-slate-500">Belum ada data pendidikan.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {data.educationDistribution.slice(0, 6).map((item) => (
                  <div
                    key={item.label}
                    className="py-2 flex items-center justify-between text-xs"
                  >
                    <span className="text-slate-700 truncate pr-2">
                      {item.label}
                    </span>
                    <span className="font-mono font-medium text-slate-900 tabular-nums">
                      {item.count}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <h3 className="text-base font-semibold text-slate-900 mb-3">
              Pekerjaan Utama
            </h3>
            {data.occupationDistribution.length === 0 ? (
              <p className="text-xs text-slate-500">Belum ada data pekerjaan.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {data.occupationDistribution.slice(0, 6).map((item) => (
                  <div
                    key={item.label}
                    className="py-2 flex items-center justify-between text-xs"
                  >
                    <span className="text-slate-700 truncate pr-2">
                      {item.label}
                    </span>
                    <span className="font-mono font-medium text-slate-900 tabular-nums">
                      {item.count}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Authorized Economic Summary (only rendered for authorized roles) */}
      {permissions.canViewEconomic && data.economicSummary && (
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Ringkasan Sosial Ekonomi &amp; Bantuan Sosial
              </h3>
              <p className="text-xs text-slate-500">
                Hanya terlihat oleh pengurus berwenang
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('assistance')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 hover:text-teal-800 cursor-pointer whitespace-nowrap"
            >
              Kelola Bantuan Sosial
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-4">
            <div>
              <div className="text-xs text-slate-500">KK Terdata Ekonomi</div>
              <div className="mt-1 text-xl font-semibold text-slate-900 tabular-nums">
                {data.economicSummary.totalProfiles} KK
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Program Bantuan Aktif</div>
              <div className="mt-1 text-xl font-semibold text-slate-900 tabular-nums">
                {data.economicSummary.activeProgramsCount} Program
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Penerima Tercatat</div>
              <div className="mt-1 text-xl font-semibold text-slate-900 tabular-nums">
                {data.economicSummary.recipientsCount} Penyaluran
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Recent Events, Letters, and Activity Log */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-semibold text-slate-900">
              Peristiwa &amp; Surat Terbaru
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('letters')}
              className="text-xs font-medium text-teal-700 hover:underline cursor-pointer"
            >
              Lihat Surat
            </button>
          </div>

          {data.recentEvents.length === 0 && data.recentLetters.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">
              Belum ada peristiwa kependudukan maupun surat yang diterbitkan.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.recentLetters.slice(0, 4).map((l) => (
                <div
                  key={`letter-${l.id}`}
                  className="py-2.5 flex items-center justify-between gap-4 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-slate-900 truncate">
                      {l.letterType} · {l.residentName}
                    </div>
                    <div className="text-slate-500 font-mono tabular-nums">
                      {l.letterNumber}
                    </div>
                  </div>
                  <div className="text-slate-500 font-mono tabular-nums shrink-0">
                    {l.issuedDate}
                  </div>
                </div>
              ))}
              {data.recentEvents.slice(0, 4).map((ev) => (
                <div
                  key={`event-${ev.id}`}
                  className="py-2.5 flex items-center justify-between gap-4 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-slate-900 truncate">
                      {ev.eventType} · {ev.residentName}
                    </div>
                    <div className="text-slate-500 truncate">
                      {ev.place || 'RT.01 RW.02 Singotrunan'}
                    </div>
                  </div>
                  <div className="text-slate-500 font-mono tabular-nums shrink-0">
                    {ev.eventDate}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-semibold text-slate-900">
              Catatan Aktivitas Pengurus
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="text-xs font-medium text-teal-700 hover:underline cursor-pointer"
            >
              Audit Lengkap
            </button>
          </div>
          {data.recentLogs.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">
              Belum ada aktivitas yang tercatat.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.recentLogs.slice(0, 6).map((log) => (
                <div key={log.id} className="py-2.5 text-xs space-y-0.5">
                  <div className="text-slate-900 font-medium">{log.summary}</div>
                  <div className="text-slate-500 tabular-nums">
                    {log.actorName} ·{' '}
                    {new Date(log.createdAt).toLocaleString('id-ID', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
