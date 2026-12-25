interface MetroConfig {
    [key: string]: unknown;
    serializer?: {
        [key: string]: unknown;
        customSerializer?: MetroSerializer;
    };
}
type MetroSerializer = (entryPoint: string, preModules: readonly unknown[], graph: unknown, options: unknown) => Promise<string> | string;
export declare function withVersionManager(config: MetroConfig): MetroConfig;
export {};
