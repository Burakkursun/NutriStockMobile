// ─────────────────────────────────────────────────────────────────
// Faz 1 (Sprint 1C) — birim sözlüğü.
//
// API her zaman enum ADINI taşır ("Box", "Meter"...); Türkçe yalnız
// görüntülemede. Yeni birim eklerken: backend Unit enum'una SONA ekle,
// buraya etiketini yaz — başka hiçbir yere dokunma.
// ─────────────────────────────────────────────────────────────────

export const UNITS = [
  { id: 'Piece',       label: 'Adet' },
  { id: 'KG',          label: 'Kg' },
  { id: 'Gram',        label: 'Gram' },
  { id: 'Litre',       label: 'Litre' },
  { id: 'Box',         label: 'Koli' },
  { id: 'Package',     label: 'Paket' },
  { id: 'Meter',       label: 'Metre' },
  { id: 'SquareMeter', label: 'm²' },
  { id: 'Ton',         label: 'Ton' },
  { id: 'Roll',        label: 'Rulo' },
];

var LABELS = {};
UNITS.forEach(function (u) { LABELS[u.id] = u.label; });
// Eski istemci/DB'den farklı casing gelebilir ("Kg" gibi) — toleranslı eşle.
LABELS['Kg'] = 'Kg';

export function unitLabel(unit) {
  if (!unit) return '';
  return LABELS[unit] || unit;
}
