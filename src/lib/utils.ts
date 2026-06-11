import { Frequency } from './types';

export const formatDate = (value?: string | null) => {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
};

export const parseDate = (value: string | Date) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return date.toISOString().slice(0, 10);
};

export const addFrequencyMonths = (dateValue: string, frequency: Frequency) => {
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return dateValue;
  const monthsToAdd = frequency === 'Monthly' ? 1 : frequency === 'Quarterly' ? 3 : frequency === 'Half-Yearly' ? 6 : 12;
  date.setMonth(date.getMonth() + monthsToAdd);
  return date.toISOString().slice(0, 10);
};

export const getStatus = (nextDueDate: string) => {
  const today = new Date();
  const due = new Date(nextDueDate);
  if (Number.isNaN(due.getTime())) return 'Active';
  const diff = due.getTime() - today.setHours(0, 0, 0, 0);
  if (diff < 0) return 'Overdue';
  const days = Math.ceil(diff / (1000 * 60 * 60 * 24));
  if (days <= 7) return 'Due Soon';
  return 'Active';
};

export const getStatusColor = (status: string) => {
  if (status === 'Overdue') return 'status-red';
  if (status === 'Due Soon') return 'status-orange';
  return 'status-green';
};

export const getStartOfToday = () => {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return now.toISOString().slice(0, 10);
};

export const getEndOfWeek = () => {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  now.setDate(now.getDate() + 6);
  return now.toISOString().slice(0, 10);
};

export const getEndOfMonth = () => {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  now.setMonth(now.getMonth() + 1, 0);
  return now.toISOString().slice(0, 10);
};
