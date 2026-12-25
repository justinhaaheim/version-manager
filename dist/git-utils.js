"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.forgetHookGitDir = forgetHookGitDir;
exports.readIndexEntry = readIndexEntry;
exports.writeIndexEntry = writeIndexEntry;
exports.addIndexEntry = addIndexEntry;
exports.unstageFile = unstageFile;
exports.repoRelativePath = repoRelativePath;
exports.execCommand = execCommand;
exports.isGitRepository = isGitRepository;
exports.getGitDescribe = getGitDescribe;
exports.getCurrentBranch = getCurrentBranch;
exports.requireCurrentBranch = requireCurrentBranch;
exports.isFileTrackedByGit = isFileTrackedByGit;
exports.findLastCommitWhereFieldChanged = findLastCommitWhereFieldChanged;
exports.requireHeadCommit = requireHeadCommit;
exports.measureHistoryDepth = measureHistoryDepth;
exports.listStagedFiles = listStagedFiles;
exports.takeCommittedFilesIntoIndex = takeCommittedFilesIntoIndex;
exports.countCommitsBetween = countCommitsBetween;
exports.countCommitsSinceRef = countCommitsSinceRef;
exports.countCommitsOnHead = countCommitsOnHead;
exports.readFieldFromCommit = readFieldFromCommit;
const child_process_1 = require("child_process");
const fs_1 = require("fs");
const util_1 = require("util");
const execAsync = (0, util_1.promisify)(child_process_1.exec);
const execFileAsync = (0, util_1.promisify)(child_process_1.execFile);
const GIT_MAX_BUFFER = 32 * 1024 * 1024;
const GIT_BATCH_MAX_BUFFER = 512 * 1024 * 1024;
const FIRST_LOG_BATCH = 8;
const MAX_LOG_BATCH = 200;
function gitSync(args, input) {
    const printable = `git ${args.join(' ')}`;
    try {
        return (0, child_process_1.execFileSync)('git', args, {
            cwd: process.cwd(),
            encoding: 'utf-8',
            ...(input === undefined ? {} : { input }),
            maxBuffer: GIT_MAX_BUFFER,
            stdio: ['pipe', 'pipe', 'pipe'],
        });
    }
    catch (error) {
        const failure = error;
        const stderr = failure.stderr?.toString().trim() ?? '';
        const status = typeof failure.status === 'number' ? ` (exit ${failure.status})` : '';
        const detail = stderr === ''
            ? error instanceof Error
                ? error.message
                : String(error)
            : stderr;
        throw new Error(`\`${printable}\` failed${status}: ${detail}`);
    }
}
function forgetHookGitDir() {
    const given = process.env.GIT_DIR;
    if (given === undefined ||
        process.env.GIT_WORK_TREE !== undefined ||
        (0, fs_1.existsSync)('.git')) {
        return;
    }
    const findGitDir = () => {
        try {
            return (0, fs_1.realpathSync)(gitSync(['rev-parse', '--absolute-git-dir']).trim());
        }
        catch {
            return null;
        }
    };
    const named = findGitDir();
    delete process.env.GIT_DIR;
    if (named === null || findGitDir() !== named) {
        process.env.GIT_DIR = given;
    }
}
function readIndexEntry(path) {
    const listing = gitSync(['ls-files', '--full-name', '--stage', '--', path]);
    const lines = listing.split('\n').filter((line) => line !== '');
    if (lines.length === 0) {
        return null;
    }
    if (lines.length > 1) {
        throw new Error(`Expected one index entry for ${path}, found ${lines.length}. Is it unmerged? git ls-files said:\n${listing}`);
    }
    const match = /^(\d{6}) ([0-9a-f]{40,64}) (\d)\t(.*)$/.exec(lines[0]);
    if (match === null) {
        throw new Error(`Could not parse the git index entry for ${path}: ${lines[0]}`);
    }
    const [, mode, objectId, stage, repoPath] = match;
    if (stage !== '0') {
        throw new Error(`${path} is at merge stage ${stage} in the git index. Resolve the conflict and stage the result first.`);
    }
    if (repoPath.startsWith('"')) {
        throw new Error(`git reported a quoted path for ${path} (${repoPath}); refusing to rewrite it.`);
    }
    return {
        content: gitSync(['cat-file', 'blob', objectId]),
        mode,
        repoPath,
    };
}
function stageBlob(entry, allowNew) {
    const objectId = gitSync(['hash-object', '-w', '--stdin'], entry.content).trim();
    if (!/^[0-9a-f]{40,64}$/.test(objectId)) {
        throw new Error(`git hash-object returned an unexpected object id: ${objectId}`);
    }
    gitSync([
        'update-index',
        ...(allowNew ? ['--add'] : []),
        '--cacheinfo',
        `${entry.mode},${objectId},${entry.repoPath}`,
    ]);
}
function writeIndexEntry(entry) {
    stageBlob(entry, false);
}
function addIndexEntry(entry) {
    stageBlob(entry, true);
}
function unstageFile(path) {
    gitSync(['rm', '--cached', '-f', '--quiet', '--ignore-unmatch', '--', path]);
}
function repoRelativePath(path) {
    const prefix = gitSync(['rev-parse', '--show-prefix']).trim();
    return `${prefix}${path}`;
}
async function execCommand(command) {
    try {
        const { stdout } = await execAsync(command);
        return stdout.trim();
    }
    catch (error) {
        if (error instanceof Error &&
            error.message.includes('not a git repository')) {
            throw new Error('Not a git repository. Please run this command in a git project.');
        }
        if (error instanceof Error && error.message.includes('no names found')) {
            return await execCommand('git rev-parse --short HEAD');
        }
        throw error;
    }
}
async function isGitRepository() {
    try {
        await execCommand('git rev-parse --git-dir');
        return true;
    }
    catch {
        return false;
    }
}
async function getGitDescribe() {
    return await execCommand('git describe --always --tags --dirty');
}
async function gitAttempt(args) {
    try {
        const { stderr, stdout } = await execFileAsync('git', args, {
            maxBuffer: GIT_MAX_BUFFER,
        });
        return { exitCode: 0, stderr, stdout };
    }
    catch (error) {
        const failure = error;
        if (typeof failure.code !== 'number') {
            throw new Error(`\`git ${args.join(' ')}\` could not be run: ${error instanceof Error ? error.message : String(error)}`);
        }
        return {
            exitCode: failure.code,
            stderr: failure.stderr ?? '',
            stdout: failure.stdout ?? '',
        };
    }
}
function gitFailureDetail(args, attempt) {
    const stderr = attempt.stderr.trim();
    const printable = `git ${args.join(' ')}`;
    return stderr === ''
        ? `\`${printable}\` exited ${attempt.exitCode}`
        : `\`${printable}\` failed (exit ${attempt.exitCode}): ${stderr}`;
}
async function runGit(args) {
    try {
        return { attempt: await gitAttempt(args), outcome: 'ran' };
    }
    catch (error) {
        return {
            detail: error instanceof Error ? error.message : String(error),
            outcome: 'git-failed',
        };
    }
}
function gitFailed(args, attempt) {
    return { detail: gitFailureDetail(args, attempt), outcome: 'git-failed' };
}
async function getCurrentBranch() {
    const args = ['symbolic-ref', '--quiet', '--short', 'HEAD'];
    const run = await runGit(args);
    if (run.outcome === 'git-failed') {
        return run;
    }
    const { attempt } = run;
    const printed = attempt.stdout.trim();
    if (attempt.exitCode === 0 && printed !== '') {
        return { branch: printed, outcome: 'read' };
    }
    if (attempt.exitCode === 1 && printed === '') {
        return { branch: 'HEAD', outcome: 'read' };
    }
    return gitFailed(args, attempt);
}
async function requireCurrentBranch() {
    const reading = await getCurrentBranch();
    if (reading.outcome === 'git-failed') {
        throw new Error(`Could not read the current branch: ${reading.detail}`);
    }
    return reading.branch;
}
async function isFileTrackedByGit(filePath) {
    const args = ['ls-files', '--', filePath];
    const run = await runGit(args);
    if (run.outcome === 'git-failed') {
        return run;
    }
    if (run.attempt.exitCode !== 0) {
        return gitFailed(args, run.attempt);
    }
    return { outcome: 'measured', tracked: run.attempt.stdout.trim() !== '' };
}
async function readFileAtCommit(commit, filePath) {
    const resolveArgs = [
        'rev-parse',
        '--verify',
        '--quiet',
        `${commit}:./${filePath}`,
    ];
    const resolved = await runGit(resolveArgs);
    if (resolved.outcome === 'git-failed') {
        return resolved;
    }
    const objectId = resolved.attempt.stdout.trim();
    if (resolved.attempt.exitCode === 1 && objectId === '') {
        return { outcome: 'absent' };
    }
    if (resolved.attempt.exitCode !== 0) {
        return gitFailed(resolveArgs, resolved.attempt);
    }
    const readArgs = ['cat-file', 'blob', objectId];
    const read = await runGit(readArgs);
    if (read.outcome === 'git-failed') {
        return read;
    }
    if (read.attempt.exitCode !== 0) {
        return gitFailed(readArgs, read.attempt);
    }
    return { content: read.attempt.stdout, outcome: 'read' };
}
async function readFileAtCommits(commits, filePath) {
    const args = ['cat-file', '--batch'];
    const input = commits.map((commit) => `${commit}:./${filePath}\n`).join('');
    const output = await new Promise((resolve) => {
        const child = (0, child_process_1.execFile)('git', args, { encoding: 'buffer', maxBuffer: GIT_BATCH_MAX_BUFFER }, (error, stdout, stderr) => {
            if (error === null) {
                resolve(stdout);
                return;
            }
            const said = stderr.toString().trim();
            resolve({
                detail: `\`git ${args.join(' ')}\` failed: ${said === '' ? error.message : said}`,
                outcome: 'git-failed',
            });
        });
        child.stdin?.on('error', () => undefined);
        child.stdin?.end(input);
    });
    if (!Buffer.isBuffer(output)) {
        return output;
    }
    const files = new Map();
    let offset = 0;
    for (const commit of commits) {
        const endOfHeader = output.indexOf('\n', offset);
        const header = output.toString('utf-8', offset, endOfHeader);
        const found = /^[0-9a-f]{40,64} [a-z]+ (\d+)$/.exec(header);
        if (endOfHeader !== -1 && found !== null) {
            const start = endOfHeader + 1;
            const end = start + Number(found[1]);
            files.set(commit, {
                content: output.toString('utf-8', start, end),
                outcome: 'read',
            });
            offset = end + 1;
            continue;
        }
        if (endOfHeader === -1 || !header.endsWith(' missing')) {
            return {
                detail: `\`git ${args.join(' ')}\` answered ${JSON.stringify(header)} for ${commit}:./${filePath}`,
                outcome: 'git-failed',
            };
        }
        const asked = await readFileAtCommit(commit, filePath);
        if (asked.outcome === 'git-failed') {
            return asked;
        }
        files.set(commit, asked);
        offset = endOfHeader + 1;
    }
    return { files, outcome: 'read' };
}
function parseJsonObject(text) {
    try {
        const parsed = JSON.parse(text);
        return typeof parsed === 'object' &&
            parsed !== null &&
            !Array.isArray(parsed)
            ? parsed
            : null;
    }
    catch {
        return null;
    }
}
function describeFieldValue(file, fieldName) {
    const json = file.outcome === 'absent' ? null : parseJsonObject(file.content);
    return json === null ? null : `value ${JSON.stringify(json[fieldName])}`;
}
async function findLastCommitWhereFieldChanged(filePath, fieldName) {
    const headArgs = ['rev-parse', '--verify', '--quiet', 'HEAD'];
    const head = await runGit(headArgs);
    if (head.outcome === 'git-failed') {
        return head;
    }
    if (head.attempt.exitCode === 1 && head.attempt.stdout.trim() === '') {
        return { outcome: 'never-committed' };
    }
    if (head.attempt.exitCode !== 0) {
        return gitFailed(headArgs, head.attempt);
    }
    const logArgs = ['log', '--format=%H %P', '--', filePath];
    const log = await runGit(logArgs);
    if (log.outcome === 'git-failed') {
        return log;
    }
    if (log.attempt.exitCode !== 0) {
        return gitFailed(logArgs, log.attempt);
    }
    const history = log.attempt.stdout
        .split('\n')
        .filter((line) => line !== '')
        .map((line) => {
        const [commit, ...parents] = line.trim().split(' ');
        return { commit, parents };
    });
    if (history.length === 0) {
        return { outcome: 'never-committed' };
    }
    const current = await readFileAtCommit('HEAD', filePath);
    if (current.outcome === 'git-failed') {
        return current;
    }
    if (current.outcome === 'absent') {
        return { commit: history[0].commit, outcome: 'found' };
    }
    const currentValue = describeFieldValue(current, fieldName);
    if (currentValue === null) {
        return {
            detail: `${filePath} as committed at HEAD is not a JSON object, so there is no current ${fieldName} to compare its history against. Commit a valid ${filePath}.`,
            outcome: 'unreadable-at-head',
        };
    }
    const values = new Map();
    let oldestUncertain = null;
    let size = FIRST_LOG_BATCH;
    for (let start = 0; start < history.length;) {
        const batch = history.slice(start, start + size);
        start += size;
        size = Math.min(size * 4, MAX_LOG_BATCH);
        const wanted = new Set(batch.flatMap(({ commit, parents }) => [commit, ...parents]));
        const read = await readFileAtCommits([...wanted].filter((commit) => !values.has(commit)), filePath);
        if (read.outcome === 'git-failed') {
            return read;
        }
        for (const [commit, file] of read.files) {
            if (file.outcome === 'git-failed') {
                return file;
            }
            values.set(commit, describeFieldValue(file, fieldName));
        }
        for (const { commit, parents } of batch) {
            if (values.get(commit) !== currentValue) {
                continue;
            }
            const before = parents.map((parent) => values.get(parent));
            if (before.includes(currentValue)) {
                continue;
            }
            if (!before.includes(null)) {
                return { commit, outcome: 'found' };
            }
            oldestUncertain = commit;
        }
    }
    if (oldestUncertain !== null) {
        return { commit: oldestUncertain, outcome: 'found' };
    }
    return {
        detail: `no commit in the history of ${filePath} introduces the ${fieldName} that HEAD has`,
        outcome: 'git-failed',
    };
}
async function requireHeadCommit() {
    const args = ['rev-parse', '--verify', 'HEAD^{commit}'];
    const run = await runGit(args);
    if (run.outcome === 'git-failed' || run.attempt.exitCode !== 0) {
        const { detail } = run.outcome === 'git-failed' ? run : gitFailed(args, run.attempt);
        throw new Error(`Could not read the current commit: ${detail}`);
    }
    return run.attempt.stdout.trim();
}
async function measureHistoryDepth() {
    const args = ['rev-parse', '--is-shallow-repository'];
    const run = await runGit(args);
    if (run.outcome === 'git-failed') {
        return run;
    }
    const printed = run.attempt.stdout.trim();
    if (run.attempt.exitCode !== 0 || !['false', 'true'].includes(printed)) {
        return gitFailed(args, run.attempt);
    }
    return { outcome: 'measured', shallow: printed === 'true' };
}
function listStagedFiles() {
    return gitSync(['diff', '--cached', '--name-only', '-z'])
        .split('\0')
        .filter((file) => file !== '');
}
function takeCommittedFilesIntoIndex(keepStaged) {
    const files = gitSync([
        'diff-tree',
        '--root',
        '--no-commit-id',
        '--name-only',
        '-r',
        '-z',
        'HEAD',
    ])
        .split('\0')
        .filter((file) => file !== '' && !keepStaged.includes(file));
    if (files.length > 0) {
        gitSync(['reset', '-q', 'HEAD', '--', ...files.map((f) => `:(top)${f}`)]);
    }
}
async function countCommitsBetween(fromRef, toRef) {
    const args = ['rev-list', '--count', `${fromRef}..${toRef}`];
    const run = await runGit(args);
    if (run.outcome === 'git-failed') {
        return run;
    }
    if (run.attempt.exitCode !== 0) {
        return gitFailed(args, run.attempt);
    }
    const printed = run.attempt.stdout.trim();
    const count = parseInt(printed, 10);
    if (isNaN(count)) {
        return {
            detail: `\`git ${args.join(' ')}\` printed ${JSON.stringify(printed)}, which is not a number`,
            outcome: 'git-failed',
        };
    }
    return { count, outcome: 'counted' };
}
const SAFE_REF_PATTERN = /^[A-Za-z0-9._/-]+$/;
async function countCommitsSinceRef(ref) {
    if (!SAFE_REF_PATTERN.test(ref)) {
        return { outcome: 'rejected-name', ref };
    }
    try {
        const resolveArgs = ['rev-parse', '--verify', '--quiet', `${ref}^{commit}`];
        const resolved = await gitAttempt(resolveArgs);
        if (resolved.exitCode === 1 && resolved.stdout.trim() === '') {
            return { outcome: 'unresolved', ref };
        }
        if (resolved.exitCode !== 0) {
            return {
                detail: gitFailureDetail(resolveArgs, resolved),
                outcome: 'git-failed',
                ref,
            };
        }
        const countArgs = ['rev-list', '--count', `${ref}..HEAD`];
        const counted = await gitAttempt(countArgs);
        if (counted.exitCode !== 0) {
            return {
                detail: gitFailureDetail(countArgs, counted),
                outcome: 'git-failed',
                ref,
            };
        }
        const printed = counted.stdout.trim();
        const count = parseInt(printed, 10);
        if (isNaN(count)) {
            return {
                detail: `\`git ${countArgs.join(' ')}\` printed ${JSON.stringify(printed)}, which is not a number`,
                outcome: 'git-failed',
                ref,
            };
        }
        return { count, outcome: 'counted', ref };
    }
    catch (error) {
        return {
            detail: error instanceof Error ? error.message : String(error),
            outcome: 'git-failed',
            ref,
        };
    }
}
async function countCommitsOnHead() {
    try {
        const output = await execCommand('git rev-list --count HEAD');
        const count = parseInt(output, 10);
        return isNaN(count) ? null : count;
    }
    catch {
        return null;
    }
}
async function readFieldFromCommit(commit, filePath, fieldName) {
    const read = await readFileAtCommit(commit, filePath);
    if (read.outcome === 'git-failed') {
        return read;
    }
    if (read.outcome === 'absent') {
        return { outcome: 'read', value: null };
    }
    const json = parseJsonObject(read.content);
    return {
        outcome: 'read',
        value: json === null ? null : (json[fieldName] ?? null),
    };
}
