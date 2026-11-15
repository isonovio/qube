import { bilibiliIntegration } from "../../../integrations/bilibili/runtime.svelte.ts";
import type { IntegrationDefinition } from "../contracts/integration.ts";

export const integrationDefinitions: readonly IntegrationDefinition[] = [
    bilibiliIntegration,
];
