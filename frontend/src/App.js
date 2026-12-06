import React from "react";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { Toaster } from "sonner";
import { CaseSessionProvider } from "./context/CaseSession";
import { IccProvider } from "./context/IccSession";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import InspectorPanel from "./components/InspectorPanel";
import Landing from "./pages/Landing";
import SubmitReport from "./pages/SubmitReport";
import Credentials from "./pages/Credentials";
import Track from "./pages/Track";
import Updates from "./pages/Updates";
import IccLogin from "./pages/IccLogin";
import IccDashboard from "./pages/IccDashboard";
import Privacy from "./pages/Privacy";

function ScrollTop() {
  const { pathname } = useLocation();
  React.useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  const [inspector, setInspector] = React.useState(false);
  return (
    <BrowserRouter>
      <IccProvider>
        <CaseSessionProvider>
          <ScrollTop />
          <Navbar onInspector={() => setInspector(true)} />
          <main className="min-h-[70vh]">
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route path="/report" element={<SubmitReport />} />
              <Route path="/report/credentials" element={<Credentials />} />
              <Route path="/track" element={<Track />} />
              <Route path="/updates" element={<Updates />} />
              <Route path="/icc/login" element={<IccLogin />} />
              <Route path="/icc/dashboard" element={<IccDashboard />} />
              <Route path="/privacy" element={<Privacy />} />
              <Route path="*" element={<Landing />} />
            </Routes>
          </main>
          <Footer />
          <InspectorPanel open={inspector} onClose={() => setInspector(false)} />
          <Toaster theme="dark" position="bottom-right" toastOptions={{ style: { background: "#161229", border: "1px solid rgba(148,163,184,.2)", color: "#e2e8f0" } }} />
        </CaseSessionProvider>
      </IccProvider>
    </BrowserRouter>
  );
}
