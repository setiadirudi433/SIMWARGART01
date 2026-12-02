import React, { useEffect, useState } from 'react';
import { Home, Pencil, Plus, Search, UserPlus, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { Household, Resident } from '../types';

interface HouseholdsViewProps {
  onOpenResident: (residentId: number) => void;
}

export const HouseholdsView: React.FC<HouseholdsViewProps> = ({
  onOpenResident,
}) => {
  const { apiFetch } = useAuth();
  const [households, setHouseholds] = useState<Household[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Create / Edit KK modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingHh, setEditingHh] = useState<Household | null>(null);
  const [noKk, setNoKk] = useState('');
  const [address, setAddress] = useState('');
  const [rt, setRt] = useState('01');
  const [rw, setRw] = useState('02');
  const [kelurahan, setKelurahan] = useState('Singotrunan');
  const [kecamatan, setKecamatan] = useState('Banyuwangi');
  const [kabupaten, setKabupaten] = useState('Banyuwangi');
  const [postalCode, setPostalCode] = useState('68414');
  const [houseStatus, setHouseStatus] = useState('Milik Sendiri');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Detail Drawer
  const [detailLoading, setDetailLoading] = useState(false);
  const [selectedDetail, setSelectedDetail] = useState<{
    household: Household;
    members: Resident[];
  } | null>(null);

  // Quick Add Member to Selected KK
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [memberForm, setMemberForm] = useState({
    nik: '',
    fullName: '',
    familyRole: 'Kepala Keluarga',
    gender: 'L',
    birthPlace: 'Banyuwangi',
    birthDate: '1980-01-01',
    religion: 'Islam',
    education: 'SLTA/Sederajat',
    occupation: 'Wiraswasta',
    maritalStatus: 'Kawin',
    bloodType: '-',
    phone: '',
  });

  const loadHouseholds = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ households: Household[] }>('/api/households');
      setHouseholds(res.households);
    } catch (err: any) {
      setError(err.message || 'Gagal memuat Kartu Keluarga.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHouseholds();
  }, []);

  const openCreateModal = () => {
    setEditingHh(null);
    setNoKk('');
    setAddress('');
    setRt('01');
    setRw('02');
    setKelurahan('Singotrunan');
    setKecamatan('Banyuwangi');
    setKabupaten('Banyuwangi');
    setPostalCode('68414');
    setHouseStatus('Milik Sendiri');
    setNotes('');
    setFormOpen(true);
  };

  const openEditModal = (hh: Household) => {
    setEditingHh(hh);
    setNoKk(hh.noKk);
    setAddress(hh.address);
    setRt(hh.rt);
    setRw(hh.rw);
    setKelurahan(hh.kelurahan);
    setKecamatan(hh.kecamatan);
    setKabupaten(hh.kabupaten);
    setPostalCode(hh.postalCode);
    setHouseStatus(hh.houseStatus);
    setNotes(hh.notes);
    setFormOpen(true);
  };

  const handleSaveHousehold = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const payload = {
        noKk,
        address,
        rt,
        rw,
        kelurahan,
        kecamatan,
        kabupaten,
        postalCode,
        houseStatus,
        notes,
      };
      if (editingHh) {
        await apiFetch(`/api/households/${editingHh.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch('/api/households', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      setFormOpen(false);
      await loadHouseholds();
      if (selectedDetail && editingHh && selectedDetail.household.id === editingHh.id) {
        await openDetail(editingHh.id);
      }
    } catch (err: any) {
      setError(err.message || 'Gagal menyimpan Kartu Keluarga.');
    } finally {
      setSubmitting(false);
    }
  };

  const openDetail = async (id: number) => {
    setDetailLoading(true);
    setAddMemberOpen(false);
    try {
      const res = await apiFetch<{ household: Household; members: Resident[] }>(
        `/api/households/${id}`
      );
      setSelectedDetail(res);
    } catch (err: any) {
      setError(err.message || 'Gagal memuat anggota keluarga.');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleSetHead = async (householdId: number, residentId: number) => {
    try {
      await apiFetch(`/api/households/${householdId}`, {
        method: 'PUT',
        body: JSON.stringify({ headResidentId: residentId }),
      });
      await openDetail(householdId);
      await loadHouseholds();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleAddMemberToHh = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDetail) return;
    setSubmitting(true);
    setError(null);
    try {
      await apiFetch('/api/residents', {
        method: 'POST',
        body: JSON.stringify({
          ...memberForm,
          householdId: selectedDetail.household.id,
        }),
      });
      setAddMemberOpen(false);
      setMemberForm({
        nik: '',
        fullName: '',
        familyRole: 'Anak',
        gender: 'L',
        birthPlace: 'Banyuwangi',
        birthDate: '2000-01-01',
        religion: 'Islam',
        education: 'SLTA/Sederajat',
        occupation: 'Pelajar/Mahasiswa',
        maritalStatus: 'Belum Kawin',
        bloodType: '-',
        phone: '',
      });
      await openDetail(selectedDetail.household.id);
      await loadHouseholds();
    } catch (err: any) {
      setError(err.message || 'Gagal menambahkan anggota keluarga.');
    } finally {
      setSubmitting(false);
    }
  };

  const filtered = households.filter((hh) => {
    const q = search.toLowerCase().trim();
    if (!q) return true;
    return (
      hh.noKk.toLowerCase().includes(q) ||
      hh.address.toLowerCase().includes(q) ||
      (hh.headName || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            Data Kartu Keluarga (KK)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Setiap keluarga memiliki nomor KK dan anggota keluarga terhubung
            masing-masing.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Tambah Kartu Keluarga
        </button>
      </div>

      {error && (
        <div className="p-3.5 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg">
          {error}
        </div>
      )}

      {/* Search Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari Nomor KK, Kepala Keluarga, atau alamat..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-sm text-slate-500">Memuat data Kartu Keluarga...</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <Home className="w-8 h-8 text-slate-300 mx-auto" />
            <div className="text-sm font-medium text-slate-900">
              Belum ada Kartu Keluarga yang cocok
            </div>
            <p className="text-xs text-slate-500">
              Tambahkan Kartu Keluarga baru untuk mulai menghubungkan anggota warga.
            </p>
            <button
              type="button"
              onClick={openCreateModal}
              className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 rounded-lg cursor-pointer"
            >
              Tambah KK Baru
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Nomor KK</th>
                  <th className="py-3 px-4">Kepala Keluarga</th>
                  <th className="py-3 px-4">Alamat Lengkap</th>
                  <th className="py-3 px-4">Hunian</th>
                  <th className="py-3 px-4 text-right">Anggota Aktif</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((hh) => (
                  <tr
                    key={hh.id}
                    className="hover:bg-slate-50 transition-colors"
                  >
                    <td className="py-3 px-4 font-mono text-xs text-slate-900 tabular-nums whitespace-nowrap">
                      {hh.noKk}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900">
                      {hh.headName || 'Belum ditetapkan'}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {hh.address} · RT.{hh.rt}/RW.{hh.rw} {hh.kelurahan}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {hh.houseStatus}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs text-slate-900 tabular-nums">
                      {hh.memberCount ?? 0} orang
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() => openDetail(hh.id)}
                        className="px-2.5 py-1.5 text-xs font-medium text-teal-700 hover:bg-teal-50 rounded-md cursor-pointer"
                      >
                        Anggota
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(hh)}
                        className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md cursor-pointer inline-flex items-center"
                        aria-label="Edit Kartu Keluarga"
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

      {/* Create/Edit KK Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-xl max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                {editingHh ? 'Edit Kartu Keluarga' : 'Tambah Kartu Keluarga Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="p-1 text-slate-500 hover:text-slate-900"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveHousehold} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nomor Kartu Keluarga (16 Digit)
                </label>
                <input
                  type="text"
                  required
                  minLength={16}
                  maxLength={16}
                  value={noKk}
                  onChange={(e) => setNoKk(e.target.value.replace(/\D/g, ''))}
                  placeholder="351016xxxxxxxxxx"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Alamat Lengkap (Jalan / Gang / No. Rumah)
                </label>
                <input
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Jl. Kh. Agus Salim Gg. Melati No. 14"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    RT
                  </label>
                  <input
                    type="text"
                    value={rt}
                    onChange={(e) => setRt(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    RW
                  </label>
                  <input
                    type="text"
                    value={rw}
                    onChange={(e) => setRw(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Status Tempat Tinggal
                  </label>
                  <select
                    value={houseStatus}
                    onChange={(e) => setHouseStatus(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Milik Sendiri">Milik Sendiri</option>
                    <option value="Kontrak">Kontrak / Sewa</option>
                    <option value="Menumpang">Menumpang Keluarga</option>
                    <option value="Dinas">Rumah Dinas</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Kelurahan
                  </label>
                  <input
                    type="text"
                    value={kelurahan}
                    onChange={(e) => setKelurahan(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Kecamatan
                  </label>
                  <input
                    type="text"
                    value={kecamatan}
                    onChange={(e) => setKecamatan(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Kode Pos
                  </label>
                  <input
                    type="text"
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Catatan Tambahan
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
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
                  {submitting ? 'Menyimpan...' : 'Simpan Kartu Keluarga'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Household Members Detail Drawer */}
      {(selectedDetail || detailLoading) && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 flex justify-end">
          <div className="bg-white w-full max-w-2xl h-full overflow-y-auto border-l border-slate-200 flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white z-10">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Anggota Kartu Keluarga
                </h3>
                {selectedDetail && (
                  <p className="text-xs font-mono text-slate-500 tabular-nums">
                    No. KK {selectedDetail.household.noKk}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedDetail(null)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {detailLoading || !selectedDetail ? (
              <div className="p-6 text-sm text-slate-500">
                Memuat daftar anggota keluarga...
              </div>
            ) : (
              <div className="p-6 space-y-6">
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-1 text-xs">
                  <div className="font-semibold text-slate-900 text-sm">
                    {selectedDetail.household.address}
                  </div>
                  <div className="text-slate-600">
                    RT.{selectedDetail.household.rt}/RW.
                    {selectedDetail.household.rw} · Kel.{' '}
                    {selectedDetail.household.kelurahan} · Kec.{' '}
                    {selectedDetail.household.kecamatan} ·{' '}
                    {selectedDetail.household.houseStatus}
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-slate-900">
                    Daftar Anggota ({selectedDetail.members.length} orang)
                  </h4>
                  <button
                    type="button"
                    onClick={() => setAddMemberOpen(!addMemberOpen)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer whitespace-nowrap"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    Tambah Anggota ke KK Ini
                  </button>
                </div>

                {addMemberOpen && (
                  <form
                    onSubmit={handleAddMemberToHh}
                    className="p-4 border border-teal-200 bg-teal-50/40 rounded-lg space-y-3"
                  >
                    <div className="text-xs font-semibold text-teal-900">
                      Tambah Anggota Baru ke KK {selectedDetail.household.noKk}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        required
                        minLength={16}
                        maxLength={16}
                        placeholder="NIK 16 Digit"
                        value={memberForm.nik}
                        onChange={(e) =>
                          setMemberForm({
                            ...memberForm,
                            nik: e.target.value.replace(/\D/g, ''),
                          })
                        }
                        className="px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                      />
                      <input
                        type="text"
                        required
                        placeholder="Nama Lengkap"
                        value={memberForm.fullName}
                        onChange={(e) =>
                          setMemberForm({ ...memberForm, fullName: e.target.value })
                        }
                        className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                      />
                      <select
                        value={memberForm.familyRole}
                        onChange={(e) =>
                          setMemberForm({
                            ...memberForm,
                            familyRole: e.target.value,
                          })
                        }
                        className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                      >
                        <option value="Kepala Keluarga">Kepala Keluarga</option>
                        <option value="Istri">Istri</option>
                        <option value="Anak">Anak</option>
                        <option value="Menantu">Menantu</option>
                        <option value="Cucu">Cucu</option>
                        <option value="Orang Tua">Orang Tua</option>
                        <option value="Famili Lain">Famili Lain</option>
                      </select>
                      <select
                        value={memberForm.gender}
                        onChange={(e) =>
                          setMemberForm({ ...memberForm, gender: e.target.value })
                        }
                        className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                      >
                        <option value="L">Laki-laki</option>
                        <option value="P">Perempuan</option>
                      </select>
                      <input
                        type="text"
                        required
                        placeholder="Tempat Lahir"
                        value={memberForm.birthPlace}
                        onChange={(e) =>
                          setMemberForm({
                            ...memberForm,
                            birthPlace: e.target.value,
                          })
                        }
                        className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                      />
                      <input
                        type="date"
                        required
                        value={memberForm.birthDate}
                        onChange={(e) =>
                          setMemberForm({
                            ...memberForm,
                            birthDate: e.target.value,
                          })
                        }
                        className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                      />
                      <input
                        type="text"
                        placeholder="Pekerjaan"
                        value={memberForm.occupation}
                        onChange={(e) =>
                          setMemberForm({
                            ...memberForm,
                            occupation: e.target.value,
                          })
                        }
                        className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                      />
                      <select
                        value={memberForm.maritalStatus}
                        onChange={(e) =>
                          setMemberForm({
                            ...memberForm,
                            maritalStatus: e.target.value,
                          })
                        }
                        className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                      >
                        <option value="Belum Kawin">Belum Kawin</option>
                        <option value="Kawin">Kawin</option>
                        <option value="Cerai Hidup">Cerai Hidup</option>
                        <option value="Cerai Mati">Cerai Mati</option>
                      </select>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setAddMemberOpen(false)}
                        className="px-3 py-1.5 text-xs text-slate-600 bg-white border border-slate-300 rounded-lg"
                      >
                        Batal
                      </button>
                      <button
                        type="submit"
                        disabled={submitting}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 rounded-lg"
                      >
                        {submitting ? 'Menyimpan...' : 'Simpan Anggota'}
                      </button>
                    </div>
                  </form>
                )}

                {selectedDetail.members.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4">
                    Belum ada warga yang terhubung ke Kartu Keluarga ini.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                    {selectedDetail.members.map((m) => {
                      const isHead =
                        selectedDetail.household.headResidentId === m.id;
                      return (
                        <div
                          key={m.id}
                          className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-semibold text-slate-900">
                                {m.fullName}
                              </span>
                              {isHead && (
                                <span className="text-xs font-semibold text-teal-700">
                                  · Kepala Keluarga
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-500 font-mono tabular-nums">
                              NIK {m.nik} · {m.familyRole} ·{' '}
                              {m.gender === 'L' ? 'Laki-laki' : 'Perempuan'} · Lahir{' '}
                              {m.birthDate}
                            </div>
                            <div className="text-xs text-slate-600">
                              {m.occupation} · Status: {m.status}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {!isHead && m.status === 'Aktif' && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleSetHead(selectedDetail.household.id, m.id)
                                }
                                className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer whitespace-nowrap"
                              >
                                Jadikan Kepala KK
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedDetail(null);
                                onOpenResident(m.id);
                              }}
                              className="px-2.5 py-1.5 text-xs font-medium text-teal-700 hover:bg-teal-50 rounded-md cursor-pointer whitespace-nowrap"
                            >
                              Profil Lengkap
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
