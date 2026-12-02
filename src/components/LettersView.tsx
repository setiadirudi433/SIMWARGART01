import React, { useEffect, useState } from 'react';
import { FileText, Plus, Printer, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { LetterRecord, Resident } from '../types';

const LETTER_TYPES = [
  'Surat Pengantar KTP/KK',
  'Surat Keterangan Domisili',
  'Surat Keterangan Tidak Mampu',
  'Surat Keterangan Usaha',
  'Surat Keterangan Kematian',
  'Surat Keterangan Pindah',
];

export const LettersView: React.FC = () => {
  const { apiFetch } = useAuth();
  const [letters, setLetters] = useState<LetterRecord[]>([]);
  const [residents, setResidents] = useState<Resident[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [previewLetter, setPreviewLetter] = useState<LetterRecord | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    letterType: LETTER_TYPES[0],
    residentId: '',
    purpose: '',
    issuedDate: new Date().toISOString().slice(0, 10),
    signedBy: 'Ketua RT.01 RW.02',
    notes: '',
  });

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [letRes, resData] = await Promise.all([
        apiFetch<{ letters: LetterRecord[] }>('/api/letters'),
        apiFetch<{ residents: Resident[] }>('/api/residents'),
      ]);
      setLetters(letRes.letters);
      setResidents(resData.residents);
    } catch (err: any) {
      setError(err.message || 'Gagal memuat administrasi surat.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await apiFetch('/api/letters', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          residentId: Number(form.residentId),
        }),
      });
      setModalOpen(false);
      setForm({
        letterType: LETTER_TYPES[0],
        residentId: residents[0]?.id ? String(residents[0].id) : '',
        purpose: '',
        issuedDate: new Date().toISOString().slice(0, 10),
        signedBy: 'Ketua RT.01 RW.02',
        notes: '',
      });
      await loadAll();
    } catch (err: any) {
      setError(err.message || 'Gagal menerbitkan surat.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            Administrasi Surat Pengantar RT
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Penomoran surat resmi berurutan otomatis format{' '}
            <span className="font-mono">001/RT01/RW02/SGT/XII/2026</span>.
          </p>
        </div>
        <button
          type="button"
          disabled={residents.length === 0}
          onClick={() => {
            setForm({
              ...form,
              residentId: residents[0]?.id ? String(residents[0].id) : '',
            });
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Buat Surat Baru
        </button>
      </div>

      {error && (
        <div className="no-print p-3.5 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg">
          {error}
        </div>
      )}

      {/* Letter List */}
      <div className="no-print bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-sm text-slate-500">
            Memuat arsip surat RT...
          </div>
        ) : letters.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <FileText className="w-8 h-8 text-slate-300 mx-auto" />
            <div className="text-sm font-medium text-slate-900">
              Belum ada surat yang diterbitkan
            </div>
            <p className="text-xs text-slate-500">
              Terbitkan surat pengantar atau keterangan warga untuk menghasilkan
              nomor arsip resmi.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Nomor Surat</th>
                  <th className="py-3 px-4">Jenis Surat</th>
                  <th className="py-3 px-4">Pemohon</th>
                  <th className="py-3 px-4">Keperluan</th>
                  <th className="py-3 px-4">Tanggal</th>
                  <th className="py-3 px-4 text-right">Cetak</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {letters.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono text-xs font-medium text-slate-900 tabular-nums whitespace-nowrap">
                      {l.letterNumber}
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold text-teal-800">
                      {l.letterType}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">
                        {l.residentName}
                      </div>
                      <div className="text-xs font-mono text-slate-500 tabular-nums">
                        NIK {l.residentNik}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 max-w-xs truncate">
                      {l.purpose}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {l.issuedDate}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setPreviewLetter(l)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-700 hover:bg-teal-50 rounded-md cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        Pratinjau
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Letter Modal */}
      {modalOpen && (
        <div className="no-print fixed inset-0 z-50 bg-slate-950/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                Terbitkan Surat Pengantar / Keterangan
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleIssue} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Jenis Surat
                </label>
                <select
                  value={form.letterType}
                  onChange={(e) =>
                    setForm({ ...form, letterType: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {LETTER_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Warga Pemohon
                </label>
                <select
                  required
                  value={form.residentId}
                  onChange={(e) =>
                    setForm({ ...form, residentId: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {residents.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.fullName} (NIK {r.nik})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Keperluan / Tujuan Surat
                </label>
                <textarea
                  required
                  rows={2}
                  value={form.purpose}
                  onChange={(e) => setForm({ ...form, purpose: e.target.value })}
                  placeholder="Misal: Pengurusan pembaruan KTP elektronik di Dispendukcapil Banyuwangi"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tanggal Terbit
                  </label>
                  <input
                    type="date"
                    required
                    value={form.issuedDate}
                    onChange={(e) =>
                      setForm({ ...form, issuedDate: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Penandatangan
                  </label>
                  <input
                    type="text"
                    required
                    value={form.signedBy}
                    onChange={(e) =>
                      setForm({ ...form, signedBy: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs bg-slate-100 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 rounded-lg"
                >
                  {submitting ? 'Menerbitkan...' : 'Terbitkan & Beri Nomor'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable Official Letter Preview Modal */}
      {previewLetter && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-3xl overflow-hidden">
            <div className="no-print px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div className="text-sm font-semibold text-slate-900">
                Pratinjau Cetak Surat Resmi
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-teal-700 rounded-lg cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Cetak / Simpan PDF
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewLetter(null)}
                  className="p-1.5 text-slate-500 hover:text-slate-900"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="print-only-letter p-8 sm:p-12 text-slate-900 space-y-6 text-sm leading-relaxed">
              {/* Kop Surat */}
              <div className="text-center border-b-2 border-slate-900 pb-4 space-y-0.5">
                <div className="text-xs font-semibold tracking-wider uppercase">
                  Pemerintah Kabupaten Banyuwangi · Kecamatan Banyuwangi
                </div>
                <div className="text-lg font-bold tracking-wide uppercase">
                  Rukun Tetangga 01 / Rukun Warga 02
                </div>
                <div className="text-sm font-semibold">
                  Kelurahan Singotrunan, Kode Pos 68414
                </div>
              </div>

              <div className="text-center space-y-1 pt-2">
                <div className="text-base font-bold underline uppercase">
                  {previewLetter.letterType}
                </div>
                <div className="font-mono text-xs">
                  Nomor: {previewLetter.letterNumber}
                </div>
              </div>

              <p>
                Yang bertanda tangan di bawah ini, Pengurus RT.01 RW.02 Kelurahan
                Singotrunan, Kecamatan Banyuwangi, Kabupaten Banyuwangi, dengan ini
                menerangkan bahwa:
              </p>

              <table className="w-full text-sm">
                <tbody>
                  <tr>
                    <td className="py-1 w-44">Nama Lengkap</td>
                    <td className="py-1 font-semibold">
                      : {previewLetter.residentName}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1">NIK</td>
                    <td className="py-1 font-mono">
                      : {previewLetter.residentNik}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1">Nomor KK</td>
                    <td className="py-1 font-mono">
                      : {previewLetter.noKk || '-'}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1">Tempat / Tgl Lahir</td>
                    <td className="py-1">
                      : {previewLetter.residentBirthPlace},{' '}
                      {previewLetter.residentBirthDate}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1">Jenis Kelamin</td>
                    <td className="py-1">
                      :{' '}
                      {previewLetter.residentGender === 'L'
                        ? 'Laki-laki'
                        : 'Perempuan'}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1">Agama / Pekerjaan</td>
                    <td className="py-1">
                      : {previewLetter.residentReligion} /{' '}
                      {previewLetter.residentOccupation}
                    </td>
                  </tr>
                  <tr>
                    <td className="py-1">Alamat</td>
                    <td className="py-1">
                      : {previewLetter.address || 'RT.01 RW.02 Kel. Singotrunan'},
                      Banyuwangi
                    </td>
                  </tr>
                </tbody>
              </table>

              <p>
                Orang tersebut di atas benar-benar merupakan warga yang berdomisili di
                lingkungan RT.01 RW.02 Kelurahan Singotrunan. Surat ini dibuat untuk
                keperluan: <strong>{previewLetter.purpose}</strong>.
              </p>

              <p>
                Demikian surat keterangan/pengantar ini dibuat dengan sebenar-benarnya
                untuk dapat dipergunakan sebagaimana mestinya.
              </p>

              <div className="pt-8 flex justify-end">
                <div className="text-center w-64 space-y-16">
                  <div>
                    <div>Banyuwangi, {previewLetter.issuedDate}</div>
                    <div className="font-semibold">{previewLetter.signedBy}</div>
                  </div>
                  <div className="font-semibold underline">
                    ( .................................... )
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
