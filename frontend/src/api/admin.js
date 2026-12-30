import { get, post, patch, del, postForm, download } from "./client";

export const listVillages = () => get("/admin/villages");
export const getPreviewToken = (id) => post(`/admin/villages/${id}/preview-token`);
export const onboardVillage = (body) => post("/admin/villages", body);
export const deactivateVillage = (id) => patch(`/admin/villages/${id}/deactivate`);
export const getVillageEvidence = (id) => get(`/admin/villages/${id}/evidence`);
export const getVillageOrg = (id) => get(`/admin/villages/${id}/org`);
export const updateVillageOrg = (id, body) => patch(`/admin/villages/${id}/org`, body);
export const listVillageMou = (villageId) => get(`/admin/villages/${villageId}/mou`);
export const createVillageMou = (villageId, body) => post(`/admin/villages/${villageId}/mou`, body);
export const updateVillageMou = (villageId, mouId, body) => patch(`/admin/villages/${villageId}/mou/${mouId}`, body);
export const deleteVillageMou = (villageId, mouId) => del(`/admin/villages/${villageId}/mou/${mouId}`);
export const uploadMouDraftDocument = (villageId, mouId, formData) => postForm(`/admin/villages/${villageId}/mou/${mouId}/draft-document`, formData);
export const downloadMouDraftDocument = (villageId, mouId) => download(`/admin/villages/${villageId}/mou/${mouId}/draft-document`, "GET");
export const downloadMouSignedDocument = (villageId, mouId) => download(`/admin/villages/${villageId}/mou/${mouId}/signed-document`, "GET");

export const listVillageFundingRounds = (id) => get(`/admin/villages/${id}/funding-rounds`);
export const createVillageFundingRound = (id, body) => post(`/admin/villages/${id}/funding-rounds`, body);
export const updateVillageFundingRound = (villageId, roundId, body) => patch(`/admin/villages/${villageId}/funding-rounds/${roundId}`, body);
export const deleteVillageFundingRound = (villageId, roundId) => del(`/admin/villages/${villageId}/funding-rounds/${roundId}`);
export const downloadVillageReceipt = (villageId, roundId) => download(`/admin/villages/${villageId}/funding-rounds/${roundId}/receipt`, "GET");

// Village users
export const listVillageUsers = (villageId) => get(`/admin/villages/${villageId}/users`);
export const addVillageUser = (villageId, body) => post(`/admin/villages/${villageId}/users`, body);
export const deactivateVillageUser = (villageId, userId) => patch(`/admin/villages/${villageId}/users/${userId}/deactivate`);
export const resetVillageUserPassword = (villageId, userId) => patch(`/admin/villages/${villageId}/users/${userId}/reset-password`);
export const updateVillageUserEmail = (villageId, userId, email) => patch(`/admin/villages/${villageId}/users/${userId}/email`, { email });

// Admin users
export const listAdminUsers = () => get("/admin/users");
export const createAdminUser = (body) => post("/admin/users", body);
export const deactivateAdminUser = (userId) => patch(`/admin/users/${userId}/deactivate`);
export const resetAdminPassword = (userId) => patch(`/admin/users/${userId}/reset-password`);
export const updateAdminEmail = (userId, email) => patch(`/admin/users/${userId}/email`, { email });

export const listProposals = () => get("/admin/proposals");
export const getProposal = (id) => get(`/admin/proposals/${id}`);
export const reviewProposal = (id, notes) => patch(`/admin/proposals/${id}/review`, { notes });
export const acceptProposal = (id, notes) => patch(`/admin/proposals/${id}/accept`, { notes });
export const requestAmendment = (id, notes) => patch(`/admin/proposals/${id}/request-amendment`, { notes });
export const declineProposal = (id, notes) => patch(`/admin/proposals/${id}/decline`, { notes });
export const deleteProposal = (id) => del(`/admin/proposals/${id}`);

export const listPlans = () => get("/admin/plans");
export const getPlan = (id) => get(`/admin/plans/${id}`);
export const updatePlan = (id, plan_data) => patch(`/admin/plans/${id}`, { plan_data });
export const getWipPlan = (id) => get(`/admin/plans/${id}/wip`);
export const acceptPlan = (id) => patch(`/admin/plans/${id}/accept`);
export const requestPlanAmendment = (id, notes) => patch(`/admin/plans/${id}/request-amendment`, { notes });

export const listStatusUpdates = (villageId) => get(`/admin/status-updates${villageId ? `?village_id=${villageId}` : ""}`);

export const exportProposal = (id) => {
  const lang = localStorage.getItem("pancham_lang") || "mr";
  return download(`/admin/export/proposals/${id}?lang=${lang}`, "POST");
};
export const getInfographicsConfig = () => get("/admin/infographics/config");
export const generateProposalInfographic = (id) => {
  const lang = localStorage.getItem("pancham_lang") || "mr";
  return post(`/admin/infographics/proposals/${id}?lang=${lang}`);
};
export const exportPlan = (id) => download(`/admin/export/plans/${id}`, "POST");
export const publishUpdate = (id) => patch(`/admin/status-updates/${id}/publish`);
export const unpublishUpdate = (id) => patch(`/admin/status-updates/${id}/unpublish`);

export const getStorageStats = () => get("/admin/storage/stats");
export const downloadStorageArchive = (villageId, types) => {
  const params = new URLSearchParams();
  if (villageId) params.set("village_id", villageId);
  if (types) params.set("types", types);
  return download(`/admin/storage/archive?${params}`, "GET");
};

export const listAnubhavPosts = () => get("/anubhav/posts");
export const createAnubhavPost = (body) => post("/anubhav/posts", body);
export const updateAnubhavPost = (id, body) => patch(`/anubhav/posts/${id}`, body);
export const deleteAnubhavPost = (id) => del(`/anubhav/posts/${id}`);
export const uploadAnubhavMedia = (id, formData) => postForm(`/anubhav/posts/${id}/media`, formData);
