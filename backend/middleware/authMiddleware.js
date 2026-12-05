import jwt from "jsonwebtoken";
import User, { PRIVATE_FIELDS } from "../models/User.js";

// Requires "Authorization: Bearer <token>". Puts the logged-in user on req.user.
export const protect = async (req, res, next) => {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Not authorized, no token" });
  }

  try {
    const decoded = jwt.verify(header.split(" ")[1], process.env.JWT_SECRET);
    req.user = await User.findById(decoded.id).select(PRIVATE_FIELDS);
    if (!req.user) return res.status(401).json({ message: "Account not found. Log in again." });
    next();
  } catch (error) {
    return res.status(401).json({ message: "Your session has expired. Log in again." });
  }
};
