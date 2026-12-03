import { AppLanguage } from '../context/LanguageContext';
import {
  DeadlineDisplayMeta,
  classifySmartReminderTier,
  getDeadlineDisplayMeta,
  getDeadlineLocalDateISO,
  parseDeadlineTimestamp,
} from '../services/reminders';
import {
  TaskItem,
  TaskPriority,
  TaskStatus,
  formatDateIndo,
  formatLocalDateISO,
} from '../types/academic';
import {
  NumericValidationOptions,
  NumericValidationResult,
  normalizeNumericText,
  validateCourseSks,
  validateCurrentSemester,
  validateNumericInput,
  validateSimulatedSemesterSks,
  validateTargetGpa,
} from './numericInput';

export function formatDateLocalized(
  isoString: string,
  language: AppLanguage,
  includeTime = false,
): string {
  if (language === 'id') {
    return formatDateIndo(isoString, includeTime);
  }
  if (!isoString) return '-';
  const trimmed = isoString.trim();
  const hasTime = trimmed.includes('T') || /^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}/.test(trimmed);
  const normalized = hasTime ? trimmed.replace(/\s+/, 'T') : `${trimmed}T00:00:00`;
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) return isoString;

  const datePart = parsed.toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  if (!includeTime || !hasTime) return datePart;
  const timePart = parsed.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${datePart}, ${timePart}`;
}

export function getDeadlineDisplayMetaLocalized(
  task: TaskItem,
  nowMs: number,
  leadMinutes: number,
  language: AppLanguage,
): DeadlineDisplayMeta {
  const base = getDeadlineDisplayMeta(task, nowMs, leadMinutes);
  if (language === 'id') return base;

  const tier = classifySmartReminderTier(task, nowMs, leadMinutes);
  const deadlineMs = parseDeadlineTimestamp(task.deadline);
  const todayIso = formatLocalDateISO(new Date(nowMs));
  const deadlineDateIso = getDeadlineLocalDateISO(task.deadline);
  const isDueToday = tier !== 'completed' && tier !== 'overdue' && deadlineDateIso === todayIso;

  if (tier === 'completed') {
    return {
      ...base,
      badgeLabel: 'Completed',
      relativeText: 'Completed',
    };
  }

  if (tier === 'overdue') {
    const overdueMs = Math.max(0, nowMs - deadlineMs);
    const overdueMins = Math.round(overdueMs / 60_000);
    const overdueHours = Math.round(overdueMs / 3_600_000);
    const overdueDays = Math.floor(overdueMs / 86_400_000);
    const relativeText =
      overdueMins < 1
        ? 'Just passed'
        : overdueMins < 60
          ? `${overdueMins}m overdue`
          : overdueHours < 24
            ? `${overdueHours}h overdue`
            : `${overdueDays}d overdue`;
    return {
      ...base,
      badgeLabel: 'Overdue',
      relativeText,
    };
  }

  if (tier === 'due-now') {
    const diffMs = Math.max(0, deadlineMs - nowMs);
    const minsLeft = Math.round(diffMs / 60_000);
    const relativeText =
      minsLeft < 1
        ? 'Due now'
        : minsLeft < 60
          ? `in ${minsLeft}m`
          : `in ${Math.round(minsLeft / 60)}h`;
    return {
      ...base,
      badgeLabel: 'Due Soon',
      relativeText: isDueToday ? `Today · ${relativeText}` : relativeText,
    };
  }

  if (tier === 'h1') {
    const hoursLeft = Math.max(1, Math.round((deadlineMs - nowMs) / 3_600_000));
    return {
      ...base,
      badgeLabel: 'H-1',
      relativeText: isDueToday ? `Today · ${hoursLeft}h left` : `${hoursLeft}h left`,
    };
  }

  if (tier === 'h3') {
    const daysLeft = Math.max(2, Math.ceil((deadlineMs - nowMs) / 86_400_000));
    return {
      ...base,
      badgeLabel: `H-${daysLeft}`,
      relativeText: `${daysLeft} days left`,
    };
  }

  const diffDays = Number.isNaN(deadlineMs)
    ? 0
    : Math.max(1, Math.ceil((deadlineMs - nowMs) / 86_400_000));
  return {
    ...base,
    badgeLabel: 'Upcoming',
    relativeText: Number.isNaN(deadlineMs) ? 'Upcoming' : `${diffDays} days left`,
  };
}

export function getTaskStatusLabel(status: TaskStatus, language: AppLanguage): string {
  if (language === 'id') return status;
  return status;
}

export function getTaskPriorityLabel(priority: TaskPriority, language: AppLanguage): string {
  if (language === 'id') return priority;
  return priority;
}

function validateNumericLocalized(
  raw: string,
  idValidator: (val: string) => NumericValidationResult,
  enOptions: NumericValidationOptions,
  language: AppLanguage,
): NumericValidationResult {
  if (language === 'id') {
    return idValidator(raw);
  }
  const normalized = normalizeNumericText(raw);
  if (normalized === '') {
    return { ok: false, error: `${enOptions.label} cannot be empty.` };
  }
  const baseCheck = validateNumericInput(raw, enOptions);
  if (baseCheck.ok) return baseCheck;
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || !/^[+-]?(\d+(\.\d+)?|\.\d+)$/.test(normalized)) {
    return { ok: false, error: `${enOptions.label} must be a valid number.` };
  }
  if (enOptions.integer && !Number.isInteger(parsed)) {
    return { ok: false, error: `${enOptions.label} must be a whole number.` };
  }
  if (parsed < enOptions.min) {
    return {
      ok: false,
      error: `${enOptions.label} must be at least ${enOptions.integer ? enOptions.min : enOptions.min.toFixed(2)}.`,
    };
  }
  if (parsed > enOptions.max) {
    return {
      ok: false,
      error: `${enOptions.label} cannot exceed ${enOptions.integer ? enOptions.max : enOptions.max.toFixed(2)}.`,
    };
  }
  return baseCheck;
}

export function validateCurrentSemesterLocalized(
  raw: string,
  language: AppLanguage,
): NumericValidationResult {
  return validateNumericLocalized(
    raw,
    validateCurrentSemester,
    { label: 'Active semester', min: 1, max: 14, integer: true },
    language,
  );
}

export function validateTargetGpaLocalized(
  raw: string,
  language: AppLanguage,
): NumericValidationResult {
  return validateNumericLocalized(
    raw,
    validateTargetGpa,
    { label: 'Target GPA', min: 0, max: 4, integer: false, decimalPlaces: 2 },
    language,
  );
}

export function validateCourseSksLocalized(
  raw: string,
  language: AppLanguage,
): NumericValidationResult {
  return validateNumericLocalized(
    raw,
    validateCourseSks,
    { label: 'Course credits', min: 1, max: 12, integer: true },
    language,
  );
}

export function validateSimulatedSemesterSksLocalized(
  raw: string,
  language: AppLanguage,
): NumericValidationResult {
  return validateNumericLocalized(
    raw,
    validateSimulatedSemesterSks,
    { label: 'Next semester credits', min: 1, max: 30, integer: true },
    language,
  );
}

export function localizeAuthErrorCode(
  code: string | undefined,
  fallbackIdMessage: string | undefined,
  language: AppLanguage,
): string {
  if (language === 'id') {
    return fallbackIdMessage ?? 'Autentikasi gagal diproses. Silakan coba beberapa saat lagi.';
  }
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. Please check your credentials and try again.';
    case 'auth/email-already-in-use':
      return 'This email is already registered. Please sign in instead.';
    case 'auth/weak-password':
      return 'Password is too weak. Use at least 6 characters with letters and numbers.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/operation-not-allowed':
    case 'auth/configuration-not-found':
      return 'Email & password sign-in is currently disabled. Please use "Sign in with Google" to continue.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Google sign-in popup was closed before completion.';
    case 'auth/popup-blocked':
      return 'Sign-in popup was blocked by your browser. Please allow popups and try again.';
    case 'auth/network-request-failed':
      return 'Network connection interrupted while contacting authentication server.';
    case 'auth/too-many-requests':
      return 'Too many sign-in attempts. Please wait a moment before trying again.';
    default:
      return 'Authentication could not be completed. Please try again shortly.';
  }
}
