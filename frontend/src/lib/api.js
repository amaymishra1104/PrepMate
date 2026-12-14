import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

// Returns an axios instance with the current Clerk token attached.
export function makeApi(getToken) {
  const instance = axios.create({ baseURL: API });
  instance.interceptors.request.use(async (config) => {
    const token = await getToken();
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
  });
  return instance;
}

// Starts sheet generation and polls until it finishes.
export async function generateSheetAndWait(api, onProgress) {
  try {
    await api.post("/sheet/generate");
  } catch (e) {
    if (e?.response?.status !== 409) throw e;
  }
  for (;;) {
    await new Promise((r) => setTimeout(r, 4000));
    const { data } = await api.get("/sheet/status");
    const job = data.job || {};
    onProgress?.(job);
    if (job.status === "done") return;
    if (job.status === "failed") throw new Error(job.error || "Sheet generation failed.");
  }
}
