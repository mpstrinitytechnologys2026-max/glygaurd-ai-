import React, { useState, useRef, useMemo } from 'react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Wound, WoundObservation, SymptomSeverity, DischargeType, WoundStatus, User } from '../types';
import { useAccessibility } from '../src/contexts/AccessibilityContext';

// Compressed initial sample photos (Medical illustrations for baseline & follow-up)
const SAMPLE_PHOTO_DAY1 = 'data:image/svg+xml;utf8,' + encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="400" height="300">
  <rect width="100%" height="100%" fill="#f8fafc"/>
  <rect x="20" y="20" width="360" height="260" rx="16" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="2"/>
  <!-- Foot silhouette outline -->
  <path d="M 120 70 C 140 50, 200 45, 230 65 C 260 85, 275 140, 270 190 C 265 240, 230 260, 180 260 C 140 260, 125 220, 125 180 Z" fill="#fed7aa" stroke="#fb923c" stroke-width="3"/>
  <!-- Plantar wound area: Day 1 (Erythematous inflamed ulcer) -->
  <ellipse cx="195" cy="140" rx="42" ry="34" fill="#fecdd3" opacity="0.8"/>
  <ellipse cx="195" cy="140" rx="30" ry="24" fill="#fda4af" opacity="0.9"/>
  <ellipse cx="195" cy="140" rx="18" ry="14" fill="#b91c1c"/>
  <circle cx="190" cy="138" r="8" fill="#7f1d1d"/>
  <circle cx="202" cy="143" r="5" fill="#991b1b"/>
  <!-- Measurement reference grid -->
  <line x1="160" y1="185" x2="230" y2="185" stroke="#475569" stroke-width="1.5" stroke-dasharray="3,3"/>
  <text x="195" y="200" font-family="sans-serif" font-size="11" font-weight="bold" fill="#334155" text-anchor="middle">~2.2 cm (Day 1)</text>
  <rect x="35" y="35" width="120" height="24" rx="6" fill="#991b1b"/>
  <text x="95" y="51" font-family="sans-serif" font-size="11" font-weight="bold" fill="#ffffff" text-anchor="middle">BASELINE - DAY 1</text>
</svg>
`);

const SAMPLE_PHOTO_DAY10 = 'data:image/svg+xml;utf8,' + encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="400" height="300">
  <rect width="100%" height="100%" fill="#f8fafc"/>
  <rect x="20" y="20" width="360" height="260" rx="16" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="2"/>
  <!-- Foot silhouette outline -->
  <path d="M 120 70 C 140 50, 200 45, 230 65 C 260 85, 275 140, 270 190 C 265 240, 230 260, 180 260 C 140 260, 125 220, 125 180 Z" fill="#fed7aa" stroke="#fb923c" stroke-width="3"/>
  <!-- Plantar wound area: Day 10 (Granulating, contracted ulcer) -->
  <ellipse cx="195" cy="140" rx="26" ry="20" fill="#fecdd3" opacity="0.6"/>
  <ellipse cx="195" cy="140" rx="18" ry="14" fill="#fb7185" opacity="0.8"/>
  <ellipse cx="195" cy="140" rx="10" ry="8" fill="#e11d48"/>
  <circle cx="195" cy="140" r="4" fill="#be123c"/>
  <!-- Measurement reference grid -->
  <line x1="175" y1="185" x2="215" y2="185" stroke="#475569" stroke-width="1.5" stroke-dasharray="3,3"/>
  <text x="195" y="200" font-family="sans-serif" font-size="11" font-weight="bold" fill="#334155" text-anchor="middle">~1.1 cm (Day 10)</text>
  <rect x="35" y="35" width="130" height="24" rx="6" fill="#15803d"/>
  <text x="100" y="51" font-family="sans-serif" font-size="11" font-weight="bold" fill="#ffffff" text-anchor="middle">FOLLOW-UP - DAY 10</text>
</svg>
`);

export const INITIAL_MOCK_WOUNDS: Wound[] = [
  {
    id: 'wound-demo-1',
    name: 'Left Great Toe Plantar Ulcer',
    location: 'Left Great Toe - Plantar Surface',
    registeredDate: new Date(Date.now() - 10 * 86400000),
    status: 'Healing',
    initialNotes: 'Superficial neuropathic ulcer on plantar aspect of 1st MTP joint. Daily saline dressing and offloading boot prescribed.',
    observations: [
      {
        id: 'obs-demo-1',
        woundId: 'wound-demo-1',
        timestamp: new Date(Date.now() - 10 * 86400000),
        photoUrl: SAMPLE_PHOTO_DAY1,
        painLevel: 6,
        redness: 'Moderate',
        swelling: 'Moderate',
        discharge: 'Clear / Serous',
        warmth: true,
        odor: false,
        notes: 'Initial clinical presentation. Surrounding erythema ~1.5cm. Mild serous fluid. Offloading footwear started.',
        stage2AiAnalysis: {
          tissueType: '70% Slough / 30% Granulation',
          healingScore: 45,
          clinicalFlags: ['Neuropathic base', 'Mild peripheral erythema'],
          summary: 'Baseline observational log captured.'
        }
      },
      {
        id: 'obs-demo-2',
        woundId: 'wound-demo-1',
        timestamp: new Date(Date.now() - 2 * 86400000),
        photoUrl: SAMPLE_PHOTO_DAY10,
        painLevel: 2,
        redness: 'Mild',
        swelling: 'None',
        discharge: 'None',
        warmth: false,
        odor: false,
        notes: 'Good healthy granulation tissue forming at base. Wound edge contracting nicely. Pain reduced with strict offloading.',
        stage2AiAnalysis: {
          tissueType: '85% Healthy Granulation',
          healingScore: 78,
          clinicalFlags: ['Positive re-epithelialization'],
          summary: 'Contracting wound margins observed.'
        }
      }
    ]
  }
];

interface WoundMonitorProps {
  user: User | null;
  wounds: Wound[];
  onUpdateWounds: (wounds: Wound[]) => void;
  onBackToDashboard?: () => void;
}

const COMMON_LOCATIONS = [
  'Left Great Toe - Plantar',
  'Right Great Toe - Plantar',
  'Left Heel / Calcaneus',
  'Right Heel / Calcaneus',
  'Left Lateral Malleolus (Ankle)',
  'Right Lateral Malleolus (Ankle)',
  'Left Medial Malleolus',
  'Right Medial Malleolus',
  'Left Metatarsal Head (Sole)',
  'Right Metatarsal Head (Sole)',
  'Lower Shin / Pre-tibial',
  'Other / Custom Location'
];

export const WoundMonitor: React.FC<WoundMonitorProps> = ({
  user,
  wounds,
  onUpdateWounds,
  onBackToDashboard
}) => {
  const { t, announce } = useAccessibility();

  // Selection & UI State
  const [selectedWoundId, setSelectedWoundId] = useState<string | null>(
    wounds.length > 0 ? wounds[0].id : null
  );
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [showLogModal, setShowLogModal] = useState(false);
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [previewPhotoUrl, setPreviewPhotoUrl] = useState<string | null>(null);

  // New Wound Form State
  const [newWoundName, setNewWoundName] = useState('');
  const [newWoundLocation, setNewWoundLocation] = useState(COMMON_LOCATIONS[0]);
  const [customLocation, setCustomLocation] = useState('');
  const [newWoundNotes, setNewWoundNotes] = useState('');
  const [newWoundStatus, setNewWoundStatus] = useState<WoundStatus>('Active');

  // Observation Form State
  const [obsPhotoUrl, setObsPhotoUrl] = useState<string | null>(null);
  const [obsPain, setObsPain] = useState<number>(3);
  const [obsRedness, setObsRedness] = useState<SymptomSeverity>('Mild');
  const [obsSwelling, setObsSwelling] = useState<SymptomSeverity>('Mild');
  const [obsDischarge, setObsDischarge] = useState<DischargeType>('None');
  const [obsWarmth, setObsWarmth] = useState<boolean>(false);
  const [obsOdor, setObsOdor] = useState<boolean>(false);
  const [obsNotes, setObsNotes] = useState<string>('');
  const [isProcessingPhoto, setIsProcessingPhoto] = useState<boolean>(false);

  // Comparison State
  const [compareObsAId, setCompareObsAId] = useState<string>('');
  const [compareObsBId, setCompareObsBId] = useState<string>('');
  const [compareMode, setCompareMode] = useState<'side_by_side' | 'slider'>('side_by_side');
  const [sliderPosition, setSliderPosition] = useState<number>(50);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const selectedWound = useMemo(() => {
    return wounds.find(w => w.id === selectedWoundId) || null;
  }, [wounds, selectedWoundId]);

  // Handle Photo File Upload & Client-Side Compression to prevent LocalStorage bloat
  const handlePhotoCapture = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessingPhoto(true);
    const reader = new FileReader();

    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        // Compress to max 800px on longest edge and 0.72 quality JPEG
        const canvas = document.createElement('canvas');
        const MAX_DIM = 800;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_DIM) {
            height = Math.round((height * MAX_DIM) / width);
            width = MAX_DIM;
          }
        } else {
          if (height > MAX_DIM) {
            width = Math.round((width * MAX_DIM) / height);
            height = MAX_DIM;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.72);
          setObsPhotoUrl(compressedDataUrl);
        }
        setIsProcessingPhoto(false);
      };
      img.src = event.target?.result as string;
    };

    reader.onerror = () => {
      setIsProcessingPhoto(false);
      announce('Failed to read image file.');
    };

    reader.readAsDataURL(file);
  };

  // Register New Wound
  const handleRegisterWound = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWoundName.trim()) {
      alert('Please enter a wound name.');
      return;
    }

    const finalLocation = newWoundLocation === 'Other / Custom Location' 
      ? (customLocation.trim() || 'Unspecified Location')
      : newWoundLocation;

    const newWound: Wound = {
      id: `wound-${Date.now()}`,
      name: newWoundName.trim(),
      location: finalLocation,
      registeredDate: new Date(),
      status: newWoundStatus,
      initialNotes: newWoundNotes.trim(),
      observations: []
    };

    const updated = [newWound, ...wounds];
    onUpdateWounds(updated);
    setSelectedWoundId(newWound.id);
    setShowRegisterModal(false);

    // Reset Form
    setNewWoundName('');
    setNewWoundLocation(COMMON_LOCATIONS[0]);
    setCustomLocation('');
    setNewWoundNotes('');
    setNewWoundStatus('Active');

    announce(t('saved_wound'));
  };

  // Submit Observation Log
  const handleSaveObservation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWound) return;

    if (!obsPhotoUrl) {
      alert('Please capture or select a photo of the wound for this observation.');
      return;
    }

    const newObservation: WoundObservation = {
      id: `obs-${Date.now()}`,
      woundId: selectedWound.id,
      timestamp: new Date(),
      photoUrl: obsPhotoUrl,
      painLevel: obsPain,
      redness: obsRedness,
      swelling: obsSwelling,
      discharge: obsDischarge,
      warmth: obsWarmth,
      odor: obsOdor,
      notes: obsNotes.trim(),
      stage2AiAnalysis: {
        summary: 'Observation recorded. Ready for Stage 2 Gemini Vision Assessment.'
      }
    };

    const updatedWounds = wounds.map(w => {
      if (w.id === selectedWound.id) {
        return {
          ...w,
          observations: [newObservation, ...w.observations]
        };
      }
      return w;
    });

    onUpdateWounds(updatedWounds);
    setShowLogModal(false);

    // Reset form
    setObsPhotoUrl(null);
    setObsPain(3);
    setObsRedness('Mild');
    setObsSwelling('Mild');
    setObsDischarge('None');
    setObsWarmth(false);
    setObsOdor(false);
    setObsNotes('');

    announce(t('saved_observation'));
  };

  // Delete Wound
  const handleDeleteWound = (woundId: string) => {
    if (!window.confirm('Are you sure you want to delete this wound record and its photos?')) return;
    const filtered = wounds.filter(w => w.id !== woundId);
    onUpdateWounds(filtered);
    if (selectedWoundId === woundId) {
      setSelectedWoundId(filtered.length > 0 ? filtered[0].id : null);
    }
    announce('Wound record deleted.');
  };

  // Delete Observation
  const handleDeleteObservation = (obsId: string) => {
    if (!selectedWound || !window.confirm('Delete this observation log?')) return;
    const updatedWounds = wounds.map(w => {
      if (w.id === selectedWound.id) {
        return {
          ...w,
          observations: w.observations.filter(o => o.id !== obsId)
        };
      }
      return w;
    });
    onUpdateWounds(updatedWounds);
    announce('Observation deleted.');
  };

  // Update Status
  const handleStatusChange = (newStatus: WoundStatus) => {
    if (!selectedWound) return;
    const updated = wounds.map(w => {
      if (w.id === selectedWound.id) {
        return { ...w, status: newStatus };
      }
      return w;
    });
    onUpdateWounds(updated);
    announce(`Status changed to ${newStatus}`);
  };

  // Generate Dedicated Wound PDF Report
  const handleDownloadWoundReport = () => {
    if (!selectedWound) return;
    announce('Generating wound report...');

    try {
      const doc = new jsPDF();

      // Header Banner
      doc.setFillColor(15, 23, 42); // slate-900
      doc.rect(0, 0, 210, 32, 'F');

      doc.setTextColor(255, 255, 255);
      doc.setFontSize(18);
      doc.setFont('helvetica', 'bold');
      doc.text('GlyGuard AI - Wound & Diabetic Foot Progress Report', 14, 18);

      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(203, 213, 225);
      doc.text('India-first Diabetes Management & Clinical Observational Ledger', 14, 26);

      // Patient & Wound Details Block
      doc.setTextColor(30, 41, 59);
      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      doc.text('Patient & Clinical Profile', 14, 42);

      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      doc.text(`Patient Name: ${user?.name || 'Diabetic Patient'}`, 14, 49);
      doc.text(`ABDM Health ID: ${user?.healthId || 'ABDM-9823-1102'}`, 14, 55);
      doc.text(`Doctor: ${user?.doctorName || 'Dr. Anjali Sharma (Consultant Diabetologist)'}`, 14, 61);

      doc.text(`Wound Name: ${selectedWound.name}`, 110, 49);
      doc.text(`Body Location: ${selectedWound.location}`, 110, 55);
      doc.text(`Status: ${selectedWound.status} | Registered: ${new Date(selectedWound.registeredDate).toLocaleDateString()}`, 110, 61);

      // Medical Disclaimer Banner in PDF
      doc.setFillColor(254, 242, 242);
      doc.setDrawColor(239, 68, 68);
      doc.roundedRect(14, 68, 182, 18, 3, 3, 'FD');
      doc.setTextColor(185, 28, 28);
      doc.setFontSize(8);
      doc.setFont('helvetica', 'bold');
      doc.text('CLINICAL ADVISORY & DISCLAIMER:', 18, 74);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(127, 29, 29);
      doc.text('This document contains patient-recorded observations and photographic logs for healthcare provider review.', 18, 79);
      doc.text('Diabetic foot ulcers require regular professional debridement, offloading, and infection screening.', 18, 83);

      let currentY = 94;

      // Observations Table
      if (selectedWound.observations.length > 0) {
        doc.setFontSize(12);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(15, 23, 42);
        doc.text(`Chronological Observation History (${selectedWound.observations.length} Entries)`, 14, currentY);
        currentY += 4;

        const tableBody = selectedWound.observations.map(obs => [
          new Date(obs.timestamp).toLocaleDateString() + '\n' + new Date(obs.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          `${obs.painLevel}/10`,
          obs.redness,
          obs.swelling,
          obs.discharge,
          obs.warmth ? 'Yes' : 'No',
          obs.odor ? 'Yes' : 'No',
          obs.notes || 'None recorded'
        ]);

        autoTable(doc, {
          startY: currentY,
          head: [['Date / Time', 'Pain', 'Redness', 'Swelling', 'Discharge', 'Warmth', 'Odor', 'Clinical Notes']],
          body: tableBody as any,
          theme: 'striped',
          headStyles: {
            fillColor: [15, 23, 42],
            textColor: 255,
            fontSize: 8,
            fontStyle: 'bold'
          },
          bodyStyles: {
            fontSize: 8
          },
          columnStyles: {
            0: { cellWidth: 26 },
            1: { cellWidth: 14 },
            2: { cellWidth: 18 },
            3: { cellWidth: 18 },
            4: { cellWidth: 24 },
            5: { cellWidth: 14 },
            6: { cellWidth: 14 },
            7: { cellWidth: 54 }
          }
        });

        currentY = (doc as any).lastAutoTable.finalY + 12;
      }

      // Add Photo Comparison Section if observations have images
      const obsWithPhotos = selectedWound.observations.filter(o => o.photoUrl);
      if (obsWithPhotos.length > 0) {
        if (currentY > 210) {
          doc.addPage();
          currentY = 20;
        }

        doc.setFontSize(12);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(15, 23, 42);
        doc.text('Photographic Documentation', 14, currentY);
        currentY += 8;

        // Take earliest and latest photo for progression review
        const earliest = obsWithPhotos[obsWithPhotos.length - 1];
        const latest = obsWithPhotos[0];

        try {
          doc.setFontSize(9);
          doc.setFont('helvetica', 'bold');
          doc.text(`Earliest: ${new Date(earliest.timestamp).toLocaleDateString()}`, 14, currentY);
          doc.addImage(earliest.photoUrl, 'JPEG', 14, currentY + 3, 85, 60);

          if (latest.id !== earliest.id) {
            doc.text(`Latest: ${new Date(latest.timestamp).toLocaleDateString()}`, 110, currentY);
            doc.addImage(latest.photoUrl, 'JPEG', 110, currentY + 3, 85, 60);
          }
          currentY += 72;
        } catch {
          // If vector SVG or format issue, print caption note
          doc.setFontSize(8);
          doc.setFont('helvetica', 'italic');
          doc.text('Photographic attachments available in GlyGuard AI digital viewer.', 14, currentY);
          currentY += 10;
        }
      }

      // Signature & Stamp block
      if (currentY > 240) {
        doc.addPage();
        currentY = 20;
      }

      doc.setDrawColor(203, 213, 225);
      doc.line(14, currentY + 15, 90, currentY + 15);
      doc.line(120, currentY + 15, 196, currentY + 15);

      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100, 116, 139);
      doc.text('Attending Physician / Wound Care Specialist', 14, currentY + 20);
      doc.text('Patient / Authorized Caregiver Signature', 120, currentY + 20);

      const filename = `GlyGuard_WoundReport_${selectedWound.name.replace(/[^a-zA-Z0-9]/g, '_')}_${new Date().toISOString().split('T')[0]}.pdf`;
      doc.save(filename);
      announce('Wound report downloaded successfully.');
    } catch (err) {
      console.error('Wound PDF error:', err);
      alert('Could not export PDF report. Please try again.');
    }
  };

  // Setup comparison observations default when opening compare modal
  const handleOpenCompare = () => {
    if (!selectedWound || selectedWound.observations.length < 2) {
      alert('You need at least 2 observations with photos to compare.');
      return;
    }
    const obsList = selectedWound.observations;
    // Set earliest as A, latest as B
    setCompareObsAId(obsList[obsList.length - 1].id);
    setCompareObsBId(obsList[0].id);
    setShowCompareModal(true);
  };

  const compareObsA = useMemo(() => {
    return selectedWound?.observations.find(o => o.id === compareObsAId) || null;
  }, [selectedWound, compareObsAId]);

  const compareObsB = useMemo(() => {
    return selectedWound?.observations.find(o => o.id === compareObsBId) || null;
  }, [selectedWound, compareObsBId]);

  // Check for high risk symptoms in the log form
  const isHighRiskSymptom = obsRedness === 'Severe' || obsSwelling === 'Severe' || obsDischarge === 'Purulent / Pus' || obsOdor;

  return (
    <div className="space-y-6 pb-24 animate-in fade-in duration-300">
      {/* Top Header / Breadcrumbs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center space-x-3">
          {onBackToDashboard && (
            <button
              onClick={onBackToDashboard}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
              title="Back to Dashboard"
            >
              <i className="fas fa-arrow-left"></i>
            </button>
          )}
          <div>
            <h2 className="text-2xl font-bold text-slate-900 flex items-center space-x-2">
              <i className="fas fa-hand-holding-medical text-rose-600"></i>
              <span>{t('wound_monitor')}</span>
            </h2>
            <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
              <span>Diabetic Foot Care</span>
              <span aria-hidden="true">·</span>
              <span>Photographic Ledger</span>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-700 font-medium">Stage 2 AI Ready</span>
            </div>
          </div>
        </div>

        <button
          onClick={() => setShowRegisterModal(true)}
          className="bg-slate-900 hover:bg-slate-800 text-white px-4 py-2.5 rounded-xl font-bold text-sm shadow-sm flex items-center justify-center space-x-2 active:scale-95 transition-all"
        >
          <i className="fas fa-plus"></i>
          <span>{t('register_wound')}</span>
        </button>
      </div>

      {/* Mandatory Medical Safety Disclaimer Banner */}
      <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 shadow-xs">
        <div className="flex items-start space-x-3">
          <div className="w-8 h-8 rounded-lg bg-rose-600 text-white flex items-center justify-center shrink-0 mt-0.5">
            <i className="fas fa-triangle-exclamation text-sm"></i>
          </div>
          <div className="space-y-1">
            <h4 className="text-sm font-bold text-rose-900 uppercase tracking-wide">
              {t('medical_disclaimer_title')}
            </h4>
            <p className="text-xs text-rose-800 leading-relaxed">
              {t('medical_disclaimer_text')}
            </p>
            <div className="pt-1 flex flex-wrap items-center gap-3 text-[11px] text-rose-700 font-semibold">
              <span className="flex items-center gap-1">
                <i className="fas fa-circle-exclamation text-rose-600"></i> Spreading redness &gt;2cm
              </span>
              <span aria-hidden="true">·</span>
              <span className="flex items-center gap-1">
                <i className="fas fa-thermometer-half text-rose-600"></i> Increased heat or fever
              </span>
              <span aria-hidden="true">·</span>
              <span className="flex items-center gap-1">
                <i className="fas fa-droplet text-rose-600"></i> Yellow/green pus discharge
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Wounds Navigation Carousel / Horizontal Selector */}
      {wounds.length > 0 ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">
              Registered Wounds ({wounds.length})
            </h3>
            <span className="text-xs text-slate-500">Tap to view clinical timeline</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {wounds.map(wound => {
              const isSelected = wound.id === selectedWoundId;
              const latestObs = wound.observations[0];
              const obsCount = wound.observations.length;

              return (
                <div
                  key={wound.id}
                  onClick={() => setSelectedWoundId(wound.id)}
                  className={`p-4 rounded-2xl border transition-all cursor-pointer text-left ${
                    isSelected
                      ? 'bg-slate-900 text-white border-slate-900 shadow-md ring-2 ring-rose-500/20'
                      : 'bg-white text-slate-800 border-slate-200 hover:border-slate-300 hover:shadow-xs'
                  }`}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="truncate pr-2">
                      <h4 className={`font-bold text-base truncate ${isSelected ? 'text-white' : 'text-slate-900'}`}>
                        {wound.name}
                      </h4>
                      <p className={`text-xs mt-0.5 truncate ${isSelected ? 'text-slate-300' : 'text-slate-500'}`}>
                        <i className="fas fa-location-dot text-rose-500 mr-1"></i>
                        {wound.location}
                      </p>
                    </div>
                    <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md shrink-0 ${
                      wound.status === 'Healing'
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                        : wound.status === 'Closed'
                        ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                        : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                    }`}>
                      {wound.status}
                    </span>
                  </div>

                  {/* Thumbnail & Quick Stats */}
                  <div className="flex items-center space-x-3 mt-3 pt-3 border-t border-slate-100/10">
                    {latestObs?.photoUrl ? (
                      <img
                        src={latestObs.photoUrl}
                        alt="Thumbnail"
                        className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
                      />
                    ) : (
                      <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
                        isSelected ? 'bg-slate-800 text-slate-400' : 'bg-slate-100 text-slate-400'
                      }`}>
                        <i className="fas fa-camera text-base"></i>
                      </div>
                    )}
                    <div className="text-xs space-y-0.5">
                      <p className={`font-semibold ${isSelected ? 'text-slate-200' : 'text-slate-700'}`}>
                        {obsCount} observation{obsCount === 1 ? '' : 's'} logged
                      </p>
                      <p className={`text-[11px] ${isSelected ? 'text-slate-400' : 'text-slate-500'}`}>
                        {latestObs ? `Last: ${new Date(latestObs.timestamp).toLocaleDateString()}` : 'No photos yet'}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="bg-white p-8 rounded-3xl border border-slate-200 text-center space-y-3 shadow-xs">
          <div className="w-14 h-14 bg-rose-50 text-rose-600 rounded-2xl flex items-center justify-center mx-auto">
            <i className="fas fa-notes-medical text-2xl"></i>
          </div>
          <h3 className="font-bold text-slate-800 text-lg">{t('no_wounds_yet')}</h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto">
            Register diabetic foot lesions, ulcers, or pressure spots to monitor healing progress, track symptoms, and compare photos over time.
          </p>
          <button
            onClick={() => setShowRegisterModal(true)}
            className="mt-2 bg-slate-900 text-white font-bold px-5 py-2.5 rounded-xl shadow-sm hover:bg-slate-800 transition-all inline-flex items-center space-x-2"
          >
            <i className="fas fa-plus"></i>
            <span>{t('register_wound')}</span>
          </button>
        </div>
      )}

      {/* Selected Wound Main Workspace */}
      {selectedWound && (
        <div className="space-y-6">
          {/* Action Bar */}
          <div className="bg-white p-4 sm:p-5 rounded-3xl border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="text-xl font-bold text-slate-900">{selectedWound.name}</h3>
                <select
                  value={selectedWound.status}
                  onChange={(e) => handleStatusChange(e.target.value as WoundStatus)}
                  className="text-xs font-bold uppercase rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-slate-700 cursor-pointer focus:outline-none"
                >
                  <option value="Active">Active</option>
                  <option value="Healing">Healing</option>
                  <option value="Closed">Closed</option>
                </select>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-500 mt-1">
                <span><i className="fas fa-map-pin text-rose-500 mr-1"></i>{selectedWound.location}</span>
                <span aria-hidden="true">·</span>
                <span>Registered {new Date(selectedWound.registeredDate).toLocaleDateString()}</span>
              </div>
              {selectedWound.initialNotes && (
                <p className="text-xs text-slate-600 mt-2 bg-slate-50 p-2 rounded-xl border border-slate-100">
                  <span className="font-semibold text-slate-700">Initial Clinical Notes:</span> {selectedWound.initialNotes}
                </p>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => {
                  setObsPhotoUrl(null);
                  setShowLogModal(true);
                }}
                className="bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 rounded-xl text-xs font-bold shadow-xs flex items-center space-x-1.5 transition-all"
              >
                <i className="fas fa-camera"></i>
                <span>{t('log_observation')}</span>
              </button>

              <button
                onClick={handleOpenCompare}
                disabled={selectedWound.observations.length < 2}
                className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 disabled:opacity-40 disabled:pointer-events-none px-3 py-2 rounded-xl text-xs font-bold shadow-xs flex items-center space-x-1.5 transition-all"
              >
                <i className="fas fa-columns text-slate-600"></i>
                <span>{t('compare_photos')}</span>
              </button>

              <button
                onClick={handleDownloadWoundReport}
                className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 px-3 py-2 rounded-xl text-xs font-bold shadow-xs flex items-center space-x-1.5 transition-all"
              >
                <i className="fas fa-file-pdf text-rose-600"></i>
                <span>{t('download_wound_report')}</span>
              </button>

              <button
                onClick={() => handleDeleteWound(selectedWound.id)}
                className="p-2 text-slate-400 hover:text-rose-600 transition-colors"
                title={t('delete_wound')}
              >
                <i className="fas fa-trash-can text-sm"></i>
              </button>
            </div>
          </div>

          {/* Observations Chronological History */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-base font-bold text-slate-900 flex items-center space-x-2">
                <i className="fas fa-timeline text-slate-700"></i>
                <span>{t('wound_history')}</span>
              </h4>
              <span className="text-xs text-slate-500">
                {selectedWound.observations.length} dated record{selectedWound.observations.length === 1 ? '' : 's'}
              </span>
            </div>

            {selectedWound.observations.length > 0 ? (
              <div className="space-y-4">
                {selectedWound.observations.map((obs, idx) => {
                  const isLatest = idx === 0;
                  return (
                    <div
                      key={obs.id}
                      className="bg-white rounded-3xl p-5 border border-slate-200 shadow-xs relative overflow-hidden"
                    >
                      {isLatest && (
                        <div className="absolute top-0 right-0 bg-slate-900 text-white text-[10px] font-bold uppercase tracking-wider px-3 py-1 rounded-bl-xl">
                          Latest Entry
                        </div>
                      )}

                      <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                        {/* Observation Photo */}
                        <div className="md:col-span-4 space-y-2">
                          <div
                            onClick={() => setPreviewPhotoUrl(obs.photoUrl)}
                            className="w-full h-48 bg-slate-100 rounded-2xl overflow-hidden border border-slate-200 cursor-pointer relative group"
                          >
                            <img
                              src={obs.photoUrl}
                              alt="Wound Observation"
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                            <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-xs font-bold space-x-1">
                              <i className="fas fa-magnifying-glass-plus"></i>
                              <span>View Full Size</span>
                            </div>
                          </div>
                          <p className="text-[11px] text-slate-400 text-center font-medium">
                            Captured: {new Date(obs.timestamp).toLocaleString()}
                          </p>
                        </div>

                        {/* Symptoms & Clinical Observations */}
                        <div className="md:col-span-8 flex flex-col justify-between space-y-4">
                          <div>
                            {/* Header row with date & delete */}
                            <div className="flex items-center justify-between mb-3">
                              <div className="flex items-center space-x-2">
                                <span className="text-base font-bold text-slate-900">
                                  {new Date(obs.timestamp).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}
                                </span>
                                <span className="text-xs text-slate-500">
                                  {new Date(obs.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </span>
                              </div>
                              <button
                                onClick={() => handleDeleteObservation(obs.id)}
                                className="text-slate-400 hover:text-rose-600 text-xs transition-colors p-1"
                                title="Delete Observation"
                              >
                                <i className="fas fa-trash-can"></i>
                              </button>
                            </div>

                            {/* Symptom Indicators Grid */}
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-3">
                              {/* Pain Score */}
                              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">{t('pain_level')}</p>
                                <div className="flex items-baseline space-x-1 mt-0.5">
                                  <span className={`text-lg font-bold ${
                                    obs.painLevel >= 7 ? 'text-rose-600' :
                                    obs.painLevel >= 4 ? 'text-amber-600' : 'text-emerald-600'
                                  }`}>
                                    {obs.painLevel}
                                  </span>
                                  <span className="text-[11px] text-slate-400 font-semibold">/10</span>
                                </div>
                              </div>

                              {/* Redness */}
                              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">{t('redness')}</p>
                                <p className={`text-xs font-bold mt-1 ${
                                  obs.redness === 'Severe' ? 'text-rose-600' :
                                  obs.redness === 'Moderate' ? 'text-amber-600' : 'text-slate-700'
                                }`}>
                                  {obs.redness}
                                </p>
                              </div>

                              {/* Swelling */}
                              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">{t('swelling')}</p>
                                <p className={`text-xs font-bold mt-1 ${
                                  obs.swelling === 'Severe' ? 'text-rose-600' :
                                  obs.swelling === 'Moderate' ? 'text-amber-600' : 'text-slate-700'
                                }`}>
                                  {obs.swelling}
                                </p>
                              </div>

                              {/* Discharge */}
                              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">{t('discharge')}</p>
                                <p className={`text-xs font-bold mt-1 truncate ${
                                  obs.discharge.includes('Purulent') ? 'text-rose-600' : 'text-slate-700'
                                }`}>
                                  {obs.discharge}
                                </p>
                              </div>
                            </div>

                            {/* Additional Physiological Signs */}
                            <div className="flex flex-wrap items-center gap-2 mb-3">
                              <span className={`text-xs px-2.5 py-1 rounded-lg font-semibold flex items-center gap-1.5 ${
                                obs.warmth
                                  ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                  : 'bg-slate-50 text-slate-600 border border-slate-100'
                              }`}>
                                <i className={`fas fa-temperature-arrow-up ${obs.warmth ? 'text-amber-600' : 'text-slate-400'}`}></i>
                                {obs.warmth ? 'Warm to touch' : 'No elevated warmth'}
                              </span>

                              <span className={`text-xs px-2.5 py-1 rounded-lg font-semibold flex items-center gap-1.5 ${
                                obs.odor
                                  ? 'bg-rose-50 text-rose-800 border border-rose-200'
                                  : 'bg-slate-50 text-slate-600 border border-slate-100'
                              }`}>
                                <i className={`fas fa-wind ${obs.odor ? 'text-rose-600' : 'text-slate-400'}`}></i>
                                {obs.odor ? 'Unpleasant odor noted' : 'No abnormal odor'}
                              </span>
                            </div>

                            {/* Observation Notes */}
                            {obs.notes && (
                              <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100">
                                <p className="text-xs text-slate-700 leading-relaxed font-normal">
                                  {obs.notes}
                                </p>
                              </div>
                            )}
                          </div>

                          {/* Stage 2 Gemini Vision AI Ready Tag */}
                          <div className="bg-slate-900/5 rounded-xl p-2.5 border border-slate-200/50 flex items-center justify-between text-xs">
                            <div className="flex items-center space-x-2 text-slate-700 font-medium">
                              <i className="fas fa-sparkles text-primary"></i>
                              <span>{t('stage2_tag')}</span>
                            </div>
                            <span className="text-[10px] bg-white border border-slate-200 px-2 py-0.5 rounded-md font-bold text-slate-600">
                              Stage 2 Spec
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="bg-white p-8 rounded-3xl border border-slate-200 text-center space-y-3">
                <i className="fas fa-camera text-3xl text-slate-300"></i>
                <p className="text-sm font-semibold text-slate-700">{t('no_observations')}</p>
                <p className="text-xs text-slate-500">
                  Take a photo to start tracking healing progress, pain scores, and symptom changes.
                </p>
                <button
                  onClick={() => setShowLogModal(true)}
                  className="bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs px-4 py-2 rounded-xl transition-all inline-flex items-center space-x-1.5"
                >
                  <i className="fas fa-camera"></i>
                  <span>{t('log_observation')}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL 1: REGISTER NEW WOUND */}
      {showRegisterModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg rounded-3xl p-6 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-900 flex items-center space-x-2">
                <i className="fas fa-notes-medical text-rose-600"></i>
                <span>{t('register_wound')}</span>
              </h3>
              <button
                onClick={() => setShowRegisterModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center hover:bg-slate-200"
              >
                <i className="fas fa-xmark"></i>
              </button>
            </div>

            <form onSubmit={handleRegisterWound} className="space-y-4 mt-4">
              <div>
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block mb-1">
                  {t('wound_name')} *
                </label>
                <input
                  type="text"
                  required
                  value={newWoundName}
                  onChange={(e) => setNewWoundName(e.target.value)}
                  placeholder={t('wound_name_placeholder')}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-800 focus:outline-none focus:border-slate-800"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block mb-1">
                  {t('body_location')} *
                </label>
                <select
                  value={newWoundLocation}
                  onChange={(e) => setNewWoundLocation(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-800 focus:outline-none focus:border-slate-800"
                >
                  {COMMON_LOCATIONS.map(loc => (
                    <option key={loc} value={loc}>{loc}</option>
                  ))}
                </select>

                {newWoundLocation === 'Other / Custom Location' && (
                  <input
                    type="text"
                    value={customLocation}
                    onChange={(e) => setCustomLocation(e.target.value)}
                    placeholder="Describe specific anatomical location..."
                    className="w-full mt-2 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2 text-sm font-semibold text-slate-800 focus:outline-none focus:border-slate-800"
                  />
                )}
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block mb-1">
                  {t('wound_status')}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['Active', 'Healing', 'Closed'] as WoundStatus[]).map(st => (
                    <button
                      type="button"
                      key={st}
                      onClick={() => setNewWoundStatus(st)}
                      className={`py-2 rounded-xl text-xs font-bold border transition-all ${
                        newWoundStatus === st
                          ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block mb-1">
                  {t('clinical_notes')} (Optional)
                </label>
                <textarea
                  rows={3}
                  value={newWoundNotes}
                  onChange={(e) => setNewWoundNotes(e.target.value)}
                  placeholder="Doctor instructions, offloading regimen, dressing changes..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs font-medium text-slate-800 focus:outline-none focus:border-slate-800 resize-none"
                />
              </div>

              <div className="pt-2 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setShowRegisterModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-sm"
                >
                  {t('register_wound')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: LOG OBSERVATION & PHOTO */}
      {showLogModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg rounded-3xl p-6 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-900 flex items-center space-x-2">
                <i className="fas fa-camera text-rose-600"></i>
                <span>{t('log_observation')}</span>
              </h3>
              <button
                onClick={() => setShowLogModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center hover:bg-slate-200"
              >
                <i className="fas fa-xmark"></i>
              </button>
            </div>

            <form onSubmit={handleSaveObservation} className="space-y-4 mt-4">
              {/* Photo Capture / Upload Area */}
              <div>
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block mb-1">
                  {t('photo_upload')} *
                </label>

                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  ref={fileInputRef}
                  onChange={handlePhotoCapture}
                  className="hidden"
                />

                {obsPhotoUrl ? (
                  <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 h-52">
                    <img src={obsPhotoUrl} alt="Captured Wound" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="absolute bottom-3 right-3 bg-slate-900/80 hover:bg-slate-900 text-white text-xs font-bold px-3 py-1.5 rounded-xl backdrop-blur-xs flex items-center space-x-1"
                    >
                      <i className="fas fa-rotate"></i>
                      <span>Retake</span>
                    </button>
                  </div>
                ) : (
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="h-44 border-2 border-dashed border-slate-300 hover:border-slate-400 bg-slate-50 rounded-2xl flex flex-col items-center justify-center cursor-pointer transition-colors p-4 text-center"
                  >
                    {isProcessingPhoto ? (
                      <div className="space-y-2">
                        <i className="fas fa-circle-notch fa-spin text-2xl text-rose-600"></i>
                        <p className="text-xs font-bold text-slate-600">Compressing & optimizing photo...</p>
                      </div>
                    ) : (
                      <>
                        <div className="w-12 h-12 bg-white rounded-2xl shadow-xs border border-slate-200 flex items-center justify-center text-rose-600 mb-2">
                          <i className="fas fa-camera text-xl"></i>
                        </div>
                        <p className="text-xs font-bold text-slate-800">{t('take_photo')}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">Supports camera capture on mobile or file upload</p>
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Symptom Tracking Form Controls */}
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-4">
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center space-x-1.5">
                  <i className="fas fa-clipboard-pulse text-rose-600"></i>
                  <span>{t('symptom_tracking')}</span>
                </h4>

                {/* Pain Level Slider */}
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="text-xs font-semibold text-slate-700">{t('pain_level')}</label>
                    <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-white border border-slate-200">
                      {obsPain} - {obsPain === 0 ? 'No Pain' : obsPain <= 3 ? 'Mild' : obsPain <= 6 ? 'Moderate' : 'Severe'}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="10"
                    value={obsPain}
                    onChange={(e) => setObsPain(Number(e.target.value))}
                    className="w-full accent-rose-600 cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-slate-400 font-bold px-0.5">
                    <span>0 (None)</span>
                    <span>5 (Moderate)</span>
                    <span>10 (Severe)</span>
                  </div>
                </div>

                {/* Redness (Erythema) */}
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">{t('redness')}</label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(['None', 'Mild', 'Moderate', 'Severe'] as SymptomSeverity[]).map(sev => (
                      <button
                        type="button"
                        key={sev}
                        onClick={() => setObsRedness(sev)}
                        className={`py-1.5 rounded-lg text-xs font-bold border transition-all ${
                          obsRedness === sev
                            ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {sev}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Swelling (Edema) */}
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">{t('swelling')}</label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(['None', 'Mild', 'Moderate', 'Severe'] as SymptomSeverity[]).map(sev => (
                      <button
                        type="button"
                        key={sev}
                        onClick={() => setObsSwelling(sev)}
                        className={`py-1.5 rounded-lg text-xs font-bold border transition-all ${
                          obsSwelling === sev
                            ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {sev}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Discharge / Exudate */}
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">{t('discharge')}</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['None', 'Clear / Serous', 'Purulent / Pus', 'Bloody / Sanguineous'] as DischargeType[]).map(dis => (
                      <button
                        type="button"
                        key={dis}
                        onClick={() => setObsDischarge(dis)}
                        className={`py-1.5 px-2 rounded-lg text-xs font-bold border text-left truncate transition-all ${
                          obsDischarge === dis
                            ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {dis}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Warmth & Odor Toggles */}
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <label className={`flex items-center space-x-2 p-2.5 rounded-xl border cursor-pointer transition-all ${
                    obsWarmth ? 'bg-amber-50 border-amber-300' : 'bg-white border-slate-200'
                  }`}>
                    <input
                      type="checkbox"
                      checked={obsWarmth}
                      onChange={(e) => setObsWarmth(e.target.checked)}
                      className="accent-amber-600 rounded"
                    />
                    <span className="text-xs font-bold text-slate-800">{t('warmth_to_touch')}</span>
                  </label>

                  <label className={`flex items-center space-x-2 p-2.5 rounded-xl border cursor-pointer transition-all ${
                    obsOdor ? 'bg-rose-50 border-rose-300' : 'bg-white border-slate-200'
                  }`}>
                    <input
                      type="checkbox"
                      checked={obsOdor}
                      onChange={(e) => setObsOdor(e.target.checked)}
                      className="accent-rose-600 rounded"
                    />
                    <span className="text-xs font-bold text-slate-800">{t('odor_present')}</span>
                  </label>
                </div>
              </div>

              {/* Dynamic Warning Alert for high-risk flags */}
              {isHighRiskSymptom && (
                <div className="bg-rose-100/70 border border-rose-300 p-3 rounded-2xl text-xs text-rose-900 font-medium space-y-1 animate-in fade-in">
                  <p className="font-bold flex items-center space-x-1">
                    <i className="fas fa-triangle-exclamation text-rose-700"></i>
                    <span>Infection Warning Signs Detected</span>
                  </p>
                  <p className="text-[11px] text-rose-800">
                    Purulent discharge, severe redness, or foul odor in diabetic wounds require immediate assessment by your diabetologist or wound care nurse.
                  </p>
                </div>
              )}

              {/* Notes */}
              <div>
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block mb-1">
                  {t('clinical_notes')} (Optional)
                </label>
                <textarea
                  rows={2}
                  value={obsNotes}
                  onChange={(e) => setObsNotes(e.target.value)}
                  placeholder="e.g. Cleansed with normal saline, hydrogel applied, non-weight bearing maintained..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs font-medium text-slate-800 focus:outline-none focus:border-slate-800 resize-none"
                />
              </div>

              {/* Stage 2 Gemini Notice */}
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs text-slate-500 flex items-center justify-between">
                <span>Stage 2 Feature: Gemini Multimodal Vision will analyze wound bed tissue & healing rate.</span>
                <span className="font-bold text-slate-700 text-[10px] uppercase">Coming Soon</span>
              </div>

              <div className="pt-2 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setShowLogModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!obsPhotoUrl || isProcessingPhoto}
                  className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold shadow-sm"
                >
                  Save Observation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: PHOTO COMPARISON (Side-by-Side & Interactive Split Slider) */}
      {showCompareModal && selectedWound && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
          <div className="bg-white w-full max-w-4xl rounded-3xl p-6 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 max-h-[95vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div>
                <h3 className="text-lg font-bold text-slate-900 flex items-center space-x-2">
                  <i className="fas fa-columns text-rose-600"></i>
                  <span>{t('compare_photos')} - {selectedWound.name}</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Track visual healing trajectory, size changes, and symptom deltas
                </p>
              </div>
              <button
                onClick={() => setShowCompareModal(false)}
                className="w-8 h-8 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center hover:bg-slate-200"
              >
                <i className="fas fa-xmark"></i>
              </button>
            </div>

            {/* Observation Selectors */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
              <div>
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block mb-1">
                  Observation A (Baseline / Earlier)
                </label>
                <select
                  value={compareObsAId}
                  onChange={(e) => setCompareObsAId(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-800"
                >
                  {selectedWound.observations.map(o => (
                    <option key={o.id} value={o.id}>
                      {new Date(o.timestamp).toLocaleDateString()} ({new Date(o.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}) - Pain {o.painLevel}/10
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block mb-1">
                  Observation B (Follow-up / Later)
                </label>
                <select
                  value={compareObsBId}
                  onChange={(e) => setCompareObsBId(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-800"
                >
                  {selectedWound.observations.map(o => (
                    <option key={o.id} value={o.id}>
                      {new Date(o.timestamp).toLocaleDateString()} ({new Date(o.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}) - Pain {o.painLevel}/10
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Mode Switcher */}
            <div className="flex items-center justify-center my-4">
              <div className="bg-slate-100 p-1 rounded-xl flex items-center space-x-1">
                <button
                  onClick={() => setCompareMode('side_by_side')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    compareMode === 'side_by_side'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <i className="fas fa-table-columns mr-1.5"></i>
                  {t('side_by_side')}
                </button>
                <button
                  onClick={() => setCompareMode('slider')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    compareMode === 'slider'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <i className="fas fa-sliders mr-1.5"></i>
                  {t('slider_compare')}
                </button>
              </div>
            </div>

            {/* Comparison Display */}
            {compareObsA && compareObsB && (
              <div className="space-y-4">
                {compareMode === 'side_by_side' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {/* Card A */}
                    <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3">
                      <div className="flex justify-between items-center text-xs font-bold text-slate-800">
                        <span>Observation A</span>
                        <span>{new Date(compareObsA.timestamp).toLocaleDateString()}</span>
                      </div>
                      <div className="h-60 rounded-xl overflow-hidden border border-slate-200 bg-slate-200">
                        <img src={compareObsA.photoUrl} alt="Photo A" className="w-full h-full object-cover" />
                      </div>
                      <div className="space-y-1.5 text-xs">
                        <p><span className="font-semibold text-slate-600">Pain Level:</span> <span className="font-bold">{compareObsA.painLevel}/10</span></p>
                        <p><span className="font-semibold text-slate-600">Redness:</span> <span className="font-bold">{compareObsA.redness}</span></p>
                        <p><span className="font-semibold text-slate-600">Swelling:</span> <span className="font-bold">{compareObsA.swelling}</span></p>
                        <p><span className="font-semibold text-slate-600">Discharge:</span> <span className="font-bold">{compareObsA.discharge}</span></p>
                        {compareObsA.notes && <p className="text-[11px] text-slate-500 italic mt-1">{compareObsA.notes}</p>}
                      </div>
                    </div>

                    {/* Card B */}
                    <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3">
                      <div className="flex justify-between items-center text-xs font-bold text-slate-800">
                        <span>Observation B</span>
                        <span>{new Date(compareObsB.timestamp).toLocaleDateString()}</span>
                      </div>
                      <div className="h-60 rounded-xl overflow-hidden border border-slate-200 bg-slate-200">
                        <img src={compareObsB.photoUrl} alt="Photo B" className="w-full h-full object-cover" />
                      </div>
                      <div className="space-y-1.5 text-xs">
                        <p><span className="font-semibold text-slate-600">Pain Level:</span> <span className="font-bold">{compareObsB.painLevel}/10</span></p>
                        <p><span className="font-semibold text-slate-600">Redness:</span> <span className="font-bold">{compareObsB.redness}</span></p>
                        <p><span className="font-semibold text-slate-600">Swelling:</span> <span className="font-bold">{compareObsB.swelling}</span></p>
                        <p><span className="font-semibold text-slate-600">Discharge:</span> <span className="font-bold">{compareObsB.discharge}</span></p>
                        {compareObsB.notes && <p className="text-[11px] text-slate-500 italic mt-1">{compareObsB.notes}</p>}
                      </div>
                    </div>
                  </div>
                ) : (
                  /* Interactive Split Slider Mode */
                  <div className="space-y-3">
                    <div className="relative w-full h-80 sm:h-96 rounded-2xl overflow-hidden border border-slate-200 select-none">
                      {/* Photo A underneath */}
                      <img
                        src={compareObsA.photoUrl}
                        alt="Photo A"
                        className="absolute inset-0 w-full h-full object-cover"
                      />
                      {/* Photo B on top with clip-path */}
                      <div
                        className="absolute inset-0 overflow-hidden"
                        style={{ clipPath: `inset(0 0 0 ${sliderPosition}%)` }}
                      >
                        <img
                          src={compareObsB.photoUrl}
                          alt="Photo B"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      {/* Vertical Divider Line */}
                      <div
                        className="absolute top-0 bottom-0 w-1 bg-white shadow-lg pointer-events-none"
                        style={{ left: `${sliderPosition}%` }}
                      >
                        <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-8 h-8 rounded-full bg-slate-900 text-white flex items-center justify-center text-xs shadow-md">
                          <i className="fas fa-arrows-left-right text-[10px]"></i>
                        </div>
                      </div>
                      {/* Labels */}
                      <span className="absolute top-3 left-3 bg-slate-900/80 text-white text-[10px] font-bold px-2.5 py-1 rounded-md backdrop-blur-xs">
                        Earlier ({new Date(compareObsA.timestamp).toLocaleDateString()})
                      </span>
                      <span className="absolute top-3 right-3 bg-rose-600/80 text-white text-[10px] font-bold px-2.5 py-1 rounded-md backdrop-blur-xs">
                        Later ({new Date(compareObsB.timestamp).toLocaleDateString()})
                      </span>
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-xs font-semibold text-slate-500">
                        <span>Drag slider to inspect healing progression</span>
                        <span>{sliderPosition}%</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        value={sliderPosition}
                        onChange={(e) => setSliderPosition(Number(e.target.value))}
                        className="w-full accent-slate-900 cursor-pointer"
                      />
                    </div>
                  </div>
                )}

                {/* Healing Trajectory / Symptom Delta Analysis Card */}
                <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4">
                  <h4 className="text-xs font-bold text-emerald-900 uppercase tracking-wider mb-2 flex items-center space-x-1.5">
                    <i className="fas fa-chart-line text-emerald-600"></i>
                    <span>Symptom Progression Summary</span>
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <p className="text-[11px] text-emerald-700 font-semibold">Pain Delta</p>
                      <p className="font-bold text-emerald-950 mt-0.5">
                        {compareObsA.painLevel} &rarr; {compareObsB.painLevel}{' '}
                        {compareObsB.painLevel < compareObsA.painLevel ? (
                          <span className="text-emerald-700">(-{compareObsA.painLevel - compareObsB.painLevel} improved)</span>
                        ) : compareObsB.painLevel > compareObsA.painLevel ? (
                          <span className="text-rose-700">(+{compareObsB.painLevel - compareObsA.painLevel})</span>
                        ) : (
                          '(Unchanged)'
                        )}
                      </p>
                    </div>

                    <div>
                      <p className="text-[11px] text-emerald-700 font-semibold">Redness</p>
                      <p className="font-bold text-emerald-950 mt-0.5">
                        {compareObsA.redness} &rarr; {compareObsB.redness}
                      </p>
                    </div>

                    <div>
                      <p className="text-[11px] text-emerald-700 font-semibold">Swelling</p>
                      <p className="font-bold text-emerald-950 mt-0.5">
                        {compareObsA.swelling} &rarr; {compareObsB.swelling}
                      </p>
                    </div>

                    <div>
                      <p className="text-[11px] text-emerald-700 font-semibold">Discharge</p>
                      <p className="font-bold text-emerald-950 mt-0.5 truncate">
                        {compareObsA.discharge} &rarr; {compareObsB.discharge}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="mt-5 flex justify-end">
              <button
                onClick={() => setShowCompareModal(false)}
                className="px-5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
              >
                Close Comparison
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: FULL SIZE PHOTO LIGHTBOX */}
      {previewPhotoUrl && (
        <div
          onClick={() => setPreviewPhotoUrl(null)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 cursor-pointer"
        >
          <div className="relative max-w-3xl max-h-[90vh]">
            <img
              src={previewPhotoUrl}
              alt="Full Size View"
              className="max-w-full max-h-[85vh] rounded-2xl object-contain shadow-2xl"
            />
            <button
              onClick={() => setPreviewPhotoUrl(null)}
              className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black"
            >
              <i className="fas fa-xmark"></i>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default WoundMonitor;
