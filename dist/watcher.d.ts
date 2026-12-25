import type { VersionMode } from './types';
import { type OutputPathOption } from './generated-file-policy';
export interface WatcherOptions {
    debounce: number;
    failOnError: boolean;
    generateTypes: boolean;
    output: OutputPathOption;
    silent: boolean;
}
export type WatcherStartResult = {
    cleanup: () => void;
    failed: Promise<Error>;
    status: 'started';
} | {
    status: 'not-started';
    versionMode: VersionMode;
};
export declare function startWatcher(options: WatcherOptions): Promise<WatcherStartResult>;
