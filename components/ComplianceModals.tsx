import React, { useState } from 'react';

interface PrivacyModalProps {
  open: boolean;
  onClose: () => void;
}

export const PrivacyPolicyModal: React.FC<PrivacyModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[150] flex items-end sm:items-center justify-center bg-slate-950/75 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-modal-title"
    >
      <div className="w-full sm:max-w-lg max-h-[88vh] bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden text-slate-800">
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <i className="fas fa-shield-halved text-sky-400"></i>
            <h2 id="privacy-modal-title" className="text-base font-bold">
              Privacy Policy & Data Safety
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
            aria-label="Close Privacy Policy"
          >
            <i className="fas fa-xmark text-sm"></i>
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-4 text-xs leading-relaxed text-slate-600">
          <div className="bg-sky-50 border border-sky-100 rounded-2xl p-3.5 text-sky-900">
            <p className="font-bold text-xs">Application ID: com.glyguard.ai</p>
            <p className="mt-1">
              GlyGuard AI is designed with local-first privacy. Your glucose, blood pressure, insulin, meal, and smartwatch activity records are stored locally on your device.
            </p>
          </div>

          <section className="space-y-1">
            <h3 className="font-bold text-slate-900 text-sm">1. Health & Telemetry Data</h3>
            <p>
              Glucose readings, blood pressure logs, medication schedules, meal entries, and wound assessment notes are saved locally on your device so you retain full ownership and offline access. When you request AI insights or meal plans, anonymized summaries are transmitted over HTTPS to generate personalized guidance and are never sold or shared for advertising.
            </p>
          </section>

          <section className="space-y-1">
            <h3 className="font-bold text-slate-900 text-sm">2. Device Permissions Explained</h3>
            <ul className="list-disc pl-4 space-y-1">
              <li><strong>Bluetooth (SCAN / CONNECT)</strong>: Pairs with compatible smartwatches and BLE glucose monitors for real-time telemetry logging.</li>
              <li><strong>Location (Fine / Coarse)</strong>: Used only when locating nearby emergency hospitals or attaching a map link to an SOS alert you trigger.</li>
              <li><strong>Camera</strong>: Used on-demand inside Wound Monitor to capture wound progress photos.</li>
              <li><strong>Microphone</strong>: Used only when you activate the Voice Assistant for hands-free logging.</li>
              <li><strong>Notifications & Vibration</strong>: Delivers urgent hypoglycemia/hypertensive alerts.</li>
            </ul>
          </section>

          <section className="space-y-1">
            <h3 className="font-bold text-slate-900 text-sm">3. Data Deletion & User Control</h3>
            <p>
              You may permanently delete your account and erase all stored health logs directly inside the app under <strong>Profile / Settings &rarr; Delete Account &amp; Data</strong>.
            </p>
          </section>

          <section className="space-y-1">
            <h3 className="font-bold text-slate-900 text-sm">4. Contact & Support</h3>
            <p>
              For privacy inquiries or support regarding GlyGuard AI, contact: <span className="font-semibold text-slate-800">danielmps72@gmail.com</span>.
            </p>
          </section>
        </div>

        <div className="p-4 border-t border-slate-100 bg-slate-50 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

interface MedicalDisclaimerModalProps {
  open: boolean;
  onAccept: () => void;
  requireAcceptance?: boolean;
}

export const MedicalDisclaimerModal: React.FC<MedicalDisclaimerModalProps> = ({
  open,
  onAccept,
  requireAcceptance = false,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[155] flex items-end sm:items-center justify-center bg-slate-950/80 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="medical-disclaimer-title"
    >
      <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 overflow-hidden text-slate-800">
        <div className="px-6 py-4 bg-rose-600 text-white flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
            <i className="fas fa-notes-medical"></i>
          </div>
          <div>
            <h2 id="medical-disclaimer-title" className="text-base font-bold leading-tight">
              Medical & Clinical Disclaimer
            </h2>
            <p className="text-[11px] text-rose-100">Required Health App Notice</p>
          </div>
        </div>

        <div className="p-6 space-y-3 text-xs leading-relaxed text-slate-600">
          <p className="font-semibold text-slate-800">
            GlyGuard AI is a personal diabetes tracking and educational support companion—not a medical device.
          </p>
          <p>
            Trend predictions, AI dietary suggestions, and smartwatch telemetry estimates are for informational self-management only and must not replace professional medical advice, clinical diagnosis, or prescribed treatment plans.
          </p>
          <div className="bg-rose-50 border border-rose-200 rounded-2xl p-3 text-rose-900">
            <strong>Emergency Warning:</strong> Never delay seeking emergency medical care or alter your insulin dosage without consulting a licensed physician. In a medical emergency, contact local emergency services immediately.
          </div>
        </div>

        <div className="p-4 border-t border-slate-100 bg-slate-50">
          <button
            type="button"
            onClick={onAccept}
            className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs cursor-pointer"
          >
            {requireAcceptance ? 'I Understand & Agree' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
};

interface DeleteAccountModalProps {
  open: boolean;
  onCancel: () => void;
  onConfirmDelete: () => void;
}

export const DeleteAccountModal: React.FC<DeleteAccountModalProps> = ({
  open,
  onCancel,
  onConfirmDelete,
}) => {
  const [confirmText, setConfirmText] = useState('');

  if (!open) return null;

  const canDelete = confirmText.trim().toUpperCase() === 'DELETE';

  return (
    <div
      className="fixed inset-0 z-[160] flex items-center justify-center bg-slate-950/80 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-account-title"
    >
      <div className="w-full max-w-sm bg-white rounded-3xl shadow-2xl border border-rose-200 overflow-hidden text-slate-800">
        <div className="px-6 py-4 bg-rose-600 text-white flex items-center gap-2.5">
          <i className="fas fa-triangle-exclamation"></i>
          <h2 id="delete-account-title" className="text-base font-bold">
            Delete Account &amp; Health Data
          </h2>
        </div>

        <div className="p-6 space-y-4 text-xs text-slate-600">
          <p className="leading-relaxed">
            This will permanently erase all saved glucose readings, blood pressure logs, insulin records, meals, wound history, chats, and profile details stored on this device. This action cannot be undone.
          </p>
          <div>
            <label className="block font-bold text-slate-700 mb-1.5">
              Type <span className="text-rose-600">DELETE</span> to confirm:
            </label>
            <input
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="DELETE"
              className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm font-bold text-slate-900 focus:outline-none focus:border-rose-500"
            />
          </div>
          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                setConfirmText('');
                onCancel();
              }}
              className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!canDelete}
              onClick={() => {
                setConfirmText('');
                onConfirmDelete();
              }}
              className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white font-bold text-xs cursor-pointer"
            >
              Erase &amp; Delete
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
