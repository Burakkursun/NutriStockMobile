// ─────────────────────────────────────────────────────────────────
// Faz 4C — GS1-128 / GS1 DataMatrix ayrıştırıcı
//
// Depo kabulünde tek okutmayla GTIN + parti(lot) + son kullanma tarihi +
// miktar gelir. Bu modül ham barkod verisini Application Identifier (AI)
// alanlarına ayırır. Hem FNC1 (GS = \x1d) ayraçlı hem "(01)...(17)..."
// parantezli biçimi destekler. GS1 değilse null döner → çağıran ham
// barkod olarak kullanır.
//
// Web tarafındaki eşdeğeri: nutristock-web/src/utils/gs1.ts (aynı mantık).
// ─────────────────────────────────────────────────────────────────

var GS = String.fromCharCode(29); // FNC1 grup ayracı

// 2 haneli AI -> değer uzunluğu ('var' = FNC1'e/sona kadar değişken).
var AI2 = {
  '00': 18, '01': 14, '02': 14,
  '10': 'var', '11': 6, '12': 6, '13': 6, '15': 6, '16': 6, '17': 6,
  '20': 2, '21': 'var', '22': 'var',
  '30': 'var', '37': 'var',
};
// 3 haneli AI -> değer uzunluğu.
var AI3 = {
  '240': 'var', '241': 'var', '242': 'var', '250': 'var', '251': 'var',
  '253': 'var', '254': 'var', '400': 'var', '401': 'var', '410': 13, '414': 13,
};

// Bir konumdaki AI'yi ve değer kuralını çöz.
function detectAi(s, pos) {
  var four = s.substr(pos, 4);
  // Ölçü AI'leri 31nn..36nn (net ağırlık/boyut): 4 hane, son hane ondalık, değer 6 hane.
  if (/^3[1-6]\d\d$/.test(four)) {
    return { ai: four, aiLen: 4, valLen: 6, decimals: parseInt(four.charAt(3), 10), measure: true };
  }
  var three = s.substr(pos, 3);
  if (Object.prototype.hasOwnProperty.call(AI3, three)) {
    return { ai: three, aiLen: 3, valLen: AI3[three] };
  }
  var two = s.substr(pos, 2);
  if (Object.prototype.hasOwnProperty.call(AI2, two)) {
    return { ai: two, aiLen: 2, valLen: AI2[two] };
  }
  return null;
}

// YYMMDD -> Date (yerel). DD=00 => ayın son günü. 2000-2099 varsayımı.
export function parseGs1Date(v) {
  if (!/^\d{6}$/.test(v)) return null;
  var yy = parseInt(v.substr(0, 2), 10);
  var mm = parseInt(v.substr(2, 2), 10);
  var dd = parseInt(v.substr(4, 2), 10);
  if (mm < 1 || mm > 12) return null;
  var year = 2000 + yy;
  // Yerel ÖĞLEN kur: gece-yarısı olsa UTC'ye çevrilince gün kayardı (SKT hatası).
  if (dd === 0) return new Date(year, mm, 0, 12, 0, 0); // ay mm'nin son günü
  return new Date(year, mm - 1, dd, 12, 0, 0);
}

// Ham AI sözlüğü üret. Parantezli biçimi FNC1 biçimine çevirip tek yoldan işler.
function extractAis(raw) {
  var s = String(raw || '');
  // Sembol tanımlayıcı önekini at (]C1, ]d2, ]Q3, ]e0 ...).
  if (s.charAt(0) === ']') s = s.substr(3);
  // Baştaki FNC1'leri temizle.
  s = s.replace(new RegExp('^' + GS + '+'), '');

  // Parantezli biçim: "(01)0841...(17)261231(10)LOT" → FNC1 biçimine çevir.
  if (s.indexOf('(') !== -1) {
    var out = '';
    var re = /\((\d{2,4})\)([^(]*)/g;
    var m;
    while ((m = re.exec(s)) !== null) {
      out += m[1] + m[2] + GS; // her alanın sonuna ayraç koy; sabitlerde de zararsız
    }
    s = out;
  }

  var ais = {};
  var pos = 0;
  var guard = 0;
  while (pos < s.length && guard++ < 64) {
    // ayraçları atla
    if (s.charAt(pos) === GS) { pos++; continue; }
    var d = detectAi(s, pos);
    if (!d) break; // bilinmeyen AI → dur (GS1 olmayabilir)
    var start = pos + d.aiLen;
    var value;
    if (d.valLen === 'var') {
      var gsIdx = s.indexOf(GS, start);
      var end = gsIdx === -1 ? s.length : gsIdx;
      value = s.substring(start, end);
      pos = gsIdx === -1 ? end : end + 1;
    } else {
      value = s.substr(start, d.valLen);
      pos = start + d.valLen;
      if (s.charAt(pos) === GS) pos++;
    }
    ais[d.ai] = { value: value, decimals: d.decimals, measure: d.measure };
  }
  return ais;
}

// Ana API: ham barkod → { isGs1, gtin, lot, serial, expiry(Date), quantity, raw }.
// GS1 değilse { isGs1:false, raw }.
export function parseGs1(raw) {
  var ais = extractAis(raw);
  var keys = Object.keys(ais);
  // En az bir tanınan GS1 AI yoksa düz barkod say.
  var isGs1 = keys.length > 0 && (ais['01'] || ais['10'] || ais['17'] || ais['21']);
  if (!isGs1) return { isGs1: false, raw: String(raw || '') };

  var result = { isGs1: true, raw: String(raw || '') };

  if (ais['01']) result.gtin = ais['01'].value;
  if (ais['10']) result.lot = ais['10'].value;
  if (ais['21']) result.serial = ais['21'].value;
  if (ais['17']) result.expiry = parseGs1Date(ais['17'].value);
  if (ais['15'] && !result.expiry) result.expiry = parseGs1Date(ais['15'].value); // best-before yedek
  if (ais['11']) result.productionDate = parseGs1Date(ais['11'].value);

  // Miktar: (30)/(37) tam sayı sayım ya da ölçü AI'si (ör. 3103 = kg, 3 ondalık).
  if (ais['30']) {
    var q = parseInt(ais['30'].value, 10);
    if (!isNaN(q)) result.quantity = q;
  } else if (ais['37']) {
    var q2 = parseInt(ais['37'].value, 10);
    if (!isNaN(q2)) result.quantity = q2;
  } else {
    var measureKey = keys.filter(function (k) { return ais[k].measure; })[0];
    if (measureKey) {
      var mv = parseInt(ais[measureKey].value, 10);
      var dec = ais[measureKey].decimals || 0;
      if (!isNaN(mv)) result.quantity = mv / Math.pow(10, dec);
    }
  }

  return result;
}

export default parseGs1;
