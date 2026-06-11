import { useEffect, useMemo, useRef, useState } from 'react';
import { ClientRecord, Company, Frequency } from '../lib/types';
import {
  addFrequencyMonths,
  formatDate,
  getEndOfMonth,
  getEndOfWeek,
  getStartOfToday,
  getStatus,
  getStatusColor,
  parseDate,
} from '../lib/utils';
import * as XLSX from 'xlsx';

const STORAGE_KEY = 'premium_crm_clients';
const PAGE_SIZE = 50;

const companyOptions: Company[] = ['LIC', 'Star Health'];
const frequencyOptions: Frequency[] = ['Monthly', 'Quarterly', 'Half-Yearly', 'Yearly'];
const fakeFirstNames = ['Aarav', 'Nisha', 'Rahul', 'Priya', 'Kavya', 'Rohan', 'Sana', 'Vikram', 'Ananya', 'Kartika'];
const fakeLastNames = ['Sharma', 'Mehta', 'Patel', 'Gupta', 'Nair', 'Iyer', 'Das', 'Joshi', 'Reddy', 'Chopra'];

const statusButtons = [
  { label: 'All Clients', value: 'all' },
  { label: 'LIC', value: 'LIC' },
  { label: 'Star Health', value: 'Star Health' },
  { label: 'Monthly', value: 'Monthly' },
  { label: 'Quarterly', value: 'Quarterly' },
  { label: 'Half-Yearly', value: 'Half-Yearly' },
  { label: 'Yearly', value: 'Yearly' },
  { label: 'Due Today', value: 'today' },
  { label: 'Due This Week', value: 'week' },
  { label: 'Due This Month', value: 'month' },
  { label: 'Overdue', value: 'overdue' },
];

const initialFormState = {
  client_name: '',
  phone: '',
  policy_number: '',
  company: 'LIC' as Company,
  premium: '',
  frequency: 'Monthly' as Frequency,
  last_paid_date: '',
  next_due_date: '',
  notes: '',
};

const createClientId = () => {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `client_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
};

const loadClients = (): ClientRecord[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ClientRecord[];
    return parsed.map((client) => ({
      ...client,
      id: client.id || createClientId(),
    }));
  } catch {
    return [];
  }
};

const persistClients = (clients: ClientRecord[]) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(clients));
};

export default function DashboardPage() {
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [search, setSearch] = useState('');
  const [selectedFilter, setSelectedFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'client_name' | 'next_due_date' | 'premium' | 'company'>('next_due_date');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<ClientRecord | null>(null);
  const [formState, setFormState] = useState(initialFormState);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState('');

  const today = useMemo(() => getStartOfToday(), []);
  const weekEnd = useMemo(() => getEndOfWeek(), []);
  const monthEnd = useMemo(() => getEndOfMonth(), []);

  useEffect(() => {
    setClients(loadClients());
  }, []);

  useEffect(() => {
    setPage(1);
  }, [search, selectedFilter, sortBy, sortDirection]);

  const filteredClients = useMemo(() => {
    let result = [...clients];

    if (search.trim()) {
      const query = search.trim().toLowerCase();
      result = result.filter(
        (client) =>
          client.client_name.toLowerCase().includes(query) ||
          client.phone.toLowerCase().includes(query) ||
          client.policy_number.toLowerCase().includes(query),
      );
    }

    if (selectedFilter === 'LIC' || selectedFilter === 'Star Health') {
      result = result.filter((client) => client.company === selectedFilter);
    }
    if (frequencyOptions.includes(selectedFilter as Frequency)) {
      result = result.filter((client) => client.frequency === selectedFilter);
    }
    if (selectedFilter === 'today') {
      result = result.filter((client) => client.next_due_date === today);
    }
    if (selectedFilter === 'week') {
      result = result.filter((client) => client.next_due_date >= today && client.next_due_date <= weekEnd);
    }
    if (selectedFilter === 'month') {
      result = result.filter((client) => client.next_due_date >= today && client.next_due_date <= monthEnd);
    }
    if (selectedFilter === 'overdue') {
      result = result.filter((client) => client.next_due_date < today);
    }

    const sorted = result.sort((a, b) => {
      if (sortBy === 'client_name') {
        return a.client_name.localeCompare(b.client_name);
      }
      if (sortBy === 'company') {
        return a.company.localeCompare(b.company);
      }
      if (sortBy === 'premium') {
        return a.premium - b.premium;
      }
      return a.next_due_date.localeCompare(b.next_due_date);
    });

    return sortDirection === 'asc' ? sorted : sorted.reverse();
  }, [clients, search, selectedFilter, today, weekEnd, monthEnd, sortBy, sortDirection]);

  const stats = useMemo(() => {
    const dueToday = clients.filter((client) => client.next_due_date === today).length;
    const dueWeek = clients.filter((client) => client.next_due_date >= today && client.next_due_date <= weekEnd).length;
    const dueMonth = clients.filter((client) => client.next_due_date >= today && client.next_due_date <= monthEnd).length;
    const overdue = clients.filter((client) => client.next_due_date < today).length;
    const active = clients.filter((client) => client.next_due_date > weekEnd).length;
    return {
      total: clients.length,
      dueToday,
      dueWeek,
      dueMonth,
      overdue,
      active,
    };
  }, [clients, today, weekEnd, monthEnd]);

  const pageCount = Math.max(1, Math.ceil(filteredClients.length / PAGE_SIZE));
  useEffect(() => {
    if (page > pageCount) {
      setPage(pageCount);
    }
  }, [pageCount, page]);

  const currentPageClients = useMemo(() => {
    const offset = (page - 1) * PAGE_SIZE;
    return filteredClients.slice(offset, offset + PAGE_SIZE);
  }, [filteredClients, page]);

  const updateClientList = (updatedClients: ClientRecord[]) => {
    setClients(updatedClients);
    persistClients(updatedClients);
  };

  const getSortIndicator = (column: string) => {
    if (sortBy !== column) return '↕';
    return sortDirection === 'asc' ? '▲' : '▼';
  };

  const toggleSort = (column: 'client_name' | 'next_due_date' | 'premium' | 'company') => {
    if (sortBy === column) {
      setSortDirection((current) => (current === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(column);
      setSortDirection('asc');
    }
  };

  const openModalForNewClient = () => {
    setEditingClient(null);
    setFormState(initialFormState);
    setModalOpen(true);
  };

  const clearAllClients = () => {
    if (!window.confirm('Remove all client records from localStorage? This cannot be undone.')) {
      return;
    }
    updateClientList([]);
  };

  const openEditModal = (client: ClientRecord) => {
    setEditingClient(client);
    setFormState({
      client_name: client.client_name,
      phone: client.phone,
      policy_number: client.policy_number,
      company: client.company,
      premium: String(client.premium),
      frequency: client.frequency,
      last_paid_date: client.last_paid_date ?? '',
      next_due_date: client.next_due_date,
      notes: client.notes ?? '',
    });
    setModalOpen(true);
  };

  const handleFormChange = (field: keyof typeof initialFormState, value: string) => {
    setFormState((prev) => ({ ...prev, [field]: value }));
  };

  const saveClient = async () => {
    setLoading(true);
    setError('');

    try {
      const payload: ClientRecord = {
        id: editingClient?.id ?? createClientId(),
        client_name: formState.client_name.trim(),
        phone: formState.phone.trim(),
        policy_number: formState.policy_number.trim(),
        company: formState.company,
        premium: parseFloat(formState.premium) || 0,
        frequency: formState.frequency,
        last_paid_date: parseDate(formState.last_paid_date) ?? null,
        next_due_date: parseDate(formState.next_due_date) ?? today,
        notes: formState.notes.trim() || null,
        created_at: editingClient?.created_at ?? new Date().toISOString(),
      };

      const updatedClients = editingClient
        ? clients.map((client) => (client.id === editingClient.id ? payload : client))
        : [payload, ...clients];

      updateClientList(updatedClients);
      setModalOpen(false);
    } catch (err) {
      console.error(err);
      setError('Unable to save client. Please verify the information.');
    } finally {
      setLoading(false);
    }
  };

  const deleteClient = (clientToRemove: ClientRecord) => {
    if (!window.confirm(`Delete ${clientToRemove.client_name} (${clientToRemove.policy_number}) permanently?`)) {
      return;
    }
    const updatedClients = clients.filter((client) => client.id !== clientToRemove.id);
    updateClientList(updatedClients);
  };

  const markPaid = (clientToUpdate: ClientRecord) => {
    const todayDate = today;
    const nextDate = addFrequencyMonths(clientToUpdate.next_due_date, clientToUpdate.frequency);
    const updated = clients.map((client) =>
      client.id === clientToUpdate.id
        ? {
            ...client,
            last_paid_date: todayDate,
            next_due_date: nextDate,
          }
        : client,
    );
    updateClientList(updated);
  };

  const generateTestClients = () => {
    if (!window.confirm('Generate 500 test clients in localStorage? This will add sample performance data.')) {
      return;
    }

    const sourceClients = Array.from({ length: 500 }, (_, index) => {
      const firstName = fakeFirstNames[index % fakeFirstNames.length];
      const lastName = fakeLastNames[(index + 3) % fakeLastNames.length];
      const policyNumber = `${index % 2 === 0 ? 'LIC' : 'SHL'}-${Math.floor(100000 + Math.random() * 899999)}`;
      const frequency = frequencyOptions[index % frequencyOptions.length];
      const company = index % 2 === 0 ? 'LIC' : 'Star Health';
      const nextDueDate = new Date();
      nextDueDate.setDate(nextDueDate.getDate() + ((index % 30) + 1));
      const lastPaid = new Date(nextDueDate);
      lastPaid.setMonth(lastPaid.getMonth() - (frequency === 'Monthly' ? 1 : frequency === 'Quarterly' ? 3 : frequency === 'Half-Yearly' ? 6 : 12));
      const premium = 550 + (index % 40) * 30;
      return {
        id: createClientId(),
        client_name: `${firstName} ${lastName}`,
        phone: `9${Math.floor(600000000 + Math.random() * 300000000)}`,
        policy_number: policyNumber,
        company,
        premium,
        frequency,
        last_paid_date: lastPaid.toISOString().slice(0, 10),
        next_due_date: nextDueDate.toISOString().slice(0, 10),
        notes: 'Generated test data for performance testing.',
        created_at: new Date().toISOString(),
      } as ClientRecord;
    });

    updateClientList([...sourceClients, ...clients]);
  };

  const handleImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setImporting(true);
    setError('');

    try {
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data);
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
      const payload = rows
        .map((row) => {
          const company = String(row['Company'] || row['company'] || '').trim();
          const frequency = String(row['Frequency'] || row['frequency'] || '').trim();
          const normalizedCompany: Company = company === 'Star Health' ? 'Star Health' : 'LIC';
          const normalizedFrequency: Frequency =
            frequency === 'Quarterly' || frequency === 'Half-Yearly' || frequency === 'Yearly'
              ? (frequency as Frequency)
              : 'Monthly';
          return {
            id: createClientId(),
            client_name: String(row['Client Name'] || row['client_name'] || '').trim(),
            phone: String(row['Phone'] || row['phone'] || row['Mobile Number'] || '').trim(),
            policy_number: String(row['Policy Number'] || row['policy_number'] || '').trim(),
            company: normalizedCompany,
            premium: parseFloat(String(row['Premium Amount'] || row['premium'] || '0')) || 0,
            frequency: normalizedFrequency,
            last_paid_date: parseDate(String(row['Last Paid Date'] || row['last_paid_date'] || '')),
            next_due_date: parseDate(String(row['Next Due Date'] || row['next_due_date'] || '')) || today,
            notes: String(row['Notes'] || row['notes'] || '').trim() || null,
            created_at: new Date().toISOString(),
          };
        })
        .filter((item) => item.client_name && item.phone && item.policy_number && item.next_due_date);

      if (payload.length === 0) {
        setError('No valid rows found in the Excel file.');
        return;
      }

      updateClientList([...payload, ...clients]);
      event.target.value = '';
      alert(`Imported ${payload.length} clients successfully.`);
    } catch (err) {
      console.error(err);
      setError('Excel import failed. Please verify the file format and try again.');
    } finally {
      setImporting(false);
    }
  };

  const handleExport = () => {
    setLoading(true);
    setError('');

    try {
      const rows = clients.map((item) => ({
        'Client Name': item.client_name,
        Phone: item.phone,
        'Policy Number': item.policy_number,
        Company: item.company,
        Premium: item.premium,
        Frequency: item.frequency,
        'Last Paid Date': item.last_paid_date || '',
        'Next Due Date': item.next_due_date,
        Notes: item.notes || '',
      }));
      const sheet = XLSX.utils.json_to_sheet(rows);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, sheet, 'Clients');
      XLSX.writeFile(workbook, 'premium-insurance-clients.xlsx');
    } catch (err) {
      console.error(err);
      setError('Unable to export Excel file.');
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (value: string) => {
    setSelectedFilter(value);
  };

  const handleSearchChange = (value: string) => {
    setSearch(value);
  };

  return (
    <div className="page-shell dashboard-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">Insurance Premium CRM</p>
          <h1>LIC + Star Health Dashboard</h1>
        </div>
      </header>

      <section className="metrics-grid">
        <article className="metric-card">
          <span>Total Clients</span>
          <strong>{stats.total}</strong>
        </article>
        <article className="metric-card">
          <span>Clients Imported</span>
          <strong>{stats.total} imported</strong>
        </article>
        <article className="metric-card">
          <span>Due Today</span>
          <strong>{stats.dueToday}</strong>
        </article>
        <article className="metric-card">
          <span>Due This Week</span>
          <strong>{stats.dueWeek}</strong>
        </article>
        <article className="metric-card">
          <span>Due This Month</span>
          <strong>{stats.dueMonth}</strong>
        </article>
        <article className="metric-card">
          <span>Overdue Premiums</span>
          <strong>{stats.overdue}</strong>
        </article>
        <article className="metric-card">
          <span>Active Policies</span>
          <strong>{stats.active}</strong>
        </article>
      </section>

      <section className="tool-panel">
        <div className="search-box">
          <label>
            Search clients
            <input
              type="search"
              value={search}
              onChange={(event) => handleSearchChange(event.target.value)}
              placeholder="Search name, phone, policy number"
            />
          </label>
        </div>
        <div className="tool-actions">
          <button className="button button-secondary" onClick={generateTestClients} disabled={loading}>
            Generate 500 Test Clients
          </button>
          <button className="button button-secondary danger" onClick={clearAllClients} disabled={loading || clients.length === 0}>
            Clear All Data
          </button>
          <label className="file-input-button">
            {importing ? 'Importing…' : 'Import Excel'}
            <input type="file" accept=".xlsx,.xls" onChange={handleImport} disabled={importing} />
          </label>
          <button className="button button-secondary" onClick={handleExport} disabled={loading || clients.length === 0}>
            Export Excel
          </button>
          <button className="button button-primary" onClick={openModalForNewClient}>
            Add Client
          </button>
        </div>
      </section>

      <section className="filter-strip">
        {statusButtons.map((item) => (
          <button
            key={item.value}
            className={`filter-button ${selectedFilter === item.value ? 'active' : ''}`}
            onClick={() => handleFilterChange(item.value)}
          >
            {item.label}
          </button>
        ))}
      </section>

      {error && <div className="alert-box">{error}</div>}

      <section className="privacy-panel">
        <p>
          Client records are stored locally in the browser during testing and are not uploaded to GitHub.
        </p>
      </section>

      <section className="table-panel">
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>
                  <button className="sort-button" onClick={() => toggleSort('client_name')}>
                    Client Name {getSortIndicator('client_name')}
                  </button>
                </th>
                <th>Phone</th>
                <th>Policy Number</th>
                <th>
                  <button className="sort-button" onClick={() => toggleSort('company')}>
                    Company {getSortIndicator('company')}
                  </button>
                </th>
                <th>
                  <button className="sort-button" onClick={() => toggleSort('premium')}>
                    Premium {getSortIndicator('premium')}
                  </button>
                </th>
                <th>Frequency</th>
                <th>Last Paid Date</th>
                <th>
                  <button className="sort-button" onClick={() => toggleSort('next_due_date')}>
                    Next Due Date {getSortIndicator('next_due_date')}
                  </button>
                </th>
                <th>Status</th>
                <th className="actions-col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {currentPageClients.length === 0 && (
                <tr>
                  <td colSpan={10} className="empty-row">
                    {clients.length === 0 ? 'No clients found.' : 'No matching clients found.'}
                  </td>
                </tr>
              )}
              {currentPageClients.map((client) => {
                const status = getStatus(client.next_due_date);
                return (
                  <tr key={client.id}>
                    <td>{client.client_name}</td>
                    <td>{client.phone}</td>
                    <td>{client.policy_number}</td>
                    <td>{client.company}</td>
                    <td>₹ {client.premium.toFixed(2)}</td>
                    <td>{client.frequency}</td>
                    <td>{formatDate(client.last_paid_date)}</td>
                    <td>{formatDate(client.next_due_date)}</td>
                    <td>
                      <span className={`status-pill ${getStatusColor(status)}`}>{status}</span>
                    </td>
                    <td className="actions-col">
                      <button className="icon-button" onClick={() => openEditModal(client)} title="Edit client">
                        ✎
                      </button>
                      <button className="icon-button" onClick={() => markPaid(client)} title="Mark paid">
                        ✔
                      </button>
                      <button className="icon-button danger" onClick={() => deleteClient(client)} title="Delete client">
                        ✕
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="pagination-bar">
        <div>
          Showing page {page} of {pageCount}
        </div>
        <div className="pagination-actions">
          <button className="button button-secondary" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}>
            Previous
          </button>
          <button className="button button-secondary" onClick={() => setPage((p) => Math.min(pageCount, p + 1))} disabled={page === pageCount}>
            Next
          </button>
        </div>
      </section>

      {modalOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <div className="modal-header">
              <h2>{editingClient ? 'Edit client record' : 'Add new client'}</h2>
              <button className="button button-icon" onClick={() => setModalOpen(false)} aria-label="Close modal">
                ✕
              </button>
            </div>
            <div className="modal-body">
              <label>
                Client Name
                <input value={formState.client_name} onChange={(event) => handleFormChange('client_name', event.target.value)} />
              </label>
              <label>
                Phone
                <input value={formState.phone} onChange={(event) => handleFormChange('phone', event.target.value)} />
              </label>
              <label>
                Policy Number
                <input value={formState.policy_number} onChange={(event) => handleFormChange('policy_number', event.target.value)} />
              </label>
              <label>
                Company
                <select value={formState.company} onChange={(event) => handleFormChange('company', event.target.value)}>
                  {companyOptions.map((item) => (
                    <option value={item} key={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Premium Amount
                <input type="number" step="0.01" value={formState.premium} onChange={(event) => handleFormChange('premium', event.target.value)} />
              </label>
              <label>
                Frequency
                <select value={formState.frequency} onChange={(event) => handleFormChange('frequency', event.target.value)}>
                  {frequencyOptions.map((item) => (
                    <option value={item} key={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Last Paid Date
                <input type="date" value={formState.last_paid_date} onChange={(event) => handleFormChange('last_paid_date', event.target.value)} />
              </label>
              <label>
                Next Due Date
                <input type="date" value={formState.next_due_date} onChange={(event) => handleFormChange('next_due_date', event.target.value)} />
              </label>
              <label>
                Notes
                <textarea value={formState.notes} onChange={(event) => handleFormChange('notes', event.target.value)} rows={4} />
              </label>
            </div>
            <div className="modal-footer">
              <button className="button button-secondary" onClick={() => setModalOpen(false)}>
                Cancel
              </button>
              <button className="button button-primary" onClick={saveClient} disabled={loading}>
                {loading ? 'Saving…' : 'Save client'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
