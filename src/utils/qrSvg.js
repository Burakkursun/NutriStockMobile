import qrcode from 'qrcode-generator';

// ─────────────────────────────────────────────────────────────────
// Sprint 18 — Pure-JS QR Code SVG generator
//
// We build the QR matrix with qrcode-generator (small, no native deps,
// works the same on the React Native side AND when injected into the
// expo-print HTML template). The output is a single <path> string that
// can be dropped straight into an <svg viewBox="0 0 N N"> tag.
//
// Why this pattern? Because expo-print's HTML→PDF pipeline does not run
// arbitrary JS reliably, the QR must be pre-rendered. By precomputing
// the SVG path on-device we get pixel-perfect labels in the PDF without
// network dependencies (no CDN libraries, no Google Chart calls).
// ─────────────────────────────────────────────────────────────────

/**
 * Build a single SVG <path> string from a QR matrix.
 * Uses ECC level "M" (15%) which fits well within label-sized prints.
 *
 * @param {string} text - payload to encode (SKU, barcode, URL, ...)
 * @param {number} margin - quiet zone modules around the QR (default 1)
 * @returns {{ path: string, size: number }} path string + viewBox edge length
 */
export function qrSvgPath(text, margin = 1) {
  var q = qrcode(0, 'M');
  q.addData(String(text || ''));
  q.make();

  var modules = q.getModuleCount();
  var size = modules + margin * 2;

  // Build a compact "M x y h 1 v 1 h -1 z" path. Each dark module is one
  // square. We keep the path as one string instead of <rect> elements so
  // the PDF stays tiny (one element per QR vs. potentially thousands of
  // rects in a large code).
  var d = '';
  for (var y = 0; y < modules; y++) {
    for (var x = 0; x < modules; x++) {
      if (q.isDark(y, x)) {
        d += 'M' + (x + margin) + ',' + (y + margin) + 'h1v1h-1z';
      }
    }
  }

  return { path: d, size: size };
}

/**
 * Convenience: build a full <svg>…</svg> string ready to embed in HTML.
 * @param {string} text
 * @param {number} pixelSize - on-screen / on-paper edge length in px
 * @param {string} bg - background colour (defaults to white)
 * @param {string} fg - foreground colour (defaults to black)
 */
export function qrSvgString(text, pixelSize, bg, fg) {
  var info = qrSvgPath(text, 1);
  var background = bg || '#ffffff';
  var foreground = fg || '#000000';
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + info.size + ' ' + info.size + '" ' +
    'width="' + pixelSize + '" height="' + pixelSize + '" shape-rendering="crispEdges">' +
    '<rect width="' + info.size + '" height="' + info.size + '" fill="' + background + '"/>' +
    '<path d="' + info.path + '" fill="' + foreground + '"/>' +
    '</svg>'
  );
}
