/** sfc32 – kleiner, schneller, reproduzierbarer PRNG. Seed: 16 Byte (hex). */
export function sfc32(seedHex: string): () => number {
  if (!/^[0-9a-f]{32}$/i.test(seedHex)) throw new Error('Seed muss 16 Byte hex sein');
  let [a, b, c, d] = [0, 8, 16, 24].map((i) => parseInt(seedHex.slice(i, i + 8), 16) >>> 0);
  const next = () => {
    a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0;
    let t = (a + b) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    d = (d + 1) | 0;
    t = (t + d) | 0;
    c = (c + t) | 0;
    return (t >>> 0) / 4294967296;
  };
  for (let i = 0; i < 15; i++) next(); // Seed durchmischen
  return next;
}
