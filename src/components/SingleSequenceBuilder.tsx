import React, { useState, useEffect } from 'react';
import {
  Play,
  Square,
  Plus,
  Trash2,
  ListOrdered,
  AlertTriangle,
  Save,
  FolderOpen,
  Check,
  Activity,
  FilePlus,
  X,
  ShieldAlert,
} from 'lucide-react';
import {
  SingleSequenceStep,
  SingleSequenceRecipe,
  SingleSequenceProgress,
  TelemetryPoint,
  OperationMode,
  SetpointValues,
  formatVoltage,
  formatCurrent,
} from '../types/scada';
import { LiveChart } from './LiveChart';

interface SingleSequenceBuilderProps {
  connected: boolean;
  outputState: boolean;
  currentMode: OperationMode;
  onRunSequence: (steps: SingleSequenceStep[], cycles: number) => void;
  onStopSequence: () => void;
  isRunning: boolean;
  progress?: SingleSequenceProgress | null;
  telemetry: TelemetryPoint;
  telemetryHistory?: TelemetryPoint[];
  onClearChartData?: () => void;
  maxVoltage?: number;
  maxCurrent?: number;
  setpoints?: SetpointValues;
}

const DEFAULT_SINGLE_PRESETS: SingleSequenceRecipe[] = [
  {
    id: 'single_preset_burn_in_12v',
    name: '12V Burn-In Test (10s)',
    description: 'Single PS 12.0V / 2.0A burn-in endurance test',
    cycles: 1,
    steps: [
      {
        id: 'sstep_1',
        stepNumber: 1,
        durationSeconds: 10,
        vSet: 12.0,
        iSet: 2.0,
      },
    ],
  },
  {
    id: 'single_preset_voltage_ramp',
    name: '3-Step Ramp (5V -> 12V -> 24V)',
    description: 'Single PS step-up voltage test: 5V, 12V, and 24V',
    cycles: 2,
    steps: [
      {
        id: 'sstep_ramp_1',
        stepNumber: 1,
        durationSeconds: 10,
        vSet: 5.0,
        iSet: 1.0,
      },
      {
        id: 'sstep_ramp_2',
        stepNumber: 2,
        durationSeconds: 10,
        vSet: 12.0,
        iSet: 1.5,
      },
      {
        id: 'sstep_ramp_3',
        stepNumber: 3,
        durationSeconds: 15,
        vSet: 24.0,
        iSet: 2.0,
      },
    ],
  },
  {
    id: 'cv_preset_step_test',
    name: 'CV Voltage Step Test (12V -> 24V)',
    description: 'CV Mode automated voltage step test',
    mode: 'CV',
    cycles: 1,
    steps: [
      { id: 'cv_step_1', stepNumber: 1, durationSeconds: 10, vSet: 12.0, iSet: 0 },
      { id: 'cv_step_2', stepNumber: 2, durationSeconds: 10, vSet: 24.0, iSet: 0 },
    ],
  },
  {
    id: 'cc_preset_step_test',
    name: 'CC Current Step Test (2A -> 5A)',
    description: 'CC Mode automated current step test',
    mode: 'CC',
    cycles: 1,
    steps: [
      { id: 'cc_step_1', stepNumber: 1, durationSeconds: 10, vSet: 0, iSet: 2.0 },
      { id: 'cc_step_2', stepNumber: 2, durationSeconds: 10, vSet: 0, iSet: 5.0 },
    ],
  },
];

const LOCAL_STORAGE_SINGLE_RECIPES_KEY = 'joma_loadxsp_single_saved_sequences_v1';

const StepDurationInput: React.FC<{
  durationSeconds: number;
  disabled: boolean;
  onChange: (totalSeconds: number) => void;
}> = ({ durationSeconds, disabled, onChange }) => {
  const currentTotal = Math.max(1, Math.round(durationSeconds || 1));
  const [h, setH] = useState(() => String(Math.floor(currentTotal / 3600)));
  const [m, setM] = useState(() => String(Math.floor((currentTotal % 3600) / 60)));
  const [s, setS] = useState(() => String(currentTotal % 60));

  useEffect(() => {
    const tot = Math.max(1, Math.round(durationSeconds || 1));
    setH(String(Math.floor(tot / 3600)));
    setM(String(Math.floor((tot % 3600) / 60)));
    setS(String(tot % 60));
  }, [durationSeconds]);

  const commit = (newH: string, newM: string, newS: string) => {
    const numH = Math.max(0, parseInt(newH, 10) || 0);
    const numM = Math.max(0, Math.min(59, parseInt(newM, 10) || 0));
    const numS = Math.max(0, Math.min(59, parseInt(newS, 10) || 0));
    const total = numH * 3600 + numM * 60 + numS;
    onChange(Math.max(1, total));
  };

  const inputStyle: React.CSSProperties = {
    width: '54px',
    background: disabled ? '#f1f5f9' : '#ffffff',
    border: '1px solid #cbd5e1',
    borderRadius: '6px',
    padding: '6px 4px',
    fontFamily: 'var(--font-mono)',
    fontSize: '0.88rem',
    fontWeight: 800,
    textAlign: 'center',
    color: '#0f172a',
  };

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <span style={{ fontSize: '0.62rem', fontWeight: 800, color: '#64748b', marginBottom: '2px' }}>HRS</span>
        <input
          type="number"
          min="0"
          value={h}
          onChange={(e) => {
            setH(e.target.value);
            commit(e.target.value, m, s);
          }}
          disabled={disabled}
          style={inputStyle}
        />
      </div>
      <span style={{ fontWeight: 800, color: '#94a3b8', marginTop: '14px' }}>:</span>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <span style={{ fontSize: '0.62rem', fontWeight: 800, color: '#64748b', marginBottom: '2px' }}>MIN</span>
        <input
          type="number"
          min="0"
          max="59"
          value={m}
          onChange={(e) => {
            setM(e.target.value);
            commit(h, e.target.value, s);
          }}
          disabled={disabled}
          style={inputStyle}
        />
      </div>
      <span style={{ fontWeight: 800, color: '#94a3b8', marginTop: '14px' }}>:</span>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <span style={{ fontSize: '0.62rem', fontWeight: 800, color: '#64748b', marginBottom: '2px' }}>SEC</span>
        <input
          type="number"
          min="0"
          max="59"
          value={s}
          onChange={(e) => {
            setS(e.target.value);
            commit(h, m, e.target.value);
          }}
          disabled={disabled}
          style={inputStyle}
        />
      </div>
      <span style={{ fontSize: '0.75rem', color: '#64748b', fontFamily: 'var(--font-mono)', fontWeight: 700, marginTop: '14px', marginLeft: '4px', whiteSpace: 'nowrap' }}>
        ({currentTotal}s)
      </span>
    </div>
  );
};

function formatRemainingTime(totalSec: number): string {
  if (totalSec <= 0) return '0s';
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}h ${m}m ${s}s`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

export const SingleSequenceBuilder: React.FC<SingleSequenceBuilderProps> = ({
  connected,
  outputState,
  currentMode,
  onRunSequence,
  onStopSequence,
  isRunning,
  progress,
  telemetry,
  telemetryHistory = [],
  onClearChartData,
  maxVoltage = 60.0,
  maxCurrent = 30.0,
  setpoints,
}) => {
  const [limitWarning, setLimitWarning] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'success' | 'info'; text: string } | null>(null);
  const [cycles, setCycles] = useState<number | string>(1);

  const [steps, setSteps] = useState<SingleSequenceStep[]>([
    {
      id: 'sstep_init_1',
      stepNumber: 1,
      durationSeconds: 10,
      vSet: 12.0,
      iSet: 2.0,
    },
  ]);

  const [savedRecipes, setSavedRecipes] = useState<SingleSequenceRecipe[]>([]);
  const [selectedRecipeId, setSelectedRecipeId] = useState<string>('');
  const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);
  const [newRecipeName, setNewRecipeName] = useState('');
  const [newRecipeDesc, setNewRecipeDesc] = useState('');

  const isPsMode = currentMode === 'PS_MODE';
  const isCvMode = currentMode === 'CV';
  const isCcMode = currentMode === 'CC';
  const isSupportedMode = isPsMode || isCvMode || isCcMode;
  const activeModeKey: 'PS_MODE' | 'CV' | 'CC' = isCvMode ? 'CV' : isCcMode ? 'CC' : 'PS_MODE';
  const modeDisplayLabel = isCvMode ? 'CV Mode' : isCcMode ? 'CC Mode' : 'Single PS';

  useEffect(() => {
    loadSavedRecipes();
  }, []);

  useEffect(() => {
    if (!isSupportedMode) return;
    setSelectedRecipeId('');
    setLimitWarning(null);
    setSteps([
      {
        id: `sstep_init_${Date.now()}`,
        stepNumber: 1,
        durationSeconds: 10,
        vSet: isCcMode ? 0 : 12.0,
        iSet: isCvMode ? 0 : 2.0,
      },
    ]);
  }, [currentMode]);

  const loadSavedRecipes = async () => {
    let recipes: SingleSequenceRecipe[] = [];

    try {
      if (window.electronAPI?.db?.getSingleRecipes) {
        const dbRecipes = await window.electronAPI.db.getSingleRecipes();
        if (dbRecipes && Array.isArray(dbRecipes) && dbRecipes.length > 0) {
          recipes = dbRecipes;
        }
      }
    } catch (err) {
      console.warn('Could not read sequence recipes from Electron DB, falling back to localStorage:', err);
    }

    try {
      const stored = localStorage.getItem(LOCAL_STORAGE_SINGLE_RECIPES_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const existingIds = new Set(recipes.map((r) => r.id));
          for (const item of parsed) {
            if (!existingIds.has(item.id)) {
              recipes.push(item);
            }
          }
        }
      }
    } catch (_) {}

    const existingIds = new Set(recipes.map((r) => r.id));
    for (const preset of DEFAULT_SINGLE_PRESETS) {
      if (!existingIds.has(preset.id) && (recipes.length === 0 || preset.mode === 'CV' || preset.mode === 'CC')) {
        const hasModePreset = recipes.some((r) => (r.mode ?? 'PS_MODE') === (preset.mode ?? 'PS_MODE'));
        if (!hasModePreset) {
          recipes.push(preset);
        }
      }
    }

    if (recipes.length === 0) {
      recipes = [...DEFAULT_SINGLE_PRESETS];
      localStorage.setItem(LOCAL_STORAGE_SINGLE_RECIPES_KEY, JSON.stringify(recipes));
    }

    setSavedRecipes(recipes);
  };

  const modeRecipes = savedRecipes.filter((r) => (r.mode ?? 'PS_MODE') === activeModeKey);

  const handleSelectRecipe = (recipeId: string) => {
    setSelectedRecipeId(recipeId);
    if (!recipeId) return;

    const found = modeRecipes.find((r) => r.id === recipeId);
    if (found) {
      setCycles(found.cycles || 1);
      setSteps(
        found.steps.map((s, idx) => ({
          ...s,
          id: s.id || `sstep_${Date.now()}_${idx}`,
          stepNumber: idx + 1,
        }))
      );
      setFeedbackMsg({
        type: 'info',
        text: `Loaded sequence: "${found.name}" (${found.steps.length} steps, ${found.cycles} cycles)`,
      });
      setTimeout(() => setFeedbackMsg(null), 4000);
    }
  };

  const handleSaveRecipe = async () => {
    const trimmedName = newRecipeName.trim();
    if (!trimmedName) {
      alert('Please enter a name for this Single PS test sequence.');
      return;
    }

    const sanitizedSteps: SingleSequenceStep[] = steps.map((s, idx) => ({
      id: s.id || `sstep_${idx + 1}`,
      stepNumber: idx + 1,
      durationSeconds: Math.max(1, parseFloat(String(s.durationSeconds)) || 1),
      vSet: parseFloat(String(s.vSet)) || 0,
      iSet: parseFloat(String(s.iSet)) || 0,
    }));

    const sanitizedCycles = Math.max(1, parseInt(String(cycles), 10) || 1);

    const newRecipe: SingleSequenceRecipe = {
      id: `single_recipe_${Date.now()}`,
      name: trimmedName,
      description: newRecipeDesc.trim(),
      mode: activeModeKey,
      cycles: sanitizedCycles,
      steps: sanitizedSteps,
    };

    try {
      if (window.electronAPI?.db?.saveSingleRecipe) {
        await window.electronAPI.db.saveSingleRecipe(newRecipe);
      }
    } catch (err) {
      console.warn('Failed saving sequence recipe to Electron DB:', err);
    }

    const updated = [...savedRecipes.filter((r) => !(r.name === trimmedName && (r.mode ?? 'PS_MODE') === activeModeKey)), newRecipe];
    setSavedRecipes(updated);
    setSelectedRecipeId(newRecipe.id);
    localStorage.setItem(LOCAL_STORAGE_SINGLE_RECIPES_KEY, JSON.stringify(updated));

    setIsSaveModalOpen(false);
    setNewRecipeName('');
    setNewRecipeDesc('');

    setFeedbackMsg({
      type: 'success',
      text: `Single PS sequence "${trimmedName}" saved successfully!`,
    });
    setTimeout(() => setFeedbackMsg(null), 4000);
  };

  const handleDeleteRecipe = async (recipeId: string) => {
    const found = savedRecipes.find((r) => r.id === recipeId);
    if (!found) return;

    if (!confirm(`Are you sure you want to delete the saved sequence "${found.name}"?`)) {
      return;
    }

    try {
      if (window.electronAPI?.db?.deleteSingleRecipe) {
        await window.electronAPI.db.deleteSingleRecipe(recipeId);
      }
    } catch (_) {}

    const updated = savedRecipes.filter((r) => r.id !== recipeId);
    setSavedRecipes(updated);
    if (selectedRecipeId === recipeId) {
      setSelectedRecipeId('');
    }
    localStorage.setItem(LOCAL_STORAGE_SINGLE_RECIPES_KEY, JSON.stringify(updated));

    setFeedbackMsg({
      type: 'info',
      text: `Sequence "${found.name}" deleted.`,
    });
    setTimeout(() => setFeedbackMsg(null), 3000);
  };

  const handleNewSequence = () => {
    setSelectedRecipeId('');
    setCycles(1);
    setSteps([
      {
        id: `sstep_${Date.now()}`,
        stepNumber: 1,
        durationSeconds: 10,
        vSet: isCcMode ? 0 : 12.0,
        iSet: isCvMode ? 0 : 2.0,
      },
    ]);
    setFeedbackMsg({ type: 'info', text: `Started fresh ${modeDisplayLabel} sequence.` });
    setTimeout(() => setFeedbackMsg(null), 3000);
  };

  const handleAddStep = () => {
    const nextNum = steps.length + 1;
    setSteps((prev) => [
      ...prev,
      {
        id: `sstep_${Date.now()}`,
        stepNumber: nextNum,
        durationSeconds: 10,
        vSet: isCcMode ? 0 : 12.0,
        iSet: isCvMode ? 0 : 2.0,
      },
    ]);
  };

  const handleRemoveStep = (id: string) => {
    setSteps((prev) =>
      prev
        .filter((s) => s.id !== id)
        .map((s, idx) => ({ ...s, stepNumber: idx + 1 }))
    );
  };

  const handleUpdateStep = (id: string, field: 'durationSeconds' | 'vSet' | 'iSet', val: any) => {
    const numVal = parseFloat(val);
    if (!isNaN(numVal)) {
      if (field === 'vSet' && numVal > maxVoltage) {
        const limitName = isPsMode ? 'Vset_RANGE_PS' : 'V_MAX';
        setLimitWarning(`⚠️ Warning: Voltage setpoint cannot exceed ${limitName} limit (${maxVoltage} V). Input blocked.`);
        return;
      }
      if (field === 'iSet' && numVal > maxCurrent) {
        const limitName = isPsMode ? 'Iset_RANGE_PS' : 'I_SET_RANGE_CC / I_MAX';
        setLimitWarning(`⚠️ Warning: Current setpoint cannot exceed ${limitName} limit (${maxCurrent} A). Input blocked.`);
        return;
      }
    }
    setLimitWarning(null);
    setSteps((prev) =>
      prev.map((s) => (s.id === id ? { ...s, [field]: val } : s))
    );
  };

  const handleStartSequence = () => {
    if (!isSupportedMode) {
      setLimitWarning(`⚠️ Cannot start sequence: Unsupported mode (${currentMode}). Requires PS_MODE, CV, or CC.`);
      return;
    }

    for (const s of steps) {
      const v = parseFloat(String(s.vSet)) || 0;
      const i = parseFloat(String(s.iSet)) || 0;

      if ((isPsMode || isCvMode) && (v < 0 || v > maxVoltage)) {
        const limitName = isPsMode ? 'Vset_RANGE_PS' : 'V_MAX';
        setLimitWarning(`⚠️ Cannot start sequence: Step ${s.stepNumber} voltage (${v}V) exceeds ${limitName} limit (${maxVoltage} V).`);
        return;
      }
      if ((isPsMode || isCcMode) && (i < 0 || i > maxCurrent)) {
        const limitName = isPsMode ? 'Iset_RANGE_PS' : 'I_SET_RANGE_CC / I_MAX';
        setLimitWarning(`⚠️ Cannot start sequence: Step ${s.stepNumber} current (${i}A) exceeds ${limitName} limit (${maxCurrent} A).`);
        return;
      }
    }

    setLimitWarning(null);

    const sanitizedSteps: SingleSequenceStep[] = steps.map((s) => ({
      id: s.id,
      stepNumber: s.stepNumber,
      durationSeconds: Math.max(1, parseFloat(String(s.durationSeconds)) || 1),
      vSet: parseFloat(String(s.vSet)) || 0,
      iSet: parseFloat(String(s.iSet)) || 0,
    }));
    const sanitizedCycles = Math.max(1, parseInt(String(cycles), 10) || 1);
    onRunSequence(sanitizedSteps, sanitizedCycles);
  };

  const isRunningOrInit = isRunning || progress?.status === 'INITIALIZING' || progress?.status === 'RUNNING';
  const isStartDisabled = !connected || outputState || isRunningOrInit || steps.length === 0 || !isSupportedMode;
  const isStopDisabled = !isRunningOrInit;

  return (
    <div style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Top Header & Recipe Management Card */}
      <div className="card-panel" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '14px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{
            padding: '10px',
            background: '#eff6ff',
            border: '1px solid #bfdbfe',
            borderRadius: '10px',
            color: '#2563eb',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}>
            <ListOrdered size={22} />
          </div>
          <div>
            <h2 style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
              Automated Test Sequence Builder ({modeDisplayLabel})
            </h2>
            <p style={{ fontSize: '0.78rem', color: '#64748b', fontWeight: 600, marginTop: '2px' }}>
              {isCvMode
                ? 'Configurable multi-step CV_VOLT execution (CV Mode)'
                : isCcMode
                  ? 'Configurable multi-step I_TARGET (I_SET_ROW_CC) execution (CC Mode)'
                  : 'Configurable multi-step V_SET_PS & I_SET_PS execution (HW Mode 15)'}
            </p>
          </div>
        </div>

        {/* Controls Bar */}
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px' }}>
          {/* Load Saved Sequence Dropdown */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            background: '#f8fafc',
            border: '1px solid #cbd5e1',
            padding: '4px 8px',
            borderRadius: '8px',
          }}>
            <FolderOpen size={16} style={{ color: '#0284c7' }} />
            <select
              value={selectedRecipeId}
              onChange={(e) => handleSelectRecipe(e.target.value)}
              disabled={isRunningOrInit}
              style={{
                background: 'transparent',
                border: 'none',
                fontSize: '0.8rem',
                fontWeight: 700,
                color: '#0f172a',
                padding: '4px',
                cursor: 'pointer',
                maxWidth: '210px',
                outline: 'none',
              }}
            >
              <option value="">-- Load Saved Sequence --</option>
              {modeRecipes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.steps.length} steps)
                </option>
              ))}
            </select>

            {selectedRecipeId && (
              <button
                onClick={() => handleDeleteRecipe(selectedRecipeId)}
                disabled={isRunningOrInit}
                title="Delete this saved sequence"
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#94a3b8',
                  cursor: 'pointer',
                  padding: '4px',
                  display: 'flex',
                  alignItems: 'center',
                }}
              >
                <Trash2 size={14} />
              </button>
            )}
          </div>

          {/* Save Sequence Button */}
          <button
            onClick={() => {
              setNewRecipeName(
                selectedRecipeId
                  ? savedRecipes.find((r) => r.id === selectedRecipeId)?.name || ''
                  : `Single PS Sequence ${new Date().toLocaleDateString()}`
              );
              setIsSaveModalOpen(true);
            }}
            disabled={isRunningOrInit || steps.length === 0}
            className="btn-primary"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 14px',
              fontSize: '0.8rem',
              borderRadius: '8px',
              opacity: isRunningOrInit || steps.length === 0 ? 0.5 : 1,
            }}
          >
            <Save size={15} />
            <span>Save Sequence</span>
          </button>

          {/* New Sequence Button */}
          <button
            onClick={handleNewSequence}
            disabled={isRunningOrInit}
            className="btn-chart-action"
            style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 12px', fontSize: '0.8rem' }}
          >
            <FilePlus size={15} />
            <span>New</span>
          </button>

          {/* Add Step Button */}
          <button
            onClick={handleAddStep}
            disabled={isRunningOrInit}
            className="btn-chart-action"
            style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 12px', fontSize: '0.8rem' }}
          >
            <Plus size={15} />
            <span>Add Step</span>
          </button>

          {/* Cycles Input */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            background: '#f8fafc',
            border: '1px solid #cbd5e1',
            padding: '4px 10px',
            borderRadius: '8px',
            fontSize: '0.8rem',
            fontWeight: 700,
          }}>
            <span style={{ color: '#475569' }}>Cycles:</span>
            <input
              type="number"
              min="1"
              max="1000"
              value={cycles}
              onChange={(e) => setCycles(e.target.value)}
              disabled={isRunningOrInit}
              style={{
                width: '64px',
                background: '#ffffff',
                border: '1px solid #cbd5e1',
                borderRadius: '6px',
                padding: '4px 6px',
                textAlign: 'center',
                fontFamily: 'var(--font-mono)',
                fontWeight: 800,
                fontSize: '0.88rem',
                color: '#0f172a',
              }}
            />
          </div>

          {/* START & STOP Buttons */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              disabled={isStartDisabled}
              onClick={handleStartSequence}
              title={
                !connected
                  ? 'Hardware is disconnected'
                  : outputState
                  ? 'Turn Output OFF first to start test sequence'
                  : currentMode !== 'PS_MODE'
                  ? `Requires Single PS Mode (HW Mode 15). Current: ${currentMode}`
                  : isRunningOrInit
                  ? 'Sequence is currently active'
                  : 'Start Automated Single PS Sequence'
              }
              style={{
                padding: '8px 16px',
                borderRadius: '8px',
                border: 'none',
                fontWeight: 800,
                fontSize: '0.8rem',
                letterSpacing: '0.5px',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                cursor: isStartDisabled ? 'not-allowed' : 'pointer',
                background: isStartDisabled ? '#e2e8f0' : '#16a34a',
                color: isStartDisabled ? '#94a3b8' : '#ffffff',
              }}
            >
              <Play size={15} fill="currentColor" />
              <span>START</span>
            </button>

            <button
              disabled={isStopDisabled}
              onClick={onStopSequence}
              title={isStopDisabled ? 'No active sequence running' : 'Safely Stop Test Sequence & Turn Output OFF'}
              style={{
                padding: '8px 16px',
                borderRadius: '8px',
                border: 'none',
                fontWeight: 800,
                fontSize: '0.8rem',
                letterSpacing: '0.5px',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                cursor: isStopDisabled ? 'not-allowed' : 'pointer',
                background: isStopDisabled ? '#e2e8f0' : '#dc2626',
                color: isStopDisabled ? '#94a3b8' : '#ffffff',
              }}
            >
              <Square size={15} fill="currentColor" />
              <span>STOP</span>
            </button>
          </div>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedbackMsg && (
        <div style={{
          padding: '10px 14px',
          borderRadius: '8px',
          fontSize: '0.82rem',
          fontWeight: 700,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: feedbackMsg.type === 'success' ? '#ecfdf5' : '#eff6ff',
          border: `1px solid ${feedbackMsg.type === 'success' ? '#86efac' : '#93c5fd'}`,
          color: feedbackMsg.type === 'success' ? '#065f46' : '#1e40af',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Check size={16} />
            <span>{feedbackMsg.text}</span>
          </div>
          <button
            onClick={() => setFeedbackMsg(null)}
            style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontWeight: 800, color: 'inherit' }}
          >
            ✕
          </button>
        </div>
      )}

      {/* Hardware Interlock Banner */}
      {connected && !isSupportedMode && (
        <div style={{
          background: '#fffbeb',
          border: '1px solid #fcd34d',
          color: '#92400e',
          padding: '10px 14px',
          borderRadius: '8px',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          fontSize: '0.82rem',
          fontWeight: 700,
        }}>
          <ShieldAlert size={18} style={{ color: '#d97706', flexShrink: 0 }} />
          <span>
            ⚠️ <strong>Hardware Interlock:</strong> Sequence execution requires CV Mode, CC Mode, or Single Power Supply Mode. Current mode: {currentMode}.
          </span>
        </div>
      )}

      {/* Limit Warning Banner */}
      {limitWarning && (
        <div style={{
          background: '#fffbeb',
          border: '1px solid #fcd34d',
          color: '#92400e',
          padding: '10px 14px',
          borderRadius: '8px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontSize: '0.82rem',
          fontWeight: 700,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <AlertTriangle size={18} style={{ color: '#d97706', flexShrink: 0 }} />
            <span>{limitWarning}</span>
          </div>
          <button
            onClick={() => setLimitWarning(null)}
            style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontWeight: 800, color: '#92400e' }}
          >
            ✕
          </button>
        </div>
      )}

      {/* Live Single PS Telemetry Summary Bar */}
      <div style={{
        background: '#0f172a',
        color: '#ffffff',
        borderRadius: '10px',
        padding: '14px 18px',
        border: '1px solid #1e293b',
      }}>
        <div style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '10px',
          borderBottom: '1px solid #1e293b',
          paddingBottom: '10px',
          marginBottom: '12px',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Activity size={16} style={{ color: outputState ? '#4ade80' : '#64748b' }} />
            <span style={{ fontSize: '0.78rem', fontWeight: 800, letterSpacing: '0.6px', textTransform: 'uppercase', color: '#e2e8f0' }}>
              Live {modeDisplayLabel} Hardware Telemetry
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.78rem' }}>
            <span style={{ color: '#94a3b8', fontWeight: 600 }}>Output State:</span>
            <span style={{
              padding: '2px 10px',
              borderRadius: '6px',
              fontFamily: 'var(--font-mono)',
              fontWeight: 800,
              fontSize: '0.74rem',
              background: outputState ? '#052e16' : '#1e293b',
              color: outputState ? '#4ade80' : '#94a3b8',
              border: `1px solid ${outputState ? '#15803d' : '#334155'}`,
            }}>
              {outputState ? 'ACTIVE (ON)' : 'STANDBY (OFF)'}
            </span>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
          <div style={{ background: '#020617', borderRadius: '8px', padding: '10px 14px', border: '1px solid rgba(56, 189, 248, 0.25)' }}>
            <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#38bdf8', textTransform: 'uppercase' }}>Voltage (VMON)</div>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginTop: '4px' }}>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '1.5rem', fontWeight: 800, color: '#7dd3fc' }}>
                {formatVoltage(telemetry.vmon)}
              </span>
              <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#64748b' }}>V</span>
            </div>
          </div>

          <div style={{ background: '#020617', borderRadius: '8px', padding: '10px 14px', border: '1px solid rgba(74, 222, 128, 0.25)' }}>
            <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#4ade80', textTransform: 'uppercase' }}>Current (IMON)</div>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginTop: '4px' }}>
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '1.5rem', fontWeight: 800, color: '#86efac' }}>
                {formatCurrent(telemetry.imon)}
              </span>
              <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#64748b' }}>A</span>
            </div>
          </div>
        </div>
      </div>

      {/* Live Sequence Progress Banner */}
      {progress && progress.status !== 'IDLE' && (
        <div style={{
          padding: '12px 16px',
          borderRadius: '10px',
          border: `1.5px solid ${
            progress.status === 'RUNNING'
              ? '#7dd3fc'
              : progress.status === 'ERROR'
              ? '#fda4af'
              : progress.status === 'COMPLETED'
              ? '#86efac'
              : '#cbd5e1'
          }`,
          background:
            progress.status === 'RUNNING'
              ? '#f0f9ff'
              : progress.status === 'ERROR'
              ? '#fff1f2'
              : progress.status === 'COMPLETED'
              ? '#ecfdf5'
              : '#f8fafc',
          color:
            progress.status === 'RUNNING'
              ? '#0c4a6e'
              : progress.status === 'ERROR'
              ? '#9f1239'
              : progress.status === 'COMPLETED'
              ? '#065f46'
              : '#334155',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          fontSize: '0.85rem',
          fontWeight: 700,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{
              width: '10px',
              height: '10px',
              borderRadius: '50%',
              background:
                progress.status === 'RUNNING'
                  ? '#0284c7'
                  : progress.status === 'ERROR'
                  ? '#e11d48'
                  : '#16a34a',
            }} />
            <span style={{ fontWeight: 800, textTransform: 'uppercase' }}>Status: {progress.status}</span>
            {progress.errorMsg && (
              <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem', color: '#be123c' }}>
                [{progress.errorMsg}]
              </span>
            )}
          </div>

          {progress.status === 'RUNNING' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '20px', fontFamily: 'var(--font-mono)', fontWeight: 800 }}>
              <div>
                Cycle: <span style={{ color: '#0284c7' }}>{progress.currentCycle} / {progress.totalCycles}</span>
              </div>
              <div>
                Step: <span style={{ color: '#0284c7' }}>{progress.currentStepIndex + 1} / {progress.totalSteps}</span>
              </div>
              <div style={{
                background: '#ffffff',
                padding: '4px 12px',
                borderRadius: '8px',
                border: '1px solid #bae6fd',
                color: '#0369a1',
              }}>
                Remaining: <span style={{ fontSize: '0.95rem', fontWeight: 900 }}>{formatRemainingTime(progress.stepRemainingSeconds)}</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Steps Table */}
      <div className="card-panel" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.88rem' }}>
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: '1.5px solid #cbd5e1', color: '#334155', fontSize: '0.76rem', fontWeight: 800, textTransform: 'uppercase' }}>
                <th style={{ padding: '12px 16px' }}>Step #</th>
                <th style={{ padding: '12px 16px' }}>Duration (Hrs : Min : Sec)</th>
                {(isPsMode || isCvMode) && (
                  <th style={{ padding: '12px 16px', color: '#0369a1' }}>
                    {isCvMode ? 'V_SET (V)' : 'V_SET_PS (V)'} [Max: {maxVoltage}V]
                  </th>
                )}
                {(isPsMode || isCcMode) && (
                  <th style={{ padding: '12px 16px', color: '#0369a1' }}>
                    {isCcMode ? 'I_TARGET (A)' : 'I_SET_PS (A)'} [Max: {maxCurrent}A]
                  </th>
                )}
                <th style={{ padding: '12px 16px', textAlign: 'right' }}>Delete</th>
              </tr>
            </thead>
            <tbody>
              {steps.map((s, idx) => {
                const isCurrentStepRunning = progress?.status === 'RUNNING' && progress.currentStepIndex === idx;
                return (
                  <tr
                    key={s.id}
                    style={{
                      borderBottom: '1px solid #e2e8f0',
                      background: isCurrentStepRunning ? '#e0f2fe' : '#ffffff',
                      fontWeight: isCurrentStepRunning ? 700 : 500,
                    }}
                  >
                    <td style={{ padding: '12px 16px', fontFamily: 'var(--font-mono)', fontWeight: 800, color: '#0369a1' }}>
                      Step {s.stepNumber}
                    </td>
                    <td style={{ padding: '12px 16px' }}>
                      <StepDurationInput
                        durationSeconds={parseFloat(String(s.durationSeconds)) || 1}
                        disabled={isRunningOrInit}
                        onChange={(val) => handleUpdateStep(s.id, 'durationSeconds', val)}
                      />
                    </td>
                    {(isPsMode || isCvMode) && (
                      <td style={{ padding: '12px 16px' }}>
                        <input
                          type="number"
                          step="0.001"
                          value={s.vSet}
                          onChange={(e) => handleUpdateStep(s.id, 'vSet', e.target.value)}
                          disabled={isRunningOrInit}
                          style={{
                            width: '130px',
                            background: isRunningOrInit ? '#f1f5f9' : '#ffffff',
                            border: '1px solid #cbd5e1',
                            borderRadius: '6px',
                            padding: '8px 10px',
                            fontFamily: 'var(--font-mono)',
                            fontSize: '0.9rem',
                            fontWeight: 800,
                            color: '#0369a1',
                          }}
                        />
                      </td>
                    )}
                    {(isPsMode || isCcMode) && (
                      <td style={{ padding: '12px 16px' }}>
                        <input
                          type="number"
                          step="0.001"
                          value={s.iSet}
                          onChange={(e) => handleUpdateStep(s.id, 'iSet', e.target.value)}
                          disabled={isRunningOrInit}
                          style={{
                            width: '130px',
                            background: isRunningOrInit ? '#f1f5f9' : '#ffffff',
                            border: '1px solid #cbd5e1',
                            borderRadius: '6px',
                            padding: '8px 10px',
                            fontFamily: 'var(--font-mono)',
                            fontSize: '0.9rem',
                            fontWeight: 800,
                            color: '#0369a1',
                          }}
                        />
                      </td>
                    )}
                    <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                      <button
                        onClick={() => handleRemoveStep(s.id)}
                        disabled={isRunningOrInit || steps.length <= 1}
                        title={steps.length <= 1 ? 'Cannot delete last step' : 'Delete step'}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: isRunningOrInit || steps.length <= 1 ? '#cbd5e1' : '#ef4444',
                          cursor: isRunningOrInit || steps.length <= 1 ? 'not-allowed' : 'pointer',
                          padding: '4px',
                        }}
                      >
                        <Trash2 size={18} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Real-time Telemetry Chart */}
      <LiveChart
        data={telemetryHistory}
        onClearData={onClearChartData}
        currentMode={currentMode}
        setpoints={setpoints}
      />

      {/* Save Sequence Modal */}
      {isSaveModalOpen && (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(15, 23, 42, 0.55)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          padding: '16px',
        }}>
          <div className="card-panel" style={{ maxWidth: '420px', width: '100%', padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #e2e8f0', paddingBottom: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#0369a1', fontWeight: 800, fontSize: '1rem' }}>
                <Save size={18} />
                <span>Save Single PS Sequence</span>
              </div>
              <button
                onClick={() => setIsSaveModalOpen(false)}
                style={{ background: 'transparent', border: 'none', color: '#64748b', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div>
                <label className="setpoint-label">Sequence Name *</label>
                <input
                  type="text"
                  value={newRecipeName}
                  onChange={(e) => setNewRecipeName(e.target.value)}
                  placeholder="e.g. 12V 10s Burn-In Test"
                  autoFocus
                  style={{
                    width: '100%',
                    marginTop: '4px',
                    padding: '8px 10px',
                    border: '1px solid #cbd5e1',
                    borderRadius: '6px',
                    fontSize: '0.88rem',
                    fontWeight: 700,
                  }}
                />
              </div>

              <div>
                <label className="setpoint-label">Description (Optional)</label>
                <textarea
                  value={newRecipeDesc}
                  onChange={(e) => setNewRecipeDesc(e.target.value)}
                  placeholder="Notes about test limits, device type, or duration..."
                  rows={2}
                  style={{
                    width: '100%',
                    marginTop: '4px',
                    padding: '8px 10px',
                    border: '1px solid #cbd5e1',
                    borderRadius: '6px',
                    fontSize: '0.82rem',
                    resize: 'none',
                  }}
                />
              </div>

              <div style={{
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: '6px',
                padding: '8px 12px',
                fontSize: '0.78rem',
                color: '#475569',
                display: 'flex',
                justifyContent: 'space-between',
              }}>
                <span>Steps to save: <strong>{steps.length}</strong></span>
                <span>Configured cycles: <strong>{cycles}</strong></span>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', borderTop: '1px solid #e2e8f0', paddingTop: '12px' }}>
              <button className="btn-chart-action" onClick={() => setIsSaveModalOpen(false)}>
                Cancel
              </button>
              <button className="btn-primary" onClick={handleSaveRecipe}>
                Save Sequence
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

