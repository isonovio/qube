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
export type ActionOptions = Partial<Pick<ActionControl, "available" | "selected" | "actions" | "icon" | "title">>;

// An action is available unless its options say otherwise.
export function action(id: string, label: string, run: ActionControl["run"], options: ActionOptions = {}): ActionControl {
    return { kind: "action", id, label, run, ...options, available: options.available ?? true };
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
