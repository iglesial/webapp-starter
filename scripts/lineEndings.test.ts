import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

// Every tracked text file is stored without a CR. .gitattributes stores text
// with LF, but an edit script that writes "\r\r\n" leaves lone CRs, and a CR
// inside a line gets past any attribute. A file git once took for binary that
// way is stored with its CRLF, and then conflicts on every line of a merge.
//
// git grep searches the index (what a commit stores, not the working copy,
// which a Windows checkout may hold as CRLF); -I skips binary files. A file
// that must keep its bytes says so with -text in .gitattributes.
const git = (args: string[]) =>
  spawnSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });

describe('tracked text files', () => {
  it('are stored without a CR', () => {
    const grep = git(['grep', '--cached', '-I', '-l', '-F', '-e', '\r']);
    // 0: found some, 1: found none. Anything else: git itself failed.
    expect([0, 1], grep.stderr).toContain(grep.status);
    const withCr = grep.stdout.split('\n').filter(Boolean);
    if (withCr.length === 0) return;

    const attributes = git(['check-attr', 'text', '--', ...withCr]).stdout;
    const keptAsIs = new Set(
      attributes
        .split('\n')
        .filter((line) => line.endsWith(': text: unset'))
        .map((line) => line.slice(0, line.indexOf(': text: '))),
    );
    expect(withCr.filter((file) => !keptAsIs.has(file))).toEqual([]);
  });
});
