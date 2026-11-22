const local = "^(src|integrations)/";
const bilibili = "integrations/bilibili";

function escape(path) {
    return path.replaceAll(".", "\\.");
}

function folders(...paths) {
    return paths.map((path) => `^${escape(path)}/`);
}

function files(...paths) {
    return paths.map((path) => `^${escape(path)}$`);
}

function only(name, from, allowed) {
    return { name, severity: "error", from: { path: from }, to: { path: local, pathNot: allowed } };
}

function never(name, from, forbidden) {
    return { name, severity: "error", from: { path: from }, to: { path: forbidden } };
}

const core = [
    {
        name: "integrations-enter-through-composition",
        severity: "error",
        from: { path: "^src/", pathNot: files("src/app/composition/integrations.ts") },
        to: { path: "^integrations/" },
    },
    only("data-stays-in-data", "^src/data/", folders("src/data"), "data imports only data."),
    only("models-stay-in-models", "^src/data/models/", folders("src/data/models"), "models import only models."),
    only("library-uses-library-and-models", "^src/data/library/", folders("src/data/library", "src/data/models"), "library imports only library and models."),
    only("library-queries-are-pure", "^src/data/library/queries/", [...folders("src/data/library/queries", "src/data/models"), ...files("src/data/library/collections.ts")]),
    only("filesystem-knows-no-domain", "^src/data/filesystem/", folders("src/data/filesystem"), "filesystem helpers know nothing about snapshots or backups."),
    only("snapshot-models-stand-alone", "^src/data/snapshot/models/", folders("src/data/snapshot/models")),
    only("snapshot-format-is-pure", "^src/data/snapshot/format/", folders("src/data/snapshot/models", "src/data/snapshot/format")),
    only("snapshot-arithmetic-is-pure", "^src/data/snapshot/arithmetic/", [
        ...folders("src/data/snapshot/models", "src/data/snapshot/arithmetic"),
        ...files("src/data/snapshot/format/checksum.ts"),
    ]),
    only("snapshot-library-avoids-backends", "^src/data/snapshot/library/", folders("src/data/snapshot", "src/data/library", "src/data/models")),
    only("contracts-are-abstract", "^src/app/contracts/", [
        ...folders("src/app/contracts", "src/data/models"),
        ...files(
            "src/data/library/access.ts",
            "src/data/library/library.ts",
            "src/data/library/record-migration.ts",
            "src/data/snapshot/library/restore.ts",
            "src/app/services/jobs/state.svelte.ts",
        ),
    ]),
    only("queries-are-pure", "^src/app/queries/", folders("src/app/contracts", "src/app/queries", "src/data/models", "src/data/library/queries")),
    never("services-and-controls-stay-below", "^src/app/(services|controls)/", "^src/app/(presentation|composition)/"),
    never("export-and-restore-ignore-backup", "^src/app/(services|controls)/(export|restore)/", "^src/app/(services|controls)/backup/"),
    never("backup-flows-avoid-implementations", "^src/app/services/backup/flows/", [
        ...folders("src/app/services/backup/worker", "src/app/services/backup/indexeddb"),
        ...files("src/app/services/backup/directory.ts", "src/data/filesystem/directory.ts"),
    ]),
];

const bilibiliLayers = {
    "data/models": ["data/models"],
    "data/snapshot": ["data/snapshot", "data/models"],
    "data/queries": ["data/queries", "data/models"],
    "data/migrations": ["data/migrations", "data/models"],
    "data/reconciliation": ["data/reconciliation", "data/models"],
    "data/storage": ["data/storage", "data/models"],
    "data/updates": ["data"],
    "api/transport": ["api/transport"],
    "api/schemas": ["api/schemas"],
    "api/endpoints": ["api/endpoints", "api/transport", "api/schemas", "data/models"],
    "api/adapters": ["api", "data/models"],
    "app/accounts": ["app/accounts", "api", "data/queries", "data/models"],
    "app/sync": ["app/sync", "app/accounts", "api", "data/queries", "data/updates", "data/models"],
    "app/metadata": ["app/metadata", "data/models"],
    "app/services": ["app/services", "data/models"],
    "app/controls": ["app/controls", "app/services", "app/sync", "app/accounts", "api", "data"],
    "app/presentation": ["app/presentation", "app/controls", "data/models"],
};
const bilibiliLayered = `^${bilibili}/(${Object.keys(bilibiliLayers).join("|")})/`;
const modelOnlyLayers = `^${bilibili}/(api/[^/]+|data/models|data/reconciliation)/`;

const insideBilibili = Object.entries(bilibiliLayers).map(([layer, allowed]) => ({
    name: `bilibili-${layer.replace("/", "-")}`,
    severity: "error",
    from: { path: `^${bilibili}/${layer}/` },
    to: { path: `^${bilibili}/`, pathNot: folders(...allowed.map((path) => `${bilibili}/${path}`)) },
}));

const bilibiliToCore = [
    never("bilibili-uses-the-core-library", bilibiliLayered, [...folders("src/data/storage"), ...files("src/data/library/access.ts", "src/app/services/storage/connection.ts")]),
    {
        name: "bilibili-api-and-models-see-core-models",
        severity: "error",
        from: { path: modelOnlyLayers },
        to: { path: "^src/", pathNot: folders("src/data/models") },
    },
    {
        name: "bilibili-data-sees-core-data",
        severity: "error",
        from: { path: `^${bilibili}/data/`, pathNot: modelOnlyLayers },
        to: { path: "^src/", pathNot: folders("src/data") },
    },
    {
        name: "bilibili-app-sees-core-contracts",
        severity: "error",
        from: { path: `^${bilibili}/app/[^/]+/` },
        to: { path: "^src/", pathNot: folders("src/data", "src/app/contracts", "src/app/services") },
    },
];

const general = [
    {
        name: "no-cycles",
        severity: "error",
        from: { pathNot: files("src/ui/shared/Action.svelte", "src/ui/shared/SecondaryActions.svelte") },
        to: { circular: true, viaOnly: { dependencyTypesNot: ["type-only"] } },
    },
    { name: "local-imports-resolve", severity: "error", from: {}, to: { couldNotResolve: true, path: "^(\\.|#)" } },
];

export default {
    forbidden: [...core, ...insideBilibili, ...bilibiliToCore, ...general],
    options: {
        tsPreCompilationDeps: true,
        tsConfig: { fileName: "tsconfig.json" },
        doNotFollow: { path: "node_modules" },
    },
};
