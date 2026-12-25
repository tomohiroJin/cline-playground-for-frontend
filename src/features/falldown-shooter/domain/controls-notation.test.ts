// 操作の表記が、実際のキー・遊び方・README でそろっているかのテスト

import { readFileSync } from 'fs';
import { resolve } from 'path';
import { CONTROL_HELP, DEMO_SLIDES, KEY_BINDINGS, SKILLS } from './constants';

const readme = readFileSync(resolve(__dirname, '../README.md'), 'utf-8');
const demo = DEMO_SLIDES.flatMap(slide => slide.content).join('\n');

describe('操作の表記', () => {
  test.each(CONTROL_HELP.map(({ action, label }) => [action, label]))(
    '%s（%s）が遊び方と README に同じ表記で載ること',
    (action, label) => {
      expect(demo).toContain(`${action}: ${label}`);
      expect(readme).toContain(`| ${action} | ${label} |`);
    }
  );

  test('スキルのボタンに出るキーが、実際に反応するキーであること', () => {
    expect(Object.values(SKILLS).map(s => s.key)).toEqual(
      [KEY_BINDINGS.skill1, KEY_BINDINGS.skill2, KEY_BINDINGS.skill3].map(k => k.keys[0])
    );
  });
});
