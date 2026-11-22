import { bilibiliIntegration } from "#integrations/bilibili/app/runtime.svelte.ts";
import type { IntegrationDefinition } from "#src/app/contracts/integration.ts";

export const integrationDefinitions: readonly IntegrationDefinition[] = [bilibiliIntegration];
