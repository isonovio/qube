export interface DirectoryFiles {
    read(name: string): Promise<Blob>;
    write(name: string, data: Blob): Promise<void>;
    names(): Promise<string[]>;
    remove(name: string): Promise<void>;
}
