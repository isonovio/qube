export function action(id: string, label: string, run: ActionControl["run"], available: boolean = true, selected?: boolean): ActionControl {
    return {
        kind: "action",
        id,
        label,
        run,
        available,
        ...(selected === undefined ? {} : { selected }),
    };
}

export interface ActionControl {
    kind: "action";
    id: string;
    label: string;
    available: boolean;
    selected?: boolean;
    actions?: readonly ActionControl[];
    icon?: "check" | "clock" | "ignore";
    title?: string;
    run(): void | Promise<void>;
}
export interface TextControl {
    kind: "text";
    id: string;
    text: string;
}
export interface InputControl {
    kind: "input";
    id: string;
    label: string;
    placeholder?: string;
    inputType?: "text" | "search";
    description?: string;
    value: string;
    available: boolean;
    change(value: string): void;
    submit?(): void | Promise<void>;
}
export interface ToggleControl {
    kind: "toggle";
    id: string;
    label: string;
    checked: boolean;
    change(value: boolean): void;
}
export type Control = ActionControl | TextControl | InputControl | ToggleControl;
export interface ControlGroup {
    id: string;
    title?: string;
    controls: readonly Control[];
    error?: string;
}

export function text(id: string, value: string): TextControl {
    return { kind: "text", id, text: value };
}
