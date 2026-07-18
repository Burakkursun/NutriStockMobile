import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  StyleSheet,
  TouchableWithoutFeedback,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import {
  Portal,
  Modal,
  Text,
  TextInput,
  Button,
  Chip,
  IconButton,
  Divider,
  HelperText,
} from 'react-native-paper';

// ─────────────────────────────────────────────────────────────────
// Sprint 6 — QuantityAdjustSheet
//
// Bulk +/- modal that lets the user adjust stock by an arbitrary amount
// instead of tapping the +/- buttons 52 times. Captures:
//
//   • mode      — "add" (positive delta) or "remove" (negative delta)
//   • amount    — integer-ish decimal, defaults to 1
//   • reason    — one of TransactionReason enum values (Sale / Return / Waste …)
//   • note      — optional free-text annotation
//
// On confirm, calls onSubmit({ delta, reason, note }). The InventoryScreen
// posts to /api/Inventory/{id}/adjust and refreshes the list optimistically.
//
// Visual style: bottom-anchored modal (react-native-paper Portal + Modal)
// to mimic a bottom sheet without requiring the gorhom dependency tree.
// ─────────────────────────────────────────────────────────────────

const PRIMARY = '#0e6e5c';

// Reasons surfaced in the chip row. Order is "most common first" so warehouse
// staff can pick the right one with a single tap in 90% of cases.
const REMOVE_REASONS = [
  { key: 'Sale',        label: 'Satış',          icon: 'cart-arrow-up'      },
  { key: 'Waste',       label: 'Fire / Hasar',   icon: 'alert-octagon'      },
  { key: 'Transfer',    label: 'Transfer',       icon: 'transfer'           },
  { key: 'CountAdjust', label: 'Sayım Düzelt.',  icon: 'clipboard-check'    },
  { key: 'Other',       label: 'Diğer',          icon: 'dots-horizontal'    },
];

const ADD_REASONS = [
  { key: 'Initial',     label: 'Mal Girişi',     icon: 'package-down'       },
  { key: 'Return',      label: 'İade Geldi',     icon: 'undo-variant'       },
  { key: 'CountAdjust', label: 'Sayım Düzelt.',  icon: 'clipboard-check'    },
  { key: 'Other',       label: 'Diğer',          icon: 'dots-horizontal'    },
];

export default function QuantityAdjustSheet(props) {
  const visible = !!props.visible;
  const product = props.product || null;
  const onClose = props.onClose || function () {};
  const onSubmit = props.onSubmit || async function () {};

  const [mode, setMode] = useState('remove');     // 'remove' | 'add'
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState(REMOVE_REASONS[0].key);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  // ─── Sprint 11 — Stok Çıkış issue tracking (collapsible) ───
  const [issueExpanded, setIssueExpanded] = useState(false);
  const [recipient, setRecipient] = useState('');
  const [requester, setRequester] = useState('');
  const [destinationZone, setDestinationZone] = useState('');

  // Reset whenever the sheet is opened for a new product so the previous
  // session's amount/note don't leak into the next adjustment.
  useEffect(function () {
    if (visible) {
      setMode('remove');
      setAmount('');
      setReason(REMOVE_REASONS[0].key);
      setNote('');
      setBusy(false);
      // Sprint 11 — clear issue fields on each new sheet open. We don't
      // collapse the section though — once a user has used it, they
      // typically reuse the same flow on the next item.
      setRecipient('');
      setRequester('');
      setDestinationZone('');
    }
  }, [visible, product && product.id]);

  // When the user flips Add/Remove, pre-select a sensible reason so they
  // don't have to scroll the chip row again.
  useEffect(function () {
    setReason(mode === 'remove' ? REMOVE_REASONS[0].key : ADD_REASONS[0].key);
  }, [mode]);

  const reasons = mode === 'remove' ? REMOVE_REASONS : ADD_REASONS;

  const parsedAmount = (function () {
    var n = Number(String(amount).replace(',', '.'));
    return Number.isFinite(n) && n > 0 ? n : 0;
  })();

  const currentStock = product && Number.isFinite(Number(product.totalQuantity))
    ? Number(product.totalQuantity)
    : 0;

  const projectedTotal = mode === 'remove'
    ? Math.max(0, currentStock - parsedAmount)
    : currentStock + parsedAmount;

  const exceedsStock = mode === 'remove' && parsedAmount > currentStock;

  const canSubmit = parsedAmount > 0 && !busy;

  // Quick-add buttons: tap to bump the amount by N. Mirror real shop-floor
  // behaviour where users often consume in tens.
  const bump = useCallback(function (n) {
    setAmount(function (prev) {
      var cur = Number(String(prev).replace(',', '.')) || 0;
      var next = cur + n;
      if (next < 0) next = 0;
      return String(next);
    });
  }, []);

  async function handleConfirm() {
    if (!canSubmit) return;
    setBusy(true);
    try {
      var signedDelta = mode === 'remove' ? -parsedAmount : parsedAmount;
      await onSubmit({
        delta: signedDelta,
        reason: reason,
        note: note && note.trim() ? note.trim() : null,
        recipient:       recipient && recipient.trim()             ? recipient.trim()       : null,
        requester:       requester && requester.trim()             ? requester.trim()       : null,
        destinationZone: destinationZone && destinationZone.trim() ? destinationZone.trim() : null,
      });
      onClose();
    } catch (e) {
      // Caller already shows the user-facing alert; we just release the
      // busy state here so the user can retry without re-opening the sheet.
      setBusy(false);
    }
  }

  return (
    <Portal>
      <Modal
        visible={visible}
        onDismiss={onClose}
        contentContainerStyle={styles.modalContainer}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.flex}
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.scroll}
          >
            <View style={styles.handle} />

            <View style={styles.header}>
              <View style={{ flex: 1 }}>
                <Text variant="titleMedium" style={styles.title}>
                  Hızlı Stok Ayarı
                </Text>
                {product ? (
                  <Text variant="bodySmall" style={styles.productName}>
                    {product.name}
                    {product.unit ? ' · ' + product.unit : ''}
                  </Text>
                ) : null}
              </View>
              <IconButton icon="close" onPress={onClose} disabled={busy} />
            </View>

            <Divider />

            <View style={styles.section}>
              <Text variant="labelMedium" style={styles.label}>
                Mevcut Stok
              </Text>
              <Text variant="headlineSmall" style={styles.currentStock}>
                {currentStock} {product && product.unit ? product.unit : ''}
              </Text>
            </View>

            {/* Mode toggle: remove (default) vs add. */}
            <View style={styles.modeRow}>
              <Button
                mode={mode === 'remove' ? 'contained' : 'outlined'}
                onPress={function () { setMode('remove'); }}
                style={[styles.modeBtn, mode === 'remove' && styles.modeBtnRemove]}
                icon="minus-circle-outline"
                disabled={busy}
              >
                Azalt
              </Button>
              <Button
                mode={mode === 'add' ? 'contained' : 'outlined'}
                onPress={function () { setMode('add'); }}
                style={[styles.modeBtn, mode === 'add' && styles.modeBtnAdd]}
                icon="plus-circle-outline"
                disabled={busy}
              >
                Ekle
              </Button>
            </View>

            <View style={styles.section}>
              <Text variant="labelMedium" style={styles.label}>
                Miktar
              </Text>
              <TextInput
                value={amount}
                onChangeText={setAmount}
                mode="outlined"
                keyboardType="numeric"
                placeholder="0"
                style={styles.amountInput}
                disabled={busy}
                right={
                  product && product.unit
                    ? <TextInput.Affix text={product.unit} />
                    : null
                }
              />
              <View style={styles.bumpRow}>
                {[5, 10, 25, 50, 100].map(function (n) {
                  return (
                    <Chip
                      key={n}
                      onPress={function () { bump(n); }}
                      style={styles.bumpChip}
                      compact
                      disabled={busy}
                    >
                      +{n}
                    </Chip>
                  );
                })}
                <Chip
                  onPress={function () { setAmount(''); }}
                  style={styles.bumpChip}
                  compact
                  disabled={busy}
                >
                  Sıfırla
                </Chip>
              </View>
              <HelperText type="error" visible={exceedsStock}>
                Mevcut stoktan ({currentStock}) fazla düşürüyorsunuz. Sistem
                stokta olan kadarı düşürecek (sıfıra yuvarlanır).
              </HelperText>
            </View>

            <View style={styles.section}>
              <Text variant="labelMedium" style={styles.label}>
                Sebep
              </Text>
              <View style={styles.reasonRow}>
                {reasons.map(function (r) {
                  var selected = reason === r.key;
                  return (
                    <Chip
                      key={r.key}
                      icon={r.icon}
                      selected={selected}
                      onPress={function () { setReason(r.key); }}
                      style={[styles.reasonChip, selected && styles.reasonChipSelected]}
                      textStyle={selected ? styles.reasonChipTextSelected : null}
                      disabled={busy}
                    >
                      {r.label}
                    </Chip>
                  );
                })}
              </View>
            </View>

            <View style={styles.section}>
              <Text variant="labelMedium" style={styles.label}>
                Not (opsiyonel)
              </Text>
              <TextInput
                value={note}
                onChangeText={setNote}
                mode="outlined"
                placeholder="Şantiye A'ya gönderildi, irsaliye no..."
                multiline
                numberOfLines={2}
                maxLength={500}
                style={styles.noteInput}
                disabled={busy}
              />
            </View>

            {/* Sprint 11 — Stok Çıkış kim/nereye/kim için */}
            <View style={styles.section}>
              <Chip
                icon={issueExpanded ? 'chevron-down' : 'chevron-right'}
                onPress={function () { setIssueExpanded(!issueExpanded); }}
                style={styles.issueToggle}
                compact
                disabled={busy}
              >
                {issueExpanded ? 'Detayları gizle' : 'Detaylar: Alan kişi / İsteyen / Bölge'}
              </Chip>

              {issueExpanded ? (
                <View style={styles.issueBlock}>
                  <TextInput
                    label="Alan kişi (örn. MAHMUT TAÇ)"
                    value={recipient}
                    onChangeText={setRecipient}
                    mode="outlined"
                    style={styles.issueInput}
                    maxLength={128}
                    disabled={busy}
                    dense
                  />
                  <TextInput
                    label="İsteyen formen (örn. BİROL)"
                    value={requester}
                    onChangeText={setRequester}
                    mode="outlined"
                    style={styles.issueInput}
                    maxLength={128}
                    disabled={busy}
                    dense
                  />
                  <TextInput
                    label="Kullanılan Bölge (örn. BODRUM)"
                    value={destinationZone}
                    onChangeText={setDestinationZone}
                    mode="outlined"
                    style={styles.issueInput}
                    maxLength={128}
                    autoCapitalize="characters"
                    disabled={busy}
                    dense
                  />
                  <Text style={styles.issueHint}>
                    Bu alanlar Z-Rapor ve şantiye/bölge raporlarında kullanılır. Opsiyoneldir.
                  </Text>
                </View>
              ) : null}
            </View>

            <Divider />

            <View style={styles.summary}>
              <View style={styles.summaryRow}>
                <Text variant="bodyMedium" style={styles.summaryLabel}>Yeni Toplam:</Text>
                <Text
                  variant="titleMedium"
                  style={[
                    styles.summaryValue,
                    mode === 'remove' ? styles.summaryValueRemove : styles.summaryValueAdd,
                  ]}
                >
                  {projectedTotal} {product && product.unit ? product.unit : ''}
                </Text>
              </View>
            </View>

            <View style={styles.footer}>
              <Button
                mode="text"
                onPress={onClose}
                disabled={busy}
                style={styles.cancelBtn}
              >
                Vazgeç
              </Button>
              <Button
                mode="contained"
                onPress={handleConfirm}
                disabled={!canSubmit}
                loading={busy}
                icon={mode === 'remove' ? 'minus-circle' : 'plus-circle'}
                style={[
                  styles.confirmBtn,
                  mode === 'remove' && styles.confirmBtnRemove,
                ]}
              >
                {mode === 'remove' ? 'Azalt' : 'Ekle'}{parsedAmount > 0 ? ' · ' + parsedAmount : ''}
              </Button>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </Portal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  modalContainer: {
    backgroundColor: 'white',
    marginHorizontal: 12,
    marginBottom: 12,
    marginTop: 60,
    borderRadius: 16,
    overflow: 'hidden',
    maxHeight: '90%',
  },
  scroll: {
    paddingBottom: 16,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#ddd',
    alignSelf: 'center',
    marginTop: 8,
    marginBottom: 4,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 8,
  },
  title: { fontWeight: '700' },
  productName: { color: '#666', marginTop: 2 },
  section: {
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  label: {
    color: '#666',
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    fontSize: 11,
  },
  currentStock: {
    fontWeight: '700',
    color: '#1a1a1a',
  },
  modeRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 8,
  },
  modeBtn: {
    flex: 1,
    borderRadius: 10,
  },
  modeBtnRemove: { backgroundColor: '#d32f2f' },
  modeBtnAdd:    { backgroundColor: '#2e7d32' },
  amountInput: {
    backgroundColor: 'white',
  },
  bumpRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  bumpChip: {
    backgroundColor: '#f0e6ff',
  },
  reasonRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  reasonChip: {
    backgroundColor: '#f5f5f5',
  },
  reasonChipSelected: {
    backgroundColor: PRIMARY,
  },
  reasonChipTextSelected: {
    color: 'white',
  },
  noteInput: {
    backgroundColor: 'white',
  },
  // Sprint 11 — collapsible issue tracking section
  issueToggle: {
    alignSelf: 'flex-start',
    backgroundColor: '#d5e9e3',
  },
  issueBlock: {
    marginTop: 8,
    backgroundColor: '#faf7ff',
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e6dffc',
  },
  issueInput: {
    backgroundColor: 'white',
    marginBottom: 8,
  },
  issueHint: {
    color: '#7e57c2',
    fontSize: 10,
    fontStyle: 'italic',
    marginTop: 2,
  },
  summary: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 4,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryLabel: { color: '#666' },
  summaryValue: { fontWeight: '700' },
  summaryValueRemove: { color: '#d32f2f' },
  summaryValueAdd:    { color: '#2e7d32' },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingTop: 8,
    gap: 8,
  },
  cancelBtn: {},
  confirmBtn: {
    borderRadius: 10,
  },
  confirmBtnRemove: {
    backgroundColor: '#d32f2f',
  },
});
