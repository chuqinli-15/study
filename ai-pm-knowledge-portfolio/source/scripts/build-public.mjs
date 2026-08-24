import { rm } from 'node:fs/promises';
import { outputs, projectRoot } from '../config/site.config.mjs';
import { assertInside } from './lib/fs-utils.mjs';
import { loadPublicContent } from './public/content.mjs';
import { renderPublicSite } from './public/render.mjs';

const output = assertInside(projectRoot, outputs.public);
const content = await loadPublicContent(projectRoot);
await rm(output, { recursive: true, force: true });
const report = await renderPublicSite(content, output);
console.log(`PUBLIC_BUILD_OK projects=${report.projects} articles=${report.articles} covers=${report.approvedCovers}`);
