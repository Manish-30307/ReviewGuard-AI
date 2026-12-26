import api from "./api";

export async function compareProducts(productIds, organizationId = null) {
  const params = new URLSearchParams();
  productIds.forEach((id) => params.append("product_ids", String(id)));
  if (organizationId) params.set("organization_id", String(organizationId));
  const { data } = await api.get(`/products/compare?${params.toString()}`);
  return data;
}
