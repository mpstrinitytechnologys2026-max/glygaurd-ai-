/**
 * GlyGuard Bluetooth Service
 * Universal Web Bluetooth support for ESP32 microcontrollers, CGMs, and smartwatches.
 */

import { WatchTelemetryPacket } from '../types';

export interface BluetoothDeviceInfo {
  id: string;
  name: string;
  connected: boolean;
}

// Common ESP32 UUIDs
const NORDIC_UART_SERVICE = '6e400001-b5a3-f393-e0a9-e50e24dcca9e';
const NORDIC_UART_TX = '6e400003-b5a3-f393-e0a9-e50e24dcca9e'; // Notify

const ESP32_SAMPLE_SERVICE = '4fafc201-1fb5-459e-8fcc-c5c9c331914b';
const ESP32_SAMPLE_CHAR = 'beb5483e-36e1-4688-b7f5-ea07361b26a8';

export class BluetoothService {
  private connectedDevice: any = null;
  private characteristic: any = null;
  private boundDisconnectHandler: (() => void) | null = null;
  private boundCharacteristicHandler: ((event: any) => void) | null = null;
  private textDecoder = new TextDecoder('utf-8');
  private disconnectListeners: Array<() => void> = [];
  private telemetryListeners: Array<(packet: WatchTelemetryPacket) => void> = [];

  isSupported(): boolean {
    return typeof navigator !== 'undefined' && !!(navigator as any).bluetooth;
  }

  isConnected(): boolean {
    return !!(this.connectedDevice && this.connectedDevice.gatt?.connected);
  }

  getConnectedDeviceName(): string | null {
    if (this.connectedDevice) {
      return this.connectedDevice.name || 'ESP32 Device';
    }
    return null;
  }

  async getPermittedDevices(): Promise<any[]> {
    if (this.isSupported() && typeof (navigator as any).bluetooth.getDevices === 'function') {
      try {
        return await (navigator as any).bluetooth.getDevices();
      } catch (e) {
        console.warn("Failed to get permitted devices:", e);
        return [];
      }
    }
    return [];
  }

  /**
   * Request any ESP32 or Bluetooth device without restrictive filters
   */
  async requestDevice(): Promise<any> {
    if (!this.isSupported()) {
      throw new Error("Web Bluetooth is not supported in this browser. Please use Chrome on Android or a WebBLE browser on iOS.");
    }

    try {
      // Use acceptAllDevices so ANY ESP32 or wearable is visible in the scanner
      const device = await (navigator as any).bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: [
          NORDIC_UART_SERVICE,
          ESP32_SAMPLE_SERVICE,
          'glucose',
          'heart_rate',
          'battery_service',
          'device_information',
          'generic_access',
          0x1808, // glucose
          0x180D, // heart rate
          0x180F, // battery
          0x180A, // device info
          0x1800  // generic access
        ]
      });
      return device;
    } catch (error: any) {
      if (!(error.name === 'NotFoundError' || (error.message && error.message.includes('cancelled')))) {
        console.error("Bluetooth Request Failed:", error);
      }
      throw error;
    }
  }

  /**
   * Connect to GATT server and attach telemetry stream
   */
  async connect(
    device: any, 
    onDataReceived: (val: number) => void,
    onDisconnected?: () => void
  ): Promise<void> {
    if (!device) throw new Error("No device provided");

    const server = await device.gatt?.connect();
    if (!server) throw new Error("Could not connect to GATT server");

    this.connectedDevice = device;

    // Clean up any previously bound disconnect listener on this device
    if (this.boundDisconnectHandler) {
      device.removeEventListener('gattserverdisconnected', this.boundDisconnectHandler);
    }

    // Register disconnect listener
    this.boundDisconnectHandler = () => {
      if (this.characteristic && this.boundCharacteristicHandler) {
        try {
          this.characteristic.removeEventListener('characteristicvaluechanged', this.boundCharacteristicHandler);
        } catch {
          // ignore if already detached
        }
      }
      this.connectedDevice = null;
      this.characteristic = null;
      this.boundCharacteristicHandler = null;
      if (onDisconnected) onDisconnected();
      this.disconnectListeners.forEach(listener => listener());
    };

    device.addEventListener('gattserverdisconnected', this.boundDisconnectHandler);

    // Attempt to discover characteristics for ESP32 and standard BLE profiles
    let foundChar: any = null;

    // 1. Try Nordic UART Service (standard for ESP32 Serial over BLE)
    try {
      const uartService = await server.getPrimaryService(NORDIC_UART_SERVICE);
      foundChar = await uartService.getCharacteristic(NORDIC_UART_TX);
    } catch {
      // Ignore and try next
    }

    // 2. Try Standard ESP32 sample service
    if (!foundChar) {
      try {
        const espService = await server.getPrimaryService(ESP32_SAMPLE_SERVICE);
        foundChar = await espService.getCharacteristic(ESP32_SAMPLE_CHAR);
      } catch {
        // Ignore and try next
      }
    }

    // 3. Try standard Glucose service
    if (!foundChar) {
      try {
        const glucoseService = await server.getPrimaryService('glucose');
        foundChar = await glucoseService.getCharacteristic('glucose_measurement');
      } catch {
        // Ignore and try next
      }
    }

    // 4. Try standard Heart Rate service
    if (!foundChar) {
      try {
        const hrService = await server.getPrimaryService('heart_rate');
        foundChar = await hrService.getCharacteristic('heart_rate_measurement');
      } catch {
        // Ignore and try next
      }
    }

    // 5. Fallback: inspect any accessible primary service for a notify-capable characteristic
    if (!foundChar && typeof server.getPrimaryServices === 'function') {
      try {
        const services = await server.getPrimaryServices();
        for (const service of services) {
          try {
            const characteristics = await service.getCharacteristics();
            const notifyChar = characteristics.find((c: any) => 
              c.properties?.notify || c.properties?.indicate
            );
            if (notifyChar) {
              foundChar = notifyChar;
              break;
            }
          } catch {
            continue;
          }
        }
      } catch {
        // Ignore fallback error
      }
    }

    if (foundChar) {
      try {
        if (this.characteristic && this.boundCharacteristicHandler) {
          this.characteristic.removeEventListener('characteristicvaluechanged', this.boundCharacteristicHandler);
        }
        this.boundCharacteristicHandler = (event: any) => {
          const value = event.target.value as DataView;
          this.parseAndDispatchReading(value, onDataReceived);
        };
        await foundChar.startNotifications();
        foundChar.addEventListener('characteristicvaluechanged', this.boundCharacteristicHandler);
        this.characteristic = foundChar;
      } catch (err) {
        console.warn("Could not start characteristic notifications:", err);
      }
    } else {
      console.info("Connected to device without streaming characteristic. Connection maintained for telemetry.");
    }
  }

  /**
   * Universal data decoder: handles plain text, JSON, and binary telemetry from ESP32 / BLE
   */
  private parseAndDispatchReading(value: DataView, callback: (val: number) => void) {
    if (!value || value.byteLength === 0) return;

    // 1. Try decoding as UTF-8 string (common for ESP32 Serial.println & smartwatch JSON packets)
    try {
      const text = this.textDecoder.decode(value).trim();
      if (text.length > 0) {
        // Check for JSON: e.g. {"glucose": 115, "heartRate": 76, "systolic": 120, "diastolic": 80, "spo2": 98, "steps": 450}
        if (text.startsWith('{') && text.endsWith('}')) {
          try {
            const parsed = JSON.parse(text);
            const num = parsed.glucose ?? parsed.reading ?? parsed.val ?? parsed.value;
            if (typeof num === 'number' && num >= 30 && num <= 500) {
              const rounded = Math.round(num);
              callback(rounded);
              this.emitTelemetry({
                glucose: rounded,
                heartRate: typeof parsed.heartRate === 'number' ? Math.round(parsed.heartRate) : (typeof parsed.hr === 'number' ? Math.round(parsed.hr) : (typeof parsed.pulse === 'number' ? Math.round(parsed.pulse) : undefined)),
                systolicBP: typeof parsed.systolic === 'number' ? Math.round(parsed.systolic) : (typeof parsed.sys === 'number' ? Math.round(parsed.sys) : undefined),
                diastolicBP: typeof parsed.diastolic === 'number' ? Math.round(parsed.diastolic) : (typeof parsed.dia === 'number' ? Math.round(parsed.dia) : undefined),
                spo2: typeof parsed.spo2 === 'number' ? Math.round(parsed.spo2) : undefined,
                steps: typeof parsed.steps === 'number' ? Math.round(parsed.steps) : undefined,
                source: 'ble-packet',
                timestamp: new Date()
              });
              return;
            }
          } catch {
            // Not valid JSON, continue to regex
          }
        }

        // Extract optional multi-vital fields from delimited text (e.g., "HR:74,BP:120/80,GLU:114,SPO2:98")
        const hrMatch = text.match(/(?:hr|heart|pulse)\s*[:=]\s*(\d{2,3})/i);
        const bpMatch = text.match(/(?:bp)\s*[:=]\s*(\d{2,3})\/(\d{2,3})/i);
        const spo2Match = text.match(/(?:spo2|o2)\s*[:=]\s*(\d{2,3})/i);
        const stepsMatch = text.match(/(?:steps|step)\s*[:=]\s*(\d+)/i);

        // Pass 1: Match explicitly labeled glucose keys first so HR/BP numbers are never misread as glucose
        const explicitGluMatch = text.match(/(?:glucose|glu|cgm|bg|val|reading|mg\/dl)\s*[:=]\s*(\d{2,3}(?:\.\d+)?)/i);
        let glucoseMatchValue = explicitGluMatch?.[1];

        // Pass 2: Fallback bare numeric extraction after stripping other labeled vital tokens
        if (!glucoseMatchValue) {
          const strippedText = text
            .replace(/(?:hr|heart|pulse)\s*[:=]\s*\d{2,3}/gi, '')
            .replace(/(?:bp)\s*[:=]\s*\d{2,3}\/\d{2,3}/gi, '')
            .replace(/(?:spo2|o2)\s*[:=]\s*\d{2,3}/gi, '')
            .replace(/(?:steps|step)\s*[:=]\s*\d+/gi, '');
          const bareMatch = strippedText.match(/\b(\d{2,3}(?:\.\d+)?)\b/);
          glucoseMatchValue = bareMatch?.[1];
        }

        if (glucoseMatchValue) {
          const num = parseFloat(glucoseMatchValue);
          if (!isNaN(num) && num >= 30 && num <= 500) {
            const rounded = Math.round(num);
            callback(rounded);
            this.emitTelemetry({
              glucose: rounded,
              heartRate: hrMatch ? parseInt(hrMatch[1], 10) : undefined,
              systolicBP: bpMatch ? parseInt(bpMatch[1], 10) : undefined,
              diastolicBP: bpMatch ? parseInt(bpMatch[2], 10) : undefined,
              spo2: spo2Match ? parseInt(spo2Match[1], 10) : undefined,
              steps: stepsMatch ? parseInt(stepsMatch[1], 10) : undefined,
              source: 'ble-packet',
              timestamp: new Date()
            });
            return;
          }
        }
      }
    } catch {
      // Not text, proceed to binary parsing
    }

    // 2. Binary parser for standard BLE packets
    try {
      if (value.byteLength >= 2) {
        // Standard Glucose measurement flag check
        const flags = value.getUint8(0);
        let reading = 0;

        if (value.byteLength >= 4) {
          // Could be uint16 glucose / SFLOAT
          reading = value.getUint16(value.byteLength - 2, true);
        } else {
          reading = value.getUint8(1);
        }

        if (reading >= 30 && reading <= 500) {
          callback(reading);
          this.emitTelemetry({
            glucose: reading,
            source: 'ble-packet',
            timestamp: new Date()
          });
          return;
        }

        // Heart rate fallback
        const hr = (flags & 0x01) ? value.getUint16(1, true) : value.getUint8(1);
        if (hr > 0) {
          // Normalize to typical glucose range for simulation if necessary
          const scaled = hr >= 40 && hr <= 200 ? hr : 110;
          callback(scaled);
          this.emitTelemetry({
            glucose: scaled,
            heartRate: hr,
            source: 'ble-packet',
            timestamp: new Date()
          });
          return;
        }
      } else if (value.byteLength === 1) {
        const val = value.getUint8(0);
        if (val >= 30 && val <= 500) {
          callback(val);
          this.emitTelemetry({
            glucose: val,
            source: 'ble-packet',
            timestamp: new Date()
          });
          return;
        }
      }
    } catch (e) {
      console.warn("Error parsing binary BLE value:", e);
    }
  }

  emitTelemetry(packet: WatchTelemetryPacket) {
    this.telemetryListeners.forEach(listener => listener(packet));
  }

  onTelemetry(callback: (packet: WatchTelemetryPacket) => void) {
    this.telemetryListeners.push(callback);
    return () => {
      this.telemetryListeners = this.telemetryListeners.filter(l => l !== callback);
    };
  }

  onDisconnect(callback: () => void) {
    this.disconnectListeners.push(callback);
    return () => {
      this.disconnectListeners = this.disconnectListeners.filter(l => l !== callback);
    };
  }

  disconnect() {
    if (this.connectedDevice && this.connectedDevice.gatt?.connected) {
      try {
        this.connectedDevice.gatt.disconnect();
      } catch (err) {
        console.warn("GATT disconnect error:", err);
      }
    }
    this.connectedDevice = null;
    this.characteristic = null;
  }
}

export const bleService = new BluetoothService();
