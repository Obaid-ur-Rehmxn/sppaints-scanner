import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BackHandler,
  Dimensions,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Clipboard from 'expo-clipboard';

const LETTER_TO_DIGIT = {
  G: '1',
  O: '2',
  L: '3',
  D: '4',
  S: '5',
  T: '6',
  A: '7',
  R: '8',
  M: '9',
  N: '0',
};

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');
// Slightly larger square frame — QR codes are square, and our labels carry
// QRs roughly the same width as the label itself.
const FRAME_SIZE = Math.min(Math.round(SCREEN_W * 0.8), 340);
const FRAME_LEFT = (SCREEN_W - FRAME_SIZE) / 2;
const FRAME_TOP = (SCREEN_H - FRAME_SIZE) / 2;

function lettersToDigits(letters) {
  const out = [];
  for (const ch of letters) {
    const d = LETTER_TO_DIGIT[ch];
    if (d === undefined) {
      return { ok: false, error: `Letter '${ch}' has no mapping in the conversion table.` };
    }
    out.push(d);
  }
  return { ok: true, digits: out.join('') };
}

// Expected QR format: "<prefix> CODE1   S/T: CODE2   RS = CODE3"
// where each CODE is 3-6 capital letters. All three codes get translated;
// everything else (markers, spacing, prefix words) is preserved verbatim.
const FULL_PATTERN =
  /(\b)([A-Z]{3,6})(\s+S\/T\s*:\s*)([A-Z]{3,6})(\s+RS\s*=\s*)([A-Z]{3,6})\b/;

function translate(raw) {
  if (!raw) return { translated: '', ok: false, error: 'Empty barcode' };

  const m = raw.match(FULL_PATTERN);
  if (!m) {
    return {
      translated: raw,
      ok: false,
      error: "QR format doesn't match. Expected: '... CODE1 S/T: CODE2 RS = CODE3' (each CODE is 3-6 capital letters).",
    };
  }

  const [, boundary, code1, sep1, code2, sep2, code3] = m;

  const r1 = lettersToDigits(code1);
  if (!r1.ok) return { translated: raw, ok: false, error: `Pre-S/T code '${code1}': ${r1.error}` };
  const r2 = lettersToDigits(code2);
  if (!r2.ok) return { translated: raw, ok: false, error: `S/T code '${code2}': ${r2.error}` };
  const r3 = lettersToDigits(code3);
  if (!r3.ok) return { translated: raw, ok: false, error: `RS code '${code3}': ${r3.error}` };

  const before = raw.slice(0, m.index);
  const after = raw.slice(m.index + m[0].length);
  const translated =
    before + boundary + r1.digits + sep1 + r2.digits + sep2 + r3.digits + after;

  return { translated, ok: true, error: null };
}

export default function App() {
  const [permission, requestPermission] = useCameraPermissions();
  const [result, setResult] = useState(null);
  const [copied, setCopied] = useState(false);
  const lockRef = useRef(false);

  const handleBarcode = useCallback((scan) => {
    if (lockRef.current) return;
    lockRef.current = true;
    const { translated, ok, error } = translate(scan.data);
    setResult({ raw: scan.data, type: scan.type, translated, ok, error });
    setCopied(false);
  }, []);

  const closePopup = useCallback(() => {
    setResult(null);
    setCopied(false);
    setTimeout(() => {
      lockRef.current = false;
    }, 500);
  }, []);

  useEffect(() => {
    if (!result) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      closePopup();
      return true;
    });
    return () => sub.remove();
  }, [result, closePopup]);

  const copyTranslated = useCallback(async () => {
    if (!result) return;
    await Clipboard.setStringAsync(result.translated);
    setCopied(true);
  }, [result]);

  if (!permission) {
    return (
      <View style={styles.center}>
        <Text style={styles.infoText}>Loading camera…</Text>
        <StatusBar style="light" />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.center}>
        <Text style={styles.infoText}>
          Camera permission is required to scan barcodes.
        </Text>
        <Pressable style={styles.primaryBtn} onPress={requestPermission}>
          <Text style={styles.primaryBtnText}>Grant permission</Text>
        </Pressable>
        <StatusBar style="light" />
      </View>
    );
  }

  const dimColor = 'rgba(0,0,0,0.65)';

  return (
    <View style={styles.container}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        onBarcodeScanned={result ? undefined : handleBarcode}
        barcodeScannerSettings={{
          barcodeTypes: [
            'qr',
            'ean13',
            'ean8',
            'upc_a',
            'upc_e',
            'code39',
            'code93',
            'code128',
            'itf14',
            'codabar',
            'pdf417',
            'datamatrix',
            'aztec',
          ],
        }}
      />

      {/* Dim mask — 4 rectangles around the scan frame creating a cutout */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <View
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: FRAME_TOP,
            backgroundColor: dimColor,
          }}
        />
        <View
          style={{
            position: 'absolute',
            top: FRAME_TOP + FRAME_SIZE,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: dimColor,
          }}
        />
        <View
          style={{
            position: 'absolute',
            top: FRAME_TOP,
            left: 0,
            width: FRAME_LEFT,
            height: FRAME_SIZE,
            backgroundColor: dimColor,
          }}
        />
        <View
          style={{
            position: 'absolute',
            top: FRAME_TOP,
            right: 0,
            width: FRAME_LEFT,
            height: FRAME_SIZE,
            backgroundColor: dimColor,
          }}
        />

        {/* Scan frame border */}
        <View
          style={{
            position: 'absolute',
            top: FRAME_TOP,
            left: FRAME_LEFT,
            width: FRAME_SIZE,
            height: FRAME_SIZE,
            borderWidth: 2,
            borderColor: '#ffffff66',
            borderRadius: 14,
          }}
        />

        {/* Corner brackets for scanner-style emphasis */}
        <CornerBrackets top={FRAME_TOP} left={FRAME_LEFT} size={FRAME_SIZE} />

        {/* Hint pinned below the frame so it doesn't shift centering */}
        <View
          style={{
            position: 'absolute',
            top: FRAME_TOP + FRAME_SIZE + 28,
            left: 0,
            right: 0,
            alignItems: 'center',
            paddingHorizontal: 20,
          }}
        >
          <Text style={styles.hint}>
            {result ? 'Tap Close to scan again' : 'Align QR inside the box'}
          </Text>
          {!result && (
            <Text style={styles.formatHint}>
              Format: {' '}…CODE{' '}S/T:{' '}CODE{' '}RS{' '}={' '}CODE
            </Text>
          )}
        </View>
      </View>

      <Modal
        visible={!!result}
        transparent
        animationType="fade"
        onRequestClose={closePopup}
      >
        <Pressable style={styles.backdrop} onPress={closePopup}>
          <Pressable style={styles.card} onPress={() => {}}>
            <Text style={styles.title}>Scan Result</Text>

            <Text style={styles.label}>Original</Text>
            <View style={styles.box}>
              <Text style={styles.code} selectable>
                {result?.raw}
              </Text>
            </View>

            {result?.ok ? (
              <>
                <Text style={styles.label}>Translated</Text>
                <View style={styles.box}>
                  <Text style={styles.code} selectable>
                    {result?.translated}
                  </Text>
                </View>

                <Pressable
                  style={[styles.primaryBtn, copied && styles.copiedBtn]}
                  onPress={copyTranslated}
                >
                  <Text style={styles.primaryBtnText}>
                    {copied ? 'Copied!' : 'Copy translated text'}
                  </Text>
                </Pressable>
              </>
            ) : (
              <View style={styles.errorBox}>
                <Text style={styles.errorTitle}>Translation error</Text>
                <Text style={styles.errorText}>{result?.error}</Text>
              </View>
            )}

            <Pressable style={styles.secondaryBtn} onPress={closePopup}>
              <Text style={styles.secondaryBtnText}>Close</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      <StatusBar style="light" />
    </View>
  );
}

function CornerBrackets({ top, left, size }) {
  const len = 28;
  const thick = 4;
  const color = '#ffffff';
  const right = left + size;
  const bottom = top + size;
  const radius = 4;

  const corner = (style) => (
    <View
      style={[
        { position: 'absolute', backgroundColor: color, borderRadius: radius },
        style,
      ]}
    />
  );

  return (
    <>
      {/* Top-left */}
      {corner({ top, left, width: len, height: thick })}
      {corner({ top, left, width: thick, height: len })}
      {/* Top-right */}
      {corner({ top, left: right - len, width: len, height: thick })}
      {corner({ top, left: right - thick, width: thick, height: len })}
      {/* Bottom-left */}
      {corner({ top: bottom - thick, left, width: len, height: thick })}
      {corner({ top: bottom - len, left, width: thick, height: len })}
      {/* Bottom-right */}
      {corner({ top: bottom - thick, left: right - len, width: len, height: thick })}
      {corner({ top: bottom - len, left: right - thick, width: thick, height: len })}
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  center: {
    flex: 1,
    backgroundColor: '#111',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  infoText: { color: '#fff', fontSize: 16, textAlign: 'center', marginBottom: 16 },

  hint: {
    color: '#fff',
    fontSize: 15,
    backgroundColor: '#00000088',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    overflow: 'hidden',
  },
  formatHint: {
    color: '#ffffffaa',
    fontSize: 12,
    marginTop: 10,
    textAlign: 'center',
    fontFamily: 'monospace',
  },

  backdrop: {
    flex: 1,
    backgroundColor: '#000000bb',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#1c1c1e',
    borderRadius: 16,
    padding: 20,
  },
  title: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 12,
    textAlign: 'center',
  },
  label: {
    color: '#9aa0a6',
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 1,
    marginTop: 8,
    marginBottom: 6,
    textTransform: 'uppercase',
  },
  box: {
    backgroundColor: '#2c2c2e',
    borderRadius: 8,
    padding: 12,
  },
  code: { color: '#fff', fontSize: 16, fontFamily: 'monospace' },

  errorBox: {
    backgroundColor: '#3a1d1d',
    borderRadius: 8,
    padding: 12,
    marginTop: 4,
  },
  errorTitle: { color: '#ff7a7a', fontWeight: '700', marginBottom: 4 },
  errorText: { color: '#ffd0d0', fontSize: 14 },

  primaryBtn: {
    backgroundColor: '#0a84ff',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 16,
  },
  copiedBtn: { backgroundColor: '#30a46c' },
  primaryBtnText: { color: '#fff', fontSize: 16, fontWeight: '600' },

  secondaryBtn: {
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  secondaryBtnText: { color: '#9aa0a6', fontSize: 16, fontWeight: '600' },
});
