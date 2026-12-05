import React from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

// Sends logged-out visitors to the login page, then back here after they log in.
const PrivateRoute = () => {
  const { isLoggedIn } = useAuth();
  const location = useLocation();
  return isLoggedIn ? <Outlet /> : <Navigate to="/login" replace state={{ from: location.pathname }} />;
};

export default PrivateRoute;
