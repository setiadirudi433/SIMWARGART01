import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

// 1. Akun pengurus dan hak akses
export const profiles = pgTable('profiles', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull().unique(),
  fullName: text('full_name').notNull(),
  role: text('role').notNull().default('pending'), // 'ketua_rt' | 'sekretaris' | 'bendahara' | 'seksi_sosial' | 'pengurus' | 'pending'
  positionTitle: text('position_title').notNull().default('Pengurus RT'),
  phone: text('phone').notNull().default(''),
  canViewEconomic: boolean('can_view_economic').notNull().default(false),
  isActive: boolean('is_active').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 2. Data kartu keluarga dan alamat
export const households = pgTable('households', {
  id: serial('id').primaryKey(),
  noKk: text('no_kk').notNull().unique(),
  headResidentId: integer('head_resident_id'),
  address: text('address').notNull(),
  rt: text('rt').notNull().default('01'),
  rw: text('rw').notNull().default('02'),
  kelurahan: text('kelurahan').notNull().default('Singotrunan'),
  kecamatan: text('kecamatan').notNull().default('Banyuwangi'),
  kabupaten: text('kabupaten').notNull().default('Banyuwangi'),
  postalCode: text('postal_code').notNull().default('68414'),
  houseStatus: text('house_status').notNull().default('Milik Sendiri'),
  notes: text('notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 3. Identitas setiap warga (satu baris data per warga)
export const residents = pgTable('residents', {
  id: serial('id').primaryKey(),
  nik: text('nik').notNull().unique(),
  householdId: integer('household_id').references(() => households.id, {
    onDelete: 'set null',
  }),
  familyRole: text('family_role').notNull().default('Anggota Keluarga'),
  fullName: text('full_name').notNull(),
  gender: text('gender').notNull(), // 'L' | 'P'
  birthPlace: text('birth_place').notNull(),
  birthDate: text('birth_date').notNull(), // YYYY-MM-DD
  religion: text('religion').notNull().default('Islam'),
  education: text('education').notNull().default('SLTA/Sederajat'),
  occupation: text('occupation').notNull().default('Wiraswasta'),
  maritalStatus: text('marital_status').notNull().default('Belum Kawin'),
  bloodType: text('blood_type').notNull().default('-'),
  phone: text('phone').notNull().default(''),
  status: text('status').notNull().default('Aktif'), // 'Aktif' | 'Pindah' | 'Meninggal'
  deathDate: text('death_date'),
  movedDate: text('moved_date'),
  notes: text('notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 4. Hubungan keluarga dan silsilah
export const familyRelationships = pgTable(
  'family_relationships',
  {
    id: serial('id').primaryKey(),
    residentId: integer('resident_id')
      .references(() => residents.id, { onDelete: 'cascade' })
      .notNull(),
    relatedResidentId: integer('related_resident_id')
      .references(() => residents.id, { onDelete: 'cascade' })
      .notNull(),
    relationshipType: text('relationship_type').notNull(), // 'ayah' | 'ibu' | 'pasangan' | 'anak'
    notes: text('notes').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('family_rel_unique_idx').on(
      table.residentId,
      table.relatedResidentId,
      table.relationshipType
    ),
  ]
);

// 5. Kondisi ekonomi keluarga (akses terbatas pengurus berwenang)
export const economicProfiles = pgTable('economic_profiles', {
  id: serial('id').primaryKey(),
  householdId: integer('household_id')
    .references(() => households.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  incomeBracket: text('income_bracket')
    .notNull()
    .default('Rp 1.500.000 - Rp 3.000.000'),
  monthlyIncomeEst: integer('monthly_income_est').notNull().default(0),
  welfareStatus: text('welfare_status').notNull().default('Sejahtera I'),
  houseCondition: text('house_condition').notNull().default('Permanen Baik'),
  electricityWatt: text('electricity_watt').notNull().default('900 VA'),
  waterSource: text('water_source').notNull().default('PDAM'),
  assetsSummary: text('assets_summary').notNull().default(''),
  notes: text('notes').notNull().default(''),
  updatedByUid: text('updated_by_uid').notNull().default(''),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// 6. Riwayat pekerjaan warga
export const employmentHistories = pgTable('employment_histories', {
  id: serial('id').primaryKey(),
  residentId: integer('resident_id')
    .references(() => residents.id, { onDelete: 'cascade' })
    .notNull(),
  jobTitle: text('job_title').notNull(),
  sector: text('sector').notNull().default('Swasta'),
  employerName: text('employer_name').notNull().default(''),
  startDate: text('start_date').notNull(),
  endDate: text('end_date'),
  isCurrent: boolean('is_current').notNull().default(true),
  notes: text('notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 7. Kelahiran, kematian, pindah
export const populationEvents = pgTable('population_events', {
  id: serial('id').primaryKey(),
  residentId: integer('resident_id')
    .references(() => residents.id, { onDelete: 'cascade' })
    .notNull(),
  householdId: integer('household_id').references(() => households.id, {
    onDelete: 'set null',
  }),
  eventType: text('event_type').notNull(), // 'Kelahiran' | 'Kematian' | 'Pindah Masuk' | 'Pindah Keluar'
  eventDate: text('event_date').notNull(),
  place: text('place').notNull().default(''),
  causeOrReason: text('cause_or_reason').notNull().default(''),
  destinationOrOrigin: text('destination_or_origin').notNull().default(''),
  reportedBy: text('reported_by').notNull().default(''),
  notes: text('notes').notNull().default(''),
  recordedByUid: text('recorded_by_uid').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 8. Program bantuan sosial
export const socialAssistance = pgTable('social_assistance', {
  id: serial('id').primaryKey(),
  programName: text('program_name').notNull(),
  programCode: text('program_code').notNull(),
  provider: text('provider').notNull().default('Kemensos'),
  assistanceType: text('assistance_type').notNull().default('Tunai'),
  period: text('period').notNull(),
  quota: integer('quota').notNull().default(0),
  description: text('description').notNull().default(''),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 9. Penerima bantuan
export const assistanceRecipients = pgTable('assistance_recipients', {
  id: serial('id').primaryKey(),
  programId: integer('program_id')
    .references(() => socialAssistance.id, { onDelete: 'cascade' })
    .notNull(),
  householdId: integer('household_id').references(() => households.id, {
    onDelete: 'set null',
  }),
  residentId: integer('resident_id').references(() => residents.id, {
    onDelete: 'set null',
  }),
  distributionDate: text('distribution_date').notNull(),
  amountOrValue: text('amount_or_value').notNull(),
  status: text('status').notNull().default('Terdaftar'), // 'Terdaftar' | 'Disalurkan' | 'Selesai'
  notes: text('notes').notNull().default(''),
  recordedByUid: text('recorded_by_uid').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 10. Administrasi surat RT
export const letters = pgTable('letters', {
  id: serial('id').primaryKey(),
  letterNumber: text('letter_number').notNull().unique(),
  letterType: text('letter_type').notNull(),
  residentId: integer('resident_id')
    .references(() => residents.id, { onDelete: 'cascade' })
    .notNull(),
  householdId: integer('household_id').references(() => households.id, {
    onDelete: 'set null',
  }),
  purpose: text('purpose').notNull(),
  issuedDate: text('issued_date').notNull(),
  signedBy: text('signed_by').notNull().default('Ketua RT.01 RW.02'),
  status: text('status').notNull().default('Diterbitkan'),
  notes: text('notes').notNull().default(''),
  createdByUid: text('created_by_uid').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// 11. Penomoran surat
export const letterSequences = pgTable(
  'letter_sequences',
  {
    id: serial('id').primaryKey(),
    year: integer('year').notNull(),
    month: integer('month').notNull(),
    lastSequence: integer('last_sequence').notNull().default(0),
    prefix: text('prefix').notNull().default('RT01/RW02/SGT'),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('letter_seq_year_month_idx').on(table.year, table.month),
  ]
);

// 12. Catatan aktivitas pengurus
export const activityLogs = pgTable('activity_logs', {
  id: serial('id').primaryKey(),
  actorUid: text('actor_uid').notNull(),
  actorName: text('actor_name').notNull(),
  actorEmail: text('actor_email').notNull(),
  action: text('action').notNull(),
  entityType: text('entity_type').notNull(),
  entityId: text('entity_id').notNull().default(''),
  summary: text('summary').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Relations
export const householdsRelations = relations(households, ({ many, one }) => ({
  members: many(residents),
  economicProfile: one(economicProfiles, {
    fields: [households.id],
    references: [economicProfiles.householdId],
  }),
}));

export const residentsRelations = relations(residents, ({ one, many }) => ({
  household: one(households, {
    fields: [residents.householdId],
    references: [households.id],
  }),
  employmentHistories: many(employmentHistories),
  populationEvents: many(populationEvents),
  letters: many(letters),
}));

export const employmentHistoriesRelations = relations(
  employmentHistories,
  ({ one }) => ({
    resident: one(residents, {
      fields: [employmentHistories.residentId],
      references: [residents.id],
    }),
  })
);

export const economicProfilesRelations = relations(
  economicProfiles,
  ({ one }) => ({
    household: one(households, {
      fields: [economicProfiles.householdId],
      references: [households.id],
    }),
  })
);

export const socialAssistanceRelations = relations(
  socialAssistance,
  ({ many }) => ({
    recipients: many(assistanceRecipients),
  })
);

export const assistanceRecipientsRelations = relations(
  assistanceRecipients,
  ({ one }) => ({
    program: one(socialAssistance, {
      fields: [assistanceRecipients.programId],
      references: [socialAssistance.id],
    }),
    household: one(households, {
      fields: [assistanceRecipients.householdId],
      references: [households.id],
    }),
    resident: one(residents, {
      fields: [assistanceRecipients.residentId],
      references: [residents.id],
    }),
  })
);
