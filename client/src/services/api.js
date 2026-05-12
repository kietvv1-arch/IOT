import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
  timeout: 8000
});

export const fetchSystemState = async () => {
  const response = await api.get("/state");
  return response.data.data;
};

export const sendSystemCommand = async (command) => {
  const response = await api.post("/control", { command });
  return response.data;
};

export default api;
