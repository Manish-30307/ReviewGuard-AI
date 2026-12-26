import api from "./api";

export const getDashboardAnalytics = async (organizationId) => {
  const response = await api.get("/analytics/dashboard", {
    params: { organization_id: organizationId },
  });
  return response.data;
};

export const uploadReviewsCSV = async (organizationId, file) => {
  const formData = new FormData();
  formData.append("organization_id", String(organizationId));
  formData.append("file", file);
  const response = await api.post("/imports/reviews/csv", formData);
  return response.data;
};

export const getCSVImportStatus = async (importId, organizationId) => {
  const response = await api.get(`/imports/${importId}`, {
    params: { organization_id: organizationId },
  });
  return response.data;
};
