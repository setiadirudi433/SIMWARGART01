import React, { useEffect, useState } from 'react';
import { Activity, Plus, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { Household, PopulationEvent, Resident } from '../types';

export const EventsView: React.FC = () => {
  const { apiFetch } = useAuth();
  const [events, setEvents] = useState<PopulationEvent[]>([]);
  const [residents, setResidents] = useState<Resident[]>([]);
  const [households, setHouseholds] = useState<Household[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [eventType, setEventType] = useState<
    'Kelahiran' | 'Kematian' | 'Pindah Masuk' | 'Pindah Keluar'
  >('Kelahiran');
  const [eventDate, setEventDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [residentMode, setResidentMode] = useState<'existing' | 'new'>('new');
  const [residentId, setResidentId] = useState('');
  const [householdId, setHouseholdId] = useState('');
  const [place, setPlace] = useState('Banyuwangi');
  const [causeOrReason, setCauseOrReason] = useState('');
  const [destinationOrOrigin, setDestinationOrOrigin] = useState('');
  const [reportedBy, setReportedBy] = useState('');
  const [notes, setNotes] = useState('');

  // For newborn / incoming resident creation right inside the event
  const [newNik, setNewNik] = useState('');
  const [newName, setNewName] = useState('');
  const [newGender, setNewGender] = useState('L');
  const [newBirthPlace, setNewBirthPlace] = useState('Banyuwangi');
  const [fatherId, setFatherId] = useState('');
  const [motherId, setMotherId] = useState('');

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [evRes, resData, hhData] = await Promise.all([
        apiFetch<{ events: PopulationEvent[] }>('/api/events'),
        apiFetch<{ residents: Resident[] }>('/api/residents'),
        apiFetch<{ households: Household[] }>('/api/households'),
      ]);
      setEvents(evRes.events);
      setResidents(resData.residents);
      setHouseholds(hhData.households);
    } catch (err: any) {
      setError(err.message || 'Gagal memuat peristiwa kependudukan.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleOpenModal = (
    type: 'Kelahiran' | 'Kematian' | 'Pindah Masuk' | 'Pindah Keluar'
  ) => {
    setEventType(type);
    setResidentMode(
      type === 'Kelahiran' || type === 'Pindah Masuk' ? 'new' : 'existing'
    );
    setResidentId(residents[0]?.id ? String(residents[0].id) : '');
    setHouseholdId(households[0]?.id ? String(households[0].id) : '');
    setNewNik('');
    setNewName('');
    setCauseOrReason('');
    setDestinationOrOrigin('');
    setReportedBy('');
    setNotes('');
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const useNew =
        (eventType === 'Kelahiran' || eventType === 'Pindah Masuk') &&
        residentMode === 'new';

      const payload: any = {
        eventType,
        eventDate,
        householdId: householdId ? Number(householdId) : null,
        place,
        causeOrReason,
        destinationOrOrigin,
        reportedBy,
        notes,
      };

      if (useNew) {
        payload.newResident = {
          nik: newNik,
          fullName: newName,
          gender: newGender,
          birthPlace: newBirthPlace,
          birthDate: eventDate,
          familyRole: eventType === 'Kelahiran' ? 'Anak' : 'Anggota Keluarga',
          fatherId: fatherId ? Number(fatherId) : null,
          motherId: motherId ? Number(motherId) : null,
        };
      } else {
        payload.residentId = Number(residentId);
      }

      await apiFetch('/api/events', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setModalOpen(false);
      await loadAll();
    } catch (err: any) {
      setError(err.message || 'Gagal mencatat peristiwa kependudukan.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            Peristiwa Kependudukan (Kelahiran, Kematian, Pindah)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Pencatatan kematian otomatis memperbarui status warga menjadi
            Meninggal tanpa menghapus data arsip.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleOpenModal('Kelahiran')}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Catat Kelahiran
          </button>
          <button
            type="button"
            onClick={() => handleOpenModal('Kematian')}
            className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap"
          >
            Catat Kematian
          </button>
          <button
            type="button"
            onClick={() => handleOpenModal('Pindah Keluar')}
            className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap"
          >
            Catat Pindah
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg">
          {error}
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-sm text-slate-500">
            Memuat catatan peristiwa...
          </div>
        ) : events.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Activity className="w-8 h-8 text-slate-300 mx-auto" />
            <div className="text-sm font-medium text-slate-900">
              Belum ada peristiwa kependudukan yang tercatat
            </div>
            <p className="text-xs text-slate-500">
              Gunakan tombol di atas untuk mencatat kelahiran baru, warga pindah,
              atau berita duka warga.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Tanggal</th>
                  <th className="py-3 px-4">Jenis Peristiwa</th>
                  <th className="py-3 px-4">Nama Warga</th>
                  <th className="py-3 px-4">Lokasi / Keterangan</th>
                  <th className="py-3 px-4">Pelapor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {events.map((ev) => (
                  <tr key={ev.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                      {ev.eventDate}
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold whitespace-nowrap">
                      <span
                        className={
                          ev.eventType === 'Kelahiran' ||
                          ev.eventType === 'Pindah Masuk'
                            ? 'text-teal-700'
                            : ev.eventType === 'Kematian'
                            ? 'text-slate-700'
                            : 'text-amber-700'
                        }
                      >
                        {ev.eventType}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">
                        {ev.residentName}
                      </div>
                      <div className="text-xs font-mono text-slate-500 tabular-nums">
                        NIK {ev.residentNik} · Status kini: {ev.residentStatus}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {ev.place}
                      {ev.causeOrReason ? ` · ${ev.causeOrReason}` : ''}
                      {ev.destinationOrOrigin
                        ? ` · Tujuan/Asal: ${ev.destinationOrOrigin}`
                        : ''}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {ev.reportedBy || '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-xl max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                Catat Peristiwa {eventType}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-500 hover:text-slate-900"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Jenis Peristiwa
                  </label>
                  <select
                    value={eventType}
                    onChange={(e) => {
                      const next = e.target.value as any;
                      setEventType(next);
                      setResidentMode(
                        next === 'Kelahiran' || next === 'Pindah Masuk'
                          ? 'new'
                          : 'existing'
                      );
                    }}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Kelahiran">Kelahiran</option>
                    <option value="Kematian">Kematian</option>
                    <option value="Pindah Masuk">Pindah Masuk</option>
                    <option value="Pindah Keluar">Pindah Keluar</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tanggal Peristiwa
                  </label>
                  <input
                    type="date"
                    required
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              {(eventType === 'Kelahiran' || eventType === 'Pindah Masuk') && (
                <div className="flex items-center gap-2 p-1 bg-slate-100 rounded-lg w-fit">
                  <button
                    type="button"
                    onClick={() => setResidentMode('new')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                      residentMode === 'new'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    Daftarkan Warga Baru
                  </button>
                  <button
                    type="button"
                    onClick={() => setResidentMode('existing')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                      residentMode === 'existing'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    Pilih Warga Terdaftar
                  </button>
                </div>
              )}

              {residentMode === 'new' &&
              (eventType === 'Kelahiran' || eventType === 'Pindah Masuk') ? (
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
                  <div className="text-xs font-semibold text-slate-800">
                    Identitas Warga Baru ({eventType})
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      required
                      minLength={16}
                      maxLength={16}
                      placeholder="NIK Sementara / NIK 16 Digit"
                      value={newNik}
                      onChange={(e) =>
                        setNewNik(e.target.value.replace(/\D/g, ''))
                      }
                      className="px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                    />
                    <input
                      type="text"
                      required
                      placeholder="Nama Lengkap"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                    />
                    <select
                      value={newGender}
                      onChange={(e) => setNewGender(e.target.value)}
                      className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                    >
                      <option value="L">Laki-laki</option>
                      <option value="P">Perempuan</option>
                    </select>
                    <input
                      type="text"
                      required
                      placeholder="Tempat Lahir"
                      value={newBirthPlace}
                      onChange={(e) => setNewBirthPlace(e.target.value)}
                      className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Masukkan ke Kartu Keluarga
                    </label>
                    <select
                      value={householdId}
                      onChange={(e) => setHouseholdId(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                    >
                      <option value="">-- Pilih KK --</option>
                      {households.map((hh) => (
                        <option key={hh.id} value={hh.id}>
                          {hh.noKk} · {hh.headName || hh.address}
                        </option>
                      ))}
                    </select>
                  </div>
                  {eventType === 'Kelahiran' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <select
                        value={fatherId}
                        onChange={(e) => setFatherId(e.target.value)}
                        className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                      >
                        <option value="">-- Hubungkan Ayah (Opsional) --</option>
                        {residents
                          .filter((r) => r.gender === 'L')
                          .map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.fullName}
                            </option>
                          ))}
                      </select>
                      <select
                        value={motherId}
                        onChange={(e) => setMotherId(e.target.value)}
                        className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                      >
                        <option value="">-- Hubungkan Ibu (Opsional) --</option>
                        {residents
                          .filter((r) => r.gender === 'P')
                          .map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.fullName}
                            </option>
                          ))}
                      </select>
                    </div>
                  )}
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Pilih Warga Terkait
                  </label>
                  <select
                    required
                    value={residentId}
                    onChange={(e) => setResidentId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="">-- Pilih Warga --</option>
                    {residents.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.fullName} · NIK {r.nik} ({r.status})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tempat / Lokasi Peristiwa
                  </label>
                  <input
                    type="text"
                    value={place}
                    onChange={(e) => setPlace(e.target.value)}
                    placeholder="RSUD Blambangan / Rumah"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Pelapor
                  </label>
                  <input
                    type="text"
                    value={reportedBy}
                    onChange={(e) => setReportedBy(e.target.value)}
                    placeholder="Nama anggota keluarga pelapor"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              {(eventType === 'Pindah Keluar' || eventType === 'Pindah Masuk') && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {eventType === 'Pindah Keluar'
                      ? 'Alamat Tujuan Pindah'
                      : 'Alamat Asal Sebelumnya'}
                  </label>
                  <input
                    type="text"
                    value={destinationOrOrigin}
                    onChange={(e) => setDestinationOrOrigin(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Sebab / Alasan / Keterangan
                </label>
                <input
                  type="text"
                  value={causeOrReason}
                  onChange={(e) => setCauseOrReason(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
                >
                  {submitting ? 'Menyimpan...' : 'Simpan Peristiwa'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
