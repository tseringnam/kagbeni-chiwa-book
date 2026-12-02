import { spawnSync } from 'node:child_process';

const { AMPLIFY_APP_ID, AMPLIFY_BRANCH } = process.env;

if (!AMPLIFY_APP_ID?.trim() || !AMPLIFY_BRANCH?.trim()) {
  console.error('Set AMPLIFY_APP_ID and AMPLIFY_BRANCH to the deployed Gen 2 backend app ID and branch in this Gen 3 environment.');
  process.exit(1);
}

for (const [command, args] of [
  ['ampx', ['generate', 'outputs', '--app-id', AMPLIFY_APP_ID.trim(), '--branch', AMPLIFY_BRANCH.trim()]],
  ['npm', ['run', 'build']],
]) {
  const result = spawnSync(command, args, { stdio: 'inherit' });
  if (result.error) console.error(result.error.message);
  if (result.status !== 0) process.exit(result.status ?? 1);
}
