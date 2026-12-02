export type NavTab =
  | 'dashboard'
  | 'residents'
  | 'households'
  | 'lineage'
  | 'economics'
  | 'events'
  | 'assistance'
  | 'letters'
  | 'settings';

export interface Profile {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  role: 'ketua_rt' | 'sekretaris' | 'bendahara' | 'seksi_sosial' | 'pengurus' | 'pending';
  positionTitle: string;
  phone: string;
  canViewEconomic: boolean;
  isActive: boolean;
  createdAt: string;
}

export interface Permissions {
  canViewEconomic: boolean;
  canManageUsers: boolean;
}

export interface Household {
  id: number;
  noKk: string;
  headResidentId: number | null;
  address: string;
  rt: string;
  rw: string;
  kelurahan: string;
  kecamatan: string;
  kabupaten: string;
  postalCode: string;
  houseStatus: string;
  notes: string;
  headName?: string;
  headNik?: string;
  memberCount?: number;
  totalRegisteredCount?: number;
}

export interface Resident {
  id: number;
  nik: string;
  householdId: number | null;
  familyRole: string;
  fullName: string;
  gender: 'L' | 'P' | string;
  birthPlace: string;
  birthDate: string;
  religion: string;
  education: string;
  occupation: string;
  maritalStatus: string;
  bloodType: string;
  phone: string;
  status: 'Aktif' | 'Pindah' | 'Meninggal' | string;
  deathDate: string | null;
  movedDate: string | null;
  notes: string;
  noKk?: string | null;
  address?: string | null;
}

export interface EmploymentHistory {
  id: number;
  residentId: number;
  jobTitle: string;
  sector: string;
  employerName: string;
  startDate: string;
  endDate: string | null;
  isCurrent: boolean;
  notes: string;
}

export interface PopulationEvent {
  id: number;
  residentId: number;
  householdId: number | null;
  eventType: 'Kelahiran' | 'Kematian' | 'Pindah Masuk' | 'Pindah Keluar' | string;
  eventDate: string;
  place: string;
  causeOrReason: string;
  destinationOrOrigin: string;
  reportedBy: string;
  notes: string;
  residentName?: string | null;
  residentNik?: string | null;
  residentStatus?: string | null;
  noKk?: string | null;
}

export interface LineageTreeData {
  focus: Resident;
  grandparents: Resident[];
  parents: Resident[];
  spouses: Resident[];
  siblings: Resident[];
  children: Array<{
    resident: Resident;
    spouses: Resident[];
    grandchildren: Resident[];
  }>;
  directRelationships: Array<{
    id: number;
    residentId: number;
    relatedResidentId: number;
    relationshipType: string;
    resident: Resident | null;
    relatedResident: Resident | null;
  }>;
}

export interface EconomicProfile {
  id: number;
  householdId: number;
  incomeBracket: string;
  monthlyIncomeEst: number;
  welfareStatus: string;
  houseCondition: string;
  electricityWatt: string;
  waterSource: string;
  assetsSummary: string;
  notes: string;
  updatedAt: string;
}

export interface SocialAssistanceProgram {
  id: number;
  programName: string;
  programCode: string;
  provider: string;
  assistanceType: string;
  period: string;
  quota: number;
  description: string;
  isActive: boolean;
}

export interface AssistanceRecipient {
  id: number;
  programId: number;
  householdId: number | null;
  residentId: number | null;
  distributionDate: string;
  amountOrValue: string;
  status: string;
  notes: string;
  residentName?: string | null;
  residentNik?: string | null;
  noKk?: string | null;
  address?: string | null;
}

export interface LetterRecord {
  id: number;
  letterNumber: string;
  letterType: string;
  residentId: number;
  householdId: number | null;
  purpose: string;
  issuedDate: string;
  signedBy: string;
  status: string;
  notes: string;
  residentName?: string | null;
  residentNik?: string | null;
  residentBirthPlace?: string | null;
  residentBirthDate?: string | null;
  residentGender?: string | null;
  residentReligion?: string | null;
  residentOccupation?: string | null;
  residentMaritalStatus?: string | null;
  noKk?: string | null;
  address?: string | null;
}

export interface ActivityLog {
  id: number;
  actorUid: string;
  actorName: string;
  actorEmail: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  createdAt: string;
}
