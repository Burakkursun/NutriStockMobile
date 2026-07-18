import React, { useRef, useCallback } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  FlatList,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { Text, IconButton, ActivityIndicator, Chip } from 'react-native-paper';
import { unitLabel } from '../utils/units';

// ─────────────────────────────────────────────────────────────────
// Sprint 7 — InventoryTable
//
// Excel-style table view of the inventory. Designed to scale to 1500+ rows
// without UI lag on entry-level Android devices by keeping the same FlatList
// virtualization the card view uses, while presenting the data as a wide
// horizontally-scrollable grid that mirrors how warehouse staff are used to
// reading their existing Excel spreadsheets.
//
// Layout:
//   ┌──────────────────────┬─────────────────────────────────────────┐
//   │  STICKY LEFT          │  HORIZONTALLY SCROLLABLE COLUMNS         │
//   │  • product name       │  • barcode  • location  • stock  • exp  │
//   │  • barcode (subtitle) │  • actions (−/+/bulk/del)                │
//   └──────────────────────┴─────────────────────────────────────────┘
//
// The sticky left + scrollable right pattern is implemented with two
// columns sharing the same FlatList row layout: each row mounts a fixed
// Name pane on the left and a horizontal ScrollView on the right. The
// horizontal scroll positions of header + rows are synchronised through
// a shared ref so that scrolling any row scrolls the header too (and
// vice versa).
// ─────────────────────────────────────────────────────────────────

// Column widths in dp. Tweaked to fit a 360-380dp phone in landscape OR
// portrait without horizontal scrolling getting awkward.
//
// Sprint 8 added Sku / Brand / Category / MaterialType / Specification for
// mechanical / industrial customers; they sit in the middle of the scroll
// pane so most often-used columns (name, stock, exp) stay closest to the eye.
const COL = {
  name:          160, // sticky left
  sku:            90,
  barcode:        95,
  brand:         110,
  category:      110,
  materialType:  100,
  specification: 110,
  location:      110,
  stock:          85,
  exp:            95,
  actions:       186,   // Faz 1C: fotoğraf ikonu eklendi (5 aksiyon)
};

const SCROLLABLE_WIDTH =
  COL.sku + COL.barcode + COL.brand + COL.category +
  COL.materialType + COL.specification + COL.location +
  COL.stock + COL.exp + COL.actions;

function formatDate(iso) {
  if (!iso) return '—';
  try {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    return [
      String(d.getDate()).padStart(2, '0'),
      String(d.getMonth() + 1).padStart(2, '0'),
      d.getFullYear(),
    ].join('.');
  } catch (e) { return '—'; }
}

function daysUntil(iso) {
  if (!iso) return Infinity;
  try {
    var t = new Date(iso).getTime();
    if (isNaN(t)) return Infinity;
    return Math.floor((t - Date.now()) / (1000 * 60 * 60 * 24));
  } catch (e) { return Infinity; }
}

export default function InventoryTable(props) {
  const items = props.items || [];
  const loading = !!props.loading;
  const refreshing = !!props.refreshing;
  const loadingMore = !!props.loadingMore;
  const hasMore = !!props.hasMore;

  const onRefresh = props.onRefresh || function () {};
  const onEndReached = props.onEndReached || function () {};
  const onIncrement = props.onIncrement || function () {};
  const onDecrement = props.onDecrement || function () {};
  const onBulkAdjust = props.onBulkAdjust || function () {};
  const onDelete = props.onDelete || function () {};
  // Faz 1 (Sprint 1C): ürün fotoğrafı — kamera ikonu ProductPhotoSheet açar.
  const onPhoto = props.onPhoto || function () {};

  // ─── Horizontal scroll sync between header and every row ───
  // We track scroll offset on the header and propagate to row refs via a
  // shared ref array. This keeps perceived performance high (no setState
  // per scroll event) and survives FlatList recycling.
  const horizontalOffset = useRef(0);
  const rowScrollRefs = useRef([]);
  const headerScrollRef = useRef(null);

  const registerRowRef = useCallback(function (ref) {
    if (ref && rowScrollRefs.current.indexOf(ref) === -1) {
      rowScrollRefs.current.push(ref);
      // Sync newly-mounted rows to the current offset so they don't reset
      // to 0 when the user scrolls vertically and a new row pops in.
      try { ref.scrollTo({ x: horizontalOffset.current, animated: false }); } catch (e) {}
    }
  }, []);

  const onAnyHorizontalScroll = useCallback(function (e) {
    var x = e.nativeEvent.contentOffset.x;
    horizontalOffset.current = x;
    // Propagate to header and all other rows except the one that emitted.
    var sender = e.target;
    if (headerScrollRef.current && headerScrollRef.current !== sender) {
      try { headerScrollRef.current.scrollTo({ x: x, animated: false }); } catch (e2) {}
    }
    for (var i = 0; i < rowScrollRefs.current.length; i++) {
      var r = rowScrollRefs.current[i];
      if (r && r !== sender) {
        try { r.scrollTo({ x: x, animated: false }); } catch (e3) {}
      }
    }
  }, []);

  // ─── Header ───
  const renderHeader = useCallback(function () {
    return (
      <View style={styles.headerRow}>
        <View style={[styles.cell, styles.headerCell, { width: COL.name }]}>
          <Text style={styles.headerText}>Ürün Adı</Text>
        </View>
        <ScrollView
          ref={headerScrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={onAnyHorizontalScroll}
          contentContainerStyle={{ width: SCROLLABLE_WIDTH }}
        >
          <View style={[styles.cell, styles.headerCell, { width: COL.sku }]}>
            <Text style={styles.headerText}>SKU</Text>
          </View>
          <View style={[styles.cell, styles.headerCell, { width: COL.barcode }]}>
            <Text style={styles.headerText}>Barkod</Text>
          </View>
          <View style={[styles.cell, styles.headerCell, { width: COL.brand }]}>
            <Text style={styles.headerText}>Marka</Text>
          </View>
          <View style={[styles.cell, styles.headerCell, { width: COL.category }]}>
            <Text style={styles.headerText}>Kategori</Text>
          </View>
          <View style={[styles.cell, styles.headerCell, { width: COL.materialType }]}>
            <Text style={styles.headerText}>Tip</Text>
          </View>
          <View style={[styles.cell, styles.headerCell, { width: COL.specification }]}>
            <Text style={styles.headerText}>Ölçü</Text>
          </View>
          <View style={[styles.cell, styles.headerCell, { width: COL.location }]}>
            <Text style={styles.headerText}>Konum</Text>
          </View>
          <View style={[styles.cell, styles.headerCell, styles.alignRight, { width: COL.stock }]}>
            <Text style={styles.headerText}>Stok</Text>
          </View>
          <View style={[styles.cell, styles.headerCell, { width: COL.exp }]}>
            <Text style={styles.headerText}>SKT</Text>
          </View>
          <View style={[styles.cell, styles.headerCell, styles.alignCenter, { width: COL.actions }]}>
            <Text style={styles.headerText}>İşlem</Text>
          </View>
        </ScrollView>
      </View>
    );
  }, [onAnyHorizontalScroll]);

  // ─── Row ───
  const renderItem = useCallback(function (info) {
    var item = info.item;
    var location = '';
    if (item.warehouseName)      location += item.warehouseName;
    if (item.warehouseName && item.shelfCode) location += ' · ';
    if (item.shelfCode)          location += item.shelfCode;
    if (!location) location = item.location || '—';

    var dleft = daysUntil(item.nearestExpirationDate);
    var expStyle = null;
    if (Number.isFinite(dleft)) {
      if (dleft <= 3)      expStyle = styles.expDanger;
      else if (dleft <= 7) expStyle = styles.expWarn;
    }

    var stockLow = Number.isFinite(item.minStockLevel)
      && Number(item.totalQuantity) <= Number(item.minStockLevel);

    return (
      <View style={[styles.row, info.index % 2 === 1 && styles.rowAlt]}>
        {/* Sticky left: product name + barcode subtitle */}
        <View style={[styles.cell, styles.stickyCell, { width: COL.name }]}>
          <Text style={styles.nameText} numberOfLines={1}>{item.name || '—'}</Text>
          {item.barcode ? (
            <Text style={styles.subText} numberOfLines={1}>#{item.barcode}</Text>
          ) : null}
        </View>

        {/* Horizontally scrollable right pane */}
        <ScrollView
          ref={registerRowRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={onAnyHorizontalScroll}
          contentContainerStyle={{ width: SCROLLABLE_WIDTH }}
        >
          <View style={[styles.cell, { width: COL.sku }]}>
            <Text style={styles.cellText} numberOfLines={1}>{item.sku || '—'}</Text>
          </View>

          <View style={[styles.cell, { width: COL.barcode }]}>
            <Text style={styles.cellText} numberOfLines={1}>{item.barcode || '—'}</Text>
          </View>

          <View style={[styles.cell, { width: COL.brand }]}>
            <Text style={styles.cellText} numberOfLines={1}>{item.brand || '—'}</Text>
          </View>

          <View style={[styles.cell, { width: COL.category }]}>
            <Text style={styles.cellText} numberOfLines={1}>{item.category || '—'}</Text>
          </View>

          <View style={[styles.cell, { width: COL.materialType }]}>
            <Text style={styles.cellText} numberOfLines={1}>{item.materialType || '—'}</Text>
          </View>

          <View style={[styles.cell, { width: COL.specification }]}>
            <Text style={styles.cellText} numberOfLines={1}>{item.specification || '—'}</Text>
          </View>

          <View style={[styles.cell, { width: COL.location }]}>
            <Text style={styles.cellText} numberOfLines={1}>{location}</Text>
          </View>

          <View style={[styles.cell, styles.alignRight, { width: COL.stock }]}>
            <Text style={[styles.stockText, stockLow && styles.stockLow]}>
              {item.totalQuantity}
            </Text>
            {item.unit ? <Text style={styles.unitText}>{unitLabel(item.unit)}</Text> : null}
          </View>

          <View style={[styles.cell, { width: COL.exp }]}>
            <Text style={[styles.cellText, expStyle]} numberOfLines={1}>
              {formatDate(item.nearestExpirationDate)}
            </Text>
          </View>

          <View style={[styles.cell, styles.alignCenter, { width: COL.actions, flexDirection: 'row' }]}>
            <IconButton
              icon="minus-circle-outline"
              size={20}
              iconColor="#d32f2f"
              style={styles.iconBtn}
              onPress={function () { onDecrement(item.id); }}
            />
            <TouchableOpacity onPress={function () { onBulkAdjust(item); }} style={styles.bulkBadge}>
              <Text style={styles.bulkBadgeText}>±N</Text>
            </TouchableOpacity>
            <IconButton
              icon="plus-circle-outline"
              size={20}
              iconColor="#2e7d32"
              style={styles.iconBtn}
              onPress={function () { onIncrement(item.id); }}
            />
            <IconButton
              icon={item.hasImage ? 'image' : 'camera-plus-outline'}
              size={18}
              iconColor={item.hasImage ? '#0e6e5c' : '#bbb'}
              style={styles.iconBtn}
              onPress={function () { onPhoto(item); }}
            />
            <IconButton
              icon="trash-can-outline"
              size={18}
              iconColor="#888"
              style={styles.iconBtn}
              onPress={function () { onDelete(item.id, item.name); }}
            />
          </View>
        </ScrollView>
      </View>
    );
  }, [onAnyHorizontalScroll, registerRowRef, onIncrement, onDecrement, onBulkAdjust, onDelete, onPhoto]);

  const keyExtractor = useCallback(function (item) { return String(item.id); }, []);

  if (loading && items.length === 0) {
    return (
      <View style={styles.center}>
        <ActivityIndicator animating size="large" />
        <Text style={styles.dim}>Yükleniyor…</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {renderHeader()}
      <FlatList
        data={items}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        onEndReached={onEndReached}
        onEndReachedThreshold={0.4}
        removeClippedSubviews
        initialNumToRender={20}
        windowSize={9}
        maxToRenderPerBatch={20}
        ItemSeparatorComponent={function () { return <View style={styles.sep} />; }}
        ListEmptyComponent={
          <View style={styles.center}>
            <Text style={styles.dim}>Ürün bulunamadı.</Text>
          </View>
        }
        ListFooterComponent={
          loadingMore ? (
            <View style={styles.footerLoader}>
              <ActivityIndicator animating size="small" />
              <Text style={styles.dim}>Daha fazla…</Text>
            </View>
          ) : (!hasMore && items.length > 0 ? (
            <Text style={styles.footerEnd}>— Listenin sonu —</Text>
          ) : null)
        }
      />
    </View>
  );
}

const BORDER = '#e6e6e6';

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#ffffff' },

  headerRow: {
    flexDirection: 'row',
    backgroundColor: '#f3effa',
    borderBottomWidth: 1,
    borderBottomColor: BORDER,
  },
  row: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    minHeight: 52,
  },
  rowAlt: { backgroundColor: '#fafafa' },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: BORDER },

  cell: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    justifyContent: 'center',
    borderRightWidth: StyleSheet.hairlineWidth,
    borderRightColor: BORDER,
  },
  stickyCell: {
    backgroundColor: '#ffffff',
    borderRightWidth: 1,
    borderRightColor: '#d6c9ee',
    // Subtle right shadow to imply that this column is separate from the
    // scrollable area on the right.
    shadowColor: '#000',
    shadowOffset: { width: 2, height: 0 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
    zIndex: 2,
  },
  headerCell: { paddingVertical: 10 },
  headerText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0b584a',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },

  alignRight:  { alignItems: 'flex-end' },
  alignCenter: { alignItems: 'center' },

  nameText: { fontSize: 13, fontWeight: '700', color: '#1a1a1a' },
  subText:  { fontSize: 10, color: '#888', marginTop: 1 },
  cellText: { fontSize: 12, color: '#333' },

  stockText: { fontSize: 14, fontWeight: '700', color: '#1a1a1a' },
  stockLow:  { color: '#d32f2f' },
  unitText:  { fontSize: 10, color: '#888' },

  expWarn:   { color: '#ef6c00', fontWeight: '600' },
  expDanger: { color: '#d32f2f', fontWeight: '700' },

  iconBtn: { margin: 0 },
  bulkBadge: {
    paddingHorizontal: 6,
    paddingVertical: 3,
    backgroundColor: '#d5e9e3',
    borderRadius: 6,
    marginHorizontal: 2,
  },
  bulkBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#0b584a',
  },

  center: { padding: 40, alignItems: 'center', justifyContent: 'center' },
  dim: { color: '#888', fontSize: 12, marginTop: 6 },
  footerLoader: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 14,
  },
  footerEnd: { textAlign: 'center', color: '#bbb', fontSize: 11, paddingVertical: 14 },
});
