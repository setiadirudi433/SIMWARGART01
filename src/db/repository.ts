import { and, desc, eq, ilike, or, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  activityLogs,
  assistanceRecipients,
  economicProfiles,
  employmentHistories,
  familyRelationships,
  households,
  letterSequences,
  letters,
  populationEvents,
  profiles,
  residents,
  socialAssistance,
} from './schema.ts';

export type ProfileRecord = typeof profiles.$inferSelect;
export type HouseholdRecord = typeof households.$inferSelect;
export type ResidentRecord = typeof residents.$inferSelect;

const BOOTSTRAP_OWNER_EMAIL = 'setiadirudi433@gmail.com';

export async function syncOrCreateProfile(
  uid: string,
  email: string,
  fullName: string
): Promise<ProfileRecord> {
  try {
    const normalizedEmail = email.toLowerCase().trim();

    const byUid = await db
      .select()
      .from(profiles)
      .where(eq(profiles.uid, uid))
      .limit(1);

    if (byUid.length > 0) {
      const existing = byUid[0];
      if (existing.email !== normalizedEmail) {
        const updated = await db
          .update(profiles)
          .set({ email: normalizedEmail, updatedAt: new Date() })
          .where(eq(profiles.id, existing.id))
          .returning();
        return updated[0];
      }
      return existing;
    }

    const byEmail = await db
      .select()
      .from(profiles)
      .where(eq(profiles.email, normalizedEmail))
      .limit(1);

    if (byEmail.length > 0) {
      const invited = byEmail[0];
      const updated = await db
        .update(profiles)
        .set({
          uid,
          fullName: invited.fullName || fullName,
          updatedAt: new Date(),
        })
        .where(eq(profiles.id, invited.id))
        .returning();
      return updated[0];
    }

    const countResult = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(profiles);
    const totalProfiles = countResult[0]?.count ?? 0;

    const isBootstrapAdmin =
      totalProfiles === 0 || normalizedEmail === BOOTSTRAP_OWNER_EMAIL;

    const inserted = await db
      .insert(profiles)
      .values({
        uid,
        email: normalizedEmail,
        fullName: fullName || normalizedEmail.split('@')[0],
        role: isBootstrapAdmin ? 'ketua_rt' : 'pending',
        positionTitle: isBootstrapAdmin
          ? 'Ketua RT.01 RW.02'
          : 'Menunggu Persetujuan',
        canViewEconomic: isBootstrapAdmin,
        isActive: isBootstrapAdmin,
      })
      .onConflictDoUpdate({
        target: profiles.uid,
        set: {
          email: normalizedEmail,
          updatedAt: new Date(),
        },
      })
      .returning();

    return inserted[0];
  } catch (error) {
    console.error('Database query failed in syncOrCreateProfile:', error);
    throw new Error('Gagal menyinkronkan profil pengurus.', { cause: error });
  }
}

export async function logActivity(params: {
  actorUid: string;
  actorName: string;
  actorEmail: string;
  action: string;
  entityType: string;
  entityId?: string | number;
  summary: string;
}) {
  try {
    await db.insert(activityLogs).values({
      actorUid: params.actorUid,
      actorName: params.actorName,
      actorEmail: params.actorEmail,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId !== undefined ? String(params.entityId) : '',
      summary: params.summary,
    });
  } catch (error) {
    console.error('Failed to record activity log:', error);
  }
}

export async function getDashboardData(includeSensitive: boolean) {
  try {
    const allResidents = await db.select().from(residents);
    const allHouseholds = await db.select().from(households);
    const recentEvents = await db
      .select({
        id: populationEvents.id,
        eventType: populationEvents.eventType,
        eventDate: populationEvents.eventDate,
        place: populationEvents.place,
        residentId: populationEvents.residentId,
        residentName: residents.fullName,
      })
      .from(populationEvents)
      .leftJoin(residents, eq(populationEvents.residentId, residents.id))
      .orderBy(desc(populationEvents.createdAt))
      .limit(6);

    const recentLetters = await db
      .select({
        id: letters.id,
        letterNumber: letters.letterNumber,
        letterType: letters.letterType,
        issuedDate: letters.issuedDate,
        residentName: residents.fullName,
        status: letters.status,
      })
      .from(letters)
      .leftJoin(residents, eq(letters.residentId, residents.id))
      .orderBy(desc(letters.createdAt))
      .limit(6);

    const recentLogs = await db
      .select()
      .from(activityLogs)
      .orderBy(desc(activityLogs.createdAt))
      .limit(8);

    const activeResidents = allResidents.filter((r) => r.status === 'Aktif');
    const maleCount = activeResidents.filter((r) => r.gender === 'L').length;
    const femaleCount = activeResidents.filter((r) => r.gender === 'P').length;
    const deceasedCount = allResidents.filter((r) => r.status === 'Meninggal').length;
    const movedCount = allResidents.filter((r) => r.status === 'Pindah').length;

    const currentYear = new Date().getFullYear();
    const ageBuckets = {
      balita: 0, // 0-5
      anakRemaja: 0, // 6-17
      produktif: 0, // 18-59
      lansia: 0, // 60+
    };

    const educationMap: Record<string, number> = {};
    const occupationMap: Record<string, number> = {};

    for (const r of activeResidents) {
      const birthYear = parseInt((r.birthDate || '').slice(0, 4), 10);
      const age = !Number.isNaN(birthYear) ? currentYear - birthYear : 30;
      if (age <= 5) ageBuckets.balita += 1;
      else if (age <= 17) ageBuckets.anakRemaja += 1;
      else if (age <= 59) ageBuckets.produktif += 1;
      else ageBuckets.lansia += 1;

      const edu = r.education || 'Lainnya';
      educationMap[edu] = (educationMap[edu] || 0) + 1;

      const occ = r.occupation || 'Lainnya';
      occupationMap[occ] = (occupationMap[occ] || 0) + 1;
    }

    let economicSummary: {
      totalProfiles: number;
      welfareDistribution: Record<string, number>;
      activeProgramsCount: number;
      recipientsCount: number;
    } | null = null;

    if (includeSensitive) {
      const econRows = await db.select().from(economicProfiles);
      const programs = await db.select().from(socialAssistance);
      const recipients = await db.select().from(assistanceRecipients);

      const welfareDistribution: Record<string, number> = {};
      for (const e of econRows) {
        welfareDistribution[e.welfareStatus] =
          (welfareDistribution[e.welfareStatus] || 0) + 1;
      }

      economicSummary = {
        totalProfiles: econRows.length,
        welfareDistribution,
        activeProgramsCount: programs.filter((p) => p.isActive).length,
        recipientsCount: recipients.length,
      };
    }

    return {
      stats: {
        totalActiveResidents: activeResidents.length,
        totalHouseholds: allHouseholds.length,
        maleCount,
        femaleCount,
        deceasedCount,
        movedCount,
        ageBuckets,
      },
      educationDistribution: Object.entries(educationMap)
        .map(([label, count]) => ({ label, count }))
        .sort((a, b) => b.count - a.count),
      occupationDistribution: Object.entries(occupationMap)
        .map(([label, count]) => ({ label, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 8),
      recentEvents,
      recentLetters,
      recentLogs,
      economicSummary,
    };
  } catch (error) {
    console.error('Database query failed in getDashboardData:', error);
    throw new Error('Gagal memuat ringkasan data dashboard.', { cause: error });
  }
}

export async function listHouseholds() {
  try {
    const allHouseholds = await db
      .select()
      .from(households)
      .orderBy(households.noKk);
    const allResidents = await db.select().from(residents);

    return allHouseholds.map((hh) => {
      const members = allResidents.filter((r) => r.householdId === hh.id);
      const activeMembers = members.filter((m) => m.status === 'Aktif');
      const head =
        members.find((m) => m.id === hh.headResidentId) ||
        members.find((m) => m.familyRole === 'Kepala Keluarga') ||
        null;

      return {
        ...hh,
        headName: head?.fullName || 'Belum ditetapkan',
        headNik: head?.nik || '',
        memberCount: activeMembers.length,
        totalRegisteredCount: members.length,
      };
    });
  } catch (error) {
    console.error('Database query failed in listHouseholds:', error);
    throw new Error('Gagal mengambil daftar Kartu Keluarga.', { cause: error });
  }
}

export async function getHouseholdDetail(
  id: number,
  includeSensitive: boolean
) {
  try {
    const hhRows = await db
      .select()
      .from(households)
      .where(eq(households.id, id))
      .limit(1);
    if (hhRows.length === 0) return null;

    const household = hhRows[0];
    const members = await db
      .select()
      .from(residents)
      .where(eq(residents.householdId, id))
      .orderBy(residents.birthDate);

    let economicProfile = null;
    if (includeSensitive) {
      const econRows = await db
        .select()
        .from(economicProfiles)
        .where(eq(economicProfiles.householdId, id))
        .limit(1);
      economicProfile = econRows[0] || null;
    }

    return {
      household,
      members,
      economicProfile,
    };
  } catch (error) {
    console.error('Database query failed in getHouseholdDetail:', error);
    throw new Error('Gagal memuat detail Kartu Keluarga.', { cause: error });
  }
}

export async function createHousehold(data: {
  noKk: string;
  address: string;
  rt?: string;
  rw?: string;
  kelurahan?: string;
  kecamatan?: string;
  kabupaten?: string;
  postalCode?: string;
  houseStatus?: string;
  notes?: string;
  headResidentId?: number | null;
}) {
  try {
    const inserted = await db
      .insert(households)
      .values({
        noKk: data.noKk.trim(),
        address: data.address.trim(),
        rt: (data.rt || '01').trim(),
        rw: (data.rw || '02').trim(),
        kelurahan: (data.kelurahan || 'Singotrunan').trim(),
        kecamatan: (data.kecamatan || 'Banyuwangi').trim(),
        kabupaten: (data.kabupaten || 'Banyuwangi').trim(),
        postalCode: (data.postalCode || '68414').trim(),
        houseStatus: data.houseStatus || 'Milik Sendiri',
        notes: data.notes || '',
        headResidentId: data.headResidentId ?? null,
      })
      .returning();
    return inserted[0];
  } catch (error) {
    console.error('Database query failed in createHousehold:', error);
    throw new Error(
      'Gagal menyimpan Kartu Keluarga. Pastikan Nomor KK belum terdaftar.',
      { cause: error }
    );
  }
}

export async function updateHousehold(
  id: number,
  data: Partial<{
    noKk: string;
    address: string;
    rt: string;
    rw: string;
    kelurahan: string;
    kecamatan: string;
    kabupaten: string;
    postalCode: string;
    houseStatus: string;
    notes: string;
    headResidentId: number | null;
  }>
) {
  try {
    const updated = await db
      .update(households)
      .set({
        ...data,
        updatedAt: new Date(),
      })
      .where(eq(households.id, id))
      .returning();
    return updated[0] || null;
  } catch (error) {
    console.error('Database query failed in updateHousehold:', error);
    throw new Error('Gagal memperbarui data Kartu Keluarga.', { cause: error });
  }
}

export async function listResidents(filters: {
  q?: string;
  status?: string;
  gender?: string;
  householdId?: number;
}) {
  try {
    const conditions = [];

    if (filters.status && filters.status !== 'Semua') {
      conditions.push(eq(residents.status, filters.status));
    }
    if (filters.gender && filters.gender !== 'Semua') {
      conditions.push(eq(residents.gender, filters.gender));
    }
    if (filters.householdId) {
      conditions.push(eq(residents.householdId, filters.householdId));
    }
    if (filters.q && filters.q.trim() !== '') {
      const pattern = `%${filters.q.trim()}%`;
      conditions.push(
        or(
          ilike(residents.fullName, pattern),
          ilike(residents.nik, pattern),
          ilike(residents.occupation, pattern),
          ilike(households.noKk, pattern),
          ilike(households.address, pattern)
        )
      );
    }

    const rows = await db
      .select({
        id: residents.id,
        nik: residents.nik,
        householdId: residents.householdId,
        familyRole: residents.familyRole,
        fullName: residents.fullName,
        gender: residents.gender,
        birthPlace: residents.birthPlace,
        birthDate: residents.birthDate,
        religion: residents.religion,
        education: residents.education,
        occupation: residents.occupation,
        maritalStatus: residents.maritalStatus,
        bloodType: residents.bloodType,
        phone: residents.phone,
        status: residents.status,
        deathDate: residents.deathDate,
        movedDate: residents.movedDate,
        notes: residents.notes,
        createdAt: residents.createdAt,
        noKk: households.noKk,
        address: households.address,
      })
      .from(residents)
      .leftJoin(households, eq(residents.householdId, households.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(residents.fullName);

    return rows;
  } catch (error) {
    console.error('Database query failed in listResidents:', error);
    throw new Error('Gagal mencari dan memuat data warga.', { cause: error });
  }
}

export async function createResident(data: {
  nik: string;
  householdId?: number | null;
  familyRole: string;
  fullName: string;
  gender: string;
  birthPlace: string;
  birthDate: string;
  religion?: string;
  education?: string;
  occupation?: string;
  maritalStatus?: string;
  bloodType?: string;
  phone?: string;
  status?: string;
  notes?: string;
}) {
  try {
    return await db.transaction(async (tx) => {
      const inserted = await tx
        .insert(residents)
        .values({
          nik: data.nik.trim(),
          householdId: data.householdId ?? null,
          familyRole: data.familyRole || 'Anggota Keluarga',
          fullName: data.fullName.trim(),
          gender: data.gender,
          birthPlace: data.birthPlace.trim(),
          birthDate: data.birthDate,
          religion: data.religion || 'Islam',
          education: data.education || 'SLTA/Sederajat',
          occupation: data.occupation || 'Belum/Tidak Bekerja',
          maritalStatus: data.maritalStatus || 'Belum Kawin',
          bloodType: data.bloodType || '-',
          phone: data.phone || '',
          status: data.status || 'Aktif',
          notes: data.notes || '',
        })
        .returning();

      const resident = inserted[0];

      if (
        resident.householdId &&
        resident.familyRole === 'Kepala Keluarga'
      ) {
        await tx
          .update(households)
          .set({ headResidentId: resident.id, updatedAt: new Date() })
          .where(eq(households.id, resident.householdId));
      }

      if (resident.occupation && resident.occupation !== 'Belum/Tidak Bekerja') {
        await tx.insert(employmentHistories).values({
          residentId: resident.id,
          jobTitle: resident.occupation,
          sector: 'Umum',
          employerName: '',
          startDate: new Date().toISOString().slice(0, 10),
          isCurrent: true,
          notes: 'Pencatatan awal profil warga',
        });
      }

      return resident;
    });
  } catch (error) {
    console.error('Database query failed in createResident:', error);
    throw new Error(
      'Gagal menambahkan warga. Pastikan NIK 16 digit belum terdaftar.',
      { cause: error }
    );
  }
}

export async function updateResident(
  id: number,
  data: Partial<{
    nik: string;
    householdId: number | null;
    familyRole: string;
    fullName: string;
    gender: string;
    birthPlace: string;
    birthDate: string;
    religion: string;
    education: string;
    occupation: string;
    maritalStatus: string;
    bloodType: string;
    phone: string;
    status: string;
    deathDate: string | null;
    movedDate: string | null;
    notes: string;
  }>
) {
  try {
    return await db.transaction(async (tx) => {
      const updated = await tx
        .update(residents)
        .set({
          ...data,
          updatedAt: new Date(),
        })
        .where(eq(residents.id, id))
        .returning();

      if (updated.length === 0) return null;
      const resident = updated[0];

      if (
        resident.householdId &&
        resident.familyRole === 'Kepala Keluarga'
      ) {
        await tx
          .update(households)
          .set({ headResidentId: resident.id, updatedAt: new Date() })
          .where(eq(households.id, resident.householdId));
      }

      return resident;
    });
  } catch (error) {
    console.error('Database query failed in updateResident:', error);
    throw new Error('Gagal memperbarui data warga.', { cause: error });
  }
}

export async function getResidentFullProfile(id: number) {
  try {
    const resRows = await db
      .select()
      .from(residents)
      .where(eq(residents.id, id))
      .limit(1);

    if (resRows.length === 0) return null;
    const resident = resRows[0];

    let household = null;
    let householdMembers: ResidentRecord[] = [];
    if (resident.householdId) {
      const hhRows = await db
        .select()
        .from(households)
        .where(eq(households.id, resident.householdId))
        .limit(1);
      household = hhRows[0] || null;
      householdMembers = await db
        .select()
        .from(residents)
        .where(eq(residents.householdId, resident.householdId))
        .orderBy(residents.birthDate);
    }

    const jobs = await db
      .select()
      .from(employmentHistories)
      .where(eq(employmentHistories.residentId, id))
      .orderBy(desc(employmentHistories.isCurrent), desc(employmentHistories.startDate));

    const events = await db
      .select()
      .from(populationEvents)
      .where(eq(populationEvents.residentId, id))
      .orderBy(desc(populationEvents.eventDate));

    const residentLetters = await db
      .select()
      .from(letters)
      .where(eq(letters.residentId, id))
      .orderBy(desc(letters.issuedDate));

    const tree = await buildLineageTree(id);

    return {
      resident,
      household,
      householdMembers,
      employmentHistories: jobs,
      populationEvents: events,
      letters: residentLetters,
      lineageTree: tree,
    };
  } catch (error) {
    console.error('Database query failed in getResidentFullProfile:', error);
    throw new Error('Gagal memuat profil lengkap warga.', { cause: error });
  }
}

export async function addEmploymentHistory(data: {
  residentId: number;
  jobTitle: string;
  sector: string;
  employerName?: string;
  startDate: string;
  endDate?: string | null;
  isCurrent: boolean;
  notes?: string;
}) {
  try {
    return await db.transaction(async (tx) => {
      if (data.isCurrent) {
        await tx
          .update(employmentHistories)
          .set({ isCurrent: false })
          .where(eq(employmentHistories.residentId, data.residentId));

        await tx
          .update(residents)
          .set({ occupation: data.jobTitle, updatedAt: new Date() })
          .where(eq(residents.id, data.residentId));
      }

      const inserted = await tx
        .insert(employmentHistories)
        .values({
          residentId: data.residentId,
          jobTitle: data.jobTitle.trim(),
          sector: data.sector || 'Swasta',
          employerName: data.employerName || '',
          startDate: data.startDate,
          endDate: data.endDate || null,
          isCurrent: data.isCurrent,
          notes: data.notes || '',
        })
        .returning();

      return inserted[0];
    });
  } catch (error) {
    console.error('Database query failed in addEmploymentHistory:', error);
    throw new Error('Gagal menambahkan riwayat pekerjaan.', { cause: error });
  }
}

export async function deleteEmploymentHistory(id: number) {
  try {
    await db.delete(employmentHistories).where(eq(employmentHistories.id, id));
  } catch (error) {
    console.error('Database query failed in deleteEmploymentHistory:', error);
    throw new Error('Gagal menghapus riwayat pekerjaan.', { cause: error });
  }
}

export async function listFamilyRelationships() {
  try {
    const rels = await db.select().from(familyRelationships).orderBy(desc(familyRelationships.createdAt));
    const allResidents = await db.select().from(residents);
    const byId = new Map(allResidents.map((r) => [r.id, r]));

    return rels.map((rel) => ({
      ...rel,
      resident: byId.get(rel.residentId) || null,
      relatedResident: byId.get(rel.relatedResidentId) || null,
    }));
  } catch (error) {
    console.error('Database query failed in listFamilyRelationships:', error);
    throw new Error('Gagal memuat daftar hubungan keluarga.', { cause: error });
  }
}

export async function addFamilyRelationship(data: {
  residentId: number;
  relatedResidentId: number;
  relationshipType: 'ayah' | 'ibu' | 'pasangan' | 'anak';
  notes?: string;
}) {
  if (data.residentId === data.relatedResidentId) {
    throw new Error('Warga tidak dapat dihubungkan dengan dirinya sendiri.');
  }
  try {
    const inserted = await db
      .insert(familyRelationships)
      .values({
        residentId: data.residentId,
        relatedResidentId: data.relatedResidentId,
        relationshipType: data.relationshipType,
        notes: data.notes || '',
      })
      .onConflictDoNothing()
      .returning();

    if (inserted.length === 0) {
      const existing = await db
        .select()
        .from(familyRelationships)
        .where(
          and(
            eq(familyRelationships.residentId, data.residentId),
            eq(familyRelationships.relatedResidentId, data.relatedResidentId),
            eq(familyRelationships.relationshipType, data.relationshipType)
          )
        )
        .limit(1);
      return existing[0];
    }

    return inserted[0];
  } catch (error) {
    console.error('Database query failed in addFamilyRelationship:', error);
    throw new Error('Gagal menyimpan hubungan keluarga.', { cause: error });
  }
}

export async function deleteFamilyRelationship(id: number) {
  try {
    await db.delete(familyRelationships).where(eq(familyRelationships.id, id));
  } catch (error) {
    console.error('Database query failed in deleteFamilyRelationship:', error);
    throw new Error('Gagal menghapus hubungan keluarga.', { cause: error });
  }
}

/**
 * Builds a multi-generational family tree centered around `focusResidentId`:
 * - parents (ayah & ibu) and grandparents
 * - focus resident & spouses & siblings
 * - children & children's spouses
 * - grandchildren (cucu)
 * Normalized across both directions of `ayah`/`ibu`/`anak`/`pasangan` edges.
 */
export async function buildLineageTree(focusResidentId: number) {
  try {
    const allResidents = await db.select().from(residents);
    const allRels = await db.select().from(familyRelationships);
    const resMap = new Map<number, ResidentRecord>(
      allResidents.map((r) => [r.id, r])
    );

    const focus = resMap.get(focusResidentId);
    if (!focus) return null;

    // Normalize directed parent -> children and child -> parents and spouse <-> spouse
    const parentsOf = new Map<number, Set<number>>();
    const childrenOf = new Map<number, Set<number>>();
    const spousesOf = new Map<number, Set<number>>();

    const addEdge = (map: Map<number, Set<number>>, key: number, val: number) => {
      if (!map.has(key)) map.set(key, new Set());
      map.get(key)!.add(val);
    };

    for (const rel of allRels) {
      if (rel.relationshipType === 'ayah' || rel.relationshipType === 'ibu') {
        // residentId has father/mother = relatedResidentId
        addEdge(parentsOf, rel.residentId, rel.relatedResidentId);
        addEdge(childrenOf, rel.relatedResidentId, rel.residentId);
      } else if (rel.relationshipType === 'anak') {
        // residentId has child = relatedResidentId
        addEdge(childrenOf, rel.residentId, rel.relatedResidentId);
        addEdge(parentsOf, rel.relatedResidentId, rel.residentId);
      } else if (rel.relationshipType === 'pasangan') {
        addEdge(spousesOf, rel.residentId, rel.relatedResidentId);
        addEdge(spousesOf, rel.relatedResidentId, rel.residentId);
      }
    }

    const pickResidents = (ids: Iterable<number>): ResidentRecord[] => {
      const seen = new Set<number>();
      const out: ResidentRecord[] = [];
      for (const id of ids) {
        if (!seen.has(id) && resMap.has(id)) {
          seen.add(id);
          out.push(resMap.get(id)!);
        }
      }
      return out.sort((a, b) => a.birthDate.localeCompare(b.birthDate));
    };

    const parentIds = parentsOf.get(focusResidentId) || new Set<number>();
    const parents = pickResidents(parentIds);

    const grandparentIds = new Set<number>();
    for (const pid of parentIds) {
      for (const gpid of parentsOf.get(pid) || []) {
        grandparentIds.add(gpid);
      }
    }
    const grandparents = pickResidents(grandparentIds);

    const spouseIds = spousesOf.get(focusResidentId) || new Set<number>();
    const spouses = pickResidents(spouseIds);

    const siblingIds = new Set<number>();
    for (const pid of parentIds) {
      for (const cid of childrenOf.get(pid) || []) {
        if (cid !== focusResidentId) siblingIds.add(cid);
      }
    }
    const siblings = pickResidents(siblingIds);

    // Children include children linked directly to focus OR to focus's spouse
    const childIds = new Set<number>(childrenOf.get(focusResidentId) || []);
    for (const spId of spouseIds) {
      for (const cid of childrenOf.get(spId) || []) {
        childIds.add(cid);
      }
    }
    const children = pickResidents(childIds).map((child) => {
      const childSpouses = pickResidents(spousesOf.get(child.id) || []);
      const grandchildIds = new Set<number>(childrenOf.get(child.id) || []);
      for (const csp of childSpouses) {
        for (const gcid of childrenOf.get(csp.id) || []) {
          grandchildIds.add(gcid);
        }
      }
      const grandchildren = pickResidents(grandchildIds);
      return {
        resident: child,
        spouses: childSpouses,
        grandchildren,
      };
    });

    const directRelationships = allRels
      .filter(
        (r) =>
          r.residentId === focusResidentId ||
          r.relatedResidentId === focusResidentId
      )
      .map((r) => ({
        ...r,
        resident: resMap.get(r.residentId) || null,
        relatedResident: resMap.get(r.relatedResidentId) || null,
      }));

    return {
      focus,
      grandparents,
      parents,
      spouses,
      siblings,
      children,
      directRelationships,
    };
  } catch (error) {
    console.error('Database query failed in buildLineageTree:', error);
    throw new Error('Gagal menyusun pohon silsilah keluarga.', { cause: error });
  }
}

export async function listEconomicProfiles() {
  try {
    const allHouseholds = await db
      .select()
      .from(households)
      .orderBy(households.noKk);
    const econRows = await db.select().from(economicProfiles);
    const allResidents = await db.select().from(residents);

    const econMap = new Map(econRows.map((e) => [e.householdId, e]));

    return allHouseholds.map((hh) => {
      const members = allResidents.filter(
        (r) => r.householdId === hh.id && r.status === 'Aktif'
      );
      const head =
        members.find((m) => m.id === hh.headResidentId) ||
        members.find((m) => m.familyRole === 'Kepala Keluarga') ||
        members[0] ||
        null;

      return {
        household: hh,
        headName: head?.fullName || 'Belum ada kepala keluarga',
        activeMemberCount: members.length,
        economicProfile: econMap.get(hh.id) || null,
      };
    });
  } catch (error) {
    console.error('Database query failed in listEconomicProfiles:', error);
    throw new Error('Gagal memuat data ekonomi keluarga.', { cause: error });
  }
}

export async function upsertEconomicProfile(
  householdId: number,
  data: {
    incomeBracket: string;
    monthlyIncomeEst: number;
    welfareStatus: string;
    houseCondition: string;
    electricityWatt: string;
    waterSource: string;
    assetsSummary?: string;
    notes?: string;
    updatedByUid: string;
  }
) {
  try {
    const result = await db
      .insert(economicProfiles)
      .values({
        householdId,
        incomeBracket: data.incomeBracket,
        monthlyIncomeEst: data.monthlyIncomeEst,
        welfareStatus: data.welfareStatus,
        houseCondition: data.houseCondition,
        electricityWatt: data.electricityWatt,
        waterSource: data.waterSource,
        assetsSummary: data.assetsSummary || '',
        notes: data.notes || '',
        updatedByUid: data.updatedByUid,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: economicProfiles.householdId,
        set: {
          incomeBracket: data.incomeBracket,
          monthlyIncomeEst: data.monthlyIncomeEst,
          welfareStatus: data.welfareStatus,
          houseCondition: data.houseCondition,
          electricityWatt: data.electricityWatt,
          waterSource: data.waterSource,
          assetsSummary: data.assetsSummary || '',
          notes: data.notes || '',
          updatedByUid: data.updatedByUid,
          updatedAt: new Date(),
        },
      })
      .returning();

    return result[0];
  } catch (error) {
    console.error('Database query failed in upsertEconomicProfile:', error);
    throw new Error('Gagal menyimpan profil ekonomi keluarga.', {
      cause: error,
    });
  }
}

export async function listPopulationEvents() {
  try {
    return await db
      .select({
        id: populationEvents.id,
        residentId: populationEvents.residentId,
        householdId: populationEvents.householdId,
        eventType: populationEvents.eventType,
        eventDate: populationEvents.eventDate,
        place: populationEvents.place,
        causeOrReason: populationEvents.causeOrReason,
        destinationOrOrigin: populationEvents.destinationOrOrigin,
        reportedBy: populationEvents.reportedBy,
        notes: populationEvents.notes,
        createdAt: populationEvents.createdAt,
        residentName: residents.fullName,
        residentNik: residents.nik,
        residentStatus: residents.status,
        noKk: households.noKk,
      })
      .from(populationEvents)
      .leftJoin(residents, eq(populationEvents.residentId, residents.id))
      .leftJoin(households, eq(populationEvents.householdId, households.id))
      .orderBy(desc(populationEvents.eventDate), desc(populationEvents.createdAt));
  } catch (error) {
    console.error('Database query failed in listPopulationEvents:', error);
    throw new Error('Gagal memuat catatan peristiwa kependudukan.', {
      cause: error,
    });
  }
}

export async function recordPopulationEvent(data: {
  eventType: 'Kelahiran' | 'Kematian' | 'Pindah Masuk' | 'Pindah Keluar';
  eventDate: string;
  residentId?: number;
  householdId?: number | null;
  place?: string;
  causeOrReason?: string;
  destinationOrOrigin?: string;
  reportedBy?: string;
  notes?: string;
  recordedByUid: string;
  newResident?: {
    nik: string;
    fullName: string;
    gender: string;
    birthPlace: string;
    birthDate: string;
    familyRole?: string;
    fatherId?: number | null;
    motherId?: number | null;
  };
}) {
  try {
    return await db.transaction(async (tx) => {
      let targetResidentId = data.residentId;
      let targetHouseholdId = data.householdId ?? null;

      if (!targetResidentId && data.newResident) {
        const insertedResident = await tx
          .insert(residents)
          .values({
            nik: data.newResident.nik.trim(),
            householdId: targetHouseholdId,
            familyRole: data.newResident.familyRole || 'Anak',
            fullName: data.newResident.fullName.trim(),
            gender: data.newResident.gender,
            birthPlace: data.newResident.birthPlace.trim(),
            birthDate: data.newResident.birthDate || data.eventDate,
            religion: 'Islam',
            education: 'Belum Sekolah',
            occupation: 'Belum/Tidak Bekerja',
            maritalStatus: 'Belum Kawin',
            bloodType: '-',
            status: 'Aktif',
            notes: `Pencatatan peristiwa ${data.eventType}`,
          })
          .returning();

        targetResidentId = insertedResident[0].id;

        if (data.newResident.fatherId) {
          await tx
            .insert(familyRelationships)
            .values({
              residentId: targetResidentId,
              relatedResidentId: data.newResident.fatherId,
              relationshipType: 'ayah',
            })
            .onConflictDoNothing();
        }
        if (data.newResident.motherId) {
          await tx
            .insert(familyRelationships)
            .values({
              residentId: targetResidentId,
              relatedResidentId: data.newResident.motherId,
              relationshipType: 'ibu',
            })
            .onConflictDoNothing();
        }
      }

      if (!targetResidentId) {
        throw new Error('Warga terkait peristiwa harus dipilih.');
      }

      const resRows = await tx
        .select()
        .from(residents)
        .where(eq(residents.id, targetResidentId))
        .limit(1);
      if (resRows.length === 0) {
        throw new Error('Data warga tidak ditemukan.');
      }

      const targetResident = resRows[0];
      if (!targetHouseholdId) {
        targetHouseholdId = targetResident.householdId;
      }

      // Data warga yang meninggal TIDAK dihapus, tetapi statusnya diperbarui
      if (data.eventType === 'Kematian') {
        await tx
          .update(residents)
          .set({
            status: 'Meninggal',
            deathDate: data.eventDate,
            updatedAt: new Date(),
          })
          .where(eq(residents.id, targetResidentId));
      } else if (data.eventType === 'Pindah Keluar') {
        await tx
          .update(residents)
          .set({
            status: 'Pindah',
            movedDate: data.eventDate,
            updatedAt: new Date(),
          })
          .where(eq(residents.id, targetResidentId));
      } else if (data.eventType === 'Pindah Masuk') {
        await tx
          .update(residents)
          .set({
            status: 'Aktif',
            householdId: targetHouseholdId,
            updatedAt: new Date(),
          })
          .where(eq(residents.id, targetResidentId));
      }

      const insertedEvent = await tx
        .insert(populationEvents)
        .values({
          residentId: targetResidentId,
          householdId: targetHouseholdId,
          eventType: data.eventType,
          eventDate: data.eventDate,
          place: data.place || '',
          causeOrReason: data.causeOrReason || '',
          destinationOrOrigin: data.destinationOrOrigin || '',
          reportedBy: data.reportedBy || '',
          notes: data.notes || '',
          recordedByUid: data.recordedByUid,
        })
        .returning();

      return {
        event: insertedEvent[0],
        residentName: data.newResident?.fullName || targetResident.fullName,
      };
    });
  } catch (error) {
    console.error('Database query failed in recordPopulationEvent:', error);
    throw new Error('Gagal mencatat peristiwa kependudukan.', { cause: error });
  }
}

export async function listSocialAssistance() {
  try {
    const programs = await db
      .select()
      .from(socialAssistance)
      .orderBy(desc(socialAssistance.createdAt));

    const recipients = await db
      .select({
        id: assistanceRecipients.id,
        programId: assistanceRecipients.programId,
        householdId: assistanceRecipients.householdId,
        residentId: assistanceRecipients.residentId,
        distributionDate: assistanceRecipients.distributionDate,
        amountOrValue: assistanceRecipients.amountOrValue,
        status: assistanceRecipients.status,
        notes: assistanceRecipients.notes,
        createdAt: assistanceRecipients.createdAt,
        residentName: residents.fullName,
        residentNik: residents.nik,
        noKk: households.noKk,
        address: households.address,
      })
      .from(assistanceRecipients)
      .leftJoin(residents, eq(assistanceRecipients.residentId, residents.id))
      .leftJoin(households, eq(assistanceRecipients.householdId, households.id))
      .orderBy(desc(assistanceRecipients.distributionDate));

    return { programs, recipients };
  } catch (error) {
    console.error('Database query failed in listSocialAssistance:', error);
    throw new Error('Gagal memuat data bantuan sosial.', { cause: error });
  }
}

export async function createAssistanceProgram(data: {
  programName: string;
  programCode: string;
  provider: string;
  assistanceType: string;
  period: string;
  quota: number;
  description?: string;
}) {
  try {
    const inserted = await db
      .insert(socialAssistance)
      .values({
        programName: data.programName.trim(),
        programCode: data.programCode.trim().toUpperCase(),
        provider: data.provider || 'Pemerintah',
        assistanceType: data.assistanceType || 'Tunai',
        period: data.period.trim(),
        quota: Number(data.quota) || 0,
        description: data.description || '',
        isActive: true,
      })
      .returning();
    return inserted[0];
  } catch (error) {
    console.error('Database query failed in createAssistanceProgram:', error);
    throw new Error('Gagal membuat program bantuan sosial.', { cause: error });
  }
}

export async function addAssistanceRecipient(data: {
  programId: number;
  householdId?: number | null;
  residentId?: number | null;
  distributionDate: string;
  amountOrValue: string;
  status?: string;
  notes?: string;
  recordedByUid: string;
}) {
  try {
    const inserted = await db
      .insert(assistanceRecipients)
      .values({
        programId: data.programId,
        householdId: data.householdId ?? null,
        residentId: data.residentId ?? null,
        distributionDate: data.distributionDate,
        amountOrValue: data.amountOrValue.trim(),
        status: data.status || 'Terdaftar',
        notes: data.notes || '',
        recordedByUid: data.recordedByUid,
      })
      .returning();
    return inserted[0];
  } catch (error) {
    console.error('Database query failed in addAssistanceRecipient:', error);
    throw new Error('Gagal menambahkan penerima bantuan sosial.', {
      cause: error,
    });
  }
}

export async function updateAssistanceRecipientStatus(
  id: number,
  status: string
) {
  try {
    const updated = await db
      .update(assistanceRecipients)
      .set({ status })
      .where(eq(assistanceRecipients.id, id))
      .returning();
    return updated[0] || null;
  } catch (error) {
    console.error(
      'Database query failed in updateAssistanceRecipientStatus:',
      error
    );
    throw new Error('Gagal memperbarui status penyaluran bantuan.', {
      cause: error,
    });
  }
}

export async function deleteAssistanceRecipient(id: number) {
  try {
    await db
      .delete(assistanceRecipients)
      .where(eq(assistanceRecipients.id, id));
  } catch (error) {
    console.error('Database query failed in deleteAssistanceRecipient:', error);
    throw new Error('Gagal menghapus data penerima bantuan.', { cause: error });
  }
}

const ROMAN_MONTHS = [
  'I',
  'II',
  'III',
  'IV',
  'V',
  'VI',
  'VII',
  'VIII',
  'IX',
  'X',
  'XI',
  'XII',
];

export async function listLetters() {
  try {
    return await db
      .select({
        id: letters.id,
        letterNumber: letters.letterNumber,
        letterType: letters.letterType,
        residentId: letters.residentId,
        householdId: letters.householdId,
        purpose: letters.purpose,
        issuedDate: letters.issuedDate,
        signedBy: letters.signedBy,
        status: letters.status,
        notes: letters.notes,
        createdAt: letters.createdAt,
        residentName: residents.fullName,
        residentNik: residents.nik,
        residentBirthPlace: residents.birthPlace,
        residentBirthDate: residents.birthDate,
        residentGender: residents.gender,
        residentReligion: residents.religion,
        residentOccupation: residents.occupation,
        residentMaritalStatus: residents.maritalStatus,
        noKk: households.noKk,
        address: households.address,
      })
      .from(letters)
      .leftJoin(residents, eq(letters.residentId, residents.id))
      .leftJoin(households, eq(letters.householdId, households.id))
      .orderBy(desc(letters.createdAt));
  } catch (error) {
    console.error('Database query failed in listLetters:', error);
    throw new Error('Gagal memuat daftar surat administrasi RT.', {
      cause: error,
    });
  }
}

export async function issueLetter(data: {
  letterType: string;
  residentId: number;
  purpose: string;
  issuedDate: string;
  signedBy?: string;
  notes?: string;
  createdByUid: string;
}) {
  try {
    return await db.transaction(async (tx) => {
      const resRows = await tx
        .select()
        .from(residents)
        .where(eq(residents.id, data.residentId))
        .limit(1);
      if (resRows.length === 0) {
        throw new Error('Warga pemohon tidak ditemukan.');
      }
      const resident = resRows[0];

      const dateObj = new Date(data.issuedDate || new Date().toISOString());
      const year = dateObj.getFullYear();
      const month = dateObj.getMonth() + 1;
      const romanMonth = ROMAN_MONTHS[month - 1] || 'I';

      const existingSeq = await tx
        .select()
        .from(letterSequences)
        .where(
          and(eq(letterSequences.year, year), eq(letterSequences.month, month))
        )
        .limit(1);

      let nextNumber = 1;
      const prefix = existingSeq[0]?.prefix || 'RT01/RW02/SGT';

      if (existingSeq.length === 0) {
        await tx.insert(letterSequences).values({
          year,
          month,
          lastSequence: 1,
          prefix,
        });
      } else {
        nextNumber = existingSeq[0].lastSequence + 1;
        await tx
          .update(letterSequences)
          .set({ lastSequence: nextNumber, updatedAt: new Date() })
          .where(eq(letterSequences.id, existingSeq[0].id));
      }

      const padded = String(nextNumber).padStart(3, '0');
      const letterNumber = `${padded}/${prefix}/${romanMonth}/${year}`;

      const inserted = await tx
        .insert(letters)
        .values({
          letterNumber,
          letterType: data.letterType,
          residentId: resident.id,
          householdId: resident.householdId,
          purpose: data.purpose.trim(),
          issuedDate: data.issuedDate,
          signedBy: data.signedBy || 'Ketua RT.01 RW.02',
          status: 'Diterbitkan',
          notes: data.notes || '',
          createdByUid: data.createdByUid,
        })
        .returning();

      return {
        letter: inserted[0],
        residentName: resident.fullName,
      };
    });
  } catch (error) {
    console.error('Database query failed in issueLetter:', error);
    throw new Error('Gagal menerbitkan surat pengantar RT.', { cause: error });
  }
}

export async function updateLetterStatus(id: number, status: string) {
  try {
    const updated = await db
      .update(letters)
      .set({ status })
      .where(eq(letters.id, id))
      .returning();
    return updated[0] || null;
  } catch (error) {
    console.error('Database query failed in updateLetterStatus:', error);
    throw new Error('Gagal memperbarui status surat.', { cause: error });
  }
}

export async function listProfiles() {
  try {
    return await db.select().from(profiles).orderBy(profiles.id);
  } catch (error) {
    console.error('Database query failed in listProfiles:', error);
    throw new Error('Gagal memuat daftar pengurus.', { cause: error });
  }
}

export async function inviteOrPreAuthorizeProfile(data: {
  email: string;
  fullName: string;
  role: string;
  positionTitle: string;
  phone?: string;
  canViewEconomic: boolean;
}) {
  try {
    const email = data.email.toLowerCase().trim();
    const existing = await db
      .select()
      .from(profiles)
      .where(eq(profiles.email, email))
      .limit(1);

    if (existing.length > 0) {
      const updated = await db
        .update(profiles)
        .set({
          fullName: data.fullName.trim(),
          role: data.role,
          positionTitle: data.positionTitle.trim(),
          phone: data.phone || '',
          canViewEconomic: data.canViewEconomic,
          isActive: true,
          updatedAt: new Date(),
        })
        .where(eq(profiles.id, existing[0].id))
        .returning();
      return updated[0];
    }

    const inserted = await db
      .insert(profiles)
      .values({
        uid: `invited:${email}`,
        email,
        fullName: data.fullName.trim(),
        role: data.role,
        positionTitle: data.positionTitle.trim(),
        phone: data.phone || '',
        canViewEconomic: data.canViewEconomic,
        isActive: true,
      })
      .returning();
    return inserted[0];
  } catch (error) {
    console.error('Database query failed in inviteOrPreAuthorizeProfile:', error);
    throw new Error('Gagal menambahkan atau memperbarui akses pengurus.', {
      cause: error,
    });
  }
}

export async function updateProfileAccess(
  id: number,
  data: Partial<{
    role: string;
    positionTitle: string;
    phone: string;
    canViewEconomic: boolean;
    isActive: boolean;
  }>
) {
  try {
    const updated = await db
      .update(profiles)
      .set({
        ...data,
        updatedAt: new Date(),
      })
      .where(eq(profiles.id, id))
      .returning();
    return updated[0] || null;
  } catch (error) {
    console.error('Database query failed in updateProfileAccess:', error);
    throw new Error('Gagal memperbarui hak akses pengurus.', { cause: error });
  }
}

export async function listActivityLogs() {
  try {
    return await db
      .select()
      .from(activityLogs)
      .orderBy(desc(activityLogs.createdAt))
      .limit(100);
  } catch (error) {
    console.error('Database query failed in listActivityLogs:', error);
    throw new Error('Gagal memuat log aktivitas pengurus.', { cause: error });
  }
}

export async function exportFullBackup() {
  try {
    const [
      hh,
      res,
      rels,
      econ,
      jobs,
      events,
      programs,
      recipients,
      letRows,
      logs,
    ] = await Promise.all([
      db.select().from(households),
      db.select().from(residents),
      db.select().from(familyRelationships),
      db.select().from(economicProfiles),
      db.select().from(employmentHistories),
      db.select().from(populationEvents),
      db.select().from(socialAssistance),
      db.select().from(assistanceRecipients),
      db.select().from(letters),
      db.select().from(activityLogs).orderBy(desc(activityLogs.createdAt)).limit(200),
    ]);

    return {
      exportedAt: new Date().toISOString(),
      unit: 'RT.01 RW.02 Kelurahan Singotrunan, Banyuwangi',
      tables: {
        households: hh,
        residents: res,
        family_relationships: rels,
        economic_profiles: econ,
        employment_histories: jobs,
        population_events: events,
        social_assistance: programs,
        assistance_recipients: recipients,
        letters: letRows,
        activity_logs: logs,
      },
    };
  } catch (error) {
    console.error('Database query failed in exportFullBackup:', error);
    throw new Error('Gagal mengekspor cadangan database.', { cause: error });
  }
}

export async function seedTestingDataset(actorUid: string) {
  try {
    const existingHh = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(households);
    if ((existingHh[0]?.count ?? 0) > 0) {
      throw new Error(
        'Database sudah memiliki data warga. Data simulasi hanya dimuat saat database masih kosong.'
      );
    }

    return await db.transaction(async (tx) => {
      // 2 Keluarga (3-4 Generasi saling terhubung: Kakek-Nenek -> Anak & Menantu -> Cucu)
      const [hh1, hh2] = await tx
        .insert(households)
        .values([
          {
            noKk: '3510161204080001',
            address: 'Jl. Kh. Agus Salim Gg. Melati No. 14',
            rt: '01',
            rw: '02',
            kelurahan: 'Singotrunan',
            kecamatan: 'Banyuwangi',
            kabupaten: 'Banyuwangi',
            postalCode: '68414',
            houseStatus: 'Milik Sendiri',
            notes: 'Data simulasi pengujian - Keluarga Utama Generasi 1 & 2',
          },
          {
            noKk: '3510162108150002',
            address: 'Jl. Kh. Agus Salim Gg. Melati No. 16',
            rt: '01',
            rw: '02',
            kelurahan: 'Singotrunan',
            kecamatan: 'Banyuwangi',
            kabupaten: 'Banyuwangi',
            postalCode: '68414',
            houseStatus: 'Milik Sendiri',
            notes: 'Data simulasi pengujian - Keluarga Anak & Cucu',
          },
        ])
        .returning();

      const insertedResidents = await tx
        .insert(residents)
        .values([
          // Generasi 1 (Kakek & Nenek)
          {
            nik: '3510160405540001',
            householdId: hh1.id,
            familyRole: 'Kepala Keluarga',
            fullName: 'H. Ahmad Suryono',
            gender: 'L',
            birthPlace: 'Banyuwangi',
            birthDate: '1954-05-04',
            religion: 'Islam',
            education: 'SLTA/Sederajat',
            occupation: 'Pensiunan ASN',
            maritalStatus: 'Kawin',
            bloodType: 'O',
            phone: '081234560001',
            status: 'Aktif',
            notes: 'Data simulasi pengujian',
          },
          {
            nik: '3510165208580002',
            householdId: hh1.id,
            familyRole: 'Istri',
            fullName: 'Hj. Siti Aminah',
            gender: 'P',
            birthPlace: 'Banyuwangi',
            birthDate: '1958-08-12',
            religion: 'Islam',
            education: 'SLTP/Sederajat',
            occupation: 'Mengurus Rumah Tangga',
            maritalStatus: 'Kawin',
            bloodType: 'A',
            phone: '081234560002',
            status: 'Aktif',
            notes: 'Data simulasi pengujian',
          },
          // Generasi 2 (Anak yang tinggal di HH1 & Anak yang sudah ber-KK sendiri di HH2)
          {
            nik: '3510161503820003',
            householdId: hh2.id,
            familyRole: 'Kepala Keluarga',
            fullName: 'Budi Santoso',
            gender: 'L',
            birthPlace: 'Banyuwangi',
            birthDate: '1982-03-15',
            religion: 'Islam',
            education: 'S1/Sarjana',
            occupation: 'Guru Honorer',
            maritalStatus: 'Kawin',
            bloodType: 'O',
            phone: '081336780003',
            status: 'Aktif',
            notes: 'Data simulasi pengujian',
          },
          {
            nik: '3510164811850004',
            householdId: hh2.id,
            familyRole: 'Istri',
            fullName: 'Ratna Dewi Lestari',
            gender: 'P',
            birthPlace: 'Jember',
            birthDate: '1985-11-08',
            religion: 'Islam',
            education: 'D3/Sarjana Muda',
            occupation: 'Pedagang UMKM',
            maritalStatus: 'Kawin',
            bloodType: 'B',
            phone: '081336780004',
            status: 'Aktif',
            notes: 'Data simulasi pengujian',
          },
          {
            nik: '3510166007890005',
            householdId: hh1.id,
            familyRole: 'Anak',
            fullName: 'Nurul Hidayah',
            gender: 'P',
            birthPlace: 'Banyuwangi',
            birthDate: '1989-07-20',
            religion: 'Islam',
            education: 'S1/Sarjana',
            occupation: 'Perawat',
            maritalStatus: 'Belum Kawin',
            bloodType: 'A',
            phone: '085234560005',
            status: 'Aktif',
            notes: 'Data simulasi pengujian',
          },
          // Generasi 3 (Cucu dari H. Ahmad Suryono)
          {
            nik: '3510161202100006',
            householdId: hh2.id,
            familyRole: 'Anak',
            fullName: 'Dimas Pratama Putra',
            gender: 'L',
            birthPlace: 'Banyuwangi',
            birthDate: '2010-02-12',
            religion: 'Islam',
            education: 'SLTP/Sederajat',
            occupation: 'Pelajar/Mahasiswa',
            maritalStatus: 'Belum Kawin',
            bloodType: 'O',
            phone: '',
            status: 'Aktif',
            notes: 'Data simulasi pengujian',
          },
          {
            nik: '3510165809180007',
            householdId: hh2.id,
            familyRole: 'Anak',
            fullName: 'Aisyah Putri Ramadhani',
            gender: 'P',
            birthPlace: 'Banyuwangi',
            birthDate: '2018-09-18',
            religion: 'Islam',
            education: 'SD/Sederajat',
            occupation: 'Pelajar/Mahasiswa',
            maritalStatus: 'Belum Kawin',
            bloodType: 'B',
            phone: '',
            status: 'Aktif',
            notes: 'Data simulasi pengujian',
          },
        ])
        .returning();

      const [ahmad, siti, budi, ratna, nurul, dimas, aisyah] = insertedResidents;

      await tx
        .update(households)
        .set({ headResidentId: ahmad.id })
        .where(eq(households.id, hh1.id));
      await tx
        .update(households)
        .set({ headResidentId: budi.id })
        .where(eq(households.id, hh2.id));

      // Hubungan keluarga lengkap (Ayah, Ibu, Pasangan -> membentuk silsilah Kakek -> Anak -> Cucu)
      await tx.insert(familyRelationships).values([
        { residentId: ahmad.id, relatedResidentId: siti.id, relationshipType: 'pasangan' },
        { residentId: budi.id, relatedResidentId: ahmad.id, relationshipType: 'ayah' },
        { residentId: budi.id, relatedResidentId: siti.id, relationshipType: 'ibu' },
        { residentId: nurul.id, relatedResidentId: ahmad.id, relationshipType: 'ayah' },
        { residentId: nurul.id, relatedResidentId: siti.id, relationshipType: 'ibu' },
        { residentId: budi.id, relatedResidentId: ratna.id, relationshipType: 'pasangan' },
        { residentId: dimas.id, relatedResidentId: budi.id, relationshipType: 'ayah' },
        { residentId: dimas.id, relatedResidentId: ratna.id, relationshipType: 'ibu' },
        { residentId: aisyah.id, relatedResidentId: budi.id, relationshipType: 'ayah' },
        { residentId: aisyah.id, relatedResidentId: ratna.id, relationshipType: 'ibu' },
      ]);

      await tx.insert(employmentHistories).values([
        {
          residentId: ahmad.id,
          jobTitle: 'Pegawai Negeri Sipil (Pemkab Banyuwangi)',
          sector: 'Pemerintahan',
          employerName: 'Sekretariat Daerah Banyuwangi',
          startDate: '1984-03-01',
          endDate: '2014-05-31',
          isCurrent: false,
        },
        {
          residentId: ahmad.id,
          jobTitle: 'Pensiunan ASN',
          sector: 'Pensiunan',
          employerName: 'Taspen',
          startDate: '2014-06-01',
          isCurrent: true,
        },
        {
          residentId: budi.id,
          jobTitle: 'Guru Honorer SD',
          sector: 'Pendidikan',
          employerName: 'SDN Singotrunan 1',
          startDate: '2009-07-15',
          isCurrent: true,
        },
      ]);

      await tx.insert(economicProfiles).values([
        {
          householdId: hh1.id,
          incomeBracket: 'Rp 3.000.000 - Rp 5.000.000',
          monthlyIncomeEst: 3800000,
          welfareStatus: 'Sejahtera II',
          houseCondition: 'Permanen Baik',
          electricityWatt: '1300 VA',
          waterSource: 'PDAM',
          assetsSummary: 'Rumah tinggal hak milik, 1 sepeda motor',
          updatedByUid: actorUid,
        },
        {
          householdId: hh2.id,
          incomeBracket: 'Rp 1.500.000 - Rp 3.000.000',
          monthlyIncomeEst: 2400000,
          welfareStatus: 'Rentan',
          houseCondition: 'Permanen Baik',
          electricityWatt: '900 VA',
          waterSource: 'PDAM',
          assetsSummary: 'Rumah tinggal, usaha warung kecil',
          updatedByUid: actorUid,
        },
      ]);

      const [prog1] = await tx
        .insert(socialAssistance)
        .values([
          {
            programName: 'Bantuan Pangan Non Tunai (BPNT) Tahap IV',
            programCode: 'BPNT-2026-Q4',
            provider: 'Kemensos RI',
            assistanceType: 'Sembako',
            period: 'Triwulan IV 2026',
            quota: 15,
            description: 'Bantuan pangan keluarga rentan di wilayah RT.01 RW.02 Singotrunan.',
            isActive: true,
          },
        ])
        .returning();

      await tx.insert(assistanceRecipients).values({
        programId: prog1.id,
        householdId: hh2.id,
        residentId: ratna.id,
        distributionDate: '2026-11-20',
        amountOrValue: 'Rp 600.000 (Sembako 3 Bulan)',
        status: 'Disalurkan',
        recordedByUid: actorUid,
      });

      await tx.insert(letterSequences).values({
        year: 2026,
        month: 12,
        lastSequence: 1,
        prefix: 'RT01/RW02/SGT',
      });

      await tx.insert(letters).values({
        letterNumber: '001/RT01/RW02/SGT/XII/2026',
        letterType: 'Surat Keterangan Domisili',
        residentId: budi.id,
        householdId: hh2.id,
        purpose: 'Persyaratan administrasi pengajuan rekening bank pendidikan',
        issuedDate: '2026-12-01',
        signedBy: 'Ketua RT.01 RW.02',
        status: 'Diterbitkan',
        createdByUid: actorUid,
      });

      return { insertedCount: insertedResidents.length };
    });
  } catch (error: any) {
    console.error('Database query failed in seedTestingDataset:', error);
    throw new Error(error?.message || 'Gagal memuat data simulasi pengujian.', {
      cause: error,
    });
  }
}
