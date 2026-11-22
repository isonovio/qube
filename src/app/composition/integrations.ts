import type { IntegrationDefinition } from "#src/app/contracts/integration.ts";
import { bilibiliIntegration } from "#integrations/bilibili/app/runtime.svelte.ts";

export const integrationDefinitions: readonly IntegrationDefinition[] = [bilibiliIntegration];
