import { readFile } from 'node:fs/promises';
import path from 'node:path';
import BeatSheet from '../preview-player/beat-sheet.js';
import MotionProject from './project.js';

export async function readJson(file) {
  try { return JSON.parse(await readFile(file, 'utf8')); }
  catch (error) { throw new Error(file + ' · ' + error.message, { cause: error }); }
}

export async function readProject(directory, manifest) {
  const root = path.resolve(directory);
  const project = manifest ?? await readJson(path.join(root, 'project.json'));
  const scene = path.dirname(path.resolve(root, project.entry));
  const files = {
    script: path.join(scene, 'script.json'),
    content: path.join(scene, 'content.json'),
    locks: project.locks ? path.resolve(root, project.locks) : null,
  };
  const [rawBeats, script, content, locks] = await Promise.all([
    readJson(path.resolve(root, project.beats)), readJson(files.script), readJson(files.content),
    files.locks ? readJson(files.locks) : { version: 1, shots: {} },
  ]);
  const data = { project, beats: BeatSheet.parse(rawBeats), script, content };
  const compiled = MotionProject.compile(data);
  return { files, data, locks, compiled };
}
