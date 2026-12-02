import React, { useEffect, useState } from 'react';
import {
  Briefcase,
  GitFork,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type {
  EmploymentHistory,
  Household,
  LetterRecord,
  LineageTreeData,
  PopulationEvent,
  Resident,
} from '../types';

interface ResidentsViewProps {
  initialResidentId?: number | null;
  onClearInitialResident?: () => void;
  onOpenLineage: (residentId: number) => void;
}

const EDUCATION_OPTIONS = [
  'Belum Sekolah',
  'SD/Sederajat',
  'SLTP/Sederajat',
  'SLTA/Sederajat',
  'D1/D2',
  'D3/Sarjana Muda',
  'S1/Sarjana',
  'S2/Magister',
  'S3/Doktor',
];

const RELIGION_OPTIONS = [
  'Islam',
  'Kristen',
  'Katolik',
  'Hindu',
  'Buddha',
  'Konghucu',
];

export const ResidentsView: React.FC<ResidentsViewProps> = ({
  initialResidentId,
  onClearInitialResident,
  onOpenLineage,
}) => {
  const { apiFetch } = useAuth();
  const [residents, setResidents] = useState<Resident[]>([]);
  const [households, setHouseholds] = useState<Household[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('Semua');
  const [genderFilter, setGenderFilter] = useState('Semua');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Form Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingResident, setEditingResident] = useState<Resident | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formState, setFormState] = useState({
    nik: '',
    householdId: '',
    familyRole: 'Kepala Keluarga',
    fullName: '',
    gender: 'L',
    birthPlace: 'Banyuwangi',
    birthDate: '1985-01-01',
    religion: 'Islam',
    education: 'SLTA/Sederajat',
    occupation: 'Wiraswasta',
    maritalStatus: 'Kawin',
    bloodType: '-',
    phone: '',
    status: 'Aktif',
    notes: '',
  });

  // Full Resident Profile Drawer
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileData, setProfileData] = useState<{
    resident: Resident;
    household: Household | null;
    householdMembers: Resident[];
    employmentHistories: EmploymentHistory[];
    populationEvents: PopulationEvent[];
    letters: LetterRecord[];
    lineageTree: LineageTreeData | null;
  } | null>(null);

  // Add Employment Form inside Profile Drawer
  const [jobFormOpen, setJobFormOpen] = useState(false);
  const [jobForm, setJobForm] = useState({
    jobTitle: '',
    sector: 'Swasta',
    employerName: '',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: '',
    isCurrent: true,
    notes: '',
  });

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('q', search.trim());
      if (statusFilter !== 'Semua') params.set('status', statusFilter);
      if (genderFilter !== 'Semua') params.set('gender', genderFilter);

      const [resData, hhData] = await Promise.all([
        apiFetch<{ residents: Resident[] }>(`/api/residents?${params.toString()}`),
        apiFetch<{ households: Household[] }>('/api/households'),
      ]);
      setResidents(resData.residents);
      setHouseholds(hhData.households);
    } catch (err: any) {
      setError(err.message || 'Gagal memuat data warga.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [statusFilter, genderFilter]);

  useEffect(() => {
    if (initialResidentId) {
      openFullProfile(initialResidentId);
      onClearInitialResident?.();
    }
  }, [initialResidentId]);

  const openFullProfile = async (id: number) => {
    setProfileLoading(true);
    setJobFormOpen(false);
    try {
      const data = await apiFetch<NonNullable<typeof profileData>>(
        `/api/residents/${id}`
      );
      setProfileData(data);
    } catch (err: any) {
      setError(err.message || 'Gagal memuat profil warga.');
    } finally {
      setProfileLoading(false);
    }
  };

  const openCreateModal = () => {
    setEditingResident(null);
    setFormState({
      nik: '',
      householdId: households[0]?.id ? String(households[0].id) : '',
      familyRole: 'Kepala Keluarga',
      fullName: '',
      gender: 'L',
      birthPlace: 'Banyuwangi',
      birthDate: '1985-01-01',
      religion: 'Islam',
      education: 'SLTA/Sederajat',
      occupation: 'Wiraswasta',
      maritalStatus: 'Kawin',
      bloodType: '-',
      phone: '',
      status: 'Aktif',
      notes: '',
    });
    setFormOpen(true);
  };

  const openEditModal = (r: Resident) => {
    setEditingResident(r);
    setFormState({
      nik: r.nik,
      householdId: r.householdId ? String(r.householdId) : '',
      familyRole: r.familyRole,
      fullName: r.fullName,
      gender: r.gender,
      birthPlace: r.birthPlace,
      birthDate: r.birthDate,
      religion: r.religion,
      education: r.education,
      occupation: r.occupation,
      maritalStatus: r.maritalStatus,
      bloodType: r.bloodType,
      phone: r.phone,
      status: r.status,
      notes: r.notes,
    });
    setFormOpen(true);
  };

  const handleSaveResident = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const payload = {
        ...formState,
        householdId: formState.householdId ? Number(formState.householdId) : null,
      };
      if (editingResident) {
        await apiFetch(`/api/residents/${editingResident.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch('/api/residents', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      setFormOpen(false);
      await loadData();
      if (profileData && editingResident && profileData.resident.id === editingResident.id) {
        await openFullProfile(editingResident.id);
      }
    } catch (err: any) {
      setError(err.message || 'Gagal menyimpan data warga.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profileData) return;
    try {
      await apiFetch(`/api/residents/${profileData.resident.id}/employment`, {
        method: 'POST',
        body: JSON.stringify({
          ...jobForm,
          endDate: jobForm.isCurrent ? null : jobForm.endDate || null,
        }),
      });
      setJobFormOpen(false);
      setJobForm({
        jobTitle: '',
        sector: 'Swasta',
        employerName: '',
        startDate: new Date().toISOString().slice(0, 10),
        endDate: '',
        isCurrent: true,
        notes: '',
      });
      await openFullProfile(profileData.resident.id);
      await loadData();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleDeleteJob = async (jobId: number) => {
    if (!profileData) return;
    try {
      await apiFetch(`/api/employment/${jobId}`, { method: 'DELETE' });
      await openFullProfile(profileData.resident.id);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadData();
  };

  const statusColorClass = (status: string) => {
    if (status === 'Aktif') return 'text-teal-700';
    if (status === 'Meninggal') return 'text-slate-600';
    return 'text-amber-700';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            Data Warga RT.01 RW.02
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Setiap warga dicatat pada satu baris identitas terstruktur beserta riwayat
            kependudukannya.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Tambah Warga
        </button>
      </div>

      {error && (
        <div className="p-3.5 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg">
          {error}
        </div>
      )}

      {/* Search & Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 flex-1 max-w-lg">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama warga, NIK, No. KK, pekerjaan, atau alamat..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer whitespace-nowrap"
          >
            Cari
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-3">
          {/* Status Filter Buttons */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {['Semua', 'Aktif', 'Meninggal', 'Pindah'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  statusFilter === st
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <select
            value={genderFilter}
            onChange={(e) => setGenderFilter(e.target.value)}
            className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg"
            aria-label="Filter jenis kelamin"
          >
            <option value="Semua">Semua Gender</option>
            <option value="L">Laki-laki</option>
            <option value="P">Perempuan</option>
          </select>
        </div>
      </div>

      {/* Residents Data Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-sm text-slate-500">Memuat data warga...</div>
        ) : residents.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <Users className="w-8 h-8 text-slate-300 mx-auto" />
            <div className="text-sm font-medium text-slate-900">
              Tidak ada data warga yang ditemukan
            </div>
            <p className="text-xs text-slate-500">
              Ubah kata kunci pencarian atau tambahkan data warga baru.
            </p>
            <button
              type="button"
              onClick={openCreateModal}
              className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 rounded-lg cursor-pointer"
            >
              Tambah Warga Pertama
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Nama Lengkap</th>
                  <th className="py-3 px-4">NIK / No. KK</th>
                  <th className="py-3 px-4">L/P · Lahir</th>
                  <th className="py-3 px-4">Hubungan KK</th>
                  <th className="py-3 px-4">Pekerjaan</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {residents.map((r) => (
                  <tr
                    key={r.id}
                    className="hover:bg-slate-50 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => openFullProfile(r.id)}
                        className="font-semibold text-slate-900 hover:text-teal-700 text-left cursor-pointer"
                      >
                        {r.fullName}
                      </button>
                      <div className="text-xs text-slate-500 truncate max-w-[220px]">
                        {r.address || 'Belum terhubung ke KK'}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs tabular-nums">
                      <div className="text-slate-900">{r.nik}</div>
                      <div className="text-slate-500">
                        KK: {r.noKk || '-'}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {r.gender === 'L' ? 'Laki-laki' : 'Perempuan'} · {r.birthDate}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                      {r.familyRole}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700">
                      {r.occupation}
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold whitespace-nowrap">
                      <span className={statusColorClass(r.status)}>
                        {r.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-1">
                      <button
                        type="button"
                        onClick={() => openFullProfile(r.id)}
                        className="px-2.5 py-1.5 text-xs font-medium text-teal-700 hover:bg-teal-50 rounded-md cursor-pointer"
                      >
                        Profil
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenLineage(r.id)}
                        className="p-1.5 text-slate-500 hover:text-teal-700 rounded-md cursor-pointer inline-flex items-center"
                        title="Lihat Pohon Silsilah"
                      >
                        <GitFork className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(r)}
                        className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md cursor-pointer inline-flex items-center"
                        title="Edit Data Warga"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Resident Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[92vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white z-10">
              <h3 className="text-base font-semibold text-slate-900">
                {editingResident ? 'Edit Data Warga' : 'Tambah Data Warga Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="p-1 text-slate-500 hover:text-slate-900"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveResident} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    NIK (16 Digit)
                  </label>
                  <input
                    type="text"
                    required
                    minLength={16}
                    maxLength={16}
                    value={formState.nik}
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        nik: e.target.value.replace(/\D/g, ''),
                      })
                    }
                    placeholder="351016xxxxxxxxxx"
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nama Lengkap (Sesuai KTP/KK)
                  </label>
                  <input
                    type="text"
                    required
                    value={formState.fullName}
                    onChange={(e) =>
                      setFormState({ ...formState, fullName: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Hubungkan ke Kartu Keluarga (No. KK)
                  </label>
                  <select
                    value={formState.householdId}
                    onChange={(e) =>
                      setFormState({ ...formState, householdId: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="">-- Belum dihubungkan ke KK --</option>
                    {households.map((hh) => (
                      <option key={hh.id} value={hh.id}>
                        {hh.noKk} · {hh.headName || hh.address}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Status Hubungan dalam Keluarga
                  </label>
                  <select
                    value={formState.familyRole}
                    onChange={(e) =>
                      setFormState({ ...formState, familyRole: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Kepala Keluarga">Kepala Keluarga</option>
                    <option value="Istri">Istri</option>
                    <option value="Anak">Anak</option>
                    <option value="Menantu">Menantu</option>
                    <option value="Cucu">Cucu</option>
                    <option value="Orang Tua">Orang Tua</option>
                    <option value="Mertua">Mertua</option>
                    <option value="Famili Lain">Famili Lain</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Jenis Kelamin
                  </label>
                  <select
                    value={formState.gender}
                    onChange={(e) =>
                      setFormState({ ...formState, gender: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="L">Laki-laki</option>
                    <option value="P">Perempuan</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tempat Lahir
                  </label>
                  <input
                    type="text"
                    required
                    value={formState.birthPlace}
                    onChange={(e) =>
                      setFormState({ ...formState, birthPlace: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tanggal Lahir
                  </label>
                  <input
                    type="date"
                    required
                    value={formState.birthDate}
                    onChange={(e) =>
                      setFormState({ ...formState, birthDate: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Agama
                  </label>
                  <select
                    value={formState.religion}
                    onChange={(e) =>
                      setFormState({ ...formState, religion: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {RELIGION_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Pendidikan Terakhir
                  </label>
                  <select
                    value={formState.education}
                    onChange={(e) =>
                      setFormState({ ...formState, education: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {EDUCATION_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Status Perkawinan
                  </label>
                  <select
                    value={formState.maritalStatus}
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        maritalStatus: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Belum Kawin">Belum Kawin</option>
                    <option value="Kawin">Kawin</option>
                    <option value="Cerai Hidup">Cerai Hidup</option>
                    <option value="Cerai Mati">Cerai Mati</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Pekerjaan Saat Ini
                  </label>
                  <input
                    type="text"
                    value={formState.occupation}
                    onChange={(e) =>
                      setFormState({ ...formState, occupation: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    No. Telepon / WhatsApp
                  </label>
                  <input
                    type="text"
                    value={formState.phone}
                    onChange={(e) =>
                      setFormState({ ...formState, phone: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Golongan Darah
                  </label>
                  <select
                    value={formState.bloodType}
                    onChange={(e) =>
                      setFormState({ ...formState, bloodType: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {['-', 'A', 'B', 'AB', 'O'].map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {editingResident && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Status Kependudukan (Data warga meninggal tidak dihapus)
                  </label>
                  <select
                    value={formState.status}
                    onChange={(e) =>
                      setFormState({ ...formState, status: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Aktif">Aktif</option>
                    <option value="Pindah">Pindah</option>
                    <option value="Meninggal">Meninggal</option>
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Catatan
                </label>
                <textarea
                  rows={2}
                  value={formState.notes}
                  onChange={(e) =>
                    setFormState({ ...formState, notes: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer disabled:opacity-60"
                >
                  {submitting ? 'Menyimpan...' : 'Simpan Data Warga'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Full Resident Profile Drawer */}
      {(profileData || profileLoading) && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 flex justify-end">
          <div className="bg-white w-full max-w-2xl h-full overflow-y-auto border-l border-slate-200 flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white z-10">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Profil Lengkap Warga
                </h3>
                {profileData && (
                  <p className="text-xs font-mono text-slate-500 tabular-nums">
                    NIK {profileData.resident.nik} · Status:{' '}
                    {profileData.resident.status}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setProfileData(null)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {profileLoading || !profileData ? (
              <div className="p-6 text-sm text-slate-500">
                Memuat profil lengkap warga...
              </div>
            ) : (
              <div className="p-6 space-y-6">
                {/* Primary Identity */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-slate-200">
                  <div className="space-y-1">
                    <h4 className="text-xl font-bold text-slate-900">
                      {profileData.resident.fullName}
                    </h4>
                    <div className="text-xs text-slate-600">
                      {profileData.resident.gender === 'L'
                        ? 'Laki-laki'
                        : 'Perempuan'}{' '}
                      · {profileData.resident.birthPlace},{' '}
                      {profileData.resident.birthDate} ·{' '}
                      {profileData.resident.religion}
                    </div>
                    <div className="text-xs text-slate-600">
                      {profileData.resident.maritalStatus} · Pendidikan{' '}
                      {profileData.resident.education} · Gol. Darah{' '}
                      {profileData.resident.bloodType}
                    </div>
                    {profileData.resident.deathDate && (
                      <div className="text-xs font-medium text-red-700">
                        Tanggal Meninggal: {profileData.resident.deathDate}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        const rId = profileData.resident.id;
                        setProfileData(null);
                        onOpenLineage(rId);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-lg cursor-pointer whitespace-nowrap"
                    >
                      <GitFork className="w-3.5 h-3.5" />
                      Pohon Silsilah
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(profileData.resident)}
                      className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                    >
                      Edit
                    </button>
                  </div>
                </div>

                {/* Household Members */}
                <div className="space-y-3">
                  <h5 className="text-sm font-semibold text-slate-900">
                    Kartu Keluarga &amp; Anggota Serumah
                  </h5>
                  {profileData.household ? (
                    <div className="border border-slate-200 rounded-lg overflow-hidden">
                      <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 text-xs">
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          No. KK {profileData.household.noKk}
                        </span>
                        <span className="text-slate-600">
                          {' '}
                          · {profileData.household.address}
                        </span>
                      </div>
                      <div className="divide-y divide-slate-100">
                        {profileData.householdMembers.map((m) => (
                          <div
                            key={m.id}
                            className="px-4 py-2.5 flex items-center justify-between text-xs"
                          >
                            <div>
                              <button
                                type="button"
                                onClick={() => openFullProfile(m.id)}
                                className={`font-medium cursor-pointer ${
                                  m.id === profileData.resident.id
                                    ? 'text-teal-700 font-semibold'
                                    : 'text-slate-900 hover:text-teal-700'
                                }`}
                              >
                                {m.fullName}
                              </button>
                              <span className="text-slate-500">
                                {' '}
                                · {m.familyRole}
                              </span>
                            </div>
                            <span className="text-slate-500 font-mono tabular-nums">
                              {m.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">
                      Belum terhubung ke Nomor Kartu Keluarga.
                    </p>
                  )}
                </div>

                {/* Employment Histories */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h5 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                      <Briefcase className="w-4 h-4 text-slate-400" />
                      Riwayat Pekerjaan
                    </h5>
                    <button
                      type="button"
                      onClick={() => setJobFormOpen(!jobFormOpen)}
                      className="text-xs font-medium text-teal-700 hover:underline cursor-pointer"
                    >
                      + Tambah Riwayat
                    </button>
                  </div>

                  {jobFormOpen && (
                    <form
                      onSubmit={handleAddJob}
                      className="p-4 border border-slate-200 bg-slate-50 rounded-lg space-y-3"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input
                          type="text"
                          required
                          placeholder="Nama Pekerjaan / Jabatan"
                          value={jobForm.jobTitle}
                          onChange={(e) =>
                            setJobForm({ ...jobForm, jobTitle: e.target.value })
                          }
                          className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                        />
                        <input
                          type="text"
                          placeholder="Sektor (misal: UMKM, Swasta)"
                          value={jobForm.sector}
                          onChange={(e) =>
                            setJobForm({ ...jobForm, sector: e.target.value })
                          }
                          className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                        />
                        <input
                          type="text"
                          placeholder="Instansi / Tempat Usaha"
                          value={jobForm.employerName}
                          onChange={(e) =>
                            setJobForm({
                              ...jobForm,
                              employerName: e.target.value,
                            })
                          }
                          className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                        />
                        <input
                          type="date"
                          required
                          value={jobForm.startDate}
                          onChange={(e) =>
                            setJobForm({ ...jobForm, startDate: e.target.value })
                          }
                          className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                        />
                      </div>
                      <label className="flex items-center gap-2 text-xs text-slate-700">
                        <input
                          type="checkbox"
                          checked={jobForm.isCurrent}
                          onChange={(e) =>
                            setJobForm({
                              ...jobForm,
                              isCurrent: e.target.checked,
                            })
                          }
                        />
                        Masih aktif bekerja di posisi ini
                      </label>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setJobFormOpen(false)}
                          className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                        >
                          Batal
                        </button>
                        <button
                          type="submit"
                          className="px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 rounded-lg"
                        >
                          Simpan Pekerjaan
                        </button>
                      </div>
                    </form>
                  )}

                  {profileData.employmentHistories.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      Belum ada catatan riwayat pekerjaan.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                      {profileData.employmentHistories.map((job) => (
                        <div
                          key={job.id}
                          className="px-4 py-3 flex items-center justify-between gap-3 text-xs"
                        >
                          <div>
                            <div className="font-semibold text-slate-900">
                              {job.jobTitle}{' '}
                              {job.isCurrent && (
                                <span className="text-teal-700 font-medium">
                                  · Aktif
                                </span>
                              )}
                            </div>
                            <div className="text-slate-500">
                              {job.sector}
                              {job.employerName ? ` · ${job.employerName}` : ''} ·
                              Mulai {job.startDate}
                              {job.endDate ? ` s/d ${job.endDate}` : ''}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteJob(job.id)}
                            className="p-1 text-slate-400 hover:text-red-600"
                            aria-label="Hapus riwayat pekerjaan"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Population Events & Letters */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="border border-slate-200 rounded-lg p-4 space-y-2">
                    <h5 className="text-xs font-semibold text-slate-900">
                      Riwayat Peristiwa ({profileData.populationEvents.length})
                    </h5>
                    {profileData.populationEvents.length === 0 ? (
                      <p className="text-xs text-slate-500">Tidak ada catatan.</p>
                    ) : (
                      <div className="space-y-1.5 text-xs">
                        {profileData.populationEvents.map((ev) => (
                          <div key={ev.id} className="text-slate-700">
                            <span className="font-medium">{ev.eventType}</span> ·{' '}
                            <span className="font-mono">{ev.eventDate}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="border border-slate-200 rounded-lg p-4 space-y-2">
                    <h5 className="text-xs font-semibold text-slate-900">
                      Riwayat Surat RT ({profileData.letters.length})
                    </h5>
                    {profileData.letters.length === 0 ? (
                      <p className="text-xs text-slate-500">Belum ada surat.</p>
                    ) : (
                      <div className="space-y-1.5 text-xs">
                        {profileData.letters.map((l) => (
                          <div key={l.id} className="text-slate-700">
                            <span className="font-medium">{l.letterType}</span> ·{' '}
                            <span className="font-mono">{l.letterNumber}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
