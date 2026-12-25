import { type GitIndexEntry } from './git-utils';
interface FileState {
    content: string | null;
    file: string;
    staged: GitIndexEntry | null;
}
export declare function rememberFiles(files: string[]): FileState[];
export declare function restoreFiles(states: FileState[]): string[];
export {};
