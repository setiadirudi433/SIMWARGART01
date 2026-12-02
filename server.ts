import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  addAssistanceRecipient,
  addEmploymentHistory,
  addFamilyRelationship,
  buildLineageTree,
  createAssistanceProgram,
  createHousehold,
  createResident,
  deleteAssistanceRecipient,
  deleteEmploymentHistory,
  deleteFamilyRelationship,
  exportFullBackup,
  getDashboardData,
  getHouseholdDetail,
  getResidentFullProfile,
  inviteOrPreAuthorizeProfile,
  issueLetter,
  listActivityLogs,
  listEconomicProfiles,
  listFamilyRelationships,
  listHouseholds,
  listLetters,
  listPopulationEvents,
  listProfiles,
  listResidents,
  listSocialAssistance,
  logActivity,
  recordPopulationEvent,
  seedTestingDataset,
  updateAssistanceRecipientStatus,
  updateHousehold,
  updateLetterStatus,
  updateProfileAccess,
  updateResident,
  upsertEconomicProfile,
} from './src/db/repository.ts';
import {
  hasEconomicAccess,
  requireActivePengurus,
  requireAdminManager,
  requireAuth,
  requireEconomicAccess,
  type AuthRequest,
} from './src/middleware/auth.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '2mb' }));

function parseId(raw: string): number | null {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

// 1. Auth & Profile endpoint
app.get('/api/me', requireAuth, (req: AuthRequest, res) => {
  res.json({
    profile: req.profile,
    permissions: {
      canViewEconomic: hasEconomicAccess(req.profile),
      canManageUsers:
        req.profile?.isActive === true &&
        ['ketua_rt', 'sekretaris'].includes(req.profile.role),
    },
  });
});

// 2. Dashboard summary
app.get(
  '/api/dashboard',
  requireAuth,
  requireActivePengurus,
  async (req: AuthRequest, res) => {
    try {
      const data = await getDashboardData(hasEconomicAccess(req.profile));
      res.json(data);
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Gagal memuat dashboard.' });
    }
  }
);

// 3. Households (Kartu Keluarga)
app.get(
  '/api/households',
  requireAuth,
  requireActivePengurus,
  async (_req: AuthRequest, res) => {
    try {
      const items = await listHouseholds();
      res.json({ households: items });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Gagal memuat data KK.' });
    }
  }
);

app.get(
  '/api/households/:id',
  requireAuth,
  requireActivePengurus,
  async (req: AuthRequest, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'ID Kartu Keluarga tidak valid.' });
      return;
    }
    try {
      const detail = await getHouseholdDetail(id, hasEconomicAccess(req.profile));
      if (!detail) {
        res.status(404).json({ error: 'Kartu Keluarga tidak ditemukan.' });
        return;
      }
      res.json(detail);
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Gagal memuat detail KK.' });
    }
  }
);

app.post(
  '/api/households',
  requireAuth,
  requireActivePengurus,
  async (req: AuthRequest, res) => {
    const { noKk, address, rt, rw, kelurahan, kecamatan, kabupaten, postalCode, houseStatus, notes } =
      req.body || {};

    if (!noKk || String(noKk).trim().length < 16 || !address || !String(address).trim()) {
      res.status(400).json({
        error: 'Nomor KK (16 digit) dan alamat lengkap wajib diisi.',
      });
      return;
    }

    try {
      const household = await createHousehold({
        noKk: String(noKk),
        address: String(address),
        rt,
        rw,
        kelurahan,
        kecamatan,
        kabupaten,
        postalCode,
        houseStatus,
        notes,
      });

      await logActivity({
        actorUid: req.profile!.uid,
        actorName: req.profile!.fullName,
        actorEmail: req.profile!.email,
        action: 'CREATE',
        entityType: 'households',
        entityId: household.id,
        summary: `Menambahkan Kartu Keluarga ${household.noKk} (${household.address})`,
      });

      res.status(201).json({ household });
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Gagal membuat KK.' });
    }
  }
);

app.put(
  '/api/households/:id',
  requireAuth,
  requireActivePengurus,
  async (req: AuthRequest, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'ID Kartu Keluarga tidak valid.' });
      return;
    }

    const { noKk, address, rt, rw, kelurahan, kecamatan, kabupaten, postalCode, houseStatus, notes, headResidentId } =
      req.body || {};

    try {
      const updated = await updateHousehold(id, {
        ...(noKk !== undefined ? { noKk: String(noKk).trim() } : {}),
        ...(address !== undefined ? { address: String(address).trim() } : {}),
        ...(rt !== undefined ? { rt: String(rt).trim() } : {}),
        ...(rw !== undefined ? { rw: String(rw).trim() } : {}),
        ...(kelurahan !== undefined ? { kelurahan: String(kelurahan).trim() } : {}),
        ...(kecamatan !== undefined ? { kecamatan: String(kecamatan).trim() } : {}),
        ...(kabupaten !== undefined ? { kabupaten: String(kabupaten).trim() } : {}),
        ...(postalCode !== undefined ? { postalCode: String(postalCode).trim() } : {}),
        ...(houseStatus !== undefined ? { houseStatus: String(houseStatus) } : {}),
        ...(notes !== undefined ? { notes: String(notes) } : {}),
        ...(headResidentId !== undefined ? { headResidentId } : {}),
      });

      if (!updated) {
        res.status(404).json({ error: 'Kartu Keluarga tidak ditemukan.' });
        return;
      }

      await logActivity({
        actorUid: req.profile!.uid,
        actorName: req.profile!.fullName,
        actorEmail: req.profile!.email,
        action: 'UPDATE',
        entityType: 'households',
        entityId: updated.id,
        summary: `Memperbarui data Kartu Keluarga ${updated.noKk}`,
      });

      res.json({ household: updated });
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Gagal memperbarui KK.' });
    }
  }
);

// 4. Residents (Warga)
app.get(
  '/api/residents',
  requireAuth,
  requireActivePengurus,
  async (req: AuthRequest, res) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q : undefined;
      const status = typeof req.query.status === 'string' ? req.query.status : undefined;
      const gender = typeof req.query.gender === 'string' ? req.query.gender : undefined;
      const householdId = req.query.householdId
        ? parseId(String(req.query.householdId)) ?? undefined
        : undefined;

      const items = await listResidents({ q, status, gender, householdId });
      res.json({ residents: items });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Gagal memuat data warga.' });
    }
  }
);

app.get(
  '/api/residents/:id',
  requireAuth,
  requireActivePengurus,
  async (req: AuthRequest, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'ID warga tidak valid.' });
      return;
    }
    try {
      const profile = await getResidentFullProfile(id);
      if (!profile) {
        res.status(404).json({ error: 'Data warga tidak ditemukan.' });
        return;
      }
      res.json(profile);
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Gagal memuat profil warga.' });
    }
  }
);

app.post(
  '/api/residents',
  requireAuth,
  requireActivePengurus,
  async (req: AuthRequest, res) => {
    const body = req.body || {};
    if (
      !body.nik ||
      String(body.nik).trim().length < 16 ||
      !body.fullName ||
      !body.gender ||
      !body.birthPlace ||
      !body.birthDate
    ) {
      res.status(400).json({
        error:
          'NIK (16 digit), Nama Lengkap, Jenis Kelamin, Tempat Lahir, dan Tanggal Lahir wajib diisi.',
      });
      return;
    }

    try {
      const resident = await createResident({
        nik: String(body.nik),
        householdId: body.householdId ? Number(body.householdId) : null,
        familyRole: body.familyRole || 'Anggota Keluarga',
        fullName: String(body.fullName),
        gender: String(body.gender),
        birthPlace: String(body.birthPlace),
        birthDate: String(body.birthDate),
        religion: body.religion,
        education: body.education,
        occupation: body.occupation,
        maritalStatus: body.maritalStatus,
        bloodType: body.bloodType,
        phone: body.phone,
        status: body.status || 'Aktif',
        notes: body.notes,
      });

      await logActivity({
        actorUid: req.profile!.uid,
        actorName: req.profile!.fullName,
        actorEmail: req.profile!.email,
        action: 'CREATE',
        entityType: 'residents',
        entityId: resident.id,
        summary: `Menambahkan warga ${resident.fullName} (NIK ${resident.nik})`,
      });

      res.status(201).json({ resident });
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Gagal menambahkan warga.' });
    }
  }
);

app.put(
  '/api/residents/:id',
  requireAuth,
  requireActivePengurus,
  async (req: AuthRequest, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'ID warga tidak valid.' });
      return;
    }

    const body = req.body || {};
    try {
      const updated = await updateResident(id, {
        ...(body.nik !== undefined ? { nik: String(body.nik).trim() } : {}),
        ...(body.householdId !== undefined
          ? { householdId: body.householdId ? Number(body.householdId) : null }
          : {}),
        ...(body.familyRole !== undefined ? { familyRole: String(body.familyRole) } : {}),
        ...(body.fullName !== undefined ? { fullName: String(body.fullName).trim() } : {}),
        ...(body.gender !== undefined ? { gender: String(body.gender) } : {}),
        ...(body.birthPlace !== undefined ? { birthPlace: String(body.birthPlace).trim() } : {}),
        ...(body.birthDate !== undefined ? { birthDate: String(body.birthDate) } : {}),
        ...(body.religion !== undefined ? { religion: String(body.religion) } : {}),
        ...(body.education !== undefined ? { education: String(body.education) } : {}),
        ...(body.occupation !== undefined ? { occupation: String(body.occupation) } : {}),
        ...(body.maritalStatus !== undefined
          ? { maritalStatus: String(body.maritalStatus) }
          : {}),
        ...(body.bloodType !== undefined ? { bloodType: String(body.bloodType) } : {}),
        ...(body.phone !== undefined ? { phone: String(body.phone) } : {}),
        ...(body.status !== undefined ? { status: String(body.status) } : {}),
        ...(body.deathDate !== undefined ? { deathDate: body.deathDate } : {}),
        ...(body.movedDate !== undefined ? { movedDate: body.movedDate } : {}),
        ...(body.notes !== undefined ? { notes: String(body.notes) } : {}),
      });

      if (!updated) {
        res.status(404).json({ error: 'Data warga tidak ditemukan.' });
        return;
      }

      await logActivity({
        actorUid: req.profile!.uid,
        actorName: req.profile!.fullName,
        actorEmail: req.profile!.email,
        action: 'UPDATE',
        entityType: 'residents',
        entityId: updated.id,
        summary: `Memperbarui data warga ${updated.fullName} (Status: ${updated.status})`,
      });

      res.json({ resident: updated });
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Gagal memperbarui warga.' });
    }
  }
);

app.post(
  '/api/residents/:id/employment',
  requireAuth,
  requireActivePengurus,
  async (req: AuthRequest, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'ID warga tidak valid.' });
      return;
    }

    const { jobTitle, sector, employerName, startDate, endDate, isCurrent, notes } =
      req.body || {};

    if (!jobTitle || !startDate) {
      res.status(400).json({ error: 'Jabatan/pekerjaan dan tanggal mulai wajib diisi.' });
      return;
    }

    try {
      const job = await addEmploymentHistory({
        residentId: id,
        jobTitle: String(jobTitle),
        sector: String(sector || 'Swasta'),
        employerName: employerName ? String(employerName) : '',
        startDate: String(startDate),
        endDate: endDate ? String(endDate) : null,
        isCurrent: Boolean(isCurrent),
        notes: notes ? String(notes) : '',
      });

      await logActivity({
        actorUid: req.profile!.uid,
        actorName: req.profile!.fullName,
        actorEmail: req.profile!.email,
        action: 'CREATE',
        entityType: 'employment_histories',
        entityId: job.id,
        summary: `Menambahkan riwayat pekerjaan "${job.jobTitle}" untuk warga #${id}`,
      });

      res.status(201).json({ employment: job });
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Gagal menambah riwayat pekerjaan.' });
    }
  }
);

app.delete(
  '/api/employment/:id',
  requireAuth,
  requireActivePengurus,
  async (req: AuthRequest, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'ID riwayat pekerjaan tidak valid.' });
      return;
    }
    try {
      await deleteEmploymentHistory(id);
      res.json({ ok: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Gagal menghapus riwayat.' });
    }
  }
);

// 5. Family Relationships & Lineage Tree
app.get(
  '/api/relationships',
  requireAuth,
  requireActivePengurus,
  async (_req: AuthRequest, res) => {
    try {
      const items = await listFamilyRelationships();
      res.json({ relationships: items });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Gagal memuat hubungan keluarga.' });
    }
  }
);

app.get(
  '/api/residents/:id/tree',
  requireAuth,
  requireActivePengurus,
  async (req: AuthRequest, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'ID warga tidak valid.' });
      return;
    }
    try {
      const tree = await buildLineageTree(id);
      if (!tree) {
        res.status(404).json({ error: 'Warga tidak ditemukan.' });
        return;
      }
      res.json({ tree });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Gagal memuat silsilah.' });
    }
  }
);

app.post(
  '/api/relationships',
  requireAuth,
  requireActivePengurus,
  async (req: AuthRequest, res) => {
    const { residentId, relatedResidentId, relationshipType, notes } = req.body || {};
    const rId = parseId(String(residentId));
    const relId = parseId(String(relatedResidentId));

    if (
      !rId ||
      !relId ||
      !['ayah', 'ibu', 'pasangan', 'anak'].includes(relationshipType)
    ) {
      res.status(400).json({
        error: 'Pilih dua warga berbeda dan jenis hubungan (ayah, ibu, pasangan, atau anak).',
      });
      return;
    }

    try {
      const relationship = await addFamilyRelationship({
        residentId: rId,
        relatedResidentId: relId,
        relationshipType,
        notes,
      });

      await logActivity({
        actorUid: req.profile!.uid,
        actorName: req.profile!.fullName,
        actorEmail: req.profile!.email,
        action: 'CREATE',
        entityType: 'family_relationships',
        entityId: relationship.id,
        summary: `Menghubungkan silsilah (${relationshipType}) antara warga #${rId} dan #${relId}`,
      });

      res.status(201).json({ relationship });
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Gagal menyimpan hubungan.' });
    }
  }
);

app.delete(
  '/api/relationships/:id',
  requireAuth,
  requireActivePengurus,
  async (req: AuthRequest, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'ID hubungan tidak valid.' });
      return;
    }
    try {
      await deleteFamilyRelationship(id);
      res.json({ ok: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Gagal menghapus hubungan.' });
    }
  }
);

// 6. Economic Profiles (RBAC protected)
app.get(
  '/api/economics',
  requireAuth,
  requireActivePengurus,
  requireEconomicAccess,
  async (_req: AuthRequest, res) => {
    try {
      const items = await listEconomicProfiles();
      res.json({ items });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Gagal memuat data ekonomi.' });
    }
  }
);

app.put(
  '/api/economics/:householdId',
  requireAuth,
  requireActivePengurus,
  requireEconomicAccess,
  async (req: AuthRequest, res) => {
    const householdId = parseId(req.params.householdId);
    if (!householdId) {
      res.status(400).json({ error: 'ID Kartu Keluarga tidak valid.' });
      return;
    }

    const body = req.body || {};
    try {
      const profile = await upsertEconomicProfile(householdId, {
        incomeBracket: String(body.incomeBracket || 'Rp 1.500.000 - Rp 3.000.000'),
        monthlyIncomeEst: Number(body.monthlyIncomeEst) || 0,
        welfareStatus: String(body.welfareStatus || 'Sejahtera I'),
        houseCondition: String(body.houseCondition || 'Permanen Baik'),
        electricityWatt: String(body.electricityWatt || '900 VA'),
        waterSource: String(body.waterSource || 'PDAM'),
        assetsSummary: body.assetsSummary ? String(body.assetsSummary) : '',
        notes: body.notes ? String(body.notes) : '',
        updatedByUid: req.profile!.uid,
      });

      await logActivity({
        actorUid: req.profile!.uid,
        actorName: req.profile!.fullName,
        actorEmail: req.profile!.email,
        action: 'UPDATE',
        entityType: 'economic_profiles',
        entityId: profile.id,
        summary: `Memperbarui profil ekonomi KK #${householdId} (${profile.welfareStatus})`,
      });

      res.json({ economicProfile: profile });
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Gagal menyimpan profil ekonomi.' });
    }
  }
);

// 7. Population Events
app.get(
  '/api/events',
  requireAuth,
  requireActivePengurus,
  async (_req: AuthRequest, res) => {
    try {
      const events = await listPopulationEvents();
      res.json({ events });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Gagal memuat peristiwa.' });
    }
  }
);

app.post(
  '/api/events',
  requireAuth,
  requireActivePengurus,
  async (req: AuthRequest, res) => {
    const body = req.body || {};
    if (
      !['Kelahiran', 'Kematian', 'Pindah Masuk', 'Pindah Keluar'].includes(
        body.eventType
      ) ||
      !body.eventDate
    ) {
      res.status(400).json({
        error: 'Jenis peristiwa dan tanggal peristiwa wajib diisi.',
      });
      return;
    }

    try {
      const result = await recordPopulationEvent({
        eventType: body.eventType,
        eventDate: String(body.eventDate),
        residentId: body.residentId ? Number(body.residentId) : undefined,
        householdId: body.householdId ? Number(body.householdId) : null,
        place: body.place,
        causeOrReason: body.causeOrReason,
        destinationOrOrigin: body.destinationOrOrigin,
        reportedBy: body.reportedBy,
        notes: body.notes,
        recordedByUid: req.profile!.uid,
        newResident: body.newResident,
      });

      await logActivity({
        actorUid: req.profile!.uid,
        actorName: req.profile!.fullName,
        actorEmail: req.profile!.email,
        action: 'CREATE',
        entityType: 'population_events',
        entityId: result.event.id,
        summary: `Mencatat peristiwa ${body.eventType} untuk ${result.residentName} (${body.eventDate})`,
      });

      res.status(201).json(result);
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Gagal mencatat peristiwa.' });
    }
  }
);

// 8. Social Assistance (RBAC protected)
app.get(
  '/api/assistance',
  requireAuth,
  requireActivePengurus,
  requireEconomicAccess,
  async (_req: AuthRequest, res) => {
    try {
      const data = await listSocialAssistance();
      res.json(data);
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Gagal memuat data bansos.' });
    }
  }
);

app.post(
  '/api/assistance/programs',
  requireAuth,
  requireActivePengurus,
  requireEconomicAccess,
  async (req: AuthRequest, res) => {
    const body = req.body || {};
    if (!body.programName || !body.programCode || !body.period) {
      res.status(400).json({
        error: 'Nama program, kode program, dan periode wajib diisi.',
      });
      return;
    }

    try {
      const program = await createAssistanceProgram({
        programName: String(body.programName),
        programCode: String(body.programCode),
        provider: String(body.provider || 'Kemensos'),
        assistanceType: String(body.assistanceType || 'Tunai'),
        period: String(body.period),
        quota: Number(body.quota) || 0,
        description: body.description ? String(body.description) : '',
      });

      await logActivity({
        actorUid: req.profile!.uid,
        actorName: req.profile!.fullName,
        actorEmail: req.profile!.email,
        action: 'CREATE',
        entityType: 'social_assistance',
        entityId: program.id,
        summary: `Menambahkan program bantuan "${program.programName}" (${program.period})`,
      });

      res.status(201).json({ program });
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Gagal membuat program.' });
    }
  }
);

app.post(
  '/api/assistance/recipients',
  requireAuth,
  requireActivePengurus,
  requireEconomicAccess,
  async (req: AuthRequest, res) => {
    const body = req.body || {};
    if (!body.programId || !body.distributionDate || !body.amountOrValue) {
      res.status(400).json({
        error: 'Program, tanggal penyaluran, dan nominal/bentuk bantuan wajib diisi.',
      });
      return;
    }

    try {
      const recipient = await addAssistanceRecipient({
        programId: Number(body.programId),
        householdId: body.householdId ? Number(body.householdId) : null,
        residentId: body.residentId ? Number(body.residentId) : null,
        distributionDate: String(body.distributionDate),
        amountOrValue: String(body.amountOrValue),
        status: String(body.status || 'Terdaftar'),
        notes: body.notes ? String(body.notes) : '',
        recordedByUid: req.profile!.uid,
      });

      await logActivity({
        actorUid: req.profile!.uid,
        actorName: req.profile!.fullName,
        actorEmail: req.profile!.email,
        action: 'CREATE',
        entityType: 'assistance_recipients',
        entityId: recipient.id,
        summary: `Menambahkan penerima bantuan program #${recipient.programId} (${recipient.amountOrValue})`,
      });

      res.status(201).json({ recipient });
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Gagal menambah penerima.' });
    }
  }
);

app.patch(
  '/api/assistance/recipients/:id',
  requireAuth,
  requireActivePengurus,
  requireEconomicAccess,
  async (req: AuthRequest, res) => {
    const id = parseId(req.params.id);
    if (!id || !req.body?.status) {
      res.status(400).json({ error: 'ID penerima dan status wajib valid.' });
      return;
    }
    try {
      const updated = await updateAssistanceRecipientStatus(
        id,
        String(req.body.status)
      );
      res.json({ recipient: updated });
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Gagal memperbarui status.' });
    }
  }
);

app.delete(
  '/api/assistance/recipients/:id',
  requireAuth,
  requireActivePengurus,
  requireEconomicAccess,
  async (req: AuthRequest, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'ID penerima tidak valid.' });
      return;
    }
    try {
      await deleteAssistanceRecipient(id);
      res.json({ ok: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Gagal menghapus penerima.' });
    }
  }
);

// 9. Letters (Administrasi Surat RT)
app.get(
  '/api/letters',
  requireAuth,
  requireActivePengurus,
  async (_req: AuthRequest, res) => {
    try {
      const items = await listLetters();
      res.json({ letters: items });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Gagal memuat daftar surat.' });
    }
  }
);

app.post(
  '/api/letters',
  requireAuth,
  requireActivePengurus,
  async (req: AuthRequest, res) => {
    const body = req.body || {};
    const residentId = parseId(String(body.residentId));
    if (!residentId || !body.letterType || !body.purpose || !body.issuedDate) {
      res.status(400).json({
        error: 'Jenis surat, warga pemohon, keperluan, dan tanggal terbit wajib diisi.',
      });
      return;
    }

    try {
      const result = await issueLetter({
        letterType: String(body.letterType),
        residentId,
        purpose: String(body.purpose),
        issuedDate: String(body.issuedDate),
        signedBy: body.signedBy ? String(body.signedBy) : 'Ketua RT.01 RW.02',
        notes: body.notes ? String(body.notes) : '',
        createdByUid: req.profile!.uid,
      });

      await logActivity({
        actorUid: req.profile!.uid,
        actorName: req.profile!.fullName,
        actorEmail: req.profile!.email,
        action: 'CREATE',
        entityType: 'letters',
        entityId: result.letter.id,
        summary: `Menerbitkan ${result.letter.letterType} (${result.letter.letterNumber}) untuk ${result.residentName}`,
      });

      res.status(201).json(result);
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Gagal menerbitkan surat.' });
    }
  }
);

app.patch(
  '/api/letters/:id',
  requireAuth,
  requireActivePengurus,
  async (req: AuthRequest, res) => {
    const id = parseId(req.params.id);
    if (!id || !req.body?.status) {
      res.status(400).json({ error: 'ID surat dan status wajib diisi.' });
      return;
    }
    try {
      const updated = await updateLetterStatus(id, String(req.body.status));
      res.json({ letter: updated });
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Gagal memperbarui status surat.' });
    }
  }
);

// 10. Pengurus Profiles, Activity Logs, Backup & Test Seed
app.get(
  '/api/profiles',
  requireAuth,
  requireAdminManager,
  async (_req: AuthRequest, res) => {
    try {
      const items = await listProfiles();
      res.json({ profiles: items });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Gagal memuat daftar pengurus.' });
    }
  }
);

app.post(
  '/api/profiles/invite',
  requireAuth,
  requireAdminManager,
  async (req: AuthRequest, res) => {
    const body = req.body || {};
    if (!body.email || !body.fullName || !body.role) {
      res.status(400).json({ error: 'Email, nama lengkap, dan peran wajib diisi.' });
      return;
    }

    try {
      const profile = await inviteOrPreAuthorizeProfile({
        email: String(body.email),
        fullName: String(body.fullName),
        role: String(body.role),
        positionTitle: String(body.positionTitle || 'Pengurus RT.01 RW.02'),
        phone: body.phone ? String(body.phone) : '',
        canViewEconomic: Boolean(body.canViewEconomic),
      });

      await logActivity({
        actorUid: req.profile!.uid,
        actorName: req.profile!.fullName,
        actorEmail: req.profile!.email,
        action: 'UPDATE',
        entityType: 'profiles',
        entityId: profile.id,
        summary: `Menambahkan/mengaktifkan akun pengurus ${profile.fullName} (${profile.email}) sebagai ${profile.role}`,
      });

      res.status(201).json({ profile });
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Gagal menyimpan pengurus.' });
    }
  }
);

app.patch(
  '/api/profiles/:id',
  requireAuth,
  requireAdminManager,
  async (req: AuthRequest, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(400).json({ error: 'ID pengurus tidak valid.' });
      return;
    }
    const body = req.body || {};
    try {
      const updated = await updateProfileAccess(id, {
        ...(body.role !== undefined ? { role: String(body.role) } : {}),
        ...(body.positionTitle !== undefined
          ? { positionTitle: String(body.positionTitle) }
          : {}),
        ...(body.phone !== undefined ? { phone: String(body.phone) } : {}),
        ...(body.canViewEconomic !== undefined
          ? { canViewEconomic: Boolean(body.canViewEconomic) }
          : {}),
        ...(body.isActive !== undefined ? { isActive: Boolean(body.isActive) } : {}),
      });

      if (!updated) {
        res.status(404).json({ error: 'Profil pengurus tidak ditemukan.' });
        return;
      }

      await logActivity({
        actorUid: req.profile!.uid,
        actorName: req.profile!.fullName,
        actorEmail: req.profile!.email,
        action: 'UPDATE',
        entityType: 'profiles',
        entityId: updated.id,
        summary: `Mengubah hak akses ${updated.fullName} (${updated.role}, aktif: ${updated.isActive})`,
      });

      res.json({ profile: updated });
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Gagal memperbarui pengurus.' });
    }
  }
);

app.get(
  '/api/activity-logs',
  requireAuth,
  requireActivePengurus,
  async (_req: AuthRequest, res) => {
    try {
      const logs = await listActivityLogs();
      res.json({ logs });
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Gagal memuat catatan aktivitas.' });
    }
  }
);

app.get(
  '/api/backup/export',
  requireAuth,
  requireAdminManager,
  async (req: AuthRequest, res) => {
    try {
      const backup = await exportFullBackup();
      await logActivity({
        actorUid: req.profile!.uid,
        actorName: req.profile!.fullName,
        actorEmail: req.profile!.email,
        action: 'EXPORT',
        entityType: 'backup',
        summary: 'Mengunduh salinan cadangan database SIM-WARGA (JSON)',
      });
      res.json(backup);
    } catch (error: any) {
      res.status(500).json({ error: error.message || 'Gagal mengekspor cadangan.' });
    }
  }
);

app.post(
  '/api/seed-demo',
  requireAuth,
  requireAdminManager,
  async (req: AuthRequest, res) => {
    try {
      const result = await seedTestingDataset(req.profile!.uid);
      await logActivity({
        actorUid: req.profile!.uid,
        actorName: req.profile!.fullName,
        actorEmail: req.profile!.email,
        action: 'SEED',
        entityType: 'system',
        summary: `Memuat ${result.insertedCount} data simulasi pengujian (3 generasi keluarga)`,
      });
      res.status(201).json(result);
    } catch (error: any) {
      res.status(400).json({ error: error.message || 'Gagal memuat data simulasi.' });
    }
  }
);

async function startServer() {
  const PORT = 3000;

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SIM-WARGA RT.01 RW.02 running on http://localhost:${PORT}`);
  });
}

startServer();
