import { AppDataProvider } from "@/context/AppData";
import AppLayout from "@/components/layout/AppLayout";

export default function App() {
  return (
    <AppDataProvider>
      <AppLayout />
    </AppDataProvider>
  );
}
