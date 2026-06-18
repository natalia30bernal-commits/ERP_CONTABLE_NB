import React from 'react';
import { createRoot } from 'react-dom/client';
import {
  BarChart3,
  BriefcaseBusiness,
  CalendarCheck,
  ClipboardList,
  FileText,
  Landmark,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react';
import './styles.css';

const modules = [
  {
    title: 'Dashboard',
    description: 'Indicadores financieros, cartera y agenda tributaria en una vista ejecutiva.',
    icon: BarChart3,
  },
  {
    title: 'CRM clientes',
    description: 'Seguimiento comercial, estados de clientes y tareas pendientes del equipo.',
    icon: Users,
  },
  {
    title: 'Obligaciones tributarias',
    description: 'Control de vencimientos, formatos, reportes y clasificacion tributaria.',
    icon: CalendarCheck,
  },
  {
    title: 'Cuentas de cobro',
    description: 'Gestion documental y generacion de soportes para cobro y cartera.',
    icon: FileText,
  },
  {
    title: 'Gestion humana',
    description: 'Procesos internos, SG-SST y acompanamiento operativo de talento humano.',
    icon: ShieldCheck,
  },
  {
    title: 'Cierre contable',
    description: 'Checklist de cierre, reportes gerenciales y conciliaciones clave.',
    icon: ClipboardList,
  },
  {
    title: 'Finanzas personales',
    description: 'Organizacion de presupuestos, obligaciones y flujo de caja personal.',
    icon: Landmark,
  },
  {
    title: 'Configuracion',
    description: 'Parametros generales, integraciones y datos base de la operacion.',
    icon: Settings,
  },
];

function App() {
  return (
    <main className="app-shell">
      <section className="hero">
        <div className="hero__content">
          <span className="eyebrow">ERP Contable NB</span>
          <h1>Gestion contable y operativa en un solo tablero</h1>
          <p>
            Centraliza clientes, obligaciones, cartera, reportes y procesos internos para el
            seguimiento diario de la firma.
          </p>
          <div className="hero__actions" aria-label="Acciones principales">
            <a href="#modulos" className="button button--primary">
              Ver modulos
            </a>
            <a href="#estado" className="button button--secondary">
              Estado del sistema
            </a>
          </div>
        </div>
        <aside className="status-panel" id="estado" aria-label="Estado del sistema">
          <BriefcaseBusiness aria-hidden="true" />
          <div>
            <strong>Aplicacion lista</strong>
            <span>React y Vite cargan correctamente desde el entry point principal.</span>
          </div>
        </aside>
      </section>

      <section className="modules" id="modulos" aria-labelledby="modules-title">
        <div className="section-heading">
          <span className="eyebrow">Modulos</span>
          <h2 id="modules-title">Herramientas principales</h2>
        </div>
        <div className="module-grid">
          {modules.map(({ title, description, icon: Icon }) => (
            <article className="module-card" key={title}>
              <Icon aria-hidden="true" />
              <h3>{title}</h3>
              <p>{description}</p>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
