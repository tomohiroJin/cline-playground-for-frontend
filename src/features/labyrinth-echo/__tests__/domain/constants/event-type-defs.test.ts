import { EVENT_TYPE } from '../../../domain/constants/event-type-defs';

describe('EVENT_TYPE', () => {
  it('全イベントタイプが定義されている', () => {
    expect(EVENT_TYPE.exploration).toBeDefined();
    expect(EVENT_TYPE.encounter).toBeDefined();
    expect(EVENT_TYPE.trap).toBeDefined();
    expect(EVENT_TYPE.rest).toBeDefined();
  });

  it('各タイプにlabelとcolorsが存在する', () => {
    for (const [, def] of Object.entries(EVENT_TYPE)) {
      expect(def.label).toBeTruthy();
      expect(def.colors).toHaveLength(3);
    }
  });
});
