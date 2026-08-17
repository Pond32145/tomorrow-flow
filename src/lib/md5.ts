/* MD5 (RFC 1321) for Gravatar. Based on blueimp/JavaScript-MD5, MIT. */

function safeAdd(x: number, y: number) {
  const lsw = (x & 0xffff) + (y & 0xffff);
  const msw = (x >> 16) + (y >> 16) + (lsw >> 16);
  return (msw << 16) | (lsw & 0xffff);
}

function rotateLeft(num: number, cnt: number) {
  return (num << cnt) | (num >>> (32 - cnt));
}

function cmn(q: number, a: number, b: number, x: number, s: number, t: number) {
  return safeAdd(rotateLeft(safeAdd(safeAdd(a, q), safeAdd(x, t)), s), b);
}

function ff(a: number, b: number, c: number, d: number, x: number, s: number, t: number) {
  return cmn((b & c) | (~b & d), a, b, x, s, t);
}

function gg(a: number, b: number, c: number, d: number, x: number, s: number, t: number) {
  return cmn((b & d) | (c & ~d), a, b, x, s, t);
}

function hh(a: number, b: number, c: number, d: number, x: number, s: number, t: number) {
  return cmn(b ^ c ^ d, a, b, x, s, t);
}

function ii(a: number, b: number, c: number, d: number, x: number, s: number, t: number) {
  return cmn(c ^ (b | ~d), a, b, x, s, t);
}

function binlMD5(x: number[], length: number) {
  x[length >> 5] |= 0x80 << length % 32;
  x[(((length + 64) >>> 9) << 4) + 14] = length;

  let a = 1732584193;
  let b = -271733879;
  let c = -1732584194;
  let d = 271733878;

  for (let index = 0; index < x.length; index += 16) {
    const aa = a;
    const bb = b;
    const cc = c;
    const dd = d;
    a = ff(a, b, c, d, x[index], 7, -680876936);
    d = ff(d, a, b, c, x[index + 1], 12, -389564586);
    c = ff(c, d, a, b, x[index + 2], 17, 606105819);
    b = ff(b, c, d, a, x[index + 3], 22, -1044525330);
    a = ff(a, b, c, d, x[index + 4], 7, -176418897);
    d = ff(d, a, b, c, x[index + 5], 12, 1200080426);
    c = ff(c, d, a, b, x[index + 6], 17, -1473231341);
    b = ff(b, c, d, a, x[index + 7], 22, -45705983);
    a = ff(a, b, c, d, x[index + 8], 7, 1770035416);
    d = ff(d, a, b, c, x[index + 9], 12, -1958414417);
    c = ff(c, d, a, b, x[index + 10], 17, -42063);
    b = ff(b, c, d, a, x[index + 11], 22, -1990404162);
    a = ff(a, b, c, d, x[index + 12], 7, 1804603682);
    d = ff(d, a, b, c, x[index + 13], 12, -40341101);
    c = ff(c, d, a, b, x[index + 14], 17, -1502002290);
    b = ff(b, c, d, a, x[index + 15], 22, 1236535329);
    a = gg(a, b, c, d, x[index + 1], 5, -165796510);
    d = gg(d, a, b, c, x[index + 6], 9, -1069501632);
    c = gg(c, d, a, b, x[index + 11], 14, 643717713);
    b = gg(b, c, d, a, x[index], 20, -373897302);
    a = gg(a, b, c, d, x[index + 5], 5, -701558691);
    d = gg(d, a, b, c, x[index + 10], 9, 38016083);
    c = gg(c, d, a, b, x[index + 15], 14, -660478335);
    b = gg(b, c, d, a, x[index + 4], 20, -405537848);
    a = gg(a, b, c, d, x[index + 9], 5, 568446438);
    d = gg(d, a, b, c, x[index + 14], 9, -1019803690);
    c = gg(c, d, a, b, x[index + 3], 14, -187363961);
    b = gg(b, c, d, a, x[index + 8], 20, 1163531501);
    a = gg(a, b, c, d, x[index + 13], 5, -1444681467);
    d = gg(d, a, b, c, x[index + 2], 9, -51403784);
    c = gg(c, d, a, b, x[index + 7], 14, 1735328473);
    b = gg(b, c, d, a, x[index + 12], 20, -1926607734);
    a = hh(a, b, c, d, x[index + 5], 4, -378558);
    d = hh(d, a, b, c, x[index + 8], 11, -2022574463);
    c = hh(c, d, a, b, x[index + 11], 16, 1839030562);
    b = hh(b, c, d, a, x[index + 14], 23, -35309556);
    a = hh(a, b, c, d, x[index + 1], 4, -1530992060);
    d = hh(d, a, b, c, x[index + 4], 11, 1272893353);
    c = hh(c, d, a, b, x[index + 7], 16, -155497632);
    b = hh(b, c, d, a, x[index + 10], 23, -1094730640);
    a = hh(a, b, c, d, x[index + 13], 4, 681279174);
    d = hh(d, a, b, c, x[index], 11, -358537222);
    c = hh(c, d, a, b, x[index + 3], 16, -722521979);
    b = hh(b, c, d, a, x[index + 6], 23, 76029189);
    a = hh(a, b, c, d, x[index + 9], 4, -640364487);
    d = hh(d, a, b, c, x[index + 12], 11, -421815835);
    c = hh(c, d, a, b, x[index + 15], 16, 530742520);
    b = hh(b, c, d, a, x[index + 2], 23, -995338651);
    a = ii(a, b, c, d, x[index], 6, -198630844);
    d = ii(d, a, b, c, x[index + 7], 10, 1126891415);
    c = ii(c, d, a, b, x[index + 14], 15, -1416354905);
    b = ii(b, c, d, a, x[index + 5], 21, -57434055);
    a = ii(a, b, c, d, x[index + 12], 6, 1700485571);
    d = ii(d, a, b, c, x[index + 3], 10, -1894986606);
    c = ii(c, d, a, b, x[index + 10], 15, -1051523);
    b = ii(b, c, d, a, x[index + 1], 21, -2054922799);
    a = ii(a, b, c, d, x[index + 8], 6, 1873313359);
    d = ii(d, a, b, c, x[index + 15], 10, -30611744);
    c = ii(c, d, a, b, x[index + 6], 15, -1560198380);
    b = ii(b, c, d, a, x[index + 13], 21, 1309151649);
    a = ii(a, b, c, d, x[index + 4], 6, -145523070);
    d = ii(d, a, b, c, x[index + 11], 10, -1120210379);
    c = ii(c, d, a, b, x[index + 2], 15, 718787259);
    b = ii(b, c, d, a, x[index + 9], 21, -343485551);
    a = safeAdd(a, aa);
    b = safeAdd(b, bb);
    c = safeAdd(c, cc);
    d = safeAdd(d, dd);
  }
  return [a, b, c, d];
}

function rstr2binl(input: string) {
  const output: number[] = [];
  output[(input.length >> 2) - 1] = undefined as unknown as number;
  for (let index = 0; index < output.length; index += 1) {
    output[index] = 0;
  }
  for (let index = 0; index < input.length * 8; index += 8) {
    output[index >> 5] |= (input.charCodeAt(index / 8) & 0xff) << index % 32;
  }
  return output;
}

function binl2rstr(input: number[]) {
  let output = "";
  for (let index = 0; index < input.length * 32; index += 8) {
    output += String.fromCharCode((input[index >> 5] >>> index % 32) & 0xff);
  }
  return output;
}

export function md5(value: string): string {
  const utf8 = unescape(encodeURIComponent(value));
  const raw = binl2rstr(binlMD5(rstr2binl(utf8), utf8.length * 8));
  let hex = "";
  for (let index = 0; index < raw.length; index += 1) {
    const code = raw.charCodeAt(index);
    hex += ((code >>> 4) & 0x0f).toString(16) + (code & 0x0f).toString(16);
  }
  return hex;
}
