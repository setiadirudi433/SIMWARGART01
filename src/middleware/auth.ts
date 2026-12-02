import type { NextFunction, Request, Response } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';
import { syncOrCreateProfile, type ProfileRecord } from '../db/repository.ts';

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  profile?: ProfileRecord;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Sesi tidak ditemukan. Silakan masuk kembali.' });
    return;
  }

  const token = authHeader.split('Bearer ')[1];
  try {
    const decodedToken = await adminAuth.verifyIdToken(token);
    req.user = decodedToken;

    const email = (decodedToken.email || '').toLowerCase().trim();
    const displayName =
      decodedToken.name || (email ? email.split('@')[0] : 'Pengurus RT');

    if (!email) {
      res.status(403).json({ error: 'Akun Google tidak memiliki alamat email yang valid.' });
      return;
    }

    const profile = await syncOrCreateProfile(
      decodedToken.uid,
      email,
      displayName
    );
    req.profile = profile;
    next();
  } catch (error) {
    console.error('Error verifying Firebase token or syncing profile:', error);
    res.status(401).json({ error: 'Token autentikasi tidak valid atau kedaluwarsa.' });
  }
};

export const requireActivePengurus = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  if (!req.profile || !req.profile.isActive || req.profile.role === 'pending') {
    res.status(403).json({
      error: 'Akun Anda belum diaktifkan sebagai pengurus RT.01 RW.02.',
    });
    return;
  }
  next();
};

export const hasEconomicAccess = (profile?: ProfileRecord): boolean => {
  if (!profile || !profile.isActive) return false;
  return (
    profile.canViewEconomic ||
    ['ketua_rt', 'sekretaris', 'bendahara', 'seksi_sosial'].includes(
      profile.role
    )
  );
};

export const requireEconomicAccess = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  if (!hasEconomicAccess(req.profile)) {
    res.status(403).json({
      error:
        'Akses ditolak. Data ekonomi dan bantuan sosial hanya dapat diakses pengurus yang berwenang.',
    });
    return;
  }
  next();
};

export const requireAdminManager = (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  if (
    !req.profile ||
    !req.profile.isActive ||
    !['ketua_rt', 'sekretaris'].includes(req.profile.role)
  ) {
    res.status(403).json({
      error: 'Fitur ini hanya tersedia untuk Ketua RT atau Sekretaris.',
    });
    return;
  }
  next();
};
