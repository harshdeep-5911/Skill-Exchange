import React, { useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import Navbar from "./components/Navbar";
import PrivateRoute from "./components/PrivateRoute";
import { useAuth } from "./context/AuthContext";
import { useToast } from "./components/Toast";
import { socket } from "./lib/socket";
import Home from "./pages/Home";
import Signup from "./pages/Signup";
import Login from "./pages/Login";
import VerifyEmail from "./pages/VerifyEmail";
import Dashboard from "./pages/Dashboard";
import Profile from "./pages/Profile";
import Services from "./pages/Services";
import SkillExchange from "./pages/SkillExchange";
import Chat from "./pages/Chat";
import Credits from "./pages/Credits";
import ForgotPassword from "./pages/ForgotPassword";
import PublicProfile from "./pages/PublicProfile";

// Pages for logged-out visitors only (login, signup...). Logged-in users go to the dashboard.
function GuestOnly({ children }) {
  const { isLoggedIn } = useAuth();
  const location = useLocation();
  return isLoggedIn ? <Navigate to={location.state?.from || "/dashboard"} replace /> : children;
}

const App = () => {
  const { user } = useAuth();
  const toast = useToast();

  // Real-time notice when someone sends you a request.
  useEffect(() => {
    const onRequest = ({ toEmail, fromName }) => {
      if (user && toEmail?.toLowerCase() === user.email?.toLowerCase()) {
        toast.info(`${fromName || "Someone"} sent you a skill exchange request.`);
      }
    };
    socket.on("newServiceRequest", onRequest);
    return () => socket.off("newServiceRequest", onRequest);
  }, [user, toast]);

  return (
    <>
      <a href="#main" className="sr-only">
        Skip to content
      </a>
      <Navbar />
      <main id="main">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/signup" element={<GuestOnly><Signup /></GuestOnly>} />
          <Route path="/login" element={<GuestOnly><Login /></GuestOnly>} />
          <Route path="/verify-email" element={<VerifyEmail />} />
          <Route path="/forgot-password" element={<GuestOnly><ForgotPassword /></GuestOnly>} />
          <Route element={<PrivateRoute />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/services" element={<Services />} />
            <Route path="/exchange" element={<SkillExchange />} />
            <Route path="/chat" element={<Chat />} />
            <Route path="/credits" element={<Credits />} />
            <Route path="/people/:id" element={<PublicProfile />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </>
  );
};

export default App;
