// src/main.tsx
import "./i18n/config"; // 👈 新增这一行
import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // 全局默认配置
      // 1. 保持现状
      staleTime: 1000 * 60,
      // 2. 建议：在窗口重新聚焦时，强制刷新关键数据
      // 理由：用户可能在官方 ENS App 完成操作，切回来时希望看到最新状态
      refetchOnWindowFocus: true, // 你目前设的是 false，建议改为 true 或针对特定 Query 开启
      // 3. 建议：网络恢复时自动刷新
      refetchOnReconnect: true,
    },
  },
});

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </React.StrictMode>,
);
