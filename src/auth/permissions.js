import { useAuth } from './AuthContext';

// ─────────────────────────────────────────────────────────────────
// Faz 1 (Sprint 1A) — rol → arayüz yetkisi eşlemesi.
//
// Backend'deki policy matrisinin (Program.cs) mobil aynası:
//   canOperate → Admin | Manager | Staff   (stok girişi/çıkışı, belge)
//   canManage  → Admin | Manager           (silme, ödeme, firma profili)
//   isAdmin    → Admin                     (kullanıcı yönetimi, wipe)
//
// Bu SADECE arayüz konforu — butonu gizlemek güvenlik değildir; asıl
// zorlama her zaman API'deki policy'lerde. Buradaki tek görev Viewer'a
// tıklayamayacağı butonu hiç göstermemek.
// ─────────────────────────────────────────────────────────────────

export const ROLE_LABELS = {
  Admin: 'Admin',
  Manager: 'Yönetici',
  Staff: 'Personel',
  Viewer: 'Görüntüleyici',
};

export function usePermissions() {
  const { user } = useAuth();
  const role = (user && user.role) || 'Viewer';

  const isAdmin = role === 'Admin';
  const canManage = isAdmin || role === 'Manager';
  const canOperate = canManage || role === 'Staff';

  return {
    role: role,
    roleLabel: ROLE_LABELS[role] || role,
    isAdmin: isAdmin,
    canManage: canManage,
    canOperate: canOperate,
    isViewer: !canOperate,
  };
}
