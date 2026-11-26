import React, { useState, useEffect } from 'react';
import { bleService } from '../services/bluetoothService';
import { useAccessibility } from '../src/contexts/AccessibilityContext';
import { WatchTelemetryPacket } from '../types';

interface BluetoothManagerProps {
  onReadingReceived: (value: number) => void;
  onDeviceStatusChange: (connected: boolean, name?: string) => void;
  isDeviceConnected?: boolean;
  connectedDeviceName?: string | null;
  isSimulatingMode?: boolean;
  isSimulationAllowed?: boolean;
  autoLogEnabled?: boolean;
  latestTelemetry?: WatchTelemetryPacket | null;
  logCount?: number;
  onToggleAutoLog?: () => void;
  onStartSimulation?: () => void;
  onStopSimulation?: () => void;
}

export const BluetoothManager: React.FC<BluetoothManagerProps> = ({
  onReadingReceived,
  onDeviceStatusChange,
  isDeviceConnected,
  connectedDeviceName,
  isSimulatingMode,
  isSimulationAllowed = false,
  autoLogEnabled = true,
  latestTelemetry,
  logCount = 0,
  onToggleAutoLog,
  onStartSimulation,
  onStopSimulation,
}) => {
  const { t, announce, language } = useAccessibility();
  const [isScanning, setIsScanning] = useState(false);
  const [localIsSimulating, setLocalIsSimulating] = useState(false);
  const [localConnectedDevice, setLocalConnectedDevice] = useState<string | null>(() => {
    return bleService.isConnected() ? bleService.getConnectedDeviceName() : null;
  });
  const [localLastReading, setLocalLastReading] = useState<number | null>(null);
  const [localLastReadingTime, setLocalLastReadingTime] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSupported] = useState(bleService.isSupported());
  const [lastDeviceName, setLastDeviceName] = useState<string | null>(() => {
    try { return localStorage.getItem('lastConnectedDeviceName'); } catch { return null; }
  });
  const [lastDeviceId, setLastDeviceId] = useState<string | null>(() => {
    try { return localStorage.getItem('lastConnectedDeviceId'); } catch { return null; }
  });

  const isRootManaged = isDeviceConnected !== undefined;
  const connectedDevice = isRootManaged
    ? (isDeviceConnected ? (connectedDeviceName || bleService.getConnectedDeviceName() || 'Smartwatch') : null)
    : localConnectedDevice;
  const isSimulating = isRootManaged ? !!isSimulatingMode : localIsSimulating;

  const displayReading = latestTelemetry?.glucose ?? localLastReading;
  const displayTime = latestTelemetry?.timestamp
    ? new Date(latestTelemetry.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    : localLastReadingTime;

  const manualDisconnectRef = React.useRef(false);

  // Listen for unexpected device disconnection
  useEffect(() => {
    const unsubscribe = bleService.onDisconnect(() => {
      setLocalConnectedDevice(null);
      setLocalLastReading(null);
      onDeviceStatusChange(false);
      if (!manualDisconnectRef.current) {
        announce(t('device_disconnected'));
      }
      manualDisconnectRef.current = false;
    });
    return unsubscribe;
  }, [announce, onDeviceStatusChange, t]);

  const handleConnect = async (usePrevious = false) => {
    if (!isSimulationAllowed) {
      setError('Production Bluetooth glucose integration is disabled until the device protocol is validated.');
      return;
    }
    setIsScanning(true);
    setError(null);
    announce(t('searching_devices'));

    try {
      let device: any = null;
      
      // Attempt previous permitted device first if requested
      if (usePrevious && lastDeviceId) {
        const permitted = await bleService.getPermittedDevices();
        device = permitted.find(d => d.id === lastDeviceId);
      }

      // Open native system Bluetooth prompt (ESP32, smartwatches, CGMs)
      if (!device) {
        device = await bleService.requestDevice();
      }

      const deviceName = device.name || "ESP32 Device";
      setLocalConnectedDevice(deviceName);

      try {
        if (device.id) {
          localStorage.setItem('lastConnectedDeviceId', device.id);
          setLastDeviceId(device.id);
        }
        if (device.name) {
          localStorage.setItem('lastConnectedDeviceName', device.name);
          setLastDeviceName(device.name);
        }
      } catch {
        // ignore localStorage error in sandbox
      }
      
      // Connect to GATT server and attach live stream
      await bleService.connect(
        device, 
        (val) => {
          setLocalLastReading(val);
          setLocalLastReadingTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
          if (!isRootManaged) {
            onReadingReceived(val);
          }
        },
        () => {
          setLocalConnectedDevice(null);
          onDeviceStatusChange(false);
        }
      );

      // Physical haptic vibration
      if (typeof navigator !== 'undefined' && "vibrate" in navigator) {
        navigator.vibrate([100, 50, 100]);
      }

      onDeviceStatusChange(true, deviceName);
      const connectedMsg = language === 'ta' 
        ? `சாதனம் இணைக்கப்பட்டது: ${deviceName}` 
        : `${t('device_connected') || 'Device Connected'}: ${deviceName}`;
      announce(connectedMsg);
      setIsScanning(false);
    } catch (err: any) {
      if (err.name === 'NotFoundError' || (err.message && err.message.includes('cancelled'))) {
        setError(null);
      } else {
        console.error(err);
        setError(err.message || "Failed to access phone Bluetooth. Ensure Bluetooth is enabled on your phone.");
      }
      setIsScanning(false);
      onDeviceStatusChange(false);
    }
  };

  const startSimulation = () => {
    if (!isSimulationAllowed) return;
    setIsScanning(true);
    setTimeout(() => {
      setIsScanning(false);
      if (onStartSimulation) {
        onStartSimulation();
        return;
      }

      setLocalIsSimulating(true);
      const demoName = "ESP32-CGM (Demo)";
      setLocalConnectedDevice(demoName);
      onDeviceStatusChange(true, demoName);
      
      const welcomeMsg = language === 'ta' ? "ESP32 டெமோ இணைக்கப்பட்டது" : "ESP32 Demo Connected";
      announce(welcomeMsg);
      
      const initialVal = 112 + Math.floor(Math.random() * 10);
      setLocalLastReading(initialVal);
      setLocalLastReadingTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
      onReadingReceived(initialVal);

      const interval = setInterval(() => {
        const val = 108 + Math.floor(Math.random() * 22);
        setLocalLastReading(val);
        setLocalLastReadingTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
        onReadingReceived(val);
      }, 5000);

      (window as any).btSimInterval = interval;
    }, 1000);
  };

  const handleDisconnect = () => {
    manualDisconnectRef.current = true;
    if (isSimulating) {
      if (onStopSimulation) {
        onStopSimulation();
      } else if ((window as any).btSimInterval) {
        clearInterval((window as any).btSimInterval);
      }
      setLocalIsSimulating(false);
    } else {
      bleService.disconnect();
    }
    setLocalConnectedDevice(null);
    setLocalLastReading(null);
    onDeviceStatusChange(false);
    announce(t('device_disconnected'));
  };

  const connectedLabel = language === 'ta' ? 'இணைக்கப்பட்டது (Connected)' : 'Connected';
  const notConnectedLabel = language === 'ta' ? 'இணைக்கப்படவில்லை (Not Connected)' : 'Not Connected';

  return (
    <div className="glass-card p-6 relative">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h3 className="font-bold text-slate-800 flex items-center gap-2">
            <i className={`fas fa-bluetooth ${connectedDevice ? 'text-primary' : 'text-slate-400'}`}></i>
            <span>{t('bluetooth_sync')}</span>
          </h3>
          <p className="text-sm font-semibold mt-0.5 flex items-center gap-1.5">
            {connectedDevice ? (
              <span className="text-emerald-600 flex items-center gap-1.5 font-bold">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                <span>{connectedLabel}</span>
              </span>
            ) : (
              <span className="text-slate-500 font-medium">{notConnectedLabel}</span>
            )}
          </p>
        </div>
        {!isSupported && !connectedDevice && (
          <span className="bg-amber-50 text-amber-700 text-xs font-semibold px-2.5 py-1 rounded-full border border-amber-200">
            WebBLE Browser Required
          </span>
        )}
      </div>

      {isScanning ? (
        <div className="flex flex-col items-center justify-center py-8">
          <div className="relative w-28 h-28 mb-5">
            <div className="absolute inset-0 bg-primary/20 rounded-full animate-ping"></div>
            <div className="absolute inset-3 bg-primary/30 rounded-full animate-pulse"></div>
            <div className="absolute inset-6 bg-primary/40 rounded-full"></div>
            <div className="absolute inset-0 flex items-center justify-center">
              <i className="fas fa-satellite-dish text-3xl text-primary animate-bounce"></i>
            </div>
            <div className="absolute inset-0 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
          </div>
          <p className="text-sm font-bold text-primary animate-pulse tracking-wide uppercase">
            {t('scanning')} ESP32 & Bluetooth Devices...
          </p>
          <p className="text-xs text-slate-500 mt-1">Select your device in the Bluetooth prompt</p>
        </div>
      ) : connectedDevice ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-200">
            <div className="flex items-center space-x-3">
              <div className="w-12 h-12 rounded-xl bg-primary text-white flex items-center justify-center shadow-md shadow-primary/20 shrink-0">
                <i className="fas fa-microchip text-xl"></i>
              </div>
              <div>
                <p className="text-base font-bold text-slate-800 leading-tight">{connectedDevice}</p>
                <div className="flex items-center space-x-2 mt-1">
                  <span className="inline-flex items-center text-xs font-bold text-emerald-600">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mr-1 animate-pulse"></span>
                    {connectedLabel}
                  </span>
                  <span className="text-slate-300">·</span>
                  <span className="text-xs text-slate-500 font-medium">ESP32 UART / BLE</span>
                </div>
              </div>
            </div>
            <button 
              type="button"
              onClick={handleDisconnect}
              className="text-xs font-bold text-danger bg-danger/10 hover:bg-danger/20 px-3.5 py-2 rounded-xl border border-danger/20 transition-colors cursor-pointer"
            >
              {t('disconnect')}
            </button>
          </div>

          {/* Continuous Auto-Logging Toggle */}
          {onToggleAutoLog && (
            <div className="flex items-center justify-between p-4 bg-emerald-50/70 rounded-2xl border border-emerald-200/80">
              <div className="flex items-center gap-3">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${autoLogEnabled ? 'bg-emerald-600 text-white' : 'bg-amber-100 text-amber-700'}`}>
                  <i className={`fas ${autoLogEnabled ? 'fa-heart-pulse animate-pulse' : 'fa-pause'} text-sm`}></i>
                </div>
                <div>
                  <p className="text-xs font-extrabold text-slate-800">
                    {language === 'ta'
                      ? (autoLogEnabled ? 'ஆட்டோ ரியல்-டைம் லாக் இயங்குகிறது' : 'ஆட்டோ லாக் இடைநிறுத்தப்பட்டது')
                      : (autoLogEnabled ? 'Auto Real-Time Watch Logging Active' : 'Auto Watch Logging Paused')}
                  </p>
                  <p className="text-[11px] text-slate-500 font-medium">
                    {language === 'ta'
                      ? `அனைத்து டேப்களிலும் தொடரும் • ${logCount} பதிவுகள் சேமிக்கப்பட்டது`
                      : `Continuous across all tabs · ${logCount} packets auto-logged`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onToggleAutoLog}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer active:scale-95 shrink-0 ${
                  autoLogEnabled
                    ? 'bg-amber-100 hover:bg-amber-200 text-amber-800 border border-amber-300'
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
                }`}
              >
                <i className={`fas ${autoLogEnabled ? 'fa-pause' : 'fa-play'} mr-1.5`}></i>
                {language === 'ta'
                  ? (autoLogEnabled ? 'நிறுத்து' : 'தொடர்')
                  : (autoLogEnabled ? 'Pause' : 'Resume')}
              </button>
            </div>
          )}

          {/* Live Streaming Telemetry Box */}
          <div className="bg-slate-900 text-white p-4 rounded-xl border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                  <i className="fas fa-wave-square text-sm"></i>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400 font-medium uppercase tracking-wider">Live Sensor Stream</p>
                  <p className="text-sm font-bold text-white">
                    {displayReading !== null ? `${displayReading} mg/dL` : 'Listening for telemetry...'}
                  </p>
                </div>
              </div>
              {displayTime && (
                <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                  {displayTime}
                </span>
              )}
            </div>

            {latestTelemetry && (
              <div className="grid grid-cols-4 gap-2 pt-2 border-t border-slate-800 text-center">
                <div className="bg-slate-800/60 rounded-lg py-1.5 px-1">
                  <p className="text-[9px] text-slate-400 uppercase font-bold">Pulse</p>
                  <p className="text-xs font-black text-rose-400">{latestTelemetry.heartRate ?? '--'} <span className="text-[9px] font-normal text-slate-400">bpm</span></p>
                </div>
                <div className="bg-slate-800/60 rounded-lg py-1.5 px-1">
                  <p className="text-[9px] text-slate-400 uppercase font-bold">BP</p>
                  <p className="text-xs font-black text-sky-400">
                    {latestTelemetry.systolicBP && latestTelemetry.diastolicBP
                      ? `${latestTelemetry.systolicBP}/${latestTelemetry.diastolicBP}`
                      : '--/--'}
                  </p>
                </div>
                <div className="bg-slate-800/60 rounded-lg py-1.5 px-1">
                  <p className="text-[9px] text-slate-400 uppercase font-bold">SpO2</p>
                  <p className="text-xs font-black text-emerald-400">{latestTelemetry.spo2 ?? '--'}%</p>
                </div>
                <div className="bg-slate-800/60 rounded-lg py-1.5 px-1">
                  <p className="text-[9px] text-slate-400 uppercase font-bold">Steps</p>
                  <p className="text-xs font-black text-amber-400">{latestTelemetry.steps ?? '--'}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="text-center py-2">
          <div className="mb-5 px-2">
            <p className="text-sm font-medium text-slate-600 leading-relaxed">
              {language === 'ta' 
                ? 'உங்கள் போனின் ப்ளூடூத்தை ஆன் செய்து, உங்கள் ESP32 அல்லது வாட்சை எளிதாக இணைக்கவும்.'
                : "Turn on your phone's Bluetooth to connect directly to any ESP32 microcontroller, Smartwatch, or CGM."}
            </p>
            {!isSupported && (
              <p className="text-xs text-amber-700 font-semibold bg-amber-50 p-2.5 rounded-xl border border-amber-200 mt-2">
                Note: Web Bluetooth works best in Google Chrome on Android or WebBLE on iOS.
              </p>
            )}
          </div>
          
          <div className="flex flex-col space-y-2.5">
            {isSupported && lastDeviceId && lastDeviceName && (
              <button 
                type="button"
                onClick={() => handleConnect(true)}
                className="w-full py-3.5 px-4 rounded-xl font-bold text-sm bg-emerald-600 hover:bg-emerald-700 text-white shadow-md flex items-center justify-center space-x-2 transition-all active:scale-95 cursor-pointer"
              >
                <i className="fas fa-rotate"></i>
                <span>Reconnect to {lastDeviceName}</span>
              </button>
            )}

            <button 
              type="button"
              onClick={() => handleConnect(false)}
              disabled={!isSupported}
              className={`w-full py-3.5 px-4 rounded-xl font-bold text-sm shadow-md flex items-center justify-center space-x-2 transition-all active:scale-95 cursor-pointer ${
                isSupported 
                  ? 'bg-primary hover:bg-primary/90 text-white' 
                  : 'bg-slate-200 text-slate-500 cursor-not-allowed shadow-none'
              }`}
            >
              <i className="fas fa-mobile-screen-button"></i>
              <span>
                {language === 'ta'
                  ? (lastDeviceId ? 'புதிய சாதனத்தை இணைக்கவும்' : 'சாதனத்தை இணைக்கவும்')
                  : (lastDeviceId ? 'Connect New Device' : 'Connect Device')}
              </span>
            </button>

            {/* Demo/Lab simulator only; never expose simulated readings in Production. */}
            {isSimulationAllowed && <button 
              type="button"
              onClick={startSimulation}
              className="w-full py-2.5 px-4 rounded-xl font-semibold text-xs text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 border border-slate-200 transition-all active:scale-95 cursor-pointer"
            >
              <i className="fas fa-flask mr-1.5 text-primary"></i> 
              {language === 'ta' ? 'டெமோ முறையில் சோதிக்க (Simulator)' : 'Test with ESP32 Simulator'}
            </button>}
          </div>

          {error && (
            <div className="mt-4 p-3 bg-danger/10 border border-danger/20 rounded-xl text-left">
              <p className="text-xs text-danger font-semibold flex items-start gap-2">
                <i className="fas fa-circle-exclamation text-danger mt-0.5 shrink-0"></i>
                <span>{error}</span>
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default BluetoothManager;
