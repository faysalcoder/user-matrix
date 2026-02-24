// src/hooks/useReportExporter.js
import { useState } from "react";

const useReportExporter = () => {
  const [reportModal, setReportModal] = useState({
    show: false,
    data: [],
    columns: [],
    systemName: "",
    filters: {},
  });

  const openReportModal = (config) => {
    setReportModal({
      show: true,
      ...config,
    });
  };

  const closeReportModal = () => {
    setReportModal((prev) => ({
      ...prev,
      show: false,
    }));
  };

  return {
    reportModal,
    openReportModal,
    closeReportModal,
  };
};

export default useReportExporter;
