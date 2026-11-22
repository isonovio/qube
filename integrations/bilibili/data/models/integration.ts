export const integrationId = "bilibili";

export function isBilibili(identity: { readonly integration: string }): boolean {
    return identity.integration === integrationId;
}
