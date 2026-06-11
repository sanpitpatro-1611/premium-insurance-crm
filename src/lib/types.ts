export type Frequency = 'Monthly' | 'Quarterly' | 'Half-Yearly' | 'Yearly';
export type Company = 'LIC' | 'Star Health';

export interface ClientRecord {
  id: string;
  client_name: string;
  phone: string;
  policy_number: string;
  company: Company;
  premium: number;
  frequency: Frequency;
  last_paid_date: string | null;
  next_due_date: string;
  notes: string | null;
  created_at?: string;
}
