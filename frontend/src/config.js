// Backend address. Set REACT_APP_API_URL in frontend/.env (e.g. your deployed API URL);
// falls back to the local backend during development.
export const API_URL = process.env.REACT_APP_API_URL || "http://localhost:5000";
