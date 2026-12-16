import { themes } from '@/theme/theme';
import { agoLabel, initialsOf, mapStyle } from '@/utils/helper';

const NOW = new Date(2026, 11, 16, 12, 0, 0).getTime();
const ago = (ms: number) => new Date(NOW - ms).toISOString();

describe('agoLabel', () => {
  it('counts seconds under a minute and minutes after', () => {
    expect(agoLabel(ago(0), NOW)).toBe('0 s');
    expect(agoLabel(ago(4_000), NOW)).toBe('4 s');
    expect(agoLabel(ago(59_900), NOW)).toBe('59 s');
    expect(agoLabel(ago(60_000), NOW)).toBe('1 min');
    expect(agoLabel(ago(150_000), NOW)).toBe('2 min');
  });

  it('treats a future or unreadable time as 0 s', () => {
    expect(agoLabel(ago(-5_000), NOW)).toBe('0 s');
    expect(agoLabel('nope', NOW)).toBe('0 s');
  });
});

describe('initialsOf', () => {
  it('uses the first letters of up to two words', () => {
    expect(initialsOf('Sam T.')).toBe('ST');
    expect(initialsOf('sam taylor')).toBe('ST');
    expect(initialsOf('Ana Maria Perez')).toBe('AM');
  });
  it('gives one letter for one word and nothing for empty', () => {
    expect(initialsOf('Cher')).toBe('C');
    expect(initialsOf('  ')).toBe('');
  });
});

describe('mapStyle', () => {
  it('draws land, roads, water and parks in the theme colours, in both themes', () => {
    for (const colors of [themes.light, themes.dark]) {
      const style = mapStyle(colors);
      const colourOf = (featureType: string) =>
        (style.find(s => s.featureType === featureType && s.elementType === 'geometry')?.stylers[0] as
          | { color: string }
          | undefined)?.color;
      expect(colourOf('landscape')).toBe(colors.mapLand);
      expect(colourOf('road')).toBe(colors.mapRoad);
      expect(colourOf('water')).toBe(colors.mapWater);
      expect(colourOf('poi.park')).toBe(colors.mapPark);
    }
  });

  it('differs between light and dark', () => {
    expect(JSON.stringify(mapStyle(themes.light))).not.toBe(JSON.stringify(mapStyle(themes.dark)));
  });
});
