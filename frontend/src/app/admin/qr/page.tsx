'use client';

import { useState, useEffect, useRef, useCallback, useSyncExternalStore } from 'react';
import QRCode from 'qrcode';
import { fetchTables, createTable, deleteTable, getAdminProfile } from '@/lib/api';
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
  Trash2,
  Loader2,
  AlertCircle,
} from 'lucide-react';

interface TableQRData {
  table: Table;
  qrDataUrl: string;
}

const emptySubscribe = () => () => {};

export default function AdminQRPage() {
  const [tables, setTables] = useState<Table[]>([]);
  const [storeInfo, setStoreInfo] = useState<StoreInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const browserOrigin = useSyncExternalStore(
    emptySubscribe,
    () => window.location.origin,
    () => ''
  );
  const [customHostOverride, setCustomHostOverride] = useState<string | null>(null);
  const customHost = customHostOverride ?? browserOrigin;
  const [qrList, setQrList] = useState<TableQRData[]>([]);
  const [newTableNumber, setNewTableNumber] = useState<number>(7);
  const [newTableCapacity, setNewTableCapacity] = useState<number>(4);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [selectedTableForPrint, setSelectedTableForPrint] = useState<Table | null>(null);
  const printAreaRef = useRef<HTMLDivElement>(null);

  const loadTables = useCallback(() => {
    setLoading(true);
    setError(null);
    Promise.all([fetchTables(), getAdminProfile().catch(() => null)])
      .then(([data, profile]) => {
        setTables(data);
        if (profile?.store) setStoreInfo(profile.store);
        const maxTableNo = data.reduce((max, t) => Math.max(max, t.number), 0);
        setNewTableNumber(maxTableNo + 1);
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
        setTables(data);
        if (profile?.store) setStoreInfo(profile.store);
        const maxTableNo = data.reduce((max, t) => Math.max(max, t.number), 0);
        setNewTableNumber(maxTableNo + 1);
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

  const handleAddTable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (tables.some((t) => t.number === newTableNumber)) {
      alert(`Table ${newTableNumber} already exists!`);
      return;
    }

    setCreating(true);
    try {
      const created = await createTable({
        tableNo: newTableNumber,
        capacity: newTableCapacity,
      });
      setTables((prev) => [...prev, created].sort((a, b) => a.number - b.number));
      setNewTableNumber((prev) => prev + 1);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to create table');
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteTable = async (table: Table) => {
    if (!confirm(`Remove Table ${table.number} from database?`)) return;
    try {
      await deleteTable(table.id);
      setTables((prev) => prev.filter((t) => t.id !== table.id));
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to delete table');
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
                <h1 className="text-2xl font-black tracking-tight text-gray-900">☕ DigiMenu Cafe</h1>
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

      {/* Screen View */}
      <div className="print:hidden">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <h2 className="text-2xl font-bold text-gray-800">Tables &amp; QR Code Generator</h2>
            <p className="text-sm text-gray-500 mt-0.5">
              Manage cafe tables in Neon DB and generate printable QR standees.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={loadTables}
              className="inline-flex items-center gap-1.5 text-xs font-semibold bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 px-3 py-2.5 rounded-lg shadow-sm"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              Refresh
            </button>
            <button
              onClick={() => handlePrint()}
              className="inline-flex items-center gap-2 bg-gray-900 hover:bg-black text-white text-sm font-semibold px-4 py-2.5 rounded-lg transition-colors shadow-sm"
            >
              <Printer size={16} />
              Print All Standees
            </button>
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

        {/* Configuration Bar */}
        <div className="bg-white rounded-xl shadow-sm p-4 mb-6 border border-gray-100">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-orange-50 text-orange-600 rounded-lg">
                <Settings size={20} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-gray-800">Base URL Configuration</h3>
                <p className="text-xs text-gray-500">
                  QR codes will link to:{' '}
                  <span className="font-mono text-orange-600">{customHost || 'http://localhost:3000'}/[tableId]</span>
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

        {/* Add Table Form */}
        <div className="bg-white rounded-xl shadow-sm p-4 mb-6 border border-gray-100">
          <form onSubmit={handleAddTable} className="flex flex-wrap items-center gap-4">
            <span className="text-sm font-bold text-gray-700 flex items-center gap-1.5">
              <Plus size={16} className="text-orange-500" />
              Add New Table:
            </span>
            <div className="flex items-center gap-2">
              <label htmlFor="table-number-input" className="text-xs text-gray-500">
                Table Number:
              </label>
              <input
                id="table-number-input"
                type="number"
                min="1"
                value={newTableNumber}
                onChange={(e) => setNewTableNumber(parseInt(e.target.value, 10) || 1)}
                className="w-20 px-2.5 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-400"
              />
            </div>
            <div className="flex items-center gap-2">
              <label htmlFor="table-capacity-input" className="text-xs text-gray-500">
                Seats Capacity:
              </label>
              <input
                id="table-capacity-input"
                type="number"
                min="1"
                value={newTableCapacity}
                onChange={(e) => setNewTableCapacity(parseInt(e.target.value, 10) || 2)}
                className="w-20 px-2.5 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-400"
              />
            </div>
            <button
              type="submit"
              disabled={creating}
              className="bg-orange-500 hover:bg-orange-600 disabled:opacity-60 text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors shadow-sm inline-flex items-center gap-1.5"
            >
              {creating && <Loader2 size={13} className="animate-spin" />}
              Add Table &amp; Generate QR
            </button>
          </form>
        </div>

        {/* QR Codes Grid */}
        {loading && qrList.length === 0 ? (
          <div className="text-center py-16 text-gray-400 flex flex-col items-center">
            <Loader2 size={30} className="animate-spin text-orange-500 mb-2" />
            <p className="text-sm">Loading tables...</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {qrList.map(({ table, qrDataUrl }) => {
              const tablePath = getTablePath(table.number);
              const tableUrl = `${customHost}${tablePath}`;
              const isCopied = copiedId === `table-${table.number}`;

              return (
                <div
                  key={table.id}
                  className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden flex flex-col justify-between hover:shadow-md transition-shadow"
                >
                  <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between bg-gray-50/50">
                    <div>
                      <h3 className="font-extrabold text-lg text-gray-800">Table {table.number}</h3>
                      <div className="flex items-center gap-1.5 text-xs text-gray-500 mt-0.5">
                        <Users size={13} />
                        <span>{table.capacity} seats</span>
                        <span className="text-gray-300">•</span>
                        <span className={`font-medium ${table.isOccupied ? 'text-amber-600' : 'text-green-600'}`}>
                          {table.isOccupied ? 'Occupied' : 'Available'}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-1 rounded-full bg-orange-100 text-orange-700 font-bold text-xs">
                        #{table.number}
                      </span>
                      <button
                        onClick={() => handleDeleteTable(table)}
                        title="Delete Table"
                        className="text-gray-400 hover:text-red-600 p-1 rounded-lg transition-colors"
                      >
                        <Trash2 size={14} />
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

                    <div className="mt-2 flex items-center gap-1.5 bg-gray-50 border border-gray-200 px-2.5 py-1 rounded-lg max-w-full">
                      <span className="text-[11px] font-mono text-gray-500 truncate max-w-[180px]">
                        {tableUrl}
                      </span>
                      <button
                        onClick={() => handleCopyUrl(table.number)}
                        title="Copy URL"
                        className="text-gray-400 hover:text-gray-700 p-0.5"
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
    </div>
  );
}
