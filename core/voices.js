// The voices XO can read with, and the files they need. Made by tools/voice_files.py from Supertonic 3 (Supertone, Open RAIL-M).
// The order is the order people see. F3 and M4 came out clearest in English, Hindi and Hinglish: see docs/voiceovers.md.
export const VOICES = { F3: 'Woman 1', M4: 'Man 1', F5: 'Woman 2', M2: 'Man 2', F4: 'Woman 3', M5: 'Man 3', F2: 'Woman 4', M1: 'Man 4', F1: 'Woman 5', M3: 'Man 5' };
export const SPEEDS = { 0.9: 'Slow', 1: 'Normal', 1.12: 'Fast', 1.25: 'Very fast' };
export const VOICE_RATE = 44100;
// Always this address, also from the Android app and the laptop copy, so the files are stored once per device.
export const VOICE_PLACE = 'https://officialakshitajain-design.github.io/xo/voice/1/';
export const FILES = {
  duration: [['duration-0.bin', 1991844, 'f262d429827bfb5387190567718177cd']],
  text: [['text-0.bin', 9815918, '290710ff451cc55baea4d237988ccc35']],
  estimator: [['estimator-0.bin', 16777216, '7aef4ac70d15141229a337b911138e62'], ['estimator-1.bin', 16777216, '71dbf763155f98aedc7c91f2f43f8850'], ['estimator-2.bin', 16777216, '32add5ef1f70109082159dd3c2ba5670'], ['estimator-3.bin', 15558306, '0f37344349b85289044a6350ff1cda68']],
  vocoder: [['vocoder-0.bin', 16777216, 'f025ff649b105c25ea530edaefac542f'], ['vocoder-1.bin', 16777216, '2d6ba9b8ac46377905f285d3af3af6d8'], ['vocoder-2.bin', 16777216, 'fac058b82f3eeb79dba6f9203b02dabd'], ['vocoder-3.bin', 591396, 'f6e92b88c9767675e67504fd6d34a555']],
  letters: [['letters-0.bin', 131072, '548459c32103bdfa43e01afaf2e8a0ac']],
  F1: [['F1-0.bin', 51712, '019785697aca6281e17cfce81e5a2d84']],
  F2: [['F2-0.bin', 51712, '86e36ecdf30408950ef0dd1cc279cba5']],
  F3: [['F3-0.bin', 51712, 'd903a7f68bf47074f2156923e5fdf887']],
  F4: [['F4-0.bin', 51712, '61c6d9eb706739bd55e12547b53b1eaa']],
  F5: [['F5-0.bin', 51712, 'c2d044f0af29f6b6e8dc4982a93faeb3']],
  M1: [['M1-0.bin', 51712, '557ffde80ca66147001f1748fe28b226']],
  M2: [['M2-0.bin', 51712, '49f01b6ac1194483ca75fefb046481f2']],
  M3: [['M3-0.bin', 51712, 'aa9b632f93c1f41a0e93c1f98cd64a11']],
  M4: [['M4-0.bin', 51712, '4fbb02d3723ed7934b3993025dada034']],
  M5: [['M5-0.bin', 51712, 'b0ace32c5912363283942a4a5b069512']],
};
export const filesFor = (voice) => ['duration', 'text', 'estimator', 'vocoder', 'letters', voice];
export const sizeOf = (names) => names.flatMap((n) => FILES[n]).reduce((sum, [, bytes]) => sum + bytes, 0);
