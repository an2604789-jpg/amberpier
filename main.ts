// AMBERPIER 竞赛提交入口（Node 22+ 标准库）：复制静态资源并生成确定性的 dossier.json
import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DossierError,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const SUBMISSION_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

interface BundleAudit {
  fileCount: number;
  sourceBytes: number;
  shotCount: number;
  hasIndex: boolean;
}

/** 递归统计已暂存目录中的文件数量、源码体积和截图数目 */
function auditStagedBundle(stageDir: string, caps: DossierCaps): BundleAudit {
  const gameDir = join(stageDir, 'game');
  const shotsDir = join(stageDir, 'screenshots');
  const stack: string[] = existsSync(gameDir) ? [gameDir] : [];
  let fileCount = 0;
  let sourceBytes = 0;

  while (stack.length > 0) {
    const current = stack.pop()!;
    const entries = readdirSync(current, { withFileTypes: true }).sort((a, b) =>
      a.name.localeCompare(b.name)
    );
    for (const entry of entries) {
      const fullPath = join(current, entry.name);
      const stat = lstatSync(fullPath);
      if (stat.isDirectory()) {
        stack.push(fullPath);
      } else if (stat.isFile()) {
        fileCount += 1;
        if (/\.(html|js|mjs|css|json|svg)$/i.test(entry.name)) {
          sourceBytes += stat.size;
        }
      }
    }
  }

  const shotCount = existsSync(shotsDir)
    ? readdirSync(shotsDir).filter((n) => /\.(png|jpe?g)$/i.test(n) && !n.startsWith('.')).length
    : 0;
  const hasIndex = existsSync(join(gameDir, 'index.html'));
  const textCap = caps.text_max_bytes ?? 163840;

  if (!hasIndex || shotCount < 3 || sourceBytes > textCap) {
    console.warn(
      `amberpier preflight: index=${hasIndex}, files=${fileCount}, shots=${shotCount}, sourceBytes=${sourceBytes}/${textCap}`
    );
  }
  return { fileCount, sourceBytes, shotCount, hasIndex };
}

/** 格式化 dossier 校验错误，便于本地调试定位超限项 */
function formatDossierFailure(stageDir: string, audit: BundleAudit, err: DossierError): string {
  return [
    `amberpier main.ts failed to emit dossier.json in ${stageDir}`,
    `  audit: hasIndex=${audit.hasIndex}, files=${audit.fileCount}, shots=${audit.shotCount}, sourceBytes=${audit.sourceBytes}`,
    `  reason: ${err.message}`,
  ].join('\n');
}

function stageSubmission(): void {
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  if (existsSync(join(repoRoot, 'screenshots'))) {
    cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
  }

  const audit = auditStagedBundle(outputDir, SUBMISSION_CAPS);
  try {
    const dossierPayload = buildDossier(outputDir, SUBMISSION_CAPS);
    writeFileSync(join(outputDir, 'dossier.json'), dossierPayload, 'utf8');
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(formatDossierFailure(outputDir, audit, err));
    process.exitCode = 1;
  }
}

stageSubmission();
