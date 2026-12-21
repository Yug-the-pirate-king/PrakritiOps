// Offline Bluetooth Low Energy (Web Bluetooth GATT) & OS Bluetooth/Nearby Share relay

const PRAKRITI_BLE_SERVICE_UUID = '0000ffe0-0000-1000-8000-00805f9b34fb';
const NORDIC_UART_SERVICE_UUID = '6e400001-b5a3-f393-e0a9-e50e24dcca9e';

export function isWebBluetoothSupported() {
  return (
    typeof navigator !== 'undefined' &&
    'bluetooth' in navigator &&
    typeof window !== 'undefined' &&
    window.isSecureContext
  );
}

export function isNativeShareSupported() {
  return typeof navigator !== 'undefined' && typeof navigator.share === 'function';
}

export function buildRelayPacket({ type = 'SOS', ward = 'Mumbai', note = '', region = 'MUMBAI' }) {
  const cleanNote = String(note || '').trim().slice(0, 140) || 'Need urgent assistance';
  const cleanWard = String(ward || region || 'Mumbai').trim().slice(0, 60);
  return {
    app: 'PrakritiOps',
    t: String(type).toUpperCase().slice(0, 20),
    r: String(region).toUpperCase().slice(0, 20),
    w: cleanWard,
    m: cleanNote,
    ts: Math.floor(Date.now() / 1000),
  };
}

export function formatRelayText(packet) {
  return [
    `[PrakritiOps Offline ${packet.t}]`,
    `Area: ${packet.w}`,
    `Message: ${packet.m}`,
    'Sent offline via device relay. Emergency helpline: 112.',
  ].join('\n');
}

export async function sendViaBluetoothGatt(packet) {
  if (!isWebBluetoothSupported()) {
    return {
      ok: false,
      reason: 'unsupported',
      message: 'Web Bluetooth requires Chrome/Edge over HTTPS or localhost. Use OS Bluetooth / Quick Share instead.',
    };
  }

  const encoder = new TextEncoder();
  const payloadBytes = encoder.encode(JSON.stringify(packet).slice(0, 180));

  let device;
  try {
    device = await navigator.bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: [PRAKRITI_BLE_SERVICE_UUID, NORDIC_UART_SERVICE_UUID, 'generic_access'],
    });
  } catch (err) {
    if (err?.name === 'NotFoundError' || err?.name === 'AbortError') {
      return {
        ok: false,
        reason: 'cancelled',
        message: 'Bluetooth scan cancelled or no device selected.',
      };
    }
    return {
      ok: false,
      reason: 'error',
      message: err?.message || 'Could not start Bluetooth scan.',
    };
  }

  try {
    const server = await device.gatt.connect();
    const services = await server.getPrimaryServices();
    let writableChar = null;

    for (const service of services) {
      const chars = await service.getCharacteristics();
      const match = chars.find((c) => c.properties.write || c.properties.writeWithoutResponse);
      if (match) {
        writableChar = match;
        break;
      }
    }

    if (!writableChar) {
      device.gatt.disconnect();
      return {
        ok: false,
        reason: 'no_writable_service',
        message: `Connected to "${device.name || 'Bluetooth device'}", but it has no writable BLE relay service. Use OS Bluetooth / Quick Share below.`,
      };
    }

    if (writableChar.properties.writeWithoutResponse && writableChar.writeValueWithoutResponse) {
      await writableChar.writeValueWithoutResponse(payloadBytes);
    } else {
      await writableChar.writeValue(payloadBytes);
    }
    device.gatt.disconnect();

    return {
      ok: true,
      deviceName: device.name || 'Nearby BLE Relay',
      message: `Sent offline ${packet.t} packet via Bluetooth to "${device.name || 'Nearby BLE Relay'}".`,
    };
  } catch (err) {
    try {
      device?.gatt?.disconnect();
    } catch {
      /* ignore */
    }
    return {
      ok: false,
      reason: 'gatt_error',
      message: err?.message || 'Bluetooth GATT transfer failed. Try OS Bluetooth / Quick Share below.',
    };
  }
}

export function copyRelayText(text) {
  if (typeof document !== 'undefined') {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const copied = document.execCommand('copy');
      document.body.removeChild(ta);
      if (copied) return true;
    } catch {
      /* fallback below */
    }
  }
  return false;
}

export async function shareOfflineViaDevice(packet) {
  const text = formatRelayText(packet);
  if (isNativeShareSupported()) {
    try {
      await navigator.share({
        title: `PrakritiOps Offline ${packet.t}`,
        text,
      });
      return {
        ok: true,
        method: 'share',
        text,
        message: 'Opened device Share sheet (Bluetooth / Quick Share).',
      };
    } catch (err) {
      if (err?.name === 'AbortError') {
        return { ok: false, reason: 'cancelled', text, message: 'Share cancelled.' };
      }
    }
  }

  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return {
        ok: true,
        method: 'clipboard',
        text,
        message: 'Offline SOS message copied to clipboard — paste in Bluetooth / SMS / local share.',
      };
    }
  } catch {
    /* fallback to execCommand */
  }

  if (copyRelayText(text)) {
    return {
      ok: true,
      method: 'clipboard',
      text,
      message: 'Offline SOS message copied to clipboard — paste in Bluetooth / SMS / local share.',
    };
  }

  return {
    ok: false,
    reason: 'manual_copy',
    text,
    message: 'Automatic share is blocked by this browser — copy the offline SOS message below.',
  };
}
