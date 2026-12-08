/* Online storage for the Swiss tournaments (Firebase). Put the two values in a file named .env.local next to package.json:
     VITE_FIREBASE_API_KEY=...
     VITE_FIREBASE_PROJECT_ID=...
   That file stays out of Git and is not overwritten when the project files are replaced. Without them the data stays in this browser only. */
const env = import.meta.env ?? {};

export default {
  apiKey: env.VITE_FIREBASE_API_KEY ?? "",
  projectId: env.VITE_FIREBASE_PROJECT_ID ?? "",
};
