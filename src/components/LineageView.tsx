import React, { useEffect, useState } from 'react';
import { GitFork, Link2, Trash2, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { LineageTreeData, Resident } from '../types';

interface LineageViewProps {
  initialFocusId?: number | null;
  onOpenResident: (residentId: number) => void;
}

const REL_LABELS: Record<string, string> = {
  ayah: 'Ayah Kandung',
  ibu: 'Ibu Kandung',
  pasangan: 'Suami / Istri',
  anak: 'Anak Kandung',
};

export const LineageView: React.FC<LineageViewProps> = ({
  initialFocusId,
  onOpenResident,
}) => {
  const { apiFetch } = useAuth();
  const [residents, setResidents] = useState<Resident[]>([]);
  const [focusId, setFocusId] = useState<number | null>(initialFocusId || null);
  const [tree, setTree] = useState<LineageTreeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [treeLoading, setTreeLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Add relationship state
  const [relResidentId, setRelResidentId] = useState<string>('');
  const [relType, setRelType] = useState<'ayah' | 'ibu' | 'pasangan' | 'anak'>(
    'ayah'
  );
  const [relTargetId, setRelTargetId] = useState<string>('');
  const [savingRel, setSavingRel] = useState(false);

  const loadResidents = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ residents: Resident[] }>('/api/residents');
      setResidents(res.residents);
      if (res.residents.length > 0 && !focusId) {
        const defaultId = initialFocusId || res.residents[0].id;
        setFocusId(defaultId);
      }
    } catch (err: any) {
      setError(err.message || 'Gagal memuat daftar warga.');
    } finally {
      setLoading(false);
    }
  };

  const loadTree = async (id: number) => {
    setTreeLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ tree: LineageTreeData }>(
        `/api/residents/${id}/tree`
      );
      setTree(res.tree);
      setRelResidentId(String(id));
    } catch (err: any) {
      setError(err.message || 'Gagal menyusun pohon silsilah.');
    } finally {
      setTreeLoading(false);
    }
  };

  useEffect(() => {
    loadResidents();
  }, []);

  useEffect(() => {
    if (initialFocusId) {
      setFocusId(initialFocusId);
    }
  }, [initialFocusId]);

  useEffect(() => {
    if (focusId) {
      loadTree(focusId);
    }
  }, [focusId]);

  const handleAddRelationship = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!relResidentId || !relTargetId) return;
    setSavingRel(true);
    setError(null);
    try {
      await apiFetch('/api/relationships', {
        method: 'POST',
        body: JSON.stringify({
          residentId: Number(relResidentId),
          relatedResidentId: Number(relTargetId),
          relationshipType: relType,
        }),
      });
      setRelTargetId('');
      if (focusId) await loadTree(focusId);
    } catch (err: any) {
      setError(err.message || 'Gagal menghubungkan silsilah.');
    } finally {
      setSavingRel(false);
    }
  };

  const handleDeleteRel = async (id: number) => {
    try {
      await apiFetch(`/api/relationships/${id}`, { method: 'DELETE' });
      if (focusId) await loadTree(focusId);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const PersonNode: React.FC<{
    person: Resident;
    roleHint: string;
    isFocus?: boolean;
  }> = ({ person, roleHint, isFocus }) => (
    <button
      type="button"
      onClick={() => setFocusId(person.id)}
      className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer min-w-[200px] max-w-[240px] ${
        isFocus
          ? 'bg-teal-50 border-teal-600'
          : 'bg-white border-slate-200 hover:border-teal-500'
      }`}
    >
      <div className="text-[11px] font-medium text-teal-700">{roleHint}</div>
      <div className="text-sm font-semibold text-slate-900 mt-0.5 truncate">
        {person.fullName}
      </div>
      <div className="text-xs text-slate-500 font-mono tabular-nums mt-1">
        {person.gender === 'L' ? 'L' : 'P'} · {person.birthDate.slice(0, 4)} ·{' '}
        {person.status}
      </div>
    </button>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            Hubungan Keluarga &amp; Pohon Silsilah
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Menghubungkan relasi ayah, ibu, pasangan, anak, dan cucu secara lintas
            Kartu Keluarga.
          </p>
        </div>

        {residents.length > 0 && (
          <div className="flex items-center gap-2">
            <label className="text-xs font-medium text-slate-600 whitespace-nowrap">
              Fokus Warga:
            </label>
            <select
              value={focusId || ''}
              onChange={(e) => setFocusId(Number(e.target.value))}
              className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg min-w-[220px]"
            >
              {residents.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.fullName} ({r.birthDate.slice(0, 4)})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {error && (
        <div className="p-3.5 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg">
          {error}
        </div>
      )}

      {loading ? (
        <div className="p-8 bg-white border border-slate-200 rounded-xl text-sm text-slate-500">
          Memuat data warga untuk pohon silsilah...
        </div>
      ) : residents.length === 0 ? (
        <div className="p-10 bg-white border border-slate-200 rounded-xl text-center space-y-2">
          <GitFork className="w-8 h-8 text-slate-300 mx-auto" />
          <div className="text-sm font-medium text-slate-900">
            Belum ada warga terdaftar
          </div>
          <p className="text-xs text-slate-500">
            Tambahkan minimal 2 warga terlebih dahulu untuk mulai menghubungkan pohon
            silsilah keluarga.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Interactive Multi-Generation Tree Canvas */}
          <div className="xl:col-span-8 bg-white border border-slate-200 rounded-xl p-6 space-y-8 overflow-x-auto">
            {treeLoading || !tree ? (
              <div className="text-sm text-slate-500">
                Menyusun silsilah keluarga...
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                  <div>
                    <div className="text-xs text-slate-500">
                      Klik nama anggota keluarga di bawah untuk memindahkan titik pusat
                      silsilah
                    </div>
                    <div className="text-base font-semibold text-slate-900 mt-0.5">
                      Silsilah {tree.focus.fullName}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenResident(tree.focus.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-lg cursor-pointer whitespace-nowrap"
                  >
                    <User className="w-3.5 h-3.5" />
                    Buka Profil
                  </button>
                </div>

                {/* Tier 0: Kakek / Nenek */}
                {tree.grandparents.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-slate-500">
                      Generasi Kakek &amp; Nenek
                    </div>
                    <div className="flex flex-wrap gap-3">
                      {tree.grandparents.map((gp) => (
                        <PersonNode
                          key={gp.id}
                          person={gp}
                          roleHint={gp.gender === 'L' ? 'Kakek' : 'Nenek'}
                        />
                      ))}
                    </div>
                  </div>
                )}

                {/* Tier 1: Orang Tua */}
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-slate-500">
                    Generasi Orang Tua
                  </div>
                  {tree.parents.length === 0 ? (
                    <div className="text-xs text-slate-400 italic">
                      Belum ada data ayah/ibu yang terhubung.
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-3">
                      {tree.parents.map((p) => (
                        <PersonNode
                          key={p.id}
                          person={p}
                          roleHint={p.gender === 'L' ? 'Ayah' : 'Ibu'}
                        />
                      ))}
                    </div>
                  )}
                </div>

                {/* Tier 2: Fokus Warga + Pasangan + Saudara */}
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <div className="text-xs font-semibold text-slate-500">
                    Generasi Utama (Fokus Warga, Pasangan &amp; Saudara)
                  </div>
                  <div className="flex flex-wrap items-start gap-3">
                    <PersonNode
                      person={tree.focus}
                      roleHint="Fokus Silsilah"
                      isFocus
                    />
                    {tree.spouses.map((sp) => (
                      <PersonNode
                        key={sp.id}
                        person={sp}
                        roleHint={sp.gender === 'L' ? 'Suami' : 'Istri'}
                      />
                    ))}
                    {tree.siblings.map((sib) => (
                      <PersonNode
                        key={sib.id}
                        person={sib}
                        roleHint="Saudara Kandung"
                      />
                    ))}
                  </div>
                </div>

                {/* Tier 3 & 4: Anak & Cucu */}
                <div className="space-y-3 pt-2 border-t border-slate-100">
                  <div className="text-xs font-semibold text-slate-500">
                    Generasi Anak &amp; Cucu ({tree.children.length} anak)
                  </div>
                  {tree.children.length === 0 ? (
                    <div className="text-xs text-slate-400 italic">
                      Belum ada data anak yang terhubung.
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {tree.children.map((branch) => (
                        <div
                          key={branch.resident.id}
                          className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3"
                        >
                          <div className="flex flex-wrap items-center gap-3">
                            <PersonNode
                              person={branch.resident}
                              roleHint="Anak"
                            />
                            {branch.spouses.map((csp) => (
                              <PersonNode
                                key={csp.id}
                                person={csp}
                                roleHint="Menantu"
                              />
                            ))}
                          </div>

                          {branch.grandchildren.length > 0 && (
                            <div className="pl-4 pt-2 border-t border-slate-200 space-y-2">
                              <div className="text-[11px] font-semibold text-slate-500">
                                Cucu ({branch.grandchildren.length})
                              </div>
                              <div className="flex flex-wrap gap-3">
                                {branch.grandchildren.map((gc) => (
                                  <PersonNode
                                    key={gc.id}
                                    person={gc}
                                    roleHint="Cucu"
                                  />
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Right Panel: Link Relationship Form & Direct Connections */}
          <div className="xl:col-span-4 space-y-6">
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Link2 className="w-4 h-4 text-teal-700" />
                Hubungkan Relasi Keluarga
              </div>
              <form onSubmit={handleAddRelationship} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Warga Pertama
                  </label>
                  <select
                    required
                    value={relResidentId}
                    onChange={(e) => setRelResidentId(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="">-- Pilih Warga --</option>
                    {residents.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.fullName}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Memiliki Hubungan
                  </label>
                  <select
                    value={relType}
                    onChange={(e) => setRelType(e.target.value as any)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="ayah">Ayah kandungnya adalah</option>
                    <option value="ibu">Ibu kandungnya adalah</option>
                    <option value="pasangan">Pasangannya (Suami/Istri) adalah</option>
                    <option value="anak">Anaknya adalah</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Warga Terkait
                  </label>
                  <select
                    required
                    value={relTargetId}
                    onChange={(e) => setRelTargetId(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="">-- Pilih Anggota Keluarga --</option>
                    {residents
                      .filter((r) => String(r.id) !== relResidentId)
                      .map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.fullName} ({r.birthDate.slice(0, 4)})
                        </option>
                      ))}
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={savingRel}
                  className="w-full px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer disabled:opacity-60"
                >
                  {savingRel ? 'Menghubungkan...' : 'Simpan Hubungan Silsilah'}
                </button>
              </form>
            </div>

            {tree && (
              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <h4 className="text-sm font-semibold text-slate-900">
                  Relasi Langsung Tercatat
                </h4>
                {tree.directRelationships.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Belum ada relasi langsung untuk warga ini.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {tree.directRelationships.map((rel) => (
                      <div
                        key={rel.id}
                        className="py-2.5 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-medium text-slate-900 truncate">
                            {rel.resident?.fullName} →{' '}
                            {REL_LABELS[rel.relationshipType] ||
                              rel.relationshipType}{' '}
                            : {rel.relatedResident?.fullName}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteRel(rel.id)}
                          className="p-1 text-slate-400 hover:text-red-600 shrink-0"
                          title="Putuskan hubungan"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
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
