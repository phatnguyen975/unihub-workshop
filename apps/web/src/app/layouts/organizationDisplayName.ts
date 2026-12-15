// The auth contract returns only organizationId, so the workspace shows a
// temporary display name for UUID-shaped values until a name is provided.
const TEMPORARY_ORGANIZATION_NAME = "Career Development Center";
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function organizationDisplayName(
  organization: string | null | undefined,
): string {
  if (!organization) return "";
  return UUID_PATTERN.test(organization)
    ? TEMPORARY_ORGANIZATION_NAME
    : organization;
}
