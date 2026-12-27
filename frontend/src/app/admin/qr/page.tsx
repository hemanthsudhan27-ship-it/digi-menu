'use client';

import { useState, useEffect, useRef, useCallback, useMemo, useSyncExternalStore } from 'react';
import QRCode from 'qrcode';
import { fetchTables, createTable, updateTable, deleteTable, getAdminProfile } from '@/lib/api';
import type { Table, StoreInfo } from '@/types';
import {
  Download,
  Printer,
  ExternalLink,
  Plus,
  Settings,
  RefreshCw,
  Users,
  Copy,
  Check,
  Pencil,
  Trash2,
  Loader2,
  AlertCircle,
  CheckCircle2,
  X,
  Armchair,
} from 'lucide-react';

interface TableQRData {
  table: Table;
  qrDataUrl: string;
}

type TableStatus = 'available' | 'occupied' | 'reserved';

const CAPACITY_PRESETS = [2, 4, 6, 8];
const EDIT_CAPACITY_PRESETS = [2, 4, 6, 8, 10, 12];

const STATUS_META: Record<
  TableStatus,
  { label: string; badgeClass: string; next: TableStatus }
> = {
  available: {
    label: 'Available',
    badgeClass: 'bg-green-100 text-green-700 border-green-200 hover:bg-green-200',
    next: 'occupied',
  },
  occupied: {
    label: 'Occupied',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-200 hover:bg-amber-200',
    next: 'reserved',
  },
  reserved: {
    label: 'Reserved',
    badgeClass: 'bg-blue-100 text-blue-700 border-blue-200 hover:bg-blue-200',
    next: 'available',
  },
};

function getStatusInfo(status: string) {
  return STATUS_META[(status as TableStatus) || 'available'] || STATUS_META.available;
}

function findNextAvailableNumber(tables: Table[]): number {
  const used = new Set(tables.map((t) => t.number));
  let candidate = 1;
  while (used.has(candidate)) {
    candidate += 1;
  }
  return candidate;
}

const emptySubscribe = () => () => {};

export default function AdminQRPage() {
  const [tables, setTables] = useState<Table[]>([]);
  const [storeInfo, setStoreInfo] = useState<StoreInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Add Table state
  const [newTableNumber, setNewTableNumber] = useState<string>('1');
  const [newTableCapacity, setNewTableCapacity] = useState<number>(4);
  const [newTableStatus, setNewTableStatus] = useState<TableStatus>('available');
  const [creating, setCreating] = useState(false);

  // Edit Modal state
  const [editingTable, setEditingTable] = useState<Table | null>(null);
  const [editNo, setEditNo] = useState<string>('');
  const [editCapacity, setEditCapacity] = useState<number>(4);
  const [editStatus, setEditStatus] = useState<TableStatus>('available');
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete Confirmation Modal state
  const [deletingTarget, setDeletingTarget] = useState<Table | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Inline quick status update state
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);

  // QR & Print state
  const browserOrigin = useSyncExternalStore(
    emptySubscribe,
    () => window.location.origin,
    () => ''
  );
  const [customHostOverride, setCustomHostOverride] = useState<string | null>(null);
  const customHost = customHostOverride ?? browserOrigin;
  const [showHostConfig, setShowHostConfig] = useState(false);
  const [qrList, setQrList] = useState<TableQRData[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [selectedTableForPrint, setSelectedTableForPrint] = useState<Table | null>(null);
  const [filterStatus, setFilterStatus] = useState<'all' | TableStatus>('all');
  const printAreaRef = useRef<HTMLDivElement>(null);

  const showNotice = useCallback((type: 'success' | 'error', message: string) => {
    setNotice({ type, message });
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  const loadTables = useCallback(() => {
    setLoading(true);
    setError(null);
    Promise.all([fetchTables(), getAdminProfile().catch(() => null)])
      .then(([data, profile]) => {
        const sorted = [...data].sort((a, b) => a.number - b.number);
        setTables(sorted);
        if (profile?.store) setStoreInfo(profile.store);
        setNewTableNumber(String(findNextAvailableNumber(sorted)));
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Failed to load tables');
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([fetchTables(), getAdminProfile().catch(() => null)])
      .then(([data, profile]) => {
        if (!active) return;
        const sorted = [...data].sort((a, b) => a.number - b.number);
        setTables(sorted);
        if (profile?.store) setStoreInfo(profile.store);
        setNewTableNumber(String(findNextAvailableNumber(sorted)));
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load tables');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!customHost) return;

    let isMounted = true;

    async function generateAllQRs() {
      const results: TableQRData[] = [];
      for (const table of tables) {
        const pathSuffix =
          storeInfo && !storeInfo.isDefault
            ? `/s/${storeInfo.slug}/${table.number}`
            : `/${table.number}`;
        const targetUrl = `${customHost}${pathSuffix}`;
        try {
          const qrDataUrl = await QRCode.toDataURL(targetUrl, {
            width: 320,
            margin: 2,
            color: {
              dark: '#1e293b',
              light: '#ffffff',
            },
          });
          results.push({ table, qrDataUrl });
        } catch (err) {
          console.error(`Failed to generate QR for Table ${table.number}:`, err);
        }
      }
      if (isMounted) {
        setQrList(results);
      }
    }

    generateAllQRs();

    return () => {
      isMounted = false;
    };
  }, [tables, customHost, storeInfo]);

  const parsedNewNumber = parseInt(newTableNumber, 10);
  const isNewNumberDuplicate =
    Number.isInteger(parsedNewNumber) && tables.some((t) => t.number === parsedNewNumber);
  const nextAutoNumber = useMemo(() => findNextAvailableNumber(tables), [tables]);

  const parsedEditNumber = parseInt(editNo, 10);
  const isEditNumberDuplicate =
    Boolean(editingTable) &&
    Number.isInteger(parsedEditNumber) &&
    parsedEditNumber !== editingTable?.number &&
    tables.some((t) => t.number === parsedEditNumber);

  const stats = useMemo(() => {
    const totalSeats = tables.reduce((sum, t) => sum + Number(t.capacity || 0), 0);
    const availableCount = tables.filter((t) => t.status === 'available').length;
    const occupiedCount = tables.filter((t) => t.status === 'occupied').length;
    const reservedCount = tables.filter((t) => t.status === 'reserved').length;
    return { totalSeats, availableCount, occupiedCount, reservedCount };
  }, [tables]);

  const visibleQrList = useMemo(() => {
    if (filterStatus === 'all') return qrList;
    return qrList.filter(({ table }) => table.status === filterStatus);
  }, [qrList, filterStatus]);

  const handleCreateTable = async (e?: React.FormEvent, forceAutoNext = false) => {
    if (e) e.preventDefault();

    const targetNumber = forceAutoNext ? nextAutoNumber : parsedNewNumber;
    if (!Number.isInteger(targetNumber) || targetNumber < 1) {
      showNotice('error', 'Please enter a valid table number (1 or higher).');
      return;
    }
    if (!forceAutoNext && isNewNumberDuplicate) {
      showNotice('error', `Table #${targetNumber} already exists. Pick #${nextAutoNumber} or edit the existing table.`);
      return;
    }

    setCreating(true);
    try {
      const created = await createTable({
        tableNo: targetNumber,
        capacity: Math.max(1, newTableCapacity || 4),
        status: newTableStatus,
      });
      const updatedList = [...tables, created].sort((a, b) => a.number - b.number);
      setTables(updatedList);
      setNewTableNumber(String(findNextAvailableNumber(updatedList)));
      showNotice('success', `Table #${created.number} (${created.capacity} seats) added with QR code!`);
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Failed to create table');
    } finally {
      setCreating(false);
    }
  };

  const openEditModal = (table: Table) => {
    setEditingTable(table);
    setEditNo(String(table.number));
    setEditCapacity(table.capacity || 4);
    setEditStatus((table.status as TableStatus) || 'available');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTable) return;

    if (!Number.isInteger(parsedEditNumber) || parsedEditNumber < 1) {
      showNotice('error', 'Table number must be 1 or higher.');
      return;
    }
    if (isEditNumberDuplicate) {
      showNotice('error', `Table #${parsedEditNumber} already exists.`);
      return;
    }

    setSavingEdit(true);
    try {
      const updated = await updateTable(editingTable.id, {
        tableNo: parsedEditNumber,
        capacity: Math.max(1, editCapacity || 4),
        status: editStatus,
      });
      const updatedList = tables
        .map((t) => (t.id === updated.id ? updated : t))
        .sort((a, b) => a.number - b.number);
      setTables(updatedList);
      setNewTableNumber(String(findNextAvailableNumber(updatedList)));
      setEditingTable(null);
      showNotice('success', `Table #${updated.number} (${updated.capacity} seats) updated!`);
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Failed to update table');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleCycleStatus = async (table: Table) => {
    if (updatingStatusId === table.id) return;
    const nextStatus = getStatusInfo(table.status).next;
    setUpdatingStatusId(table.id);
    try {
      const updated = await updateTable(table.id, { status: nextStatus });
      setTables((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      showNotice('success', `Table #${updated.number} marked ${getStatusInfo(updated.status).label}`);
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Failed to update table status');
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingTarget) return;
    setDeleting(true);
    try {
      await deleteTable(deletingTarget.id);
      const updatedList = tables.filter((t) => t.id !== deletingTarget.id);
      setTables(updatedList);
      setNewTableNumber(String(findNextAvailableNumber(updatedList)));
      showNotice('success', `Table #${deletingTarget.number} removed.`);
      setDeletingTarget(null);
    } catch (err) {
      showNotice('error', err instanceof Error ? err.message : 'Failed to delete table');
    } finally {
      setDeleting(false);
    }
  };

  const handleDownload = (tableNumber: number, dataUrl: string) => {
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `table-${tableNumber}-qr.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getTablePath = (tableNumber: number) =>
    storeInfo && !storeInfo.isDefault
      ? `/s/${storeInfo.slug}/${tableNumber}`
      : `/${tableNumber}`;

  const handleCopyUrl = (tableNumber: number) => {
    const url = `${customHost}${getTablePath(tableNumber)}`;
    navigator.clipboard.writeText(url);
    setCopiedId(`table-${tableNumber}`);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handlePrint = (singleTable?: Table) => {
    setSelectedTableForPrint(singleTable || null);
    setTimeout(() => {
      window.print();
    }, 100);
  };

  return (
    <div>
      {/* Printable Area */}
      <div className="hidden print:block print:p-4">
        <style jsx global>{`
          @media print {
            body * {
              visibility: hidden;
            }
            #print-section, #print-section * {
              visibility: visible;
            }
            #print-section {
              position: absolute;
              left: 0;
              top: 0;
              width: 100%;
            }
          }
        `}</style>

        <div id="print-section" ref={printAreaRef} className="grid grid-cols-2 gap-6 p-6">
          {(selectedTableForPrint
            ? qrList.filter((item) => item.table.id === selectedTableForPrint.id)
            : qrList
          ).map(({ table, qrDataUrl }) => (
            <div
              key={table.id}
              className="border-4 border-gray-900 rounded-2xl p-6 text-center bg-white flex flex-col items-center justify-between page-break-inside-avoid shadow-sm"
              style={{ minHeight: '340px' }}
            >
              <div>
                <h1 className="text-2xl font-black tracking-tight text-gray-900">☕ {storeInfo?.name || 'DigiMenu Cafe'}</h1>
                <p className="text-xs uppercase tracking-wider text-gray-500 font-bold mt-1">Contactless Digital Menu</p>
              </div>

              <div className="my-3 p-2 border-2 border-dashed border-gray-300 rounded-xl">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={qrDataUrl} alt={`QR for Table ${table.number}`} className="w-48 h-48 mx-auto" />
              </div>

              <div>
                <div className="inline-block bg-orange-500 text-white font-extrabold text-xl px-6 py-1.5 rounded-full shadow-sm mb-1">
                  TABLE {table.number}
                </div>
                <p className="text-xs text-gray-600 font-medium">
                  Scan QR with your smartphone camera to browse menu &amp; order
                </p>
                <p className="text-[10px] text-gray-400 mt-1">{customHost}{getTablePath(table.number)}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Toast Feedback */}
      {notice && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg border text-xs font-semibold print:hidden ${
            notice.type === 'success'
              ? 'bg-green-600 border-green-500 text-white'
              : 'bg-red-600 border-red-500 text-white'
          }`}
        >
          {notice.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          <span>{notice.message}</span>
          <button onClick={() => setNotice(null)} className="opacity-75 hover:opacity-100 ml-1">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Screen View */}
      <div className="print:hidden">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <h2 className="text-2xl font-bold text-gray-800">Table Management &amp; QR Codes</h2>
            <p className="text-sm text-gray-500 mt-0.5">
              Add tables in one click, edit seat capacities or numbers, update status, and print QR standees.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => handleCreateTable(undefined, true)}
              disabled={creating}
              className="inline-flex items-center gap-1.5 bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-white text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-lg transition-colors shadow-sm"
            >
              {creating ? <Loader2 size={15} className="animate-spin" /> : <Plus size={16} />}
              Quick Add Table #{nextAutoNumber}
            </button>
            <button
              onClick={() => setShowHostConfig((v) => !v)}
              className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2.5 rounded-lg border shadow-sm transition-colors ${
                showHostConfig
                  ? 'bg-orange-50 border-orange-300 text-orange-700'
                  : 'bg-white border-gray-200 hover:bg-gray-50 text-gray-700'
              }`}
            >
              <Settings size={14} />
              QR Host
            </button>
            <button
              onClick={loadTables}
              className="inline-flex items-center gap-1.5 text-xs font-semibold bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 px-3 py-2.5 rounded-lg shadow-sm"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              Refresh
            </button>
            <button
              onClick={() => handlePrint()}
              className="inline-flex items-center gap-2 bg-gray-900 hover:bg-black text-white text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-lg transition-colors shadow-sm"
            >
              <Printer size={15} />
              Print All
            </button>
          </div>
        </div>

        {/* Summary Stats Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-gray-500">Total Tables</p>
              <p className="text-2xl font-extrabold text-gray-900 mt-0.5">{tables.length}</p>
            </div>
            <div className="p-2.5 rounded-xl bg-orange-50 text-orange-600">
              <Armchair size={20} />
            </div>
          </div>
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-gray-500">Total Seating</p>
              <p className="text-2xl font-extrabold text-gray-900 mt-0.5">{stats.totalSeats} seats</p>
            </div>
            <div className="p-2.5 rounded-xl bg-gray-100 text-gray-700">
              <Users size={20} />
            </div>
          </div>
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-gray-500">Available</p>
              <p className="text-2xl font-extrabold text-green-600 mt-0.5">{stats.availableCount}</p>
            </div>
            <span className="px-2.5 py-1 text-xs font-bold rounded-full bg-green-100 text-green-700">Open</span>
          </div>
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-gray-500">Occupied / Reserved</p>
              <p className="text-2xl font-extrabold text-amber-600 mt-0.5">
                {stats.occupiedCount + stats.reservedCount}
              </p>
            </div>
            <span className="px-2.5 py-1 text-xs font-bold rounded-full bg-amber-100 text-amber-800">
              {stats.occupiedCount} busy · {stats.reservedCount} rsv
            </span>
          </div>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 mb-6 flex items-center justify-between text-sm">
            <span className="flex items-center gap-2">
              <AlertCircle size={16} /> {error}
            </span>
            <button onClick={loadTables} className="text-xs font-bold bg-red-600 text-white px-3 py-1.5 rounded-lg">
              Retry
            </button>
          </div>
        )}

        {/* Base URL Config (Collapsible for clean workspace) */}
        {showHostConfig && (
          <div className="bg-white rounded-xl shadow-sm p-4 mb-6 border border-orange-200">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-orange-50 text-orange-600 rounded-lg">
                  <Settings size={20} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-gray-800">QR Link Base URL</h3>
                  <p className="text-xs text-gray-500">
                    Set your LAN IP or live domain so phone cameras open:{' '}
                    <span className="font-mono text-orange-600">
                      {customHost || 'http://localhost:3000'}
                      {getTablePath(nextAutoNumber)}
                    </span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-1 max-w-md">
                <input
                  type="text"
                  value={customHost}
                  onChange={(e) => setCustomHostOverride(e.target.value)}
                  placeholder="e.g. http://192.168.1.15:3000 or https://cafe.com"
                  className="flex-1 px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-400 font-mono"
                />
                <button
                  onClick={() => setCustomHostOverride(null)}
                  title="Reset to current browser origin"
                  className="p-2 border border-gray-200 hover:bg-gray-50 rounded-lg text-gray-600"
                >
                  <RefreshCw size={16} />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* User-Friendly Add New Table Builder */}
        <div className="bg-white rounded-2xl shadow-sm p-4 sm:p-5 mb-6 border border-orange-200 bg-gradient-to-r from-orange-50/60 to-white">
          <form onSubmit={(e) => handleCreateTable(e, false)} className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 flex-1">
              {/* Table Number */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="table-number-input" className="text-xs font-bold text-gray-700">
                    Table Number *
                  </label>
                  {isNewNumberDuplicate && (
                    <button
                      type="button"
                      onClick={() => setNewTableNumber(String(nextAutoNumber))}
                      className="text-[11px] font-semibold text-orange-600 hover:underline"
                    >
                      Use #{nextAutoNumber}
                    </button>
                  )}
                </div>
                <input
                  id="table-number-input"
                  type="number"
                  min={1}
                  required
                  value={newTableNumber}
                  onChange={(e) => setNewTableNumber(e.target.value)}
                  className={`w-full px-3 py-2 text-base sm:text-sm font-semibold border rounded-lg focus:outline-none focus:ring-2 ${
                    isNewNumberDuplicate
                      ? 'border-red-300 bg-red-50 focus:ring-red-400'
                      : 'border-gray-200 bg-white focus:ring-orange-400'
                  }`}
                />
                {isNewNumberDuplicate && (
                  <p className="text-[11px] text-red-600 mt-1">Table #{parsedNewNumber} already exists.</p>
                )}
              </div>

              {/* Capacity + Presets */}
              <div>
                <label htmlFor="table-capacity-input" className="block text-xs font-bold text-gray-700 mb-1">
                  Seating Capacity
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    id="table-capacity-input"
                    type="number"
                    min={1}
                    max={100}
                    required
                    value={newTableCapacity}
                    onChange={(e) => setNewTableCapacity(parseInt(e.target.value, 10) || 1)}
                    className="w-20 px-2.5 py-2 text-base sm:text-sm font-semibold border border-gray-200 bg-white rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-400"
                  />
                  <div className="flex items-center gap-1 flex-wrap">
                    {CAPACITY_PRESETS.map((cap) => (
                      <button
                        key={cap}
                        type="button"
                        onClick={() => setNewTableCapacity(cap)}
                        className={`px-2.5 py-2 rounded-lg text-xs font-bold transition-colors border ${
                          newTableCapacity === cap
                            ? 'bg-orange-500 text-white border-orange-500'
                            : 'bg-white text-gray-600 border-gray-200 hover:border-orange-300'
                        }`}
                      >
                        {cap}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Initial Status */}
              <div>
                <label htmlFor="table-status-select" className="block text-xs font-bold text-gray-700 mb-1">
                  Initial Status
                </label>
                <select
                  id="table-status-select"
                  value={newTableStatus}
                  onChange={(e) => setNewTableStatus(e.target.value as TableStatus)}
                  className="w-full px-3 py-2 text-sm font-semibold border border-gray-200 bg-white rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-400"
                >
                  <option value="available">Available</option>
                  <option value="reserved">Reserved</option>
                  <option value="occupied">Occupied</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={creating || isNewNumberDuplicate || !Number.isInteger(parsedNewNumber) || parsedNewNumber < 1}
              className="bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white text-sm font-bold px-5 py-2.5 rounded-xl transition-colors shadow-sm inline-flex items-center justify-center gap-2 whitespace-nowrap"
            >
              {creating ? <Loader2 size={15} className="animate-spin" /> : <Plus size={16} />}
              Add Table &amp; Generate QR
            </button>
          </form>
        </div>

        {/* Status Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-2">
            {(['all', 'available', 'occupied', 'reserved'] as const).map((st) => (
              <button
                key={st}
                onClick={() => setFilterStatus(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors border ${
                  filterStatus === st
                    ? 'bg-gray-900 text-white border-gray-900'
                    : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                }`}
              >
                {st === 'all' ? `All Tables (${tables.length})` : st}
              </button>
            ))}
          </div>
          <span className="text-xs text-gray-400">Tip: Click a table&apos;s status pill to toggle Open / Occupied / Reserved</span>
        </div>

        {/* Tables & QR Grid */}
        {loading && qrList.length === 0 ? (
          <div className="text-center py-16 text-gray-400 flex flex-col items-center">
            <Loader2 size={30} className="animate-spin text-orange-500 mb-2" />
            <p className="text-sm">Loading tables...</p>
          </div>
        ) : visibleQrList.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center text-gray-400">
            <Armchair size={36} className="mx-auto mb-3 text-gray-300" />
            <p className="font-semibold text-gray-700">No tables match this view</p>
            <p className="text-xs mt-1">Click &ldquo;Quick Add Table #{nextAutoNumber}&rdquo; above to create one instantly.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {visibleQrList.map(({ table, qrDataUrl }) => {
              const tablePath = getTablePath(table.number);
              const tableUrl = `${customHost}${tablePath}`;
              const isCopied = copiedId === `table-${table.number}`;
              const statusInfo = getStatusInfo(table.status);
              const isUpdatingStatus = updatingStatusId === table.id;

              return (
                <div
                  key={table.id}
                  className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden flex flex-col justify-between hover:shadow-md transition-shadow"
                >
                  <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between bg-gray-50/60">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-extrabold text-lg text-gray-800">Table {table.number}</h3>
                        <button
                          type="button"
                          onClick={() => handleCycleStatus(table)}
                          disabled={isUpdatingStatus}
                          title="Click to cycle status (Available → Occupied → Reserved)"
                          className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold transition-colors inline-flex items-center gap-1 ${statusInfo.badgeClass}`}
                        >
                          {isUpdatingStatus && <Loader2 size={10} className="animate-spin" />}
                          {statusInfo.label}
                        </button>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-gray-500 mt-1">
                        <Users size={13} />
                        <span className="font-semibold text-gray-700">{table.capacity} seats</span>
                        {typeof table.orderCount === 'number' && (
                          <>
                            <span className="text-gray-300">•</span>
                            <span>{table.orderCount} order(s)</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(table)}
                        title="Edit table number, capacity, or status"
                        className="p-2 text-gray-500 hover:text-orange-600 hover:bg-orange-50 rounded-lg transition-colors"
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingTarget(table)}
                        title="Delete Table"
                        className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>

                  <div className="p-6 flex flex-col items-center text-center">
                    <div className="p-3 bg-white border-2 border-gray-100 rounded-2xl shadow-inner mb-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={qrDataUrl}
                        alt={`QR code for Table ${table.number}`}
                        className="w-40 h-40 object-contain"
                      />
                    </div>

                    <p className="text-xs font-semibold text-gray-700">Scan to open Customer Menu</p>

                    <div className="mt-2 flex items-center gap-1.5 bg-gray-50 border border-gray-200 px-2.5 py-1 rounded-lg w-full max-w-full min-w-0">
                      <span className="text-[11px] font-mono text-gray-500 truncate min-w-0 flex-1">
                        {tableUrl}
                      </span>
                      <button
                        onClick={() => handleCopyUrl(table.number)}
                        title="Copy URL"
                        className="text-gray-400 hover:text-gray-700 p-0.5 flex-shrink-0"
                      >
                        {isCopied ? <Check size={13} className="text-green-600" /> : <Copy size={13} />}
                      </button>
                    </div>
                  </div>

                  <div className="px-5 py-3.5 bg-gray-50 border-t border-gray-100 flex items-center gap-2">
                    <button
                      onClick={() => handleDownload(table.number, qrDataUrl)}
                      title="Download QR code image (PNG)"
                      className="flex-1 inline-flex items-center justify-center gap-1.5 bg-white border border-gray-200 hover:bg-gray-100 text-gray-700 font-medium text-xs px-2.5 py-2 rounded-lg transition-colors"
                    >
                      <Download size={14} />
                      Download
                    </button>

                    <button
                      onClick={() => handlePrint(table)}
                      title="Print single table standee"
                      className="flex-1 inline-flex items-center justify-center gap-1.5 bg-white border border-gray-200 hover:bg-gray-100 text-gray-700 font-medium text-xs px-2.5 py-2 rounded-lg transition-colors"
                    >
                      <Printer size={14} />
                      Print
                    </button>

                    <a
                      href={tablePath}
                      target="_blank"
                      rel="noreferrer"
                      title="Open live customer view in new tab"
                      className="p-2 bg-orange-500 hover:bg-orange-600 text-white rounded-lg transition-colors flex items-center justify-center"
                    >
                      <ExternalLink size={14} />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Edit Table Modal */}
      {editingTable && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 print:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => !savingEdit && setEditingTable(null)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[90dvh] overflow-y-auto p-5 sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-lg font-bold text-gray-800">Edit Table #{editingTable.number}</h3>
                <p className="text-xs text-gray-500">Changing table number automatically updates its QR link.</p>
              </div>
              <button
                onClick={() => setEditingTable(null)}
                disabled={savingEdit}
                className="text-gray-400 hover:text-gray-600"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Table Number *</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={editNo}
                  onChange={(e) => setEditNo(e.target.value)}
                  className={`w-full px-3 py-2 text-sm font-semibold border rounded-lg focus:outline-none focus:ring-2 ${
                    isEditNumberDuplicate
                      ? 'border-red-300 bg-red-50 focus:ring-red-400'
                      : 'border-gray-200 focus:ring-orange-400'
                  }`}
                />
                {isEditNumberDuplicate ? (
                  <p className="text-[11px] text-red-600 mt-1">Table #{parsedEditNumber} already exists in this store.</p>
                ) : Number.isInteger(parsedEditNumber) && parsedEditNumber > 0 ? (
                  <p className="text-[11px] text-gray-400 mt-1 font-mono">
                    QR Link: {customHost}{getTablePath(parsedEditNumber)}
                  </p>
                ) : null}
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Seating Capacity (Seats) *</label>
                <div className="flex items-center gap-2 mb-2">
                  <input
                    type="number"
                    min={1}
                    max={100}
                    required
                    value={editCapacity}
                    onChange={(e) => setEditCapacity(parseInt(e.target.value, 10) || 1)}
                    className="w-24 px-3 py-2 text-sm font-semibold border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-400"
                  />
                  <span className="text-xs text-gray-500">guests max</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {EDIT_CAPACITY_PRESETS.map((cap) => (
                    <button
                      key={cap}
                      type="button"
                      onClick={() => setEditCapacity(cap)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                        editCapacity === cap
                          ? 'bg-orange-500 text-white border-orange-500'
                          : 'bg-gray-50 text-gray-700 border-gray-200 hover:border-orange-300'
                      }`}
                    >
                      {cap} Seats
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Availability Status</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['available', 'occupied', 'reserved'] as TableStatus[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setEditStatus(st)}
                      className={`py-2 px-3 rounded-lg text-xs font-bold capitalize border transition-colors ${
                        editStatus === st
                          ? 'bg-gray-900 text-white border-gray-900'
                          : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex gap-2 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setEditingTable(null)}
                  disabled={savingEdit}
                  className="flex-1 py-2.5 text-xs font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit || isEditNumberDuplicate || !Number.isInteger(parsedEditNumber) || parsedEditNumber < 1}
                  className="flex-1 py-2.5 text-xs font-bold text-white bg-orange-500 hover:bg-orange-600 disabled:opacity-60 rounded-lg flex items-center justify-center gap-1.5"
                >
                  {savingEdit && <Loader2 size={14} className="animate-spin" />}
                  Save Table
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 print:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => !deleting && setDeletingTarget(null)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-sm max-h-[90dvh] overflow-y-auto p-5 sm:p-6">
            <h3 className="text-lg font-bold text-gray-900">Delete Table #{deletingTarget.number}?</h3>
            <p className="text-xs text-gray-600 mt-1.5">
              This will permanently remove <strong>Table {deletingTarget.number}</strong> ({deletingTarget.capacity} seats) and its QR code from your store.
            </p>
            {(deletingTarget.orderCount ?? 0) > 0 && (
              <div className="mt-3 p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900">
                Note: This table has <strong>{deletingTarget.orderCount}</strong> recorded order(s). Tables with active open orders cannot be deleted until completed or cancelled.
              </div>
            )}
            <div className="flex gap-2 mt-5">
              <button
                type="button"
                onClick={() => setDeletingTarget(null)}
                disabled={deleting}
                className="flex-1 py-2.5 text-xs font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleting}
                className="flex-1 py-2.5 text-xs font-bold text-white bg-red-600 hover:bg-red-700 disabled:opacity-60 rounded-lg flex items-center justify-center gap-1.5"
              >
                {deleting && <Loader2 size={14} className="animate-spin" />}
                Delete Table
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
