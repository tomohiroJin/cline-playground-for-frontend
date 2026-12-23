import * as fs from 'fs';
import * as path from 'path';
import * as yaml from 'js-yaml';

// Dependabot の「今は上げない」設定が、実際に使っている依存と食い違わないかを検証するテスト

const ROOT = path.resolve(__dirname, '..', '..');

interface DependabotUpdate {
  'package-ecosystem': string;
  schedule: { interval: string };
  ignore?: { 'dependency-name': string; versions: string[] }[];
}

interface PackageJson {
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
}

const readText = (...segments: string[]): string =>
  fs.readFileSync(path.join(ROOT, ...segments), 'utf-8');

describe('Dependabot の設定', () => {
  const config = yaml.load(readText('.github', 'dependabot.yml')) as {
    version: number;
    updates: DependabotUpdate[];
  };
  const npm = config.updates.find((update) => update['package-ecosystem'] === 'npm');

  it('npm と GitHub Actions を週に1回確認する', () => {
    expect(config.version).toBe(2);
    expect(
      config.updates.map((update) => [update['package-ecosystem'], update.schedule.interval])
    ).toEqual([
      ['npm', 'weekly'],
      ['github-actions', 'weekly'],
    ]);
  });

  it('上げない対象は、すべて package.json にある依存である', () => {
    const { dependencies, devDependencies } = JSON.parse(readText('package.json')) as PackageJson;
    const installed = Object.keys({ ...dependencies, ...devDependencies });
    const ignored = npm?.ignore?.map((rule) => rule['dependency-name']) ?? [];

    expect(ignored.length).toBeGreaterThan(0);
    expect(ignored.filter((name) => !installed.includes(name))).toEqual([]);
  });

  it('@types/node は .nvmrc の Node より新しいメジャーに上げない', () => {
    const nodeMajor = Number.parseInt(readText('.nvmrc').trim(), 10);
    const rule = npm?.ignore?.find((entry) => entry['dependency-name'] === '@types/node');

    expect(rule?.versions).toEqual([`>=${nodeMajor + 1}`]);
  });
});
