import {
  DashboardProvider,
  useDashboard,
} from "@/features/dashboard/hooks/useDashboard";
import { Header } from "@/shared/components/ui/Header";
import { Filters } from "@/features/filters/components/Filters";
import { Tabs } from "@/features/tabs/components/Tabs";
import { CargasBar } from "@/features/cargas/components/CargasBar";
import { CargarDemo } from '@/features/cargas/components/CargarDemo';
import { ResumenPage } from "@/features/dashboard/components/pages/ResumenPage";
import { DimPage } from "@/features/dashboard/components/pages/DimPage";
import { CrucesPage } from "@/features/dashboard/components/pages/CrucesPage";
import { AnalisisPage } from "@/features/dashboard/components/pages/AnalisisPage";
import { EvolucionPage } from "@/features/dashboard/components/pages/EvolucionPage";
import { DetallePage } from "@/features/dashboard/components/pages/DetallePage";
import { AuthProvider, useAuth } from "@/features/auth/components/AuthProvider";
import { CrearBoveda } from "@/features/auth/components/CrearBoveda";
import { Desbloquear } from "@/features/auth/components/Desbloquear";
import { LoginLayout } from "@/features/auth/components/LoginLayout";
import "@/styles/main.css";

function Paginas() {
  const {
    state,
    seriesVendedores,
    seriesRegiones,
    seriesClientes,
    seriesAños,
  } = useDashboard();
  switch (state.tabActivo) {
    case "resumen":
      return <ResumenPage />;
    case "vendedores":
      return (
        <DimPage
          key="vendedor"
          dim="vendedor"
          label="vendedor"
          tableId="t1"
          series={seriesVendedores}
        />
      );
    case "regiones":
      return (
        <DimPage
          key="region"
          dim="region"
          label="región"
          tableId="t2"
          series={seriesRegiones}
        />
      );
    case "años":
      return (
        <DimPage
          key="año"
          dim="año"
          label="año"
          tableId="t3"
          series={seriesAños}
        />
      );
    case "clientes":
      return (
        <DimPage
          key="cliente"
          dim="cliente"
          label="cliente"
          tableId="t4"
          series={seriesClientes}
        />
      );
    case "cruces":
      return <CrucesPage />;
    case "analisis":
      return <AnalisisPage />;
    case "evolucion":
      return <EvolucionPage />;
    case "detalle":
      return <DetallePage />;
  }
}

function Dashboard() {
  const { state, filasFiltradas, loading } = useDashboard();
  const sinCargas = !loading && !state.error && !state.cargas.length;

  return (
    <div className="wrap">
      <Header />
      <CargasBar />
      {state.error && (
        <p className="error-banner" role="alert">
          {state.error}
        </p>
      )}
      {loading && <div className="card loading">Cargando datos…</div>}
      {sinCargas && (
        <div className="card empty">
          Todavía no hay cargas. Usa «+ Nueva carga» para subir el primer Excel
          de oportunidades.
          {import.meta.env.VITE_DEMO === '1' && <CargarDemo />}
        </div>
      )}
      {!loading && state.cargas.length > 0 && (
        <>
          <Filters />
          <Tabs />
          <main id="main">
            {filasFiltradas.length || state.tabActivo === "evolucion" ? (
              <Paginas />
            ) : (
              <div className="card empty">
                No hay oportunidades con estos filtros.
              </div>
            )}
          </main>
        </>
      )}
    </div>
  );
}

function Puerta() {
  const { estado, apertura } = useAuth();
  if (estado === "cargando") {
    return (
      <div className="wrap">
        <div className="card loading">Abriendo ForgeSale…</div>
      </div>
    );
  }
  if (estado !== "abierta") {
    return (
      <LoginLayout>
        {estado === "nueva" ? <CrearBoveda /> : <Desbloquear />}
      </LoginLayout>
    );
  }
  return (
    <DashboardProvider key={apertura}>
      <Dashboard />
    </DashboardProvider>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Puerta />
    </AuthProvider>
  );
}
