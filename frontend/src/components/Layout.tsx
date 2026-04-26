import type { ReactNode } from "react";

import { useAuth } from "../hooks/useAuth";
import Sidebar from "./Sidebar";

type Props = {
  children: ReactNode;
  topbarTitle: string;
  topbarSubtitle: string;
  topbarRight?: ReactNode;
};

export default function Layout({ children, topbarTitle, topbarSubtitle, topbarRight }: Props) {
  const { logout } = useAuth();

  return (
    <div className="app-shell">
      <Sidebar />
      <div className="main-wrap">
        <div className="topbar">
          <div className="topbar-left">
            <div className="topbar-title">{topbarTitle}</div>
            <div className="topbar-tag">{topbarSubtitle}</div>
          </div>
          <div className="topbar-right">
            {topbarRight ?? <div className="avatar">RN</div>}
            <button className="btn-s" onClick={logout}>Log out</button>
          </div>
        </div>
        <div className="content-area">{children}</div>
      </div>
    </div>
  );
}
