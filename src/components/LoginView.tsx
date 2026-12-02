import React, { useState } from 'react';
import { Building2, KeyRound, LogOut, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const LoginView: React.FC = () => {
  const { firebaseUser, profile, loading, authError, signInWithGoogle, logout } =
    useAuth();
  const [imgFailed, setImgFailed] = useState(false);

  const isPendingApproval =
    Boolean(firebaseUser) &&
    Boolean(profile) &&
    (!profile?.isActive || profile?.role === 'pending');

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 md:p-8">
      <div className="w-full max-w-5xl bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left Visual Panel */}
        <div className="lg:col-span-6 relative bg-slate-900 min-h-[260px] lg:min-h-[580px] flex flex-col justify-end overflow-hidden">
          {!imgFailed ? (
            <img
              src="/src/assets/images/login_banyuwangi_community_1796172812324.jpg"
              alt="Balai Warga RT.01 RW.02 Kelurahan Singotrunan, Banyuwangi"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="absolute inset-0 w-full h-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-teal-900 via-slate-900 to-slate-950 flex items-center justify-center">
              <Building2 className="w-20 h-20 text-teal-400/30" />
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-transparent" />
          <div className="relative z-10 p-8 text-white">
            <p className="text-xs font-medium tracking-wide text-teal-300 mb-2">
              Kelurahan Singotrunan · Kecamatan Banyuwangi
            </p>
            <h2 className="text-2xl font-semibold leading-snug text-balance">
              Sistem Informasi Administrasi Kependudukan Terpadu
            </h2>
            <p className="mt-3 text-sm text-slate-200 leading-relaxed max-w-md">
              Satu pangkalan data terpusat untuk pengelolaan warga, kartu keluarga,
              silsilah tiga generasi, surat pengantar, dan penyaluran bantuan sosial.
            </p>
          </div>
        </div>

        {/* Right Sign-In Panel */}
        <div className="lg:col-span-6 p-8 md:p-12 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-8">
              <div className="w-10 h-10 rounded-lg bg-teal-700 text-white flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-xl font-bold tracking-tight text-slate-900">
                  SIM-WARGA RT.01 RW.02
                </h1>
                <p className="text-xs text-slate-500">
                  Portal Khusus Pengurus RT.01 RW.02 Singotrunan
                </p>
              </div>
            </div>

            {isPendingApproval ? (
              <div className="border border-amber-200 bg-amber-50 rounded-lg p-6 space-y-4">
                <div className="flex items-start gap-3">
                  <KeyRound className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">
                      Menunggu Persetujuan Ketua RT
                    </h3>
                    <p className="text-sm text-slate-700 mt-1 leading-relaxed">
                      Akun <span className="font-medium">{profile?.email}</span> telah
                      tercatat, namun belum diaktifkan sebagai pengurus resmi
                      RT.01 RW.02.
                    </p>
                    <p className="text-sm text-slate-600 mt-2">
                      Hubungi Ketua RT atau Sekretaris untuk mengaktifkan peran
                      Anda di menu Pengaturan Pengurus.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={logout}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
                >
                  <LogOut className="w-4 h-4" />
                  Keluar dari Akun
                </button>
              </div>
            ) : (
              <div className="space-y-6">
                <div>
                  <h2 className="text-2xl font-semibold text-slate-900">
                    Masuk Pengurus
                  </h2>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                    Akses sistem hanya diberikan kepada pengurus RT.01 RW.02 yang
                    terdaftar. Silakan masuk menggunakan akun Google resmi Anda.
                  </p>
                </div>

                {authError && (
                  <div className="p-3.5 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg">
                    {authError}
                  </div>
                )}

                <button
                  type="button"
                  disabled={loading}
                  onClick={signInWithGoogle}
                  className="w-full flex items-center justify-center gap-3 px-5 py-3 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="currentColor"
                      d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
                    />
                  </svg>
                  {loading ? 'Memverifikasi Sesi...' : 'Masuk dengan Akun Google'}
                </button>

                <div className="pt-4 border-t border-slate-200 space-y-2.5 text-xs text-slate-600">
                  <p className="font-medium text-slate-800">
                    Prinsip Perlindungan Data Warga:
                  </p>
                  <ul className="space-y-1.5 list-disc pl-4">
                    <li>
                      Data ekonomi &amp; bantuan sosial hanya dapat diakses pengurus
                      berwenang.
                    </li>
                    <li>
                      Riwayat kependudukan (kelahiran, pindah, wafat) tercatat permanen
                      tanpa penghapusan arsip.
                    </li>
                    <li>
                      Setiap perubahan data dicatat otomatis dalam log aktivitas pengurus.
                    </li>
                  </ul>
                </div>
              </div>
            )}
          </div>

          <div className="pt-8 mt-8 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>RT.01 RW.02 Singotrunan</span>
            <span>Kabupaten Banyuwangi</span>
          </div>
        </div>
      </div>
    </div>
  );
};
