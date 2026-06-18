import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createClient } from '@supabase/supabase-js';
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  LayoutDashboard,
  Plus,
  RefreshCw,
  Trash2,
  Users,
} from 'lucide-react';
import './styles.css';

type Cliente = {
  id: string;
  razon_social: string;
  nit?: string | null;
  correo?: string | null;
  estado?: string | null;
};

type Obligacion = {
  id: string;
  cliente_id: string;
  tipo_obligacion: string;
  periodo: string;
  fecha_vencimiento: string;
  fecha_presentacion: string | null;
  estado: string;
  responsable: string;
  observaciones: string | null;
  created_at?: string;
  updated_at?: string;
};

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase =
  supabaseUrl && supabaseAnonKey ? createClient(supabaseUrl, supabaseAnonKey) : null;

const defaultCliente: Cliente = {
  id: '00000000-0000-4000-8000-000000000001',
  razon_social: 'SERVIDATA ELECTRONIC SAS',
  nit: '900000001',
  correo: 'contabilidad@servidata.example',
  estado: 'Activo',
};

const emptyForm = {
  cliente_id: defaultCliente.id,
  tipo_obligacion: 'IVA',
  periodo: '2026-06',
  fecha_vencimiento: '2026-07-15',
  fecha_presentacion: '',
  estado: 'Pendiente',
  responsable: 'Equipo tributario',
  observaciones: '',
};

const demoObligaciones: Obligacion[] = [
  {
    id: 'demo-iva',
    cliente_id: defaultCliente.id,
    tipo_obligacion: 'IVA',
    periodo: '2026-06',
    fecha_vencimiento: '2026-07-15',
    fecha_presentacion: null,
    estado: 'Pendiente',
    responsable: 'Equipo tributario',
    observaciones: 'Declaración bimestral.',
  },
  {
    id: 'demo-retefuente',
    cliente_id: defaultCliente.id,
    tipo_obligacion: 'Retención en la fuente',
    periodo: '2026-06',
    fecha_vencimiento: '2026-07-19',
    fecha_presentacion: '2026-06-18',
    estado: 'Presentada',
    responsable: 'Natalia Bernal',
    observaciones: 'Última presentación registrada.',
  },
];

function daysUntil(date: string) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${date}T00:00:00`);
  return Math.ceil((target.getTime() - today.getTime()) / 86_400_000);
}

function formatDate(date?: string | null) {
  if (!date) return 'Sin registro';
  return new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium' }).format(
    new Date(`${date}T00:00:00`),
  );
}

function App() {
  const [activeModule, setActiveModule] = useState('obligaciones');
  const [clientes, setClientes] = useState<Cliente[]>([defaultCliente]);
  const [clienteActual, setClienteActual] = useState<Cliente>(defaultCliente);
  const [obligaciones, setObligaciones] = useState<Obligacion[]>(demoObligaciones);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [status, setStatus] = useState('Modo demostración: conecta Supabase para persistir datos.');

  const clienteObligaciones = useMemo(
    () =>
      obligaciones
        .filter((obligacion) => obligacion.cliente_id === clienteActual.id)
        .sort((a, b) => a.fecha_vencimiento.localeCompare(b.fecha_vencimiento)),
    [clienteActual.id, obligaciones],
  );

  const alertas = useMemo(
    () =>
      obligaciones
        .filter((obligacion) => obligacion.estado !== 'Presentada')
        .filter((obligacion) => daysUntil(obligacion.fecha_vencimiento) <= 15)
        .sort((a, b) => a.fecha_vencimiento.localeCompare(b.fecha_vencimiento)),
    [obligaciones],
  );

  useEffect(() => {
    if (!supabase) return;

    async function loadData() {
      const [{ data: clientesData }, { data: obligacionesData, error }] = await Promise.all([
        supabase.from('clientes').select('id, razon_social, nit, correo, estado').order('razon_social'),
        supabase
          .from('obligaciones_tributarias')
          .select('*')
          .order('fecha_vencimiento', { ascending: true }),
      ]);

      if (clientesData?.length) {
        setClientes(clientesData);
        const servidata =
          clientesData.find((cliente) => cliente.razon_social === 'SERVIDATA ELECTRONIC SAS') ??
          clientesData[0];
        setClienteActual(servidata);
        setForm((current) => ({ ...current, cliente_id: servidata.id }));
      }

      if (error) {
        setStatus(`No se pudo leer obligaciones_tributarias: ${error.message}`);
      } else {
        setObligaciones(obligacionesData ?? []);
        setStatus('Datos sincronizados desde obligaciones_tributarias.');
      }
    }

    loadData();

    const channel = supabase
      .channel('obligaciones-tributarias-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'obligaciones_tributarias' },
        (payload) => {
          setObligaciones((current) => {
            if (payload.eventType === 'DELETE') {
              return current.filter((item) => item.id !== (payload.old as Obligacion).id);
            }
            const next = payload.new as Obligacion;
            const exists = current.some((item) => item.id === next.id);
            const updated = exists
              ? current.map((item) => (item.id === next.id ? next : item))
              : [...current, next];
            return updated.sort((a, b) => a.fecha_vencimiento.localeCompare(b.fecha_vencimiento));
          });
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  async function saveObligacion(event: React.FormEvent) {
    event.preventDefault();
    const payload = {
      ...form,
      fecha_presentacion: form.fecha_presentacion || null,
      observaciones: form.observaciones || null,
      updated_at: new Date().toISOString(),
    };

    if (!supabase) {
      const localRecord = {
        ...payload,
        id: editingId ?? crypto.randomUUID(),
      } as Obligacion;
      setObligaciones((current) =>
        editingId
          ? current.map((item) => (item.id === editingId ? localRecord : item))
          : [...current, localRecord],
      );
      setEditingId(null);
      setForm({ ...emptyForm, cliente_id: clienteActual.id });
      return;
    }

    const query = editingId
      ? supabase.from('obligaciones_tributarias').update(payload).eq('id', editingId).select().single()
      : supabase.from('obligaciones_tributarias').insert(payload).select().single();
    const { error } = await query;
    setStatus(error ? `Error al guardar: ${error.message}` : 'Obligación guardada en Supabase.');
    if (!error) {
      setEditingId(null);
      setForm({ ...emptyForm, cliente_id: clienteActual.id });
    }
  }

  async function deleteObligacion(id: string) {
    if (!supabase) {
      setObligaciones((current) => current.filter((item) => item.id !== id));
      return;
    }
    const { error } = await supabase.from('obligaciones_tributarias').delete().eq('id', id);
    setStatus(error ? `Error al eliminar: ${error.message}` : 'Obligación eliminada del origen maestro.');
  }

  function editObligacion(obligacion: Obligacion) {
    setEditingId(obligacion.id);
    setForm({
      cliente_id: obligacion.cliente_id,
      tipo_obligacion: obligacion.tipo_obligacion,
      periodo: obligacion.periodo,
      fecha_vencimiento: obligacion.fecha_vencimiento,
      fecha_presentacion: obligacion.fecha_presentacion ?? '',
      estado: obligacion.estado,
      responsable: obligacion.responsable,
      observaciones: obligacion.observaciones ?? '',
    });
    setActiveModule('obligaciones');
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span>NB</span>
          <strong>ERP Contable</strong>
        </div>
        <button className={activeModule === 'dashboard' ? 'active' : ''} onClick={() => setActiveModule('dashboard')}>
          <LayoutDashboard size={18} /> Centro de Operaciones
        </button>
        <button className={activeModule === 'clientes' ? 'active' : ''} onClick={() => setActiveModule('clientes')}>
          <Users size={18} /> Gestión de Clientes
        </button>
        <button className={activeModule === 'obligaciones' ? 'active' : ''} onClick={() => setActiveModule('obligaciones')}>
          <ClipboardList size={18} /> Obligaciones Tributarias
        </button>
        <button className={activeModule === 'calendario' ? 'active' : ''} onClick={() => setActiveModule('calendario')}>
          <CalendarDays size={18} /> Calendario
        </button>
        <button className={activeModule === 'alertas' ? 'active' : ''} onClick={() => setActiveModule('alertas')}>
          <AlertTriangle size={18} /> Alertas
        </button>
      </aside>

      <section className="content">
        <header className="topbar">
          <div>
            <p>Fuente única: obligaciones_tributarias</p>
            <h1>{activeModule === 'obligaciones' ? 'Obligaciones Tributarias' : 'ERP Contable NB'}</h1>
          </div>
          <span className="sync"><RefreshCw size={15} /> {status}</span>
        </header>

        {activeModule === 'obligaciones' && (
          <section className="grid two-columns">
            <form className="panel form" onSubmit={saveObligacion}>
              <h2>{editingId ? 'Editar obligación' : 'Crear obligación'}</h2>
              <label>Cliente
                <select value={form.cliente_id} onChange={(event) => setForm({ ...form, cliente_id: event.target.value })}>
                  {clientes.map((cliente) => (
                    <option key={cliente.id} value={cliente.id}>{cliente.razon_social}</option>
                  ))}
                </select>
              </label>
              <label>Obligación
                <input value={form.tipo_obligacion} onChange={(event) => setForm({ ...form, tipo_obligacion: event.target.value })} required />
              </label>
              <label>Periodo
                <input value={form.periodo} onChange={(event) => setForm({ ...form, periodo: event.target.value })} required />
              </label>
              <label>Próximo vencimiento
                <input type="date" value={form.fecha_vencimiento} onChange={(event) => setForm({ ...form, fecha_vencimiento: event.target.value })} required />
              </label>
              <label>Última presentación
                <input type="date" value={form.fecha_presentacion} onChange={(event) => setForm({ ...form, fecha_presentacion: event.target.value })} />
              </label>
              <label>Estado
                <select value={form.estado} onChange={(event) => setForm({ ...form, estado: event.target.value })}>
                  <option>Pendiente</option>
                  <option>En preparación</option>
                  <option>Presentada</option>
                  <option>Vencida</option>
                </select>
              </label>
              <label>Responsable
                <input value={form.responsable} onChange={(event) => setForm({ ...form, responsable: event.target.value })} required />
              </label>
              <label>Observaciones
                <textarea value={form.observaciones} onChange={(event) => setForm({ ...form, observaciones: event.target.value })} />
              </label>
              <button className="primary" type="submit"><Plus size={17} /> Guardar en Supabase</button>
            </form>

            <ObligacionesTable
              title="Módulo maestro"
              obligaciones={obligaciones}
              clientes={clientes}
              editable
              onEdit={editObligacion}
              onDelete={deleteObligacion}
            />
          </section>
        )}

        {activeModule === 'clientes' && (
          <section className="panel">
            <div className="section-header">
              <div>
                <h2>Gestión Integral de Clientes</h2>
                <p>La pestaña Obligaciones consulta el origen maestro filtrando por cliente_id.</p>
              </div>
              <button className="primary" onClick={() => setActiveModule('obligaciones')}>
                <ExternalLink size={17} /> Ir a Obligaciones Tributarias
              </button>
            </div>
            <div className="client-selector">
              <label>Cliente actual
                <select
                  value={clienteActual.id}
                  onChange={(event) => {
                    const selected = clientes.find((cliente) => cliente.id === event.target.value) ?? defaultCliente;
                    setClienteActual(selected);
                    setForm((current) => ({ ...current, cliente_id: selected.id }));
                  }}
                >
                  {clientes.map((cliente) => (
                    <option key={cliente.id} value={cliente.id}>{cliente.razon_social}</option>
                  ))}
                </select>
              </label>
              <code>
                SELECT * FROM obligaciones_tributarias WHERE cliente_id = clienteActual.id ORDER BY fecha_vencimiento ASC;
              </code>
            </div>
            <ObligacionesTable title={`Obligaciones de ${clienteActual.razon_social}`} obligaciones={clienteObligaciones} clientes={clientes} />
          </section>
        )}

        {activeModule === 'calendario' && <CalendarView obligaciones={obligaciones} clientes={clientes} />}
        {activeModule === 'alertas' && <AlertsView alertas={alertas} clientes={clientes} />}
        {activeModule === 'dashboard' && <Dashboard obligaciones={obligaciones} alertas={alertas} />}
      </section>
    </main>
  );
}

function ObligacionesTable({
  title,
  obligaciones,
  clientes,
  editable = false,
  onEdit,
  onDelete,
}: {
  title: string;
  obligaciones: Obligacion[];
  clientes: Cliente[];
  editable?: boolean;
  onEdit?: (obligacion: Obligacion) => void;
  onDelete?: (id: string) => void;
}) {
  return (
    <section className="panel">
      <h2>{title}</h2>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Obligación</th>
              <th>Periodo</th>
              <th>Última presentación</th>
              <th>Próximo vencimiento</th>
              <th>Estado</th>
              <th>Responsable</th>
              {editable && <th>Acciones</th>}
            </tr>
          </thead>
          <tbody>
            {obligaciones.map((obligacion) => (
              <tr key={obligacion.id}>
                <td>
                  <strong>{obligacion.tipo_obligacion}</strong>
                  <span>{clientes.find((cliente) => cliente.id === obligacion.cliente_id)?.razon_social ?? 'Cliente'}</span>
                </td>
                <td>{obligacion.periodo}</td>
                <td>{formatDate(obligacion.fecha_presentacion)}</td>
                <td>{formatDate(obligacion.fecha_vencimiento)}</td>
                <td><span className={`badge ${obligacion.estado.toLowerCase().replaceAll(' ', '-')}`}>{obligacion.estado}</span></td>
                <td>{obligacion.responsable}</td>
                {editable && (
                  <td className="actions">
                    <button type="button" onClick={() => onEdit?.(obligacion)}>Editar</button>
                    <button type="button" className="danger" onClick={() => onDelete?.(obligacion.id)}><Trash2 size={15} /></button>
                  </td>
                )}
              </tr>
            ))}
            {!obligaciones.length && (
              <tr><td colSpan={editable ? 7 : 6}>No hay obligaciones registradas para esta vista.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function CalendarView({ obligaciones, clientes }: { obligaciones: Obligacion[]; clientes: Cliente[] }) {
  return (
    <section className="panel">
      <h2>Calendario General de Vencimientos</h2>
      <div className="timeline">
        {obligaciones.map((obligacion) => (
          <article key={obligacion.id}>
            <time>{formatDate(obligacion.fecha_vencimiento)}</time>
            <strong>{obligacion.tipo_obligacion} · {obligacion.periodo}</strong>
            <span>{clientes.find((cliente) => cliente.id === obligacion.cliente_id)?.razon_social}</span>
          </article>
        ))}
      </div>
    </section>
  );
}

function AlertsView({ alertas, clientes }: { alertas: Obligacion[]; clientes: Cliente[] }) {
  return (
    <section className="panel">
      <h2>Alertas Automáticas</h2>
      <div className="alerts">
        {alertas.map((obligacion) => (
          <article key={obligacion.id}>
            <AlertTriangle size={19} />
            <div>
              <strong>{obligacion.tipo_obligacion} vence en {daysUntil(obligacion.fecha_vencimiento)} días</strong>
              <span>{clientes.find((cliente) => cliente.id === obligacion.cliente_id)?.razon_social} · {formatDate(obligacion.fecha_vencimiento)}</span>
            </div>
          </article>
        ))}
        {!alertas.length && <p>No hay alertas activas.</p>}
      </div>
    </section>
  );
}

function Dashboard({ obligaciones, alertas }: { obligaciones: Obligacion[]; alertas: Obligacion[] }) {
  const presentadas = obligaciones.filter((item) => item.estado === 'Presentada').length;
  return (
    <section className="dashboard">
      <article><ClipboardList size={22} /><strong>{obligaciones.length}</strong><span>Obligaciones</span></article>
      <article><AlertTriangle size={22} /><strong>{alertas.length}</strong><span>Alertas</span></article>
      <article><CheckCircle2 size={22} /><strong>{presentadas}</strong><span>Presentadas</span></article>
      <article><CalendarDays size={22} /><strong>{obligaciones.length - presentadas}</strong><span>En seguimiento</span></article>
    </section>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
