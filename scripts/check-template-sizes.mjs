// Fails when a synthesized stack nears a CloudFormation limit: 1,000,000 bytes
// per template, 500 resources per stack. `cdk synth` only warns about them, so
// without this check the first to notice is the deploy.
// `npm run synth` runs it after cdk synth:
//
//   node scripts/check-template-sizes.mjs [cdk.out]
//
// Prints every stack, largest first, and exits 1 when one is over a budget.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/** CloudFormation's limit for a template uploaded to S3, as Amplify deploys them. */
export const TEMPLATE_LIMIT = 1_000_000;
/** Where the check fails: room left for a few more models before the deploy would. */
export const TEMPLATE_BUDGET = 850_000;

/** CloudFormation's limit of resources in one stack. */
export const RESOURCE_LIMIT = 500;
/** Where the check fails. */
export const RESOURCE_BUDGET = 400;

/**
 * @param {{ file: string, bytes: number, resources: number }[]} templates
 * @returns {{ lines: string[], problems: string[] }}
 */
export function report(templates) {
  const sorted = [...templates].sort((a, b) => b.bytes - a.bytes);
  const problems = [];
  const lines = sorted.map(({ file, bytes, resources }) => {
    if (bytes > TEMPLATE_BUDGET) {
      problems.push(`${file}: ${bytes} bytes, budget ${TEMPLATE_BUDGET} (limit ${TEMPLATE_LIMIT})`);
    }
    if (resources > RESOURCE_BUDGET) {
      problems.push(`${file}: ${resources} resources, budget ${RESOURCE_BUDGET} (limit ${RESOURCE_LIMIT})`);
    }
    return `${String(bytes).padStart(9)} B ${String(resources).padStart(4)} resources  ${file}`;
  });
  return { lines, problems };
}

function main() {
  const dir = process.argv[2] ?? 'cdk.out';
  const templates = readdirSync(dir)
    .filter((file) => file.endsWith('.template.json'))
    .map((file) => {
      const path = join(dir, file);
      const { Resources = {} } = JSON.parse(readFileSync(path, 'utf8'));
      return { file, bytes: statSync(path).size, resources: Object.keys(Resources).length };
    });
  if (templates.length === 0) {
    console.error(`No templates in ${dir}: run cdk synth first.`);
    process.exit(1);
  }
  const { lines, problems } = report(templates);
  console.log(lines.join('\n'));
  if (problems.length > 0) {
    console.error(`\nToo close to a CloudFormation limit:\n${problems.join('\n')}`);
    console.error(
      'Move some functions or resources to a stack of their own (resourceGroupName, or backend.createStack). ' +
        `If a stack listed here no longer exists, delete ${dir} and synth again.`,
    );
    process.exit(1);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main();
