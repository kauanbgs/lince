import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Analytics } from "@vercel/analytics/react";
import { ProfilePage } from "./ProfilePage";
import "../website.css";
import "../../../shared/profileCosmetics.css";
import "./profile.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ProfilePage />
    <Analytics />
  </StrictMode>,
);
