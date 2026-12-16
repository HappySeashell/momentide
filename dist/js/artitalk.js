(function () {
  'use strict';

  /* eslint-disable no-bitwise */

  const decodeCache = {};

  function getDecodeCache (exclude) {
    let cache = decodeCache[exclude];
    if (cache) { return cache }

    cache = decodeCache[exclude] = [];

    for (let i = 0; i < 128; i++) {
      const ch = String.fromCharCode(i);
      cache.push(ch);
    }

    for (let i = 0; i < exclude.length; i++) {
      const ch = exclude.charCodeAt(i);
      cache[ch] = '%' + ('0' + ch.toString(16).toUpperCase()).slice(-2);
    }

    return cache
  }

  // Decode percent-encoded string.
  //
  function decode$2 (string, exclude) {
    if (typeof exclude !== 'string') {
      exclude = decode$2.defaultChars;
    }

    const cache = getDecodeCache(exclude);

    return string.replace(/(%[a-f0-9]{2})+/gi, function (seq) {
      let result = '';

      for (let i = 0, l = seq.length; i < l; i += 3) {
        const b1 = parseInt(seq.slice(i + 1, i + 3), 16);

        if (b1 < 0x80) {
          result += cache[b1];
          continue
        }

        if ((b1 & 0xE0) === 0xC0 && (i + 3 < l)) {
          // 110xxxxx 10xxxxxx
          const b2 = parseInt(seq.slice(i + 4, i + 6), 16);

          if ((b2 & 0xC0) === 0x80) {
            const chr = ((b1 << 6) & 0x7C0) | (b2 & 0x3F);

            if (chr < 0x80) {
              result += '\ufffd\ufffd';
            } else {
              result += String.fromCharCode(chr);
            }

            i += 3;
            continue
          }
        }

        if ((b1 & 0xF0) === 0xE0 && (i + 6 < l)) {
          // 1110xxxx 10xxxxxx 10xxxxxx
          const b2 = parseInt(seq.slice(i + 4, i + 6), 16);
          const b3 = parseInt(seq.slice(i + 7, i + 9), 16);

          if ((b2 & 0xC0) === 0x80 && (b3 & 0xC0) === 0x80) {
            const chr = ((b1 << 12) & 0xF000) | ((b2 << 6) & 0xFC0) | (b3 & 0x3F);

            if (chr < 0x800 || (chr >= 0xD800 && chr <= 0xDFFF)) {
              result += '\ufffd\ufffd\ufffd';
            } else {
              result += String.fromCharCode(chr);
            }

            i += 6;
            continue
          }
        }

        if ((b1 & 0xF8) === 0xF0 && (i + 9 < l)) {
          // 111110xx 10xxxxxx 10xxxxxx 10xxxxxx
          const b2 = parseInt(seq.slice(i + 4, i + 6), 16);
          const b3 = parseInt(seq.slice(i + 7, i + 9), 16);
          const b4 = parseInt(seq.slice(i + 10, i + 12), 16);

          if ((b2 & 0xC0) === 0x80 && (b3 & 0xC0) === 0x80 && (b4 & 0xC0) === 0x80) {
            let chr = ((b1 << 18) & 0x1C0000) | ((b2 << 12) & 0x3F000) | ((b3 << 6) & 0xFC0) | (b4 & 0x3F);

            if (chr < 0x10000 || chr > 0x10FFFF) {
              result += '\ufffd\ufffd\ufffd\ufffd';
            } else {
              chr -= 0x10000;
              result += String.fromCharCode(0xD800 + (chr >> 10), 0xDC00 + (chr & 0x3FF));
            }

            i += 9;
            continue
          }
        }

        result += '\ufffd';
      }

      return result
    })
  }

  decode$2.defaultChars = ';/?:@&=+$,#';
  decode$2.componentChars = '';

  const encodeCache = {};

  // Create a lookup array where anything but characters in `chars` string
  // and alphanumeric chars is percent-encoded.
  //
  function getEncodeCache (exclude) {
    let cache = encodeCache[exclude];
    if (cache) { return cache }

    cache = encodeCache[exclude] = [];

    for (let i = 0; i < 128; i++) {
      const ch = String.fromCharCode(i);

      if (/^[0-9a-z]$/i.test(ch)) {
        // always allow unencoded alphanumeric characters
        cache.push(ch);
      } else {
        cache.push('%' + ('0' + i.toString(16).toUpperCase()).slice(-2));
      }
    }

    for (let i = 0; i < exclude.length; i++) {
      cache[exclude.charCodeAt(i)] = exclude[i];
    }

    return cache
  }

  // Encode unsafe characters with percent-encoding, skipping already
  // encoded sequences.
  //
  //  - string       - string to encode
  //  - exclude      - list of characters to ignore (in addition to a-zA-Z0-9)
  //  - keepEscaped  - don't encode '%' in a correct escape sequence (default: true)
  //
  function encode$2 (string, exclude, keepEscaped) {
    if (typeof exclude !== 'string') {
      // encode(string, keepEscaped)
      keepEscaped = exclude;
      exclude = encode$2.defaultChars;
    }

    if (typeof keepEscaped === 'undefined') {
      keepEscaped = true;
    }

    const cache = getEncodeCache(exclude);
    let result = '';

    for (let i = 0, l = string.length; i < l; i++) {
      const code = string.charCodeAt(i);

      if (keepEscaped && code === 0x25 /* % */ && i + 2 < l) {
        if (/^[0-9a-f]{2}$/i.test(string.slice(i + 1, i + 3))) {
          result += string.slice(i, i + 3);
          i += 2;
          continue
        }
      }

      if (code < 128) {
        result += cache[code];
        continue
      }

      if (code >= 0xD800 && code <= 0xDFFF) {
        if (code >= 0xD800 && code <= 0xDBFF && i + 1 < l) {
          const nextCode = string.charCodeAt(i + 1);
          if (nextCode >= 0xDC00 && nextCode <= 0xDFFF) {
            result += encodeURIComponent(string[i] + string[i + 1]);
            i++;
            continue
          }
        }
        result += '%EF%BF%BD';
        continue
      }

      result += encodeURIComponent(string[i]);
    }

    return result
  }

  encode$2.defaultChars = ";/?:@&=+$,-_.!~*'()#";
  encode$2.componentChars = "-_.!~*'()";

  function format (url) {
    let result = '';

    result += url.protocol || '';
    result += url.slashes ? '//' : '';
    result += url.auth ? url.auth + '@' : '';

    if (url.hostname && url.hostname.indexOf(':') !== -1) {
      // ipv6 address
      result += '[' + url.hostname + ']';
    } else {
      result += url.hostname || '';
    }

    result += url.port ? ':' + url.port : '';
    result += url.pathname || '';
    result += url.search || '';
    result += url.hash || '';

    return result
  };

  // Copyright Joyent, Inc. and other Node contributors.
  //
  // Permission is hereby granted, free of charge, to any person obtaining a
  // copy of this software and associated documentation files (the
  // "Software"), to deal in the Software without restriction, including
  // without limitation the rights to use, copy, modify, merge, publish,
  // distribute, sublicense, and/or sell copies of the Software, and to permit
  // persons to whom the Software is furnished to do so, subject to the
  // following conditions:
  //
  // The above copyright notice and this permission notice shall be included
  // in all copies or substantial portions of the Software.
  //
  // THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS
  // OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
  // MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN
  // NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
  // DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
  // OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE
  // USE OR OTHER DEALINGS IN THE SOFTWARE.

  //
  // Changes from joyent/node:
  //
  // 1. No leading slash in paths,
  //    e.g. in `url.parse('http://foo?bar')` pathname is ``, not `/`
  //
  // 2. Backslashes are not replaced with slashes,
  //    so `http:\\example.org\` is treated like a relative path
  //
  // 3. Trailing colon is treated like a part of the path,
  //    i.e. in `http://example.org:foo` pathname is `:foo`
  //
  // 4. Nothing is URL-encoded in the resulting object,
  //    (in joyent/node some chars in auth and paths are encoded)
  //
  // 5. `url.parse()` does not have `parseQueryString` argument
  //
  // 6. Removed extraneous result properties: `host`, `path`, `query`, etc.,
  //    which can be constructed using other parts of the url.
  //

  function Url () {
    this.protocol = null;
    this.slashes = null;
    this.auth = null;
    this.port = null;
    this.hostname = null;
    this.hash = null;
    this.search = null;
    this.pathname = null;
  }

  // Reference: RFC 3986, RFC 1808, RFC 2396

  // define these here so at least they only have to be
  // compiled once on the first module load.
  const protocolPattern = /^([a-z0-9.+-]+:)/i;
  const portPattern = /:[0-9]*$/;

  // Special case for a simple path URL
  /* eslint-disable-next-line no-useless-escape */
  const simplePathPattern = /^(\/\/?(?!\/)[^\?\s]*)(\?[^\s]*)?$/;

  // RFC 2396: characters reserved for delimiting URLs.
  // We actually just auto-escape these.
  const delims = ['<', '>', '"', '`', ' ', '\r', '\n', '\t'];

  // RFC 2396: characters not allowed for various reasons.
  const unwise = ['{', '}', '|', '\\', '^', '`'].concat(delims);

  // Allowed by RFCs, but cause of XSS attacks.  Always escape these.
  const autoEscape = ['\''].concat(unwise);
  // Characters that are never ever allowed in a hostname.
  // Note that any invalid chars are also handled, but these
  // are the ones that are *expected* to be seen, so we fast-path
  // them.
  const nonHostChars = ['%', '/', '?', ';', '#'].concat(autoEscape);
  const hostEndingChars = ['/', '?', '#'];
  const hostnameMaxLen = 255;
  const hostnamePartPattern = /^[+a-z0-9A-Z_-]{0,63}$/;
  const hostnamePartStart = /^([+a-z0-9A-Z_-]{0,63})(.*)$/;
  // protocols that can allow "unsafe" and "unwise" chars.
  // protocols that never have a hostname.
  const hostlessProtocol = {
    javascript: true,
    'javascript:': true
  };
  // protocols that always contain a // bit.
  const slashedProtocol = {
    http: true,
    https: true,
    ftp: true,
    gopher: true,
    file: true,
    'http:': true,
    'https:': true,
    'ftp:': true,
    'gopher:': true,
    'file:': true
  };

  function urlParse (url, slashesDenoteHost) {
    if (url && url instanceof Url) return url

    const u = new Url();
    u.parse(url, slashesDenoteHost);
    return u
  }

  Url.prototype.parse = function (url, slashesDenoteHost) {
    let lowerProto, hec, slashes;
    let rest = url;

    // trim before proceeding.
    // This is to support parse stuff like "  http://foo.com  \n"
    rest = rest.trim();

    if (!slashesDenoteHost && url.split('#').length === 1) {
      // Try fast path regexp
      const simplePath = simplePathPattern.exec(rest);
      if (simplePath) {
        this.pathname = simplePath[1];
        if (simplePath[2]) {
          this.search = simplePath[2];
        }
        return this
      }
    }

    let proto = protocolPattern.exec(rest);
    if (proto) {
      proto = proto[0];
      lowerProto = proto.toLowerCase();
      this.protocol = proto;
      rest = rest.substr(proto.length);
    }

    // figure out if it's got a host
    // user@server is *always* interpreted as a hostname, and url
    // resolution will treat //foo/bar as host=foo,path=bar because that's
    // how the browser resolves relative URLs.
    /* eslint-disable-next-line no-useless-escape */
    if (slashesDenoteHost || proto || rest.match(/^\/\/[^@\/]+@[^@\/]+/)) {
      slashes = rest.substr(0, 2) === '//';
      if (slashes && !(proto && hostlessProtocol[proto])) {
        rest = rest.substr(2);
        this.slashes = true;
      }
    }

    if (!hostlessProtocol[proto] &&
        (slashes || (proto && !slashedProtocol[proto]))) {
      // there's a hostname.
      // the first instance of /, ?, ;, or # ends the host.
      //
      // If there is an @ in the hostname, then non-host chars *are* allowed
      // to the left of the last @ sign, unless some host-ending character
      // comes *before* the @-sign.
      // URLs are obnoxious.
      //
      // ex:
      // http://a@b@c/ => user:a@b host:c
      // http://a@b?@c => user:a host:c path:/?@c

      // v0.12 TODO(isaacs): This is not quite how Chrome does things.
      // Review our test case against browsers more comprehensively.

      // find the first instance of any hostEndingChars
      let hostEnd = -1;
      for (let i = 0; i < hostEndingChars.length; i++) {
        hec = rest.indexOf(hostEndingChars[i]);
        if (hec !== -1 && (hostEnd === -1 || hec < hostEnd)) {
          hostEnd = hec;
        }
      }

      // at this point, either we have an explicit point where the
      // auth portion cannot go past, or the last @ char is the decider.
      let auth, atSign;
      if (hostEnd === -1) {
        // atSign can be anywhere.
        atSign = rest.lastIndexOf('@');
      } else {
        // atSign must be in auth portion.
        // http://a@b/c@d => host:b auth:a path:/c@d
        atSign = rest.lastIndexOf('@', hostEnd);
      }

      // Now we have a portion which is definitely the auth.
      // Pull that off.
      if (atSign !== -1) {
        auth = rest.slice(0, atSign);
        rest = rest.slice(atSign + 1);
        this.auth = auth;
      }

      // the host is the remaining to the left of the first non-host char
      hostEnd = -1;
      for (let i = 0; i < nonHostChars.length; i++) {
        hec = rest.indexOf(nonHostChars[i]);
        if (hec !== -1 && (hostEnd === -1 || hec < hostEnd)) {
          hostEnd = hec;
        }
      }
      // if we still have not hit it, then the entire thing is a host.
      if (hostEnd === -1) {
        hostEnd = rest.length;
      }

      if (rest[hostEnd - 1] === ':') { hostEnd--; }
      const host = rest.slice(0, hostEnd);
      rest = rest.slice(hostEnd);

      // pull out port.
      this.parseHost(host);

      // we've indicated that there is a hostname,
      // so even if it's empty, it has to be present.
      this.hostname = this.hostname || '';

      // if hostname begins with [ and ends with ]
      // assume that it's an IPv6 address.
      const ipv6Hostname = this.hostname[0] === '[' &&
          this.hostname[this.hostname.length - 1] === ']';

      // validate a little.
      if (!ipv6Hostname) {
        const hostparts = this.hostname.split(/\./);
        for (let i = 0, l = hostparts.length; i < l; i++) {
          const part = hostparts[i];
          if (!part) { continue }
          if (!part.match(hostnamePartPattern)) {
            let newpart = '';
            for (let j = 0, k = part.length; j < k; j++) {
              if (part.charCodeAt(j) > 127) {
                // we replace non-ASCII char with a temporary placeholder
                // we need this to make sure size of hostname is not
                // broken by replacing non-ASCII by nothing
                newpart += 'x';
              } else {
                newpart += part[j];
              }
            }
            // we test again with ASCII char only
            if (!newpart.match(hostnamePartPattern)) {
              const validParts = hostparts.slice(0, i);
              const notHost = hostparts.slice(i + 1);
              const bit = part.match(hostnamePartStart);
              if (bit) {
                validParts.push(bit[1]);
                notHost.unshift(bit[2]);
              }
              if (notHost.length) {
                rest = notHost.join('.') + rest;
              }
              this.hostname = validParts.join('.');
              break
            }
          }
        }
      }

      if (this.hostname.length > hostnameMaxLen) {
        this.hostname = '';
      }

      // strip [ and ] from the hostname
      // the host field still retains them, though
      if (ipv6Hostname) {
        this.hostname = this.hostname.substr(1, this.hostname.length - 2);
      }
    }

    // chop off from the tail first.
    const hash = rest.indexOf('#');
    if (hash !== -1) {
      // got a fragment string.
      this.hash = rest.substr(hash);
      rest = rest.slice(0, hash);
    }
    const qm = rest.indexOf('?');
    if (qm !== -1) {
      this.search = rest.substr(qm);
      rest = rest.slice(0, qm);
    }
    if (rest) { this.pathname = rest; }
    if (slashedProtocol[lowerProto] &&
        this.hostname && !this.pathname) {
      this.pathname = '';
    }

    return this
  };

  Url.prototype.parseHost = function (host) {
    let port = portPattern.exec(host);
    if (port) {
      port = port[0];
      if (port !== ':') {
        this.port = port.substr(1);
      }
      host = host.substr(0, host.length - port.length);
    }
    if (host) { this.hostname = host; }
  };

  var mdurl = /*#__PURE__*/Object.freeze({
    __proto__: null,
    decode: decode$2,
    encode: encode$2,
    format: format,
    parse: urlParse
  });

  const Any = /[\0-\uD7FF\uE000-\uFFFF]|[\uD800-\uDBFF][\uDC00-\uDFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?:[^\uD800-\uDBFF]|^)[\uDC00-\uDFFF]/;
  const Cc = /[\0-\x1F\x7F-\x9F]/;
  const Cf = /[\xAD\u0600-\u0605\u061C\u06DD\u070F\u0890\u0891\u08E2\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u206F\uFEFF\uFFF9-\uFFFB]|\uD804[\uDCBD\uDCCD]|\uD80D[\uDC30-\uDC3F]|\uD82F[\uDCA0-\uDCA3]|\uD834[\uDD73-\uDD7A]|\uDB40[\uDC01\uDC20-\uDC7F]/;
  const P = /[!-#%-\*,-\/:;\?@\[-\]_\{\}\xA1\xA7\xAB\xB6\xB7\xBB\xBF\u037E\u0387\u055A-\u055F\u0589\u058A\u05BE\u05C0\u05C3\u05C6\u05F3\u05F4\u0609\u060A\u060C\u060D\u061B\u061D-\u061F\u066A-\u066D\u06D4\u0700-\u070D\u07F7-\u07F9\u0830-\u083E\u085E\u0964\u0965\u0970\u09FD\u0A76\u0AF0\u0C77\u0C84\u0DF4\u0E4F\u0E5A\u0E5B\u0F04-\u0F12\u0F14\u0F3A-\u0F3D\u0F85\u0FD0-\u0FD4\u0FD9\u0FDA\u104A-\u104F\u10FB\u1360-\u1368\u1400\u166E\u169B\u169C\u16EB-\u16ED\u1735\u1736\u17D4-\u17D6\u17D8-\u17DA\u1800-\u180A\u1944\u1945\u1A1E\u1A1F\u1AA0-\u1AA6\u1AA8-\u1AAD\u1B4E\u1B4F\u1B5A-\u1B60\u1B7D-\u1B7F\u1BFC-\u1BFF\u1C3B-\u1C3F\u1C7E\u1C7F\u1CC0-\u1CC7\u1CD3\u2010-\u2027\u2030-\u2043\u2045-\u2051\u2053-\u205E\u207D\u207E\u208D\u208E\u2308-\u230B\u2329\u232A\u2768-\u2775\u27C5\u27C6\u27E6-\u27EF\u2983-\u2998\u29D8-\u29DB\u29FC\u29FD\u2CF9-\u2CFC\u2CFE\u2CFF\u2D70\u2E00-\u2E2E\u2E30-\u2E4F\u2E52-\u2E5D\u3001-\u3003\u3008-\u3011\u3014-\u301F\u3030\u303D\u30A0\u30FB\uA4FE\uA4FF\uA60D-\uA60F\uA673\uA67E\uA6F2-\uA6F7\uA874-\uA877\uA8CE\uA8CF\uA8F8-\uA8FA\uA8FC\uA92E\uA92F\uA95F\uA9C1-\uA9CD\uA9DE\uA9DF\uAA5C-\uAA5F\uAADE\uAADF\uAAF0\uAAF1\uABEB\uFD3E\uFD3F\uFE10-\uFE19\uFE30-\uFE52\uFE54-\uFE61\uFE63\uFE68\uFE6A\uFE6B\uFF01-\uFF03\uFF05-\uFF0A\uFF0C-\uFF0F\uFF1A\uFF1B\uFF1F\uFF20\uFF3B-\uFF3D\uFF3F\uFF5B\uFF5D\uFF5F-\uFF65]|\uD800[\uDD00-\uDD02\uDF9F\uDFD0]|\uD801\uDD6F|\uD802[\uDC57\uDD1F\uDD3F\uDE50-\uDE58\uDE7F\uDEF0-\uDEF6\uDF39-\uDF3F\uDF99-\uDF9C]|\uD803[\uDD6E\uDEAD\uDED0\uDF55-\uDF59\uDF86-\uDF89]|\uD804[\uDC47-\uDC4D\uDCBB\uDCBC\uDCBE-\uDCC1\uDD40-\uDD43\uDD74\uDD75\uDDC5-\uDDC8\uDDCD\uDDDB\uDDDD-\uDDDF\uDE38-\uDE3D\uDEA9\uDFD4\uDFD5\uDFD7\uDFD8]|\uD805[\uDC4B-\uDC4F\uDC5A\uDC5B\uDC5D\uDCC6\uDDC1-\uDDD7\uDE41-\uDE43\uDE60-\uDE6C\uDEB9\uDF3C-\uDF3E]|\uD806[\uDC3B\uDD44-\uDD46\uDDE2\uDE3F-\uDE46\uDE9A-\uDE9C\uDE9E-\uDEA2\uDF00-\uDF09\uDFE1]|\uD807[\uDC41-\uDC45\uDC70\uDC71\uDEF7\uDEF8\uDF43-\uDF4F\uDFFF]|\uD809[\uDC70-\uDC74]|\uD80B[\uDFF1\uDFF2]|\uD81A[\uDE6E\uDE6F\uDEF5\uDF37-\uDF3B\uDF44]|\uD81B[\uDD6D-\uDD6F\uDE97-\uDE9A\uDFE2]|\uD82F\uDC9F|\uD836[\uDE87-\uDE8B]|\uD839\uDDFF|\uD83A[\uDD5E\uDD5F]/;
  const S = /[\$\+<->\^`\|~\xA2-\xA6\xA8\xA9\xAC\xAE-\xB1\xB4\xB8\xD7\xF7\u02C2-\u02C5\u02D2-\u02DF\u02E5-\u02EB\u02ED\u02EF-\u02FF\u0375\u0384\u0385\u03F6\u0482\u058D-\u058F\u0606-\u0608\u060B\u060E\u060F\u06DE\u06E9\u06FD\u06FE\u07F6\u07FE\u07FF\u0888\u09F2\u09F3\u09FA\u09FB\u0AF1\u0B70\u0BF3-\u0BFA\u0C7F\u0D4F\u0D79\u0E3F\u0F01-\u0F03\u0F13\u0F15-\u0F17\u0F1A-\u0F1F\u0F34\u0F36\u0F38\u0FBE-\u0FC5\u0FC7-\u0FCC\u0FCE\u0FCF\u0FD5-\u0FD8\u109E\u109F\u1390-\u1399\u166D\u17DB\u1940\u19DE-\u19FF\u1B61-\u1B6A\u1B74-\u1B7C\u1FBD\u1FBF-\u1FC1\u1FCD-\u1FCF\u1FDD-\u1FDF\u1FED-\u1FEF\u1FFD\u1FFE\u2044\u2052\u207A-\u207C\u208A-\u208C\u20A0-\u20C1\u2100\u2101\u2103-\u2106\u2108\u2109\u2114\u2116-\u2118\u211E-\u2123\u2125\u2127\u2129\u212E\u213A\u213B\u2140-\u2144\u214A-\u214D\u214F\u218A\u218B\u2190-\u2307\u230C-\u2328\u232B-\u2429\u2440-\u244A\u249C-\u24E9\u2500-\u2767\u2794-\u27C4\u27C7-\u27E5\u27F0-\u2982\u2999-\u29D7\u29DC-\u29FB\u29FE-\u2B73\u2B76-\u2BFF\u2CE5-\u2CEA\u2E50\u2E51\u2E80-\u2E99\u2E9B-\u2EF3\u2F00-\u2FD5\u2FF0-\u2FFF\u3004\u3012\u3013\u3020\u3036\u3037\u303E\u303F\u309B\u309C\u3190\u3191\u3196-\u319F\u31C0-\u31E5\u31EF\u3200-\u321E\u322A-\u3247\u3250\u3260-\u327F\u328A-\u32B0\u32C0-\u33FF\u4DC0-\u4DFF\uA490-\uA4C6\uA700-\uA716\uA720\uA721\uA789\uA78A\uA828-\uA82B\uA836-\uA839\uAA77-\uAA79\uAB5B\uAB6A\uAB6B\uFB29\uFBB2-\uFBD2\uFD40-\uFD4F\uFD90\uFD91\uFDC8-\uFDCF\uFDFC-\uFDFF\uFE62\uFE64-\uFE66\uFE69\uFF04\uFF0B\uFF1C-\uFF1E\uFF3E\uFF40\uFF5C\uFF5E\uFFE0-\uFFE6\uFFE8-\uFFEE\uFFFC\uFFFD]|\uD800[\uDD37-\uDD3F\uDD79-\uDD89\uDD8C-\uDD8E\uDD90-\uDD9C\uDDA0\uDDD0-\uDDFC]|\uD802[\uDC77\uDC78\uDEC8]|\uD803[\uDD8E\uDD8F\uDED1-\uDED8]|\uD805\uDF3F|\uD807[\uDFD5-\uDFF1]|\uD81A[\uDF3C-\uDF3F\uDF45]|\uD82F\uDC9C|\uD833[\uDC00-\uDCEF\uDCFA-\uDCFC\uDD00-\uDEB3\uDEBA-\uDED0\uDEE0-\uDEF0\uDF50-\uDFC3]|\uD834[\uDC00-\uDCF5\uDD00-\uDD26\uDD29-\uDD64\uDD6A-\uDD6C\uDD83\uDD84\uDD8C-\uDDA9\uDDAE-\uDDEA\uDE00-\uDE41\uDE45\uDF00-\uDF56]|\uD835[\uDEC1\uDEDB\uDEFB\uDF15\uDF35\uDF4F\uDF6F\uDF89\uDFA9\uDFC3]|\uD836[\uDC00-\uDDFF\uDE37-\uDE3A\uDE6D-\uDE74\uDE76-\uDE83\uDE85\uDE86]|\uD838[\uDD4F\uDEFF]|\uD83B[\uDCAC\uDCB0\uDD2E\uDEF0\uDEF1]|\uD83C[\uDC00-\uDC2B\uDC30-\uDC93\uDCA0-\uDCAE\uDCB1-\uDCBF\uDCC1-\uDCCF\uDCD1-\uDCF5\uDD0D-\uDDAD\uDDE6-\uDE02\uDE10-\uDE3B\uDE40-\uDE48\uDE50\uDE51\uDE60-\uDE65\uDF00-\uDFFF]|\uD83D[\uDC00-\uDED8\uDEDC-\uDEEC\uDEF0-\uDEFC\uDF00-\uDFD9\uDFE0-\uDFEB\uDFF0]|\uD83E[\uDC00-\uDC0B\uDC10-\uDC47\uDC50-\uDC59\uDC60-\uDC87\uDC90-\uDCAD\uDCB0-\uDCBB\uDCC0\uDCC1\uDCD0-\uDCD8\uDD00-\uDE57\uDE60-\uDE6D\uDE70-\uDE7C\uDE80-\uDE8A\uDE8E-\uDEC6\uDEC8\uDECD-\uDEDC\uDEDF-\uDEEA\uDEEF-\uDEF8\uDF00-\uDF92\uDF94-\uDFEF\uDFFA]/;
  const Z = /[ \xA0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000]/;

  var ucmicro = /*#__PURE__*/Object.freeze({
    __proto__: null,
    Any: Any,
    Cc: Cc,
    Cf: Cf,
    P: P,
    S: S,
    Z: Z
  });

  // Adapted from https://github.com/mathiasbynens/he/blob/36afe179392226cf1b6ccdb16ebbb7a5a844d93a/src/he.js#L106-L134
  /**
   * C1 Unicode control character reference replacements (code points 128–159).
   * Index i gives the replacement for code point 128+i; 0 means "no replacement".
   */
  const c1 = [
      8364, 0, 8218, 402, 8222, 8230, 8224, 8225, 710, 8240, 352, 8249, 338, 0,
      381, 0, 0, 8216, 8217, 8220, 8221, 8226, 8211, 8212, 732, 8482, 353, 8250,
      339, 0, 382, 376,
  ];
  /**
   * True for NUL, UTF-16 surrogates, and values past U+10FFFF.
   * @param codePoint Unicode code point to check.
   */
  function isInvalidCodePoint(codePoint) {
      return (codePoint === 0 ||
          (codePoint >= 0xd8_00 && codePoint <= 0xdf_ff) ||
          codePoint > 0x10_ff_ff);
  }
  /**
   * Replace the given code point with U+FFFD if it is NUL (0), a surrogate, or
   * outside the valid Unicode range. Code points in the C1 controls range
   * (128–159) are remapped to their Windows-1252 equivalents, following the
   * HTML spec. All other code points are returned unchanged.
   * @param codePoint Unicode code point to convert.
   */
  function replaceCodePoint(codePoint) {
      if (isInvalidCodePoint(codePoint)) {
          return 0xff_fd;
      }
      if (codePoint >= 128 && codePoint <= 159) {
          return c1[codePoint - 128] || codePoint;
      }
      return codePoint;
  }
  /**
   * XML numeric character references are the referenced Unicode code point.
   * Invalid values still become U+FFFD; the HTML Windows-1252 C1 remap is not
   * applied.
   * @see https://www.w3.org/TR/xml/#NT-CharRef
   * @param codePoint Unicode code point to convert.
   */
  function replaceCodePointXML(codePoint) {
      return isInvalidCodePoint(codePoint) ? 0xff_fd : codePoint;
  }
  /**
   * Convert the code point of a decoded numeric entity to a string, replacing
   * invalid values.
   *
   * Fast path for plain BMP code points: [1..0x7F] and [0xA0..0xD7FF] pass
   * `replaceCodePoint` unchanged (no NUL, C1 remap, surrogate, or out-of-range
   * handling) and fit a single charCode. 0xd760 = 0xD800 (the first surrogate)
   * - 0xA0.
   * @param codePoint Unicode code point to convert.
   */
  function codePointToString(codePoint) {
      return (codePoint - 1) >>> 0 < 0x7f || (codePoint - 0xa0) >>> 0 < 0xd7_60
          ? String.fromCharCode(codePoint)
          : String.fromCodePoint(replaceCodePoint(codePoint));
  }

  /*
   * Inverse of the encoder's SAFE alphabet (0x21..0x7E minus 0x22, 0x24, 0x5C),
   * precomputed once at module load. Entries for excluded chars stay 0 but
   * are never read.
   */
  const BASE91_INVERSE = /* #__PURE__ */ (() => {
      const table = new Uint8Array(127);
      let code = 0;
      for (let char = 0x21; char <= 0x7e; char++) {
          if (char !== 0x22 && char !== 0x24 && char !== 0x5c) {
              table[char] = code++;
          }
      }
      return table;
  })();
  /**
   * Decode a dictionary-encoded trie string back into its Uint16Array.
   *
   * Stream layout (consumed in this order):
   *   1. dict1 atoms — `dict1AtomCount` uint16 values, delta+RLE encoded.
   *   2. dict2 atoms — `atomCount - dict1AtomCount` values, delta+RLE.
   *   3. dict2 ngrams — `ngramCount - (dictSize - dict1AtomCount)` entries,
   *      each a pair of slot codes that resolve to earlier slots.
   *   4. dict1 ngrams — `dictSize - dict1AtomCount` entries, same shape.
   *   5. data — slot codes, each expanding to one or more uint16 values.
   *
   * Codes use a 91-char base (printable ASCII minus `"`, `$`, `\`):
   *   - char1 < dictSize  → 1-char code, slot = char1
   *   - char1 ≥ dictSize  → 2-char code, slot = dictSize + (char1 - dictSize)*91 + char2
   *
   * Slot index → token kind:
   *   [0, A)                  dict1 atoms     (1-char codes)
   *   [A, dictSize)           dict1 ngrams    (1-char codes)
   *   [dictSize, dictSize+D)  dict2 atoms     (2-char codes)
   *   [dictSize+D, end)       dict2 ngrams    (2-char codes)
   *
   * Both atom dicts decode before any ngram, and dict2 ngrams decode before
   * dict1 ngrams. So every ngram entry references slots whose contents are
   * already filled — no forward references to handle.
   *
   * This runs on library import. Flat typed arrays store each slot as either
   * a plain value (`single`, covering every atom) or a range in a shared
   * `pool` (ngrams).
   * @param input Packed trie string.
   * @param resultLength Expected number of uint16 values in the output.
   * @param atomCount Total number of distinct uint16 values in the trie.
   * @param dict1AtomCount Atoms in the 1-char range (`A` above).
   * @param ngramCount Total number of ngram entries (dict1 + dict2).
   * @param dictSize Number of 1-char code slots; the rest of `BASE - dictSize`
   *   first-byte values are 2-char codes.
   */
  function decodeTrieDict(input, resultLength, atomCount, dict1AtomCount, ngramCount, dictSize) {
      const base = 91;
      const inputLength = input.length;
      // For 2-char codes, slot = char1 * base - twoCharBias + char2.
      const twoCharBias = dictSize * (base - 1);
      let pos = 0;
      /** Read one slot code at `pos` and return its slot index, advancing pos. */
      const readSlotCode = () => {
          const c1 = BASE91_INVERSE[input.charCodeAt(pos++)];
          return c1 < dictSize
              ? c1
              : c1 * base - twoCharBias + BASE91_INVERSE[input.charCodeAt(pos++)];
      };
      const dict2AtomCount = atomCount - dict1AtomCount;
      const slotCount = atomCount + ngramCount;
      /*
       * Per-slot contents: atoms (always a single value) live directly in
       * `single`; ngram slots hold -1 there and expand to
       * `pool[start[slot] .. start[slot] + length[slot])`.
       */
      const single = new Int32Array(slotCount);
      single.fill(-1, dict1AtomCount, dictSize);
      single.fill(-1, dictSize + dict2AtomCount, slotCount);
      const start = new Int32Array(slotCount);
      const length = new Int32Array(slotCount);
      /**
       * Decode `count` ascending uint16 values from a delta+RLE stream into
       * `single[off..off+count)`.
       *
       *   code < 89   → delta = code
       *   code == 89  → run-length: next char encodes runLength-2; emit `runLength` consecutive +1 values
       *   code == 90, next < 90  → escape: delta = 89 + next * BASE + after-next
       *   code == 90, next == 90 → double-escape: extra char for very large deltas
       * @param count
       * @param off
       */
      function decodeDelta(count, off) {
          let previous = 0;
          let slot = off;
          const end = off + count;
          while (slot < end) {
              const code = BASE91_INVERSE[input.charCodeAt(pos++)];
              if (code < 89) {
                  previous += code;
                  single[slot++] = previous;
              }
              else if (code === 89) {
                  let runLength = BASE91_INVERSE[input.charCodeAt(pos++)] + 2;
                  while (runLength--)
                      single[slot++] = ++previous;
              }
              else {
                  const next = BASE91_INVERSE[input.charCodeAt(pos++)];
                  previous +=
                      89 +
                          // eslint-disable-next-line unicorn/prefer-minimal-ternary -- branches read a different number of side-effecting input bytes
                          (next < 90
                              ? next * base + BASE91_INVERSE[input.charCodeAt(pos++)]
                              : BASE91_INVERSE[input.charCodeAt(pos++)] * 8281 +
                                  BASE91_INVERSE[input.charCodeAt(pos++)] * base +
                                  BASE91_INVERSE[input.charCodeAt(pos++)]);
                  single[slot++] = previous;
              }
          }
      }
      // Streams 1 & 2: atoms decoded into their slot ranges.
      decodeDelta(dict1AtomCount, 0);
      decodeDelta(dict2AtomCount, dictSize);
      /*
       * Streams 3 & 4 are read in two passes: first collect every ngram's two
       * references and derive its expanded length (each ref resolves to an earlier
       * slot, so lengths are already known), which sizes the shared pool.
       * Pool ranges are handed out in decode order, so the second pass fills
       * the pool contiguously with a single write cursor.
       */
      const references = new Int32Array(ngramCount * 2);
      let poolSize = 0;
      let ngramIndex = 0;
      /**
       * Read `count` ngram entries (each = 2 slot-code references) for the slots
       * starting at `startSlot`, recording references and assigning pool ranges.
       * @param count
       * @param startSlot
       */
      function readNgramReferences(count, startSlot) {
          for (let index = 0; index < count; index++) {
              const slot = startSlot + index;
              const a = readSlotCode();
              const b = readSlotCode();
              references[ngramIndex * 2] = a;
              references[ngramIndex * 2 + 1] = b;
              ngramIndex += 1;
              start[slot] = poolSize;
              const entryLength = (single[a] < 0 ? length[a] : 1) +
                  (single[b] < 0 ? length[b] : 1);
              length[slot] = entryLength;
              poolSize += entryLength;
          }
      }
      readNgramReferences(ngramCount - dictSize + dict1AtomCount, dictSize + dict2AtomCount);
      readNgramReferences(dictSize - dict1AtomCount, dict1AtomCount);
      // Second pass: concatenate each ngram's two halves into the pool.
      const pool = new Uint16Array(poolSize);
      let write = 0;
      for (let index = 0; index < ngramIndex; index++) {
          for (let half = 0; half < 2; half++) {
              const source = references[index * 2 + half];
              const value = single[source];
              if (value < 0) {
                  let read = start[source];
                  const readEnd = read + length[source];
                  while (read < readEnd)
                      pool[write++] = pool[read++];
              }
              else {
                  pool[write++] = value;
              }
          }
      }
      // Stream 5: data. Each code expands to its slot's stored values.
      const out = new Uint16Array(resultLength);
      let outIndex = 0;
      while (pos < inputLength) {
          let slot = BASE91_INVERSE[input.charCodeAt(pos++)];
          if (slot >= dictSize) {
              slot =
                  slot * base -
                      twoCharBias +
                      BASE91_INVERSE[input.charCodeAt(pos++)];
          }
          const value = single[slot];
          if (value < 0) {
              let read = start[slot];
              const readEnd = read + length[slot];
              while (read < readEnd)
                  out[outIndex++] = pool[read++];
          }
          else {
              out[outIndex++] = value;
          }
      }
      return out;
  }

  // Generated using scripts/write-decode-map.ts
  /** Packed HTML decode trie data. */
  const htmlDecodeTree = /* #__PURE__ */ decodeTrieDict("!}.&u%}'&}*'~!6*)%&,~!J~!J~%L~y<~!R,~~%Lu~~#GD~~#|)1#%}^%}2%+#.##%##%}&%##%'#%##&%#%#'%#&#%#&#'#%%#&#%##%#)%''%&%#%#'%#%%#%%}%%%#%#&(23#%%#&-%0%('1#(##%#'##+%'*.:1}#%#6-+(%'%%#%%%}#L'2351&('%}&/N'(0(/*-%(%%}#'+&T%7.2}#&%&#%#36/5##%&%%#&#%%#))2%%##%&&'0~!#*+&'%1~!%).'3q?&%'1~!.##%6(~!+%%%(Gw'rT~!E#<nA%#jZ~!H%(~!42##~!*31&~!G%U~#)5~#`3~!J~!Z~%]~%Y~%C~!q~!u~#kz~%#~!6'~!D~!U~!?~#T~!c%~!G#'~%7|~!G~!J~!G&~#pb~(Df}#%}*&}#%##%##%##&#-}&'#'&%#.++}%mI,#,@&(}*%}*'%&##&#%##%}&0}#.},U},%}+%}&%}#%##&}B%(}(%}+%)})%##%#&}&%##%&}<%}>%#%&}*%}(%}9%}/%})%}*%}*%}?&}&%}3%}&*#%})%#%#)}#&#-#+*%E%%'%'#%}#*V##&##I}#&&##%&%#&&Qf%%))w/0+&%#(#.%-''''++++7}>%4'',##1,#%#&%##&#'##&#*#9)%&%}#*}%,#+P(%A&%#'&##wSD',9E00#y#@}(+}&%&>~!#~!X}#*}(&&}(&}(,%}%&#+&}#&}I%#%}%)#(},'%#*}4%%#%}(''}#/##(##),%-##%%)#&}(.}&%#&}%%}*&#%},&&}&%}#%*'#%})%}D&}&%}-&}6&#&}-,%}#%})-(~+`~,=?~I9'9%~!,#%})%})%}@%}?%}(~!?~#<~#pP~#BG~#=1#%K+~#?#~%;)~#A~#mF1~#A'~'X%'~#lR~#N~'N~#r~#m#-~#i'?%#'%~#B%##%,%#~#_%#0%~#]732~,w~2+#:&#%&'0%&>%}#>##F+)#%&&#(+_}4&}-%}(&}@&}O7Fdf0@+/v4}&WU##&/0#&'('B#%}.%}'+#%}#%%&#&%#%##+#&#)#6#'#.},%}c%},%#%##%&#&%#&~#>'*-.%##%##%}#%%}%'~#)D1}#%*&~#_%%'(~#S2%'.}#~#=##*'*-%}&'%'##&&~'E%.#&~#M4}%%##&'%#~#O1##%&#'+~#<B%##%%'%+~#;#@%}#&%#&&%#(~#H1}'%'##&&~#?A}&'~#D#%32}'&&&&~#[}'(#%}'~#;C})&}%%#%~#=&%,3}%'(#%%~#^'#&&)#%'~#Y%-~#d-%'~#^%%&#&&&}#~#b~2t*&'~&(~&@~0%~e~3}%*''0})&}+~!9##-}#%-hD*)1fC#%/&/fB#40~!+#)*4~!+~!K'&:~!/*7~!.#~!H~!L':~%x&~!H#~!*~%1~!I#~!+A~#p'~!F~~#-#~,,(~.Z~!V~%;'B'mq-W~!N~%I%#&&#&}#%},%%}'%}+X#%}#&}(%}'%}<%}#%}%%'}'%}:~![)9@~%>~#UA%-%##&~!C%~!-.9:~!1~!-^2/:a~!y,D*J#-5)/4~%23,~#G~!L1~!0X3`~!2+~!!0-~&E~!W~!o,>Y&]~%cZx_&~#O*9#A#'#+I'%#)~!0B*-5A+-((F&*M#)(-7-5+'-3a5Vi~!Y~!?+[)%3),ERHm~!+:D,VG.+)?fB%%*(%)'(#&80%1'8`K8?`+'Z#&O&'H5#*9)A%%5&3))0%39+.*7#()&&*=4@**L)<'_&*+..;(#*+)./&0#3)%')-8(4ixD(&.}%,('aI:,)%,k2231T)I'#/-W7,/'Q#.'Y24+h')37</31&83##&0#),H(?'&?/1##%#&&#%''-%&&&#(&''&#.-'%#%%(,')*'&#&#'##%(%(#%('#&##%%%%('%#%#%%#%#&%##h>w+v<ayvyvcg.uuhKr}g/v|g>u9i[~>g5uI~=RvdwEg;v/g;uk!!TTSx]@RT!U!#!@VBRUU!'UTe-d0c`e&gSdicedFcrdTaqb.kYcAohdYd@a3e+d}dMdtd.aJ#bqcK`dle/e.e'dwdPdodddjbEb}ogd^ofdpduc6j?l%d{drdqc)d7bacOdQ%T#Y)X.sR[yH>6Vyv3[xwLu>vo'!*.[yBacahoj>6Rew3[xqdZa#!a&#^(X-[yG>6Vyu3[xvg3sEr|g.u/Ri9db0T#^(Xa)!-[y;>6Vylg4wKs{JwNZt3@3r=c4Z([xlg;wKt!cpq's@v7A'*a(a+!-a#[y<3Dt?3Dt'>6Vym3[xmg9rxsNJwLZt4~?r?db1T#`-!(Xa,!0[yS>6Vz%NuQs.g4wKtnJwNZtS@3r>c4Z([y%g;wKtrdga8!a(!#&T*Y-Xa#!a0<or[yc3Dtq>6Vz43[y3JwNZtf@3s!Ju}!%Dti:pm3c_%X#tjB5pkd6q!r]u?voC'*-a.a2!0a&a+[yI3DtI3Ds~3DtH>6Vyw3[xx;:s#~<5pKJwNZtE@3r~d`a)!a2T#a.(!+U.X1[yT3Dt`3Dtv>6Vz&3[y&g9rxwzcxstPu.<rAJwLZtT~?r@dZa%!a.&^*Za(/Reu[ya>6Vz23[y1g3sEr}wkg{NuQRg{ci(U#5@b`~,cg#U(2WnH5wugcRh7dX#T(Y,a'Ta!!a,[yZ<]mj>6Vz,3[y+Pv#5ReZKu+=,%!H}7ABwkaS?Rh:BcW(X#<]mrj:ubv/ARekdg%!(!a.*Ta(Y.X1!#sP>Rl*Dt6[y>>6Vyo3Wf*jOvuumvuRgRJuq*!:9<B@bX~3jVv&v@s@5Re[d/rQt{uAvo&a&a*)a2!,0Wf!3Dt0=Bs'>6Re}3[xy~<5s%JwJZt1~Gs)c;&!#2sJkNuXvzq7rxu,Re8dka4!a8(aEZ+a@Y.X1Xa)[yd=Bs(3DtP>6Vz53[y4cX#X&Re:avRe9~<5s&JwJZtQ~Gs*i^rzvdRg+Jv{%!2sbB@bX}kdga,!Za?&^*T1/!a'Dt+[y6>6Vyf3Wf%g/u;s4hGu6?Rh-JvZ,!c%#&RoX54Rivj7uyvf8RgTKvZB%*!2sGh<vu5Rgq<=C::9bb~#dZ#T&Ta6Y.X*Dt>[y93Wf)coZ(T,6VyifluvRgC@95@B@bX~/hFu34cC#T,k/unq8w8Q5RkUklwQuzunq8w8Q5Rk8d/rJu?v8w9)-&!a0a;a&aIWejg3sEr/h1s<DtDJvyZqY5aws3Jvy!&Wei~Hr1:au5@Bag>23E~5c:Z&bX};kKv?w&unuVu5Rjc;>bs)#~@:Rh.=ay<a]C;b`}Vd6s/t{uAvoaxa()!a,a7%-a#a2Dt,[yF2Wo[>6Vyt3[xuNuPRi&NuPwpi#RoWh?vf8Ri%Jv]!%Ri:KvxD!.'2WeAjZu`q9rxu,Re7woeAg-unLq(qA_/*2Wg_g3u5q^9:4E}/jTrxrzv=Wkkd~0UX#^^Xa-a1a5T&a=U1a'*aEa]!a*aPaA-adok[y54Rn>;:p3~Dp5g9rpsFNvZqjg3uJp4~<5p0Pw;5qlJwNZt*@3p1Pw:5p/Ou!5p2JvG'!6Vye=<qnJvh_[xhg3v,Rh3kOwOw-sDuev/Re^dha[a%!%!a+#Ta7)-5TaCaO!aka!a)sf[yb2>Rl!9ARiq5E}Qg=ucRkBE|oJrJ_@Wk~@Wk{JrJ_@Wk|@WkyJrJ_@Wk}@WkzJvO_[y2g-vMRmiKuYC!)&>Ri;>Ri<@3RkNc](X#@9Rk=g5vuRmhKvDB!+'=]meg3u4Rmgd)#Y'Vz3CARmfd`a+!%T'!+#Ta1Ta6TaM-sTDt9[yA9sYd'%Y#s[[xpj:ueunaXRgEjRq,v-vuqdd2'`#6Rev<32@5>:2<E}5xIo9a*X#Y(;5RePJvD_g>vyRgNj8w)v8<wggs:RgXiZt|vjx,hSq3ah!-(~@:Ro/Ou!5RhWj^v(pyw8unRhUdx-UY#^Ua.a3a70!)%UX1TaDa)'omRiRRhE[y:3Dsz=Br,>6Vyj3[xkg6ruwjcqsrPw;5r*Ku]D'Zt-@3r(~?r.i[vwv]dU1a--U#`a4(g/vsRhPOu!5RhLj:rmu9Wo!~@:wdh@g/vsRiTjXuvvNr}:RhBj^v(pyw8unRn]dz1UYa'a+^Y(!aETZalaRY.Ta?a4[yDJw1!#qLsW>6Vyrfzq-pLflpwRe|Js>%!Dt@3Dt&Jvy_[xs~HrnjMuwpsw'RecKu+D#'!t<~Grl~?rjg5u-x,gwp{ah!-(~@:Rg~Ou!5Rh'jXuvvNr}:Rh#cW#X/c;&!#2sLi[v7u7RgpJv)(!iLrxu,Re6j7v@s@5Se[e7d`aW!Za(a`T.a#!a3!&aDa-!9)Dt_=6s+3[x~~DR|h~DS6avhGun5RkZj3w)v-]mkKunB!&*]kb97R|i<ARk<c:Z(6Vy}Juh'!wziMRoS:F|vkLuauJv5vtvQRh1d='T+Y#VyO~DR|jcF#T'7R|g97R|kJv3'!ay<Rj,Jvh&!:ReXcsa6*a+#a#_aIRf9aLRf?c,Z&Rf5Rf7c.Z&Rf;Rf>cQ#%T'p-Rf8Rf=ct#%'(*!,p,Rf4p+Rf6Rf:Rf<d~'Ua%U*^UYa(!a,-!#a4YaTalaEX0a8a<Weo3Dt/3Dsx=Br93Wen~Dr;~<5p<JwNZt2@3p=Pw:5p;Ou!5r3c7&!#:p>3Ds}KvGB)_6Vyk2sM=<r7x'eovA(!hFu1ARf}cV#X&@r5j6rvwQa^Rf3c=Za'wkghJv__g;unRggA53B9=b^}%j6uduo5Jq;!(hIv%2Re`Ou4ARe_e%a#^^^Xa&!a*a2!&a6YaP!*ad!#a:aE/5Rn?[y@>6Vyp;:pE~DrY~<5pBJwNZt8@3pCh=rt3rWPw:5pAJup_[xoNuPpF9c!#'45pD5ARn)d8#X'X*3@rU72s]h>v<<sSjJpqvewOJq/(!hNw'5ReBk0s2u3w/w'5ReE5@Jq.!a+JQ!&WeU23d(#Y&RjG5]jBk!u7w&u0udARjEe#+^^^Ub#!a2/a`Z(agT1!a-a;|@TaG!aS[yV=Re~fow'RguNuPRe?bz#'>RoUWeL>:Cbb|?JwPZtVg6ruRmzJvD'!6Vz(g/vmRh~Jvy_[y(g9voRgyx*cy(#2>Ri2B9b]~9kIw9u7rluJu3Rg]dI#a%UY'@=p%CAx.gQZ&RhwwygtRm{x5g_Z'+ABqR9Woa=Bp&dV#^*Xa'!&@o{g4v]Rk;Jv{!%Rk[wkkiA5RkiwwfUB=x,fUuqC&*!>RfTg8v0RfV~ARfSd;rJsAuAv9wR'ae+/aO!a@aza/a#[yQ@Wg!2Wemg3sEr0JvB_g>uvReWg2v+Re=KupB_+[y!2AbY~-~Hr2AJwD!(h<~El>h<~El?Kun@+_:9b`}Kg-v/Ri3g;vtwyk_9]k_d=&T#*U.6qh@Ab`|K9:H|CJv[!&3Dtex'fDwC%!Rf[9WlMd[(^X,!a%Z06Vz!@WgBg=v~Rgvg,QRe@awd,#Y+jTv|Q~EfWj]uNr|~FRfXdy#Y&^Ua%!aO.!(a)Ua;=!a@aKap!a-,a!Ta]a[rSa]p?[y82sK=Bq~;:p:~<5p8Pw:5p7d'#Y'Wf(;RnRi[u4w&RgJJvG'!6Vyh=<r#ijuuv/sIKuYD'ZtG@3p9~Gr&d2#`(g<vtRgFj`u5w&rqpxRf2CJuY!+:wfnTOu!5Rg}jNs1ucv&RfwJvA!&3@q|BDcC#T,k/unq8w8Q5RkTklwQuzunq8w8Q5Rk9dga#!a'!a=#a0!:+Tb*b@aO.a4!aba8aFJv^}?!VyR~Dr<g;u%Rn.~<5p[x'e`wNZtR@3p]Pw:5pZhNvjBp.woe_g5u-r4JwF!%DtO3:ooc7&!#:p^3DtpLuGw(!+%)Dtk6Vz#2sd=<r8d'#Y([y#<x3gJt`w@!)%}MRiowzikRij=]ilxAf3,U(#B2Rf#g0v-Rm[ck{`U#]giKv3>)!&6Ri154s,KuGB_%@r68r:dJ|t`#X(9<E|u2@H|rx3gJu?w'!+'1Nu7Reg4=H~+9<wxgY95Rm]xLggZ-`(X}U2:Ri4h<uOawRmsJv__5@bb{jbV~3dka#a'a]!,#a+U=a>b6a3b%!/aKa/)!arwve^VyJ;:pR~DpTg3uJpS~<5pOPw;5qmPw:5pNOu!5pQJvG'!6Vyx=<qoJvA!{~Jup!%@qk7Rn/KvyD!}''[xz;>wkh'?Rh,x8gyt`w5D!&),(SgyccRgztJ@3pPB5p#d'(Y#<]mmifubw&RgoJvE&!82s^JvF&!8Rf,ADb]~;x=h'rNu]vK!,%'*0RnORh)4Rh*AqQg-vaRnNg;wHwkh'ba~4cE#Ta*x3gctyw@'!+%RnFRnD<4Rn@hFvK5RnCxWg[#`&a0Ua()`1Rm75Rg[c]%X#qi8Rg^NvdRj>BwzgZauwji7Rm6A4wgg]d1#&(*,.0a#Rm;Rm<Rm=Rm>Rm?Rm@RmARmBe%#^^^Xaea?aC/b+(,!a+a#!a/!>a&Ta<aKbD!2wphBRnk[yPw}hE|.=Br-3Dtm>6Vy~g6urRf.x,hPrNav!%'RnqRo%Ro#Nu;q[Pw;5r+JwNZtM@3r)d'#Y'Weh;xChL#`&RnmRnoKu}>%(!Rne~Bs-;2wjcussJv+'!aYSO}6@B<5?ba~8LrNvj!.%*ROwungw~ng~:9;Ri^>wtnig;wHRnixDh@|(UZ.x1h@|)!#:2<H|*xHn]#-UX'3Ro)z=iT}6ARns=Bwsn_wpnaRncw]aR(#UXa&Ua*a/=]iPd'#Y&Ro'WnXf{QRm2hNvj]nZd`'T~&1`{|`#9b]{}c:'!#Wl{>@=be}]?cl{{U#:5Abb}Jds#^YaF!a*b4a#a3aPa>&Tb!bH!*a_!Eau?/a&RjY<]gj>6Vz*;:pe~DrZg,QRj1JwNZtX@wihspcJvZ&!VyX9WmOJu|!|N2WmHJvh&!]ht~Bpbcn&T(!#RmQ<s7Nu;padH#X'`+WmJ@>RmKCARhnKup=!)&Wf+:RhqNuPpf9c!#'45pd5AwghpARn(Ls@w!%,)!RmP@Wfe<E|IJva!&WmNg8vsRmLd`*.`#Y'Xa!axRn*]hrA8Rhug5s@rXg8u!RmMd8#X'X*3@rV72smdI*#UY&RmICARho~GsgxVgd)Ta'U-Y&Xa!T#RnEWnA@Wffg1uDRi0hFvK5RnBxGnG&#`%owp)@wsf+bX}Ze-*1!a*^^^Ua|!#a.aq&Ya2!a>.a6!a:aO`aJDtL[y`@Wg#>6Vz12@wzoYRoZNuPRi!NuPRhzg=ucRi,@=b`{Yg=ucRi-ACJvB!&Sh[ebSh]ebi`wUuFRm4Jw2_[y0JvB!.<Ju(!&SoG}6Shd}6<Ju(!&SoH}6She}6Kur@._g5vHRieJvx!{L2G{Kx6gd'T#?Rh82Wi5cZ#X(g1w)Rm5dW-Y(Ta#!a)!#aYa=wnfE=su2>>bU{0j9udv:<svj8uQv-7RgHdE%#^'sq9sp=>Bb_{TJv`!&g/r|snj6v(us5d,#Y(56H}[978H}]Jw5!&g1rushJvB!+j;v{u5?zDhd}6}bj;v{u5?zDhe}6}ce*#`(^^^a[aea!=!a6a*aoXb1a.!aAbL!b>,b'aL!aV@Wf|2Wlg3[y/JwNZt^@3piPw:5pgJunZou3@rsJva&!Vy_g<v~Rm#JvG'!6Vz0=<r{Ju{%!:pj@WfsiXuJu3Rm:JvZ&!WfA~Bph@c4Z&Dtwax5rubx(#:awRk1@d,#Y&RfjRfid1#,Y(@Wfp2Wlrg5s@ryKu[@!,'=]ig9wlk?Rk>g5u-rqJvy'!@9RkQcH(T#=>Ri~@<wkj(Wj(KuZB*!&<7rw@9RkRcH(T#=>Ri}@<wkj)Wj)dg(Ta2Xa9X#`-!a*CARhg@@=I}d9x;c~#X%so=<sj>2@@=aybb}XjWv0Q~EfEj3vLv;<d,#Y(56H}`978H}_dgaPaFa'a/!#a3Y0a_a;a|!1(a7-[yE3[xt;:pJNvZrrg3uJrvJwNZt=@3pIh=rt3rxPw:5pGOu!5rpJvG'!6Vys=<rz@c4Z&Dt(ax5rtJvZ!&~BpH@wsfNg-vaRlNci*U#=<wei<F}a5@Jq.!a*JQ!%@qZ23d(#Y&RjH5]jCk!u7w&u0udARjFd/prq=tyvpaEa(a:.!a1aZ(@@=I}:9wpd%=<sX55w_h}@@=I{t=ay<aU@@=I}T=ay<2@@=I})?C9:9au@9Cb]}DP~=x-fAZ(2Wl1=ay<aU@@=I}>5@d##Y+jTv|vV~EfFj]uNpn~FRfGdgaK!Z2&!a8a-Tb({E!acTbM*!a(DtY[yYd'%Y#sl[y*hHvh>Re5x2c{Z}.j4uCvcawRiMd+#X+_x&d!},<5RkX;2Hzw@x,gavfB-!{CcF&T#Roe;RodwWbBg5urRgaKvHC*_6Vz+<4opieuew&Rmq@d]&Y)X,T#X0Rh}<BqP=4qS9:ReMg/ujReNJw0!/<Jui%!bd{kawwnemRelAxUa?a3#*.&UX(Ya+a/RhvRnQ<o}9Wmtd-#Y&RgSRmw9;Rmxay=Rmyg-vaRmuxEhSrNu,v-voC!%(aR.a(a7+1Ro1>Ro5CE{A9b]{@;5x#eO{:g;urRi+KrNA!%(Ro3>Ro79;Ri_Ku@>{;&!x%gX|{KunA_+g5QRj/g3u5Rj#g>uERj%wio/xRhS&!,!#^1U}wba{8>>@=be}qC@:D5ba{7Ku+A&!}x?ba}t>>@=be}se(aA^^^Uat!b0#{pa+awUazbGa#aLb9bgaWac'a5TbS=Br!d1#`%scp_Jvl!#rT>Re0JvX&!VyN=H{Fcm#U&:pY=ReaJv2&!]h0=]nUJvG'!6Vy|=<r%JrM_=]h2@Wlud'#)U'Wf'b]{i=]h/Jvh!&~BpWg=v]RnMx+ny#'Nu;pVwjnu=]nwxJnx,T#`&Reqwjnt=]nvieu9vrRjLLuYwP(#+!th@wih5pX~Gr'g5v/Rh4KunA'!-CARnP@wwiN:Rm_9x'cvw>!|l=<saKvAA!0&3@q}>w^e1bp#&Re2Re3BDx7gH#T|f5H|eKuZ>!%(:qNAH{]Jv6!+3B2B9=b^{X<5<B92:E{ZLvhwA(a;a%!igQuyRmad+#Y}m@3Rh5d8#X'X*:AqUAHzmaxwbh<aXRnVcF}RT#Nw&cj#U(BWnug/vsRntdka)(a3+.Zb7aYYan1!bVa@Xa}[y^@b[{G=H{+hFu73Rj&Pv#5ReQcK%T#sig1v{Rj'Ku+D#'!t]~Grm~?rkKuMB!01d5#`'Vy.ta3Dtu~Hroc8#'{^45s85AwZbP&!#Rn!wghxWn#KvEA!)&2RlA2RlBx:h|#(T,=]j09Wobz>x]z/@awRoTd+#Y(az]hFhCrm4d,#Y+jTv|Q~EfMj]uNr|~FRfOdCa!Xa9_X#@<plJvf!%b`{(9;Rgwc;.!#2x7cw#T|UDb]|T5Ju={(!=@E{&Jv)&!Ab`{'awJvf!~*>>@=be{#KuY>!+&4Ezyi[ugv&RjIdea+T)#UXa&T-T&a!Rh9auRmW=]kLg5vuRn+g3u4Rn-Ow6ARn,hHus5xNk?#UX(U~)/g8v0RkD~AwkkF?Ri.OuNBwkkA?Ri/d|a2`a*^UYa.!aBTZaTa'Xa;!(!2!-a#b2[yC>6Vyq3[xr2Wi?g1rusVh%s?DtF~<5rbJs;%!DtBfswKtCj[uvuSsEu3RgVx3o:u+wN'*Zt;@3rd~Grh~?rfg8w)Lq)qE&-a%!>bI|`jWv0vV~EfCjTv|vV~Ef@j]uNpn~FRfBcK#T']gWNu7x,k7q4ai(0!hHv8<RhmkMu9vrsBuev/RhlCJvB!,g<v{wchh~@:Rhji[vrv{wchi~@:RhkdS&a5UY#Ta!RgPwwiI5BwciI~@:Rh`x'iJvj'!5]iJPu8Bwch]~@:Rhach)U#h3rp]gLh@t|Ax,hTq3ah!-(~@:Ro0Ou!5RhXj^v(pyw8unRhVd|)`,^UYas!a?/a2Z'a^Ta{Tb7Ta(a#!a,Wf&9sZ3DtAadamov=Bqt3[xig8vsRm~>waiL2b`{QJv*_Ouv2qgj<v]v2BqfdR'X*X#Y-@3qr~Gqv~?p6hHv-]glPup5Lq+q?_%*b_{qF{n9b^{rOu4ARhpKvCD!+&~Bqp:5Dbb}nwoiKl&unuTuBv]v+ueunaXRf0=Jvh!0nKufu8v1w&w7q%w&uHrz:Rgnj5w,uxDJq/(!hNw'5ReCk0s2u3w/w'5ReFd>Za&!*UaA=<wkgsRnSJv^!%Refifw3vyRgOKu_B'!,<]gkiiu:w&Rh<=C@a^<B57@2F{[<B5@aW:=3away9A5aW=<B=C@a^<B57@2F{Ie-#`(^^^bCara.b8aza6!/bZ,!adTbnTbOb+aFaS!aAT9@Wf~2Wli3Dtl2@d,#Y&RfnRfmJwJZtN~GqyJva&!VyMg<v~Rm%iXuJu3Rm9Jv[_=]ih9wlkDRkCd1#`(@Wg>2Wls3cH#T(@<Rj*=>Ri|b~'#23s9h<~El.d'#Y&Dtxi^rzvdRl#d*#U%(o|B2s`hJwSaxRmDKv4B&!1:Rmdd5#`'Vx}to~Hq{x'f1v3(!BA5ba|bJv_&!Wfug1v]ReIdO+U/Y#&G}-8wze=Rh{g1v]ReHg/uQRf/by#)ibQwERl/cH#T(@<Rj+=>Ri{cNu+vlax-!(#a0qa9<Rii2;;bU{H;x<i=&X#Rk`<4wwi=C9H~8xAI(Y#<azRi@45wXI<B9;5bb~7dL(X#Xa(+!aL6Vy{g5QqOau:5au2@ay547EzbxOcU(UX-T#Ta#:Cbb|A?wjh/b_|SOw6ARgtihr}u7Rhy<d1#T)X1@@=I|~=ay<2@@=aybb}Sj3vLv;<d,#Y(56H}A978H}@dGpvs@uAu`vcw9*!aFa+ai%(b!aXa8.a?a[ozWey=sU2@G}Nch&U#Rf_WexKu+D#'!t:~Gr`~?r^j]uNr|~FRg*j^psurwJt|RmcKv)@&!)7Rkv~Br[@wxfO:Rl3co#U'6Rezj_q#vIuavjRltwzeyh@vr5JqD0!>aY?C9:9au@9Cb]}9cl#U*5;5<H||jbuus1ucv&Rfvg1v~d/pppzqFr^a--a~!aMat1(hFv;Wiz@@=Izoj5uuv-7Rix~Cw`fk2WlVcZ#X,k)u3vWs@u2]ktg;wEx'fBq(_2Wg/jTv|vV~EfoJv]!15x'hzqG!(P~EfU~CRl_j6v(us5x4i-#T(2WmZ?C2F|d>Kq<aj1!*jTqIsBv=Wl`~Cw`fi2WlWj`v0u*~>RlR=c>Z,k#u3vWs@u2]kr<c1Z+jTqIsBv=Wla~Cw`fm2WlXdmb3!a{(arZa`bkTa%TbQTa-a9+c'!aM!/[yL=Bqug.w'RifhFvyDRj.g>vgwyk^9]k^Jv3_@WfbAARkhJw2_[x|JvB_wkoIRoKwkoJRoLd'(Y#<]gm=<9<H|yd'%_X#skDtb3awwqkgNulRkgdB#^',9:p'hJwSaxRmEBwVb8@4=H|qLu+w50&!)@3qs~?pU>Awwn;;Rn=c:Z'ARn<=<qwKvC@!/&~BqqJv6!&]eVb^z^xRge'/a%+^`#Sge}6<4Rn3=]n0Pw2>Rn8Jw0!&>Rn:>Rn6cY#a7+!a&=<wkaNw~h3z_c5Z{=wjh#=]nLKv^D!&)Vyz=bW|swYb<WetcG#T(2wxa@qVx@gD#Y&b^|V5JwG&!5bb|pg/w&RgD@x=kHs=uAvn!a%%/'+RmSRh694Ro`g-vaRmRhHv-]mlxCcS#`&ba~.5cD#Ta)P~=d,#Y(56H{>978H{Dd_#{2^Y%_+qbbb{6g3sERhsbU{?dfa.,`a(Xa<!aiX#(55RiG54RiHcI#T'WiU3RiVNvdwtfcRlKNvdd,#Y&RlHRlExQgf.1*^T'X#Sgf}6Wn4=]hfPrk>Rn7Jw0!&>Rn5>Rn9Lunw?&a2!,5<oq@@wqfdRlJj5Q~=d,#Y(~ARfcOuN]fdDKw;ay(}i!547E}j?cI#T(@5bV}iCbV}hdv(^^Tb?a40,b##Tbo!a*bR!a<b|a/!aKai!aU[yK=]o^g:v>ReGJwPZtK<7Rh+h<~El,Pv#5ReR@awwxjCg,ulRjDJv6&!]j!z?aQeeg>w=Sh<eeJw;!&axEzOg,Qosc!#*:wkeJ]eJ>x'h-u(!%Ro.w~h.zPdNZ(X,Ya![x{;9ReY;wkgxRiF:x?ap#Y&RmUg<s2Rkod]+UY0TZ'!a&A9sw<=bczLNvuw{gqzNhJwSaxRmCKuLay!#&s_Rf-55b^{uJvZa!!c%#(55Ri654wmiu5RiuawLu,vp!+}^%b_}Y9;wkgxba}o>A9:=b^}zKuh=a''!3awRk3c*'!#aHRk6c+Z&Rk5Rk4Jv)&!awRjSawd9*`#0?C2@EzMj8u<uJ5RmbjQrquJu3x,k>uq@_+=ayb^|W~ARkEOuN]k@7dhzV^X/X&a-#zRzSb`zXcJzTT#2WkVKvDBzW!%FzY9;5bbzWjQrquJu3Jw3%!b`zU=ayb^zQd:#X(T-a!6Vyywxh}=b]{Jg=u1RiAdGp~qHtzv!w(wA+a+a;<!aJaYai'anasb(=azRmV:Cbb{MLq2vb!%')RjuRjrRjtRjqx3jnqCw3!%')Rk(Rk+Rk&Rk)Lq2vb!%')Rj{RjxRjzRjwLq2vb!%')RjsRjpRjfRjex3jcqCw3!%')Rk'Rk*RjkRjl9<CbbzfOu4ARhxLq2vb!%')RjyRjvRjhRjgx=joq*uKvb!%')+-Rk.Rk%Rj~Rk-Rk#Rj}x=jdq*uKvb!%')+-Rk,Rk!Rj|RjmRjjRjidAq&qKs@uAv8Aa.'*-a@a&0!aM@a5[y73Dsy3Ds|3Dt):wxgI2sHJwJZt.~Gqxwsf0ikrzt}Rl0Jvy_[xj~HqzKv_A|D!&WfP8axRoVcf,U#k(v]v+ueunaXRf1Ju}'!g8u#Ri=jQw!sCunLprq>!,')~<5qeGzq9F{W=c##%s5au:5aU3CBE|;d4#X(D!a&6Vygx(b;#(=]ed?C2F{N<capoq2r[a&!aPa9,'Pw;5s:@@=I|,55w_h|@@=IzcP~=x'fCqB_2Wl2>aU@@=I|1OuNBc1Z+jTqIsBv=Wlc~Cw`fl2WlZ~AcTa%!Z+jTqIsBv=Wlb~Cw`fh2WlYk+uNqJsBv=WlSg,u3dca3#UXaMYa)TaB-=cM|7T#<bI}l5@B932:aV2G{BOuNBJq:|M!5Ezt=<B=C@a^<B57@2F{v>cB{/T#=ay<bI{3Jv6!a.6BKq0ah&+!5E}HP~Ef{978BaU@@=Iza<7d#.Y#978BaU@@=IzH~AJq0!(@@=IzG978BaU@@=IzFe,aU*Y&^^^bvJb,b:bFad!a,c2Ta>aL.bo6!a#CbTa'T#Re{2Wlh2@G{yg6t~Ro_NvdRfticuRQRllJv3&!x&c|zs@Jw3!%RflwpfkRlpKuL;%(!Re<@G|C2GzdhIvuBwgjAg-u0RjAKQB%!(GzZ@G|5NuuRl7d='T+Y#Vy[g<v~Rm!==G|>JvA!)@wma=]m1ifuaw&RmnLs@vT'!|/+[y,g:v>ReTJw1!#qX=x!eC{bLu+wT&)ZtZauq_~Graci&U#F|89:r_Lupvq!.)&2RlG8RfaC=x!eF{_h?rpWlmd&'!#X|&]k::xJey#`'T|+<E|&2@H|%dE#(^,g;u.RiEg6vjRiC9xCkA{O|zY#g=ucRmXKs0@!&*@G|m@awRknJuh!,3d(}gY}eJvj!%Rm):Jw3!%Rm+Rm-Ls0w(&!a(a#@b[|6cZ#X'7RkxWgAOu4ARn'dH'U#Y*Vz-Wm'CARm}d]*#a%^a*T'aK!a<9bV{PC=p*Jw4!&SgxcbB5r]idw(wBRmF7xFkt#&`(Rm/Rm8E|!JuY_9:Rl5=wrgr2:bbxd@xXfB(a*#T+!.X0X1Ta/a'T&RlDRfL>RlyARl9b[z[>RfZ:RlL:RfRwlg/ARl;9;RlxKv,A/!%7s69<74=BA5ba{-8Bde#`a<XaKYa1,a'P~=wxfB2bZ}}?C972@@=I}r8@55B9;5bb}G978B2@@=aybb}3j3vLv;<Jw3&!>Rfk=ayb^}4~Ad1#`*@@=aybb{w2@>==<bbz]dx+UY#^UaF!a9!bB'Ya1.!ajXa#%olRhD[y=3Dt#Ov5BrHKuMB%!(Rf^Wep~HrJwkiQjKr|~FRg)Ku+D#'!t5~GrF~?rDdV)UY,Z/_7RkuG{<~BrBg,rlsO:235B@bX}|d?a1!#`(6Vyn5@d##Y+jTv|vV~EfIj]uNpn~FRfH7Lq2vb1!a9-978BaU@@=Iz9978BbU}#~AJq0!(@@=Iz8978BaU@@=Iz7~AJQ|}!978BbU}!JvkaK!AdUa21-U#`a+(g/vsRn~Ou!5RPj:rmu9WhOjXuvvNr}:RhAj^v(pyw8unRn[kPr}p|u7vwv]RiSBd;pppzq@qHQa?(b.!a.a`@.|xa(hFv;Wiyj5uuv-7Riw~Cw`fg2WlU978BbU|wOuNBJqG!(P~EfD~CRlQcZ#X,k)u3vWs@u2]ksg;wEx'f@q1_2Wg.j]uNpn~FRfqJv]!15x'h{qG!(@@=IzK~CRl^j6v(us5x4i,#T(2WmY?C2F{1>Kq<aj1!*jTqIsBv=Wld~Cw`fj2Wl[j`v0u*~>RlT=c>Z,k#u3vWs@u2]kq<c1Z+jTqIsBv=Wle~Cw`fn2Wl]dn1#c(a(b^a2!b/bAT(bj!aDa7bu,a_a{c0!2T0g:v>ReD2@G{42@G{5~DpM~<5rc=Bx6i>{RT#RnI@zCx]y]z:2Jv[!zr5Awyk]9]k]dD(Y+X#6Vz.g=wKtgwhaCwgmTWj2Lu,w%_+/[y-B;b^xeg3u3Rj-2@bX{*KrJ<!+'@Wg(g?QRlC@Jv`!%b[zIwsfII}8JQ_@w|kW|=Jv(%!AqcOuNBJvEzh!bYzjLs@wP#(0!oy@>RkdJwMZtc3Dtd@BcG#T'9bWxg2@2Fznd*#Y+;2x'c}w<zizixNgwa#Z'U+!/!a'!a+w~g~z6wcn{Rn}wcnzRn|5Rh%=]nJg5vuRmvNvdRlvcprJu}w*az*a#!%.a.'Bot9qT]kj@Wg'ay2Gzv@Jv`!%b[zEwsfHI}1;ck#Ux`<Cbbx_Lu+w!a&0*!wko*wwo,So,}6Juqxf!E}PigQuyRm`d3(`#8>Rn%:A5B;bZ~%KvhCa!a2!x>k7#Uxb@b{#xaRk7Jw0!)>wwhlShl}6>wwhmShm}6CJvB!.x'hhvj{!!5Bwkhhbaz}x'hivjz~!5Bwkhibaz|xEhTrNu,v-vpD!a%&/)a3a.,%Ro2t[CE{)@3re9b]{%wjo09:rgc:Z&Ro6=<riifuaw&RmoKrNA!%(Ro4>Ro89;Ri`dSaL'UYzxZb)7Rka3xRhT&!,!#^1U}vbaz{>>@=be}yC@:D5bazzKu+A&!}{?ba}y>>@=be}wxBh[t`u~vJvr!%a!a()a,a0a4RoC=]o;Ju(!%RoGRhdwjh`=]oAg>w#Ro?g5vuRo=NvdRl|Ku]C.!&;RoEJvB!%RoORoMBx'h[v+_?w~h`}~5?w~hd~!xKh]oiptu-utv.vp!#%&a30a@a'a+(a/aOp(o~p!RoDJu(!%RoHRhewjha=]oBNvdRl}g>w#Ro@g5vuRo>c[#X']o<CauRoRAd-#Y':RkpauRoQKu]C.!&;RoFJvB!%RoNRoPBx'h]v+_?w~ha}t5?w~he}ue!/UbhYacXaW^Tc&a;b:a-c/#b&aja1(!cL+!bKbt!bmcRc9aIc?8[yW3Dtt94Rg`Jv}!&SiRMzBhEebShEMNuPRe>x7gL#TzuwjirRipc<Z&>on;>z=h-MSh.Mwqczx'a7vj&!>Re4@=ResJt__NuPRi*NuPRi)j]uNr|~FRfzKrJ>_+@Wfy@Wf]2WocKrJ<!+'@Wg%g/QRl@@Jv`!&awRl<wsfFIzgLu(w*!.*&ShBMwvhIRhI9;RhNx1hK'!#Sn]Mx1hK~0!#:2<H~7cNu+w7D*'1ZtW>Rn1~?rOc:Z&Rn2=<rQ<7wjh&=BSnLMc]#X(6Vz)w[b=a!U#9wzgMc3#&(RgMRitRis<x,gKt`ax!&+SioM=BSilMc3#&(RgKRinRimKurB,!&SiQMzBhDebShDM6BJQ!(P~Efx978B2@@=I}WLrJw!!,a*&@G}O@9wkibRid@@x'fKwC!&SlDMSfLMjUv~Q~EfKKv3@a+!(hFv-]mpx/hYZ(C5RiWz<o/MwkhY?So/M@x,gbvfB*&!SgEM:SoeeehFu3:Rgbda(,^TZa)X/7Sg[eb:2RgI~BrMC@wgkc:wwkcRerx3h(uUvK!&*,SnOM4Sh*MArRg;wHRh(x=h;rJvPwI!a4',a'0@Wg&=BSh/Mg>w=Rh=g3w*wwgGRgGcW(X#;Sg}M2Gzk@Jv`!&awRl=wsfGIz`dKZ*T'Y-:RhR7RhQg5u-p`j6v(us5d,#Y+~Awkia?RicOuNBwkibba}Ld6p~tyu_vbAa'a+!a/'a3aEa8a!>Sh,ebJv{!&Sh@ebSaReb9;SgwebNuPRi(NvdRl)NuPRi'hHu^<Rm^Jvv_@Wl(g;u1Si/ebKu'B&!*Sh?eb@Wl'z@aPeb95Si.ebcpputyvjB)!,&a+0a%ShAMWeK@G}C@WfJ9;RhMwvhH9w{ia}ix,hJvRA1(!zAn[MRhHx1hJ~*!#hFv(BSn[MBJQ!(@@=I~'978B2@@=I}2db.Ua<'X}+T#a0XaG2G}E;wkg|wuh!Rh!x,hZu,@)!&So0MVy)C5RiXACJvB!&5RiY5RiZg8w)cG}*T#2@bU}=KsA>(!a.3wkhZba~(x,h^u(A!&(SoCMRhb5Bz=h[eb?w~hb~6x,h_u(A!&(SoDMRhc5Bz=h]eb?w~hc~6e)aA1T#T,^^^c-bMb&blcPaP(a/!0!bA=b5c@a(!bfbrc#2afwmhARnjwchORnp2Wlf3DtsNvdRl-2@wpa<]m0bx(#:awRk2@Jw3!%RfhwpfgRlnKQB%!(G{V@G|'NuuRl6d='T+Y#VyUg<v~Rl~==G|<Jv+'!aYShC}6@B<5?ba~8@Jw3'!g2QRljhLrpWlOd+#Y'g.w'rIg>w*wgj@g-u0Rj@Lu+wT&)ZtUauq]~GrGci&U#F|39:rELrNvj!.%*RhCwunfw~nf~:9;Ri]>wtnhg;wHRnhx3hDs@v~!/+'@Wfr@9RkSNu&Rlo=@<5GzoKs0@_+@Wl+@awRkmJuh!-3d(}pY#qWJvj!%Rm(:Jw3!%Rm,Rm*de&!1U-U#`)Re;@G|.@9Ri82@wjfvRlq=@<5GzpLvOvr!).&2RlF8Rf`C=x!eE{.Jw3_g2QRlkhLrpWlPde(!#U{s,UXa*Ta'[y'g:v>ReS;x0PZ&RnlRnn~HrKJw1}f!=x!eB|2w]aP(#Xa&a*Ta.Ua2a7=]iOd'#Y&Ro&WnWg;u.RiDg6vjRiBNvdRlzhNvj]nYJuW_2Wm3x)kFze{9d])!a.!,Y01!#&aC!a3RndC=ox~BrC@2b^{pg,rlse7x'ksuq!%Rm.E{xidw(wBRmGx9o+)X#wwo-So-}69:Rl4@xSf@a#XZ'X)X,Ta(/ARl8b[xc>RfY:RlI:RfQwlg.ARl:9;Rlwdn'#^XafaQa1X1TaHTa)@b[{zcZ#X'7RkwWg@Ou4ARn&x)kG#{,g7u/RkGdH'U#Y*Vz'Wm&CARm|bx#(A]gUbUzJj9Q~=d,#Y(56H}l978H{U7d,0#U*2>ABb_xZ978BbU{e~AJQ{g!978BbU{hxMh?ad{oUYZ.x1h?{l!#:2<H{mx3n[t{vl!,&a%3Ro(z=iS}6ARnr=Bwsn^wvn`Rnbd`*T}B0!#^X'BG{c9b]{a>>@=be}F?JvS!&BG{d7BG}(Bde#`a1X,Ya@!a'P~=wxf@2bZ}I56B2@@=aybb}08@55B9;5bb}<j3vLv;<Jw3&!>Rfg=ayb^}&OuNBKuLA!)a!P~=x#fD{f2@>==<bbzl?C972@@=Ix^d6rSu,v7w*C(0a)a6#B+a%!sQ[y?3Dt%3[xn~<5rLOu!5p@Ku+D#'!t7~GrP~?rNKvlaya7'!h+v-5qMg=t|cd,U#5AAaa5Abb{S@52B5@a[@52B5Gx[iXueu;d<#`a(!/549C;ag>23ExY5@Dah89b^~689Jv)!~2b[~1Lv'w(%*!a#bX|aPrmawRe]keu7uhv-q6rxu,q`xTo]/a5aU!bNaDXbi!b-!ao!b<bwA!#5@B932:aV2G|:d-)Y#hJrL>RhG<7@C5<H|_=Cau:5aj5@B932:bJ|ng>vIbs)#?C2F|9jPv0w.vISh-MKvUaz(.!9ABbb|[5;5<H|Eg>unwfh;9:4E|YjQsBt|vjx'hYq3!(?C2F|J:2<BaY?C2F|GOu!5x,g|p{ah!-(?C2F|c9:4E|OjXuvvNr}:Rh&i[w*t|cd+U#jJvsu)vsSn~Mkfrmu9p}u7vwv]So!McW#Xa!ax5@A5aY:5;5<H|>kJv~vYrquJu3x4ib#T)2@SmZM?C2F|Bj:rmu9@xPhI(a*a#U#`a3-5Abb|L~@:RhK9:4E|0@52B5G|#C::aY?C2F|-:2<BaY?C2F|.5Jvk!a)javYrquJu3x4ia#T)2@SmYM?C2F|HAxPhH(!a#U#`a*-5Abb|4~@:RhJ9:4E|R@52B5G|F:2<BaY?C2F|Sc^#Xa2j=Qq5CJvB!-g<v{z;hhM?C2F|Zi[vrv{z;hiM?C2F|XKsA>!a)-g<v{z;h[eb?C2F|]i[vrv{z;h]eb?C2F|^iZu.vix,hZq3ah!.(?C2F|QOu!5ShXM:2<BaY?C2F|P", 13_494, 2713, 49, 25, 61);

  // Generated using scripts/write-decode-map.ts
  /** Packed XML decode trie data. */
  const xmlDecodeTree = /* #__PURE__ */ new Uint16Array([
      512, 26_465, 29_036, 7, 0, 2, 4, 116, 24_638, 116, 24_636, 8693, 29_807,
      24_610, 621, 1, 0, 0, 3, 112, 24_614, 111, 115, 24_615,
  ]);

  /**
   * Bit flags & masks for the binary trie encoding used for entity decoding.
   *
   * The trie is a flat `Uint16Array`. Every node starts with one header word:
   *
   *   15..14 VALUE_LENGTH   Number of words the value occupies, +1.
   *                         0 = no value; 1 = value inline in bits 12..0;
   *                         2/3 = value in the 1/2 words after the header.
   *   13     FLAG13         If VALUE_LENGTH > 0: semicolon required ("strict"
   *                         entity; `;` is never stored as a branch).
   *                         If VALUE_LENGTH == 0: this node is a compact run.
   *   12..7  BRANCH_LENGTH  Number of branches (or run length for runs).
   *   6..0   JUMP_TABLE     Jump-table offset / single-branch char / first
   *                         run char (see below).
   *
   * Branch data follows the header and any value words. Its shape is selected
   * by (JUMP_TABLE, BRANCH_LENGTH) in the header:
   *
   *   Single branch  JUMP_TABLE = the only child's char, BRANCH_LENGTH = 0.
   *                  No branch words; the child node follows immediately.
   *   Jump table     JUMP_TABLE = first covered char (> 0), BRANCH_LENGTH =
   *                  table length. One word per covered char: 0 = no branch,
   *                  otherwise the child's offset from the END of the table,
   *                  +1 (so 0 stays the no-branch sentinel).
   *   Dictionary     JUMP_TABLE = 0, BRANCH_LENGTH = number of branches.
   *                  ceil(n/2) words of sorted keys packed two per word
   *                  (low byte first), then n pointer words storing the
   *                  child's offset from the END of the branch data.
   *   Compact run    VALUE_LENGTH = 0, FLAG13 set. BRANCH_LENGTH = run
   *                  length (3..63), JUMP_TABLE = first char; remaining run
   *                  chars packed two per word after the header. The target
   *                  node follows the packed words immediately.
   *
   * Pointers are end-relative (rather than relative to the pointer's own
   * position) because that makes the common "child encoded right after the
   * branch data" case a small constant, which compresses far better. Offsets
   * to already-encoded (shared) nodes wrap via uint16 modulo arithmetic; the
   * decoder masks navigation results with `& 0xff_ff` to match.
   */
  var BinTrieFlags;
  (function (BinTrieFlags) {
      BinTrieFlags[BinTrieFlags["VALUE_LENGTH"] = 49152] = "VALUE_LENGTH";
      BinTrieFlags[BinTrieFlags["FLAG13"] = 8192] = "FLAG13";
      BinTrieFlags[BinTrieFlags["BRANCH_LENGTH"] = 8064] = "BRANCH_LENGTH";
      BinTrieFlags[BinTrieFlags["JUMP_TABLE"] = 127] = "JUMP_TABLE";
      /** Bits 12..0: the inline value of a VALUE_LENGTH = 1 header word. */
      BinTrieFlags[BinTrieFlags["VALUE_MASK"] = 8191] = "VALUE_MASK";
  })(BinTrieFlags || (BinTrieFlags = {}));

  var CharCodes;
  (function (CharCodes) {
      CharCodes[CharCodes["AMP"] = 38] = "AMP";
      CharCodes[CharCodes["NUM"] = 35] = "NUM";
      CharCodes[CharCodes["SEMI"] = 59] = "SEMI";
      CharCodes[CharCodes["EQUALS"] = 61] = "EQUALS";
      CharCodes[CharCodes["ZERO"] = 48] = "ZERO";
      CharCodes[CharCodes["NINE"] = 57] = "NINE";
      CharCodes[CharCodes["LOWER_A"] = 97] = "LOWER_A";
      CharCodes[CharCodes["LOWER_X"] = 120] = "LOWER_X";
  })(CharCodes || (CharCodes = {}));
  /** Bit that needs to be set to convert an upper case ASCII character to lower case */
  const TO_LOWER_BIT = 0b10_0000;
  /*
   * `parseNumericEntity` packs its two results into one 32-bit integer:
   * `(consumed << CONSUMED_SHIFT) | codePoint`. The 21-bit code point field
   * fits any valid Unicode value (max 0x10FFFF, clamped before packing); the
   * consumed count excludes `&` and gets the remaining 11 bits. Extract it
   * with `>>>` so the topmost bit isn't treated as a sign.
   *
   * Plain consts rather than a `const enum`: with `isolatedModules`, enum
   * member reads compile to runtime property loads.
   */
  const CONSUMED_SHIFT = 21;
  const CODE_POINT_MASK = 0x1f_ff_ff;
  /**
   * Reserved consumed field for counts of at least 2047 characters after `&`.
   * The true count is in `longNumericConsumed`.
   */
  const CONSUMED_OVERFLOW = 0x7_ff;
  /**
   * Side channel for numeric entities of at least 2048 characters including
   * `&`. Set by `parseNumericEntity` when its consumed count reaches the
   * reserved value `CONSUMED_OVERFLOW`; callers read the true count from here.
   * A module-level slot avoids a tuple allocation on the hot path.
   */
  let longNumericConsumed = 0;
  /**
   * Extract the consumed count from a `parseNumericEntity` packed result,
   * recovering the true length from `longNumericConsumed` when the packed
   * field contains the sentinel. Read it before the next `parseNumericEntity`
   * call, which may overwrite the side channel. This helper owns that protocol.
   * @param packed Packed result of `parseNumericEntity`.
   */
  function unpackConsumed(packed) {
      const consumed = packed >>> CONSUMED_SHIFT;
      return consumed === CONSUMED_OVERFLOW ? longNumericConsumed : consumed;
  }
  /**
   * Unsigned subtraction trick: (code - lo) >>> 0 wraps negatives to large
   * values, so a single `<=` covers the entire [lo..hi] range check.
   * @param code Code point to check.
   */
  function isNumber(code) {
      return (code - CharCodes.ZERO) >>> 0 <= 9;
  }
  function isHexadecimalCharacter(code) {
      return ((code | TO_LOWER_BIT) - CharCodes.LOWER_A) >>> 0 <= 5; // F - a
  }
  function isAlpha(code) {
      return ((code | TO_LOWER_BIT) - CharCodes.LOWER_A) >>> 0 <= 25; // Z - a
  }
  /**
   * Checks if the given character is a valid end character for an entity in an attribute.
   *
   * Attribute values that aren't terminated properly aren't parsed, and shouldn't lead to a parser error.
   * See the example in https://html.spec.whatwg.org/multipage/parsing.html#named-character-reference-state
   * @param code Code point to check.
   */
  function isEntityInAttributeInvalidEnd(code) {
      return code === CharCodes.EQUALS || isAlpha(code) || isNumber(code);
  }
  var EntityDecoderState;
  (function (EntityDecoderState) {
      EntityDecoderState[EntityDecoderState["EntityStart"] = 0] = "EntityStart";
      EntityDecoderState[EntityDecoderState["NumericStart"] = 1] = "NumericStart";
      EntityDecoderState[EntityDecoderState["NumericDecimal"] = 2] = "NumericDecimal";
      EntityDecoderState[EntityDecoderState["NumericHex"] = 3] = "NumericHex";
      EntityDecoderState[EntityDecoderState["NamedEntity"] = 4] = "NamedEntity";
  })(EntityDecoderState || (EntityDecoderState = {}));
  /**
   * Decoding mode for named entities.
   */
  var DecodingMode;
  (function (DecodingMode) {
      /** Entities in text nodes that can end with any character. */
      DecodingMode[DecodingMode["Legacy"] = 0] = "Legacy";
      /** Only allow entities terminated with a semicolon. */
      DecodingMode[DecodingMode["Strict"] = 1] = "Strict";
      /** Entities in attributes have limitations on ending characters. */
      DecodingMode[DecodingMode["Attribute"] = 2] = "Attribute";
  })(DecodingMode || (DecodingMode = {}));
  /**
   * Token decoder with support of writing partial entities.
   */
  class EntityDecoder {
      decodeTree;
      emitCodePoint;
      errors;
      /** The current state of the decoder. */
      state = EntityDecoderState.EntityStart;
      /** Characters that were consumed while parsing an entity. */
      consumed = 1;
      /**
       * The result of the entity.
       *
       * For named entities: the trie index of the best legacy match so far
       * (0 = none). For numeric entities: the accumulated code point.
       */
      result = 0;
      /** The current index in the decode tree. */
      treeIndex = 0;
      /**
       * Characters consumed since the last recorded legacy match, plus one.
       * Invariant at the top of the `stateNamedEntity` loop: `excess` equals
       * the number of unrecorded consumed characters + 1.
       */
      // biome-ignore lint/correctness/noUnusedPrivateClassMembers: False positive (read via destructuring)
      excess = 1;
      /** The mode in which the decoder is operating. */
      decodeMode = DecodingMode.Strict;
      /** The number of characters that have been consumed in the current run. */
      // biome-ignore lint/correctness/noUnusedPrivateClassMembers: False positive
      runConsumed = 0;
      constructor(
      /** The predefined HTML or XML decode tree. */
      decodeTree, 
      /**
       * The function that is called when a codepoint is decoded.
       *
       * For named entities that decode to multiple code points, this will
       * be called multiple times, with the second codepoint, and the same
       * `consumed` value.
       * @param codepoint The decoded codepoint.
       * @param consumed The number of characters consumed by the decoder.
       */
      emitCodePoint, 
      /** An object that is used to produce errors. */
      errors) {
          this.decodeTree = decodeTree;
          this.emitCodePoint = emitCodePoint;
          this.errors = errors;
      }
      /**
       * Resets the instance to make it reusable.
       * @param decodeMode Entity decoding mode to use.
       */
      startEntity(decodeMode) {
          this.decodeMode = decodeMode;
          this.state = EntityDecoderState.EntityStart;
          this.result = 0;
          this.treeIndex = 0;
          this.excess = 1;
          this.consumed = 1;
          this.runConsumed = 0;
      }
      /**
       * Write an entity to the decoder. This can be called multiple times with partial entities.
       * If the entity is incomplete, the decoder will return -1.
       *
       * Mirrors the non-streaming `decodeWithTrie`, but with the ability to stop decoding if the
       * entity is incomplete, and resume when the next string is written.
       * @param input The string containing the entity (or a continuation of the entity).
       * @param offset The offset at which the entity begins. Should be 0 if this is not the first call.
       * @returns The number of characters that were consumed, or -1 if the entity is incomplete.
       */
      write(input, offset) {
          switch (this.state) {
              case EntityDecoderState.EntityStart: {
                  if (input.charCodeAt(offset) === CharCodes.NUM) {
                      this.state = EntityDecoderState.NumericStart;
                      this.consumed += 1;
                      return this.stateNumericStart(input, offset + 1);
                  }
                  this.state = EntityDecoderState.NamedEntity;
                  return this.stateNamedEntity(input, offset);
              }
              case EntityDecoderState.NumericStart: {
                  return this.stateNumericStart(input, offset);
              }
              case EntityDecoderState.NumericDecimal: {
                  return this.stateNumericDecimal(input, offset);
              }
              case EntityDecoderState.NumericHex: {
                  return this.stateNumericHex(input, offset);
              }
              default: {
                  // NamedEntity — the only remaining state.
                  return this.stateNamedEntity(input, offset);
              }
          }
      }
      /**
       * Switches between the numeric decimal and hexadecimal states.
       *
       * Equivalent to the `Numeric character reference state` in the HTML spec.
       * @param input The string containing the entity (or a continuation of the entity).
       * @param offset The current offset.
       * @returns The number of characters that were consumed, or -1 if the entity is incomplete.
       */
      // eslint-disable-next-line unicorn/consistent-class-member-order
      stateNumericStart(input, offset) {
          if (offset >= input.length) {
              return -1;
          }
          if ((input.charCodeAt(offset) | TO_LOWER_BIT) === CharCodes.LOWER_X) {
              this.state = EntityDecoderState.NumericHex;
              this.consumed += 1;
              return this.stateNumericHex(input, offset + 1);
          }
          this.state = EntityDecoderState.NumericDecimal;
          return this.stateNumericDecimal(input, offset);
      }
      /**
       * Parses a hexadecimal numeric entity.
       *
       * Equivalent to the `Hexademical character reference state` in the HTML
       * spec. Digit parsing matches the hex loop in `parseNumericEntity`.
       * The accumulated value is preserved for numeric validation callbacks.
       * @param input The string containing the entity (or a continuation of the entity).
       * @param offset The current offset.
       * @returns The number of characters that were consumed, or -1 if the entity is incomplete.
       */
      stateNumericHex(input, offset) {
          const inputLength = input.length;
          // Local accumulators; flushed before any exit (see stateNamedEntity).
          let { result } = this;
          let { consumed } = this;
          while (offset < inputLength) {
              const char = input.charCodeAt(offset);
              if (isNumber(char) || isHexadecimalCharacter(char)) {
                  // Convert hex digit to value (0-15); 'a'/'A' -> 10.
                  const digit = char <= CharCodes.NINE
                      ? char - CharCodes.ZERO
                      : (char | TO_LOWER_BIT) - CharCodes.LOWER_A + 10;
                  result = result * 16 + digit;
                  consumed += 1;
                  offset += 1;
              }
              else {
                  this.result = result;
                  this.consumed = consumed;
                  return this.emitNumericEntity(char, 3);
              }
          }
          this.result = result;
          this.consumed = consumed;
          return -1; // Incomplete entity
      }
      /**
       * Parses a decimal numeric entity.
       *
       * Equivalent to the `Decimal character reference state` in the HTML
       * spec. Digit parsing matches the decimal loop in `parseNumericEntity`.
       * The accumulated value is preserved for numeric validation callbacks.
       * @param input The string containing the entity (or a continuation of the entity).
       * @param offset The current offset.
       * @returns The number of characters that were consumed, or -1 if the entity is incomplete.
       */
      stateNumericDecimal(input, offset) {
          const inputLength = input.length;
          // Local accumulators; flushed before any exit (see stateNamedEntity).
          let { result } = this;
          let { consumed } = this;
          while (offset < inputLength) {
              const digit = input.charCodeAt(offset) - CharCodes.ZERO;
              if (digit >>> 0 > 9) {
                  this.result = result;
                  this.consumed = consumed;
                  return this.emitNumericEntity(digit + CharCodes.ZERO, 2);
              }
              result = result * 10 + digit;
              consumed += 1;
              offset += 1;
          }
          this.result = result;
          this.consumed = consumed;
          return -1; // Incomplete entity
      }
      /**
       * Validate and emit a numeric entity.
       *
       * Implements the logic from the `Hexademical character reference start
       * state` and `Numeric character reference end state` in the HTML spec.
       * @param lastCp The last code point of the entity. Used to see if the
       *               entity was terminated with a semicolon.
       * @param expectedLength The minimum number of characters that should be
       *                       consumed. Used to validate that at least one digit
       *                       was consumed.
       * @returns The number of characters that were consumed.
       */
      emitNumericEntity(lastCp, expectedLength) {
          // Ensure we consumed at least one digit.
          if (this.consumed <= expectedLength) {
              this.errors?.absenceOfDigitsInNumericCharacterReference(this.consumed);
              return 0;
          }
          // Figure out if this is a legit end of the entity
          if (lastCp === CharCodes.SEMI) {
              this.consumed += 1;
          }
          else if (this.decodeMode === DecodingMode.Strict) {
              return 0;
          }
          this.emitCodePoint((this.decodeTree === xmlDecodeTree
              ? replaceCodePointXML
              : replaceCodePoint)(this.result), this.consumed);
          if (this.errors) {
              if (lastCp !== CharCodes.SEMI) {
                  this.errors.missingSemicolonAfterCharacterReference();
              }
              this.errors.validateNumericCharacterReference(this.result);
          }
          return this.consumed;
      }
      /**
       * Flush locally-tracked walk state back to the fields, then emit the
       * recorded legacy match or reject (cold path — at most once per
       * entity). Called after failed navigation (leaf node, branch miss, or
       * compact-run mismatch). In attribute mode, reject if no legacy was
       * recorded at the current node, if we descended past it, or if the
       * pending input character is an invalid attribute terminator.
       * @param consumed Locally-tracked consumed count.
       * @param excess Locally-tracked excess count.
       * @param char Pending input character (may be the mismatching char).
       * @param valueLength Value length at the current trie node.
       */
      flushAndEmitLegacyOrReject(consumed, excess, char, valueLength) {
          this.consumed = consumed;
          this.excess = excess;
          return this.result === 0 ||
              (this.decodeMode === DecodingMode.Attribute &&
                  (valueLength === 0 ||
                      excess > 1 ||
                      isEntityInAttributeInvalidEnd(char)))
              ? 0
              : this.emitNotTerminatedNamedEntity();
      }
      /**
       * Parses a named entity.
       *
       * Equivalent to the `Named character reference state` in the HTML spec.
       * @param input The string containing the entity (or a continuation of the entity).
       * @param offset The current offset.
       * @returns The number of characters that were consumed, or -1 if the entity is incomplete.
       */
      stateNamedEntity(input, offset) {
          const { decodeTree } = this;
          const inputLength = input.length;
          const isStrict = this.decodeMode === DecodingMode.Strict;
          /*
           * Local copies of the resumable walk state avoid per-character
           * field writes. They are flushed back to the fields
           * on every exit (chunk end, and before any emit helper that reads
           * them). `this.result` is only written at the (rare) record points,
           * so it stays a direct field write.
           *
           * Legacy-match recording happens in two idempotent places: at the
           * loop top when sitting on a value node, and in the chunk-end
           * epilogue (so `end()` sees matches that land exactly on a chunk
           * boundary). Recording applies `consumed += excess - 1; excess = 1`,
           * which is a no-op when repeated — the loop-top invariant is
           * `excess` = unrecorded consumed characters + 1.
           */
          let { treeIndex } = this;
          let { excess } = this;
          let { consumed } = this;
          let current = decodeTree[treeIndex];
          while (offset < inputLength) {
              /*
               * Descend through value-less jump-table nodes (including the
               * single-branch encoding) inline, mirroring `decodeWithTrie`:
               * this avoids a `determineBranch` call per level for the
               * dominant node shape — including the root on the first write.
               */
              while ((current &
                  (BinTrieFlags.VALUE_LENGTH | BinTrieFlags.FLAG13)) ===
                  0 &&
                  (current & BinTrieFlags.JUMP_TABLE) !== 0) {
                  const char = input.charCodeAt(offset);
                  const jumpOffset = current & BinTrieFlags.JUMP_TABLE;
                  const branchCount = (current & BinTrieFlags.BRANCH_LENGTH) >> 7;
                  if (branchCount === 0) {
                      // Single branch encoded inline in the jump offset bits.
                      if (char !== jumpOffset) {
                          return this.flushAndEmitLegacyOrReject(consumed, excess, char, 0);
                      }
                      treeIndex += 1;
                  }
                  else {
                      const slot = char - jumpOffset;
                      if (slot >>> 0 >= branchCount) {
                          return this.flushAndEmitLegacyOrReject(consumed, excess, char, 0);
                      }
                      const stored = decodeTree[treeIndex + 1 + slot];
                      if (stored === 0) {
                          return this.flushAndEmitLegacyOrReject(consumed, excess, char, 0);
                      }
                      // End-relative: branch data ends at treeIndex+1+branchCount.
                      treeIndex = (treeIndex + branchCount + stored) & 0xff_ff;
                  }
                  current = decodeTree[treeIndex];
                  offset += 1;
                  excess += 1;
                  /*
                   * `charCodeAt` past the end returns NaN, which would alias
                   * to slot 0 after `>>> 0` — bail out explicitly.
                   */
                  // eslint-disable-next-line unicorn/no-break-in-nested-loop
                  if (offset >= inputLength)
                      break;
              }
              if (offset >= inputLength)
                  break;
              // Handle compact runs (resumable across chunks).
              if ((current &
                  (BinTrieFlags.VALUE_LENGTH | BinTrieFlags.FLAG13)) ===
                  BinTrieFlags.FLAG13) {
                  const runLength = (current & BinTrieFlags.BRANCH_LENGTH) >> 7; /* 3..63 */
                  let { runConsumed } = this;
                  // If we are starting a run, check the first char.
                  if (runConsumed === 0) {
                      const char = input.charCodeAt(offset);
                      if (char !== (current & BinTrieFlags.JUMP_TABLE)) {
                          return this.flushAndEmitLegacyOrReject(consumed, excess, char, 0);
                      }
                      offset += 1;
                      excess += 1;
                      runConsumed = 1;
                  }
                  // Check remaining characters in the run (packed two per uint16 word).
                  while (runConsumed < runLength) {
                      if (offset >= inputLength) {
                          this.treeIndex = treeIndex;
                          this.excess = excess;
                          this.consumed = consumed;
                          this.runConsumed = runConsumed;
                          return -1;
                      }
                      const charIndexInPacked = runConsumed - 1;
                      const packedWord = decodeTree[treeIndex + 1 + (charIndexInPacked >> 1)];
                      const expectedChar = (packedWord >> ((charIndexInPacked & 1) << 3)) & 0xff;
                      const char = input.charCodeAt(offset);
                      if (char !== expectedChar) {
                          this.runConsumed = 0;
                          return this.flushAndEmitLegacyOrReject(consumed, excess, char, 0);
                      }
                      offset += 1;
                      excess += 1;
                      runConsumed += 1;
                  }
                  this.runConsumed = 0;
                  treeIndex += 1 + (runLength >> 1);
                  current = decodeTree[treeIndex];
                  // Loop top handles the landed-on node (record/emit/branch).
                  continue;
              }
              // Header plus out-of-line value words; 0 means no value.
              const valueLength = current >>> 14;
              const char = input.charCodeAt(offset);
              if (valueLength !== 0) {
                  // Record a legacy match (FLAG13 clear = semicolon optional).
                  if (!isStrict && (current & BinTrieFlags.FLAG13) === 0) {
                      this.result = treeIndex;
                      consumed += excess - 1;
                      excess = 1;
                  }
                  /*
                   * Implicit semicolon handling: emit immediately. Covers both
                   * strict (FLAG13 set) and legacy entities — neither stores
                   * an explicit `;` branch in the trie.
                   */
                  if (char === CharCodes.SEMI) {
                      return this.emitNamedEntityData(treeIndex, valueLength, consumed + excess);
                  }
                  /*
                   * `valueLength === 1` packs the codepoint into the header
                   * word's low 13 bits, where branch metadata also lives. Skip
                   * the branch lookup on leaves so those value bits aren't
                   * reinterpreted as branch offsets.
                   */
                  if (valueLength === 1) {
                      return this.flushAndEmitLegacyOrReject(consumed, excess, char, valueLength);
                  }
              }
              // Value-bearing or dictionary node: dispatch through determineBranch.
              const next = determineBranch(decodeTree, current, treeIndex + (valueLength || 1), char);
              if (next < 0) {
                  return this.flushAndEmitLegacyOrReject(consumed, excess, char, valueLength);
              }
              treeIndex = next;
              current = decodeTree[treeIndex];
              offset += 1;
              excess += 1;
          }
          /*
           * Chunk exhausted. Record a legacy match we may be sitting on, so a
           * subsequent `end()` emits it, then persist the walk state.
           */
          if (!isStrict &&
              current >>> 14 !== 0 &&
              (current & BinTrieFlags.FLAG13) === 0) {
              this.result = treeIndex;
              consumed += excess - 1;
              excess = 1;
          }
          this.treeIndex = treeIndex;
          this.excess = excess;
          this.consumed = consumed;
          return -1;
      }
      /**
       * Emit a named entity that was not terminated with a semicolon.
       * @returns The number of characters consumed.
       */
      emitNotTerminatedNamedEntity() {
          const { result, decodeTree } = this;
          const valueLength = decodeTree[result] >>> 14;
          this.emitNamedEntityData(result, valueLength, this.consumed);
          this.errors?.missingSemicolonAfterCharacterReference();
          return this.consumed;
      }
      /**
       * Emit a named entity.
       * @param result The index of the entity in the decode tree.
       * @param valueLength Encoded value length (header plus any value words).
       * @param consumed The number of characters consumed.
       * @returns The number of characters consumed.
       */
      emitNamedEntityData(result, valueLength, consumed) {
          const { decodeTree } = this;
          this.emitCodePoint(valueLength === 1
              ? decodeTree[result] & BinTrieFlags.VALUE_MASK
              : decodeTree[result + 1], consumed);
          if (valueLength === 3) {
              // Emit the second UTF-16 code unit.
              this.emitCodePoint(decodeTree[result + 2], consumed);
          }
          return consumed;
      }
      /**
       * Signal to the parser that the end of the input was reached.
       *
       * Remaining data will be emitted and relevant errors will be produced.
       * @returns The number of characters consumed.
       */
      end() {
          switch (this.state) {
              case EntityDecoderState.NamedEntity: {
                  // Emit a named entity if we have one.
                  return this.result !== 0 &&
                      (this.decodeMode !== DecodingMode.Attribute ||
                          this.result === this.treeIndex)
                      ? this.emitNotTerminatedNamedEntity()
                      : 0;
              }
              // Otherwise, emit a numeric entity if we have one.
              case EntityDecoderState.NumericDecimal: {
                  return this.emitNumericEntity(0, 2);
              }
              case EntityDecoderState.NumericHex: {
                  return this.emitNumericEntity(0, 3);
              }
              case EntityDecoderState.NumericStart: {
                  this.errors?.absenceOfDigitsInNumericCharacterReference(this.consumed);
                  return 0;
              }
              default: {
                  // EntityStart or unknown — return 0.
                  return 0;
              }
          }
      }
  }
  /**
   * Determines the branch of the current node that is taken given the current
   * character. This function is used to traverse the trie.
   *
   * See `BinTrieFlags` for the branch-data layouts handled here.
   * @param decodeTree The trie.
   * @param current The current node's header word.
   * @param nodeIndex Index of the node's first branch-data word (the header
   *   plus any value words have been skipped by the caller).
   * @param char The current character.
   * @returns The index of the next node, or -1 if no branch is taken.
   */
  function determineBranch(decodeTree, current, nodeIndex, char) {
      const branchCount = (current & BinTrieFlags.BRANCH_LENGTH) >> 7;
      const jumpOffset = current & BinTrieFlags.JUMP_TABLE;
      // Case 1: Single branch or jump table (jumpOffset encodes the first/only char code).
      if (jumpOffset) {
          if (branchCount === 0) {
              // Single branch encoded inline in the jump offset bits.
              return char === jumpOffset ? nodeIndex : -1;
          }
          /*
           * Jump table: branchCount consecutive slots starting at jumpOffset.
           * Unsigned comparison handles both < 0 and >= branchCount in one check.
           */
          const slot = char - jumpOffset;
          if (slot >>> 0 >= branchCount)
              return -1;
          const stored = decodeTree[nodeIndex + slot];
          /*
           * 0 = empty slot (no branch); otherwise the child's offset from the
           * end of the branch array, +1 (end-relative pointers compress
           * better). `& 0xff_ff` mirrors the encoder's uint16 wrap for
           * backreferences to already-encoded nodes.
           */
          return stored === 0
              ? -1
              : (nodeIndex + branchCount + stored - 1) & 0xff_ff;
      }
      /*
       * Case 2: Packed dictionary. Linear scan — over 90% of dict nodes have
       * <= 4 branches in the HTML trie, where the constant-factor savings
       * dominate over binary search's asymptotic edge.
       */
      if (branchCount === 0)
          return -1;
      const packedKeySlots = (branchCount + 1) >> 1;
      const branchEnd = nodeIndex + packedKeySlots + branchCount;
      for (let index = 0; index < branchCount; index++) {
          const packed = decodeTree[nodeIndex + (index >> 1)];
          const key = (packed >> ((index & 1) << 3)) & 0xff;
          if (key === char) {
              const pointerIndex = nodeIndex + packedKeySlots + index;
              // Pointers are relative to the end of the branch data.
              return (branchEnd + decodeTree[pointerIndex]) & 0xff_ff;
          }
          // Keys are sorted; if we've passed `char`, no match is possible.
          if (key > char)
              return -1;
      }
      return -1;
  }
  /**
   * Read the decoded value from a trie node.
   * @param decodeTree The trie.
   * @param nodeIndex The index of the node.
   * @param valueLength The length of the value (1, 2, or 3).
   * @returns The decoded string.
   */
  function readTrieValue(decodeTree, nodeIndex, valueLength) {
      if (valueLength === 1) {
          return String.fromCharCode(decodeTree[nodeIndex] & BinTrieFlags.VALUE_MASK);
      }
      if (valueLength === 2) {
          return String.fromCharCode(decodeTree[nodeIndex + 1]);
      }
      return String.fromCharCode(decodeTree[nodeIndex + 1], decodeTree[nodeIndex + 2]);
  }
  /**
   * Parse a numeric entity (`&#DDD;` or `&#xHHH;`).
   *
   * Encodes the result as `(consumed << CONSUMED_SHIFT) | codepoint` (see
   * the packing comment at the top of the file; overlong entities spill
   * their length into `longNumericConsumed`). Returns 0 when no digits were
   * found.
   *
   * This is the sync counterpart of the streaming
   * `EntityDecoder#stateNumericDecimal` / `#stateNumericHex`. Digit parsing
   * matches those methods; only this packed result needs a value clamp.
   * @param input       The input string.
   * @param numberStart Index of the `#` character.
   * @param inputLength Cached `input.length`.
   */
  function parseNumericEntity(input, numberStart, inputLength) {
      let offset = numberStart + 1; // Skip "#"
      let cp = 0;
      let digitStart = offset;
      /*
       * Separate decimal and hexadecimal loops: each multiplies by a constant
       * and runs a single digit test, instead of a per-character base check.
       */
      if (offset < inputLength &&
          (input.charCodeAt(offset) | TO_LOWER_BIT) === CharCodes.LOWER_X) {
          offset += 1;
          digitStart = offset;
          while (offset < inputLength) {
              const char = input.charCodeAt(offset);
              if (isNumber(char)) {
                  cp = cp * 16 + (char - CharCodes.ZERO);
              }
              else if (isHexadecimalCharacter(char)) {
                  cp = cp * 16 + ((char | TO_LOWER_BIT) - CharCodes.LOWER_A + 10);
              }
              else {
                  break;
              }
              offset += 1;
          }
      }
      else {
          while (offset < inputLength) {
              const digit = input.charCodeAt(offset) - CharCodes.ZERO;
              if (digit >>> 0 > 9)
                  break;
              cp = cp * 10 + digit;
              offset += 1;
          }
      }
      if (offset === digitStart)
          return 0;
      // Include the semicolon in consumed when present.
      if (offset < inputLength && input.charCodeAt(offset) === CharCodes.SEMI) {
          offset += 1;
      }
      /*
       * Clamp out-of-range values to 0x110000 so they fit the 21-bit field
       * and decode to U+FFFD. Lengths at or above CONSUMED_OVERFLOW use the
       * side channel described with the packing constants.
       */
      if (cp > 0x10_ff_ff)
          cp = 0x11_00_00;
      let consumed = offset - numberStart;
      if (consumed >= CONSUMED_OVERFLOW) {
          // eslint-disable-next-line unicorn/no-top-level-assignment-in-function -- deliberate side channel, see `longNumericConsumed`
          longNumericConsumed = consumed;
          consumed = CONSUMED_OVERFLOW;
      }
      return (consumed << CONSUMED_SHIFT) | cp;
  }
  /**
   * Decode all entities in `input` using the HTML trie.
   *
   * Hard-wired to `htmlDecodeTree`: the inline root navigation below assumes
   * the HTML root's jump-table shape, so this must not be generalized to
   * other tries (the XML trie's dictionary root would silently match no
   * entities — `decodeXML` has its own hand-coded fast path instead).
   * @param input      The string to decode.
   * @param isStrict Only match semicolon-terminated entities.
   * @param isAttribute Whether to apply attribute-specific parsing rules (disallowing certain non-semicolon terminators).
   * @returns The decoded string.
   */
  function decodeWithTrie(input, isStrict, isAttribute) {
      const decodeTree = htmlDecodeTree;
      // Fast path: no entities at all — return input without any allocation.
      let offset = input.indexOf("&");
      if (offset < 0)
          return input;
      const inputLength = input.length;
      /*
       * `chunkStart` marks the start of the next pending slice. Rejected
       * entities don't advance it, so consecutive rejections are stitched
       * into a single `slice` once a real match (or end of input) is hit.
       */
      let chunkStart = 0;
      let result = "";
      /*
       * Root navigation fields, hoisted out of the per-entity loop. The HTML
       * root is a multi-branch jump-table covering [A-Za-z]; see the inline
       * first-iteration comment below.
       */
      const root = decodeTree[0];
      const rootJumpOffset = root & BinTrieFlags.JUMP_TABLE;
      const rootBranchCount = (root & BinTrieFlags.BRANCH_LENGTH) >> 7;
      do {
          const entityStart = offset + 1;
          // Quick check: entity names must start with [A-Za-z], numeric with #.
          const firstChar = input.charCodeAt(entityStart);
          let consumed;
          let value;
          if (firstChar === CharCodes.NUM) {
              const packed = parseNumericEntity(input, entityStart, inputLength);
              consumed = unpackConsumed(packed);
              // In strict mode, require semicolon termination.
              if (isStrict &&
                  consumed > 0 &&
                  input.charCodeAt(entityStart + consumed - 1) !== CharCodes.SEMI) {
                  consumed = 0;
              }
              value =
                  consumed === 0
                      ? ""
                      : codePointToString(packed & CODE_POINT_MASK);
          }
          else if (isAlpha(firstChar)) {
              consumed = 0;
              value = "";
              /*
               * The generator guarantees a jump-table root. Consume the first
               * character directly, then walk from its child.
               */
              const rootSlotIndex = firstChar - rootJumpOffset;
              let nodeIndex;
              if (rootSlotIndex >>> 0 < rootBranchCount) {
                  const stored = decodeTree[1 + rootSlotIndex];
                  nodeIndex =
                      stored === 0 ? -1 : (rootBranchCount + stored) & 0xff_ff;
              }
              else {
                  nodeIndex = -1;
              }
              /*
               * Best legacy (no-semicolon) match so far, as trie coordinates.
               * Deferring `readTrieValue` to the end avoids allocating a
               * string for matches that longer matches supersede.
               */
              let bestNodeIndex = 0;
              let bestValueLength = 0;
              let current = nodeIndex < 0 ? 0 : decodeTree[nodeIndex];
              let index = entityStart + 1;
              /*
               * Walk the trie from the root child. The `trie` label lets the
               * inner descent and compact-run loops abandon the entity (and
               * fall through to the legacy/reject handling) directly.
               */
              trie: while (index < inputLength) {
                  /*
                   * Inline value-less jump tables and single branches. A miss
                   * falls through to the recorded legacy match or rejection.
                   */
                  while (
                  // Value-less, non-run node with a nonzero jump offset.
                  (current &
                      (BinTrieFlags.VALUE_LENGTH | BinTrieFlags.FLAG13)) ===
                      0 &&
                      (current & BinTrieFlags.JUMP_TABLE) !== 0) {
                      const jumpOffset = current & BinTrieFlags.JUMP_TABLE;
                      const branchCount = (current & BinTrieFlags.BRANCH_LENGTH) >> 7;
                      if (branchCount === 0) {
                          // Single branch encoded inline in the jump offset bits.
                          if (input.charCodeAt(index) !== jumpOffset)
                              break trie;
                          nodeIndex += 1;
                      }
                      else {
                          const slot = input.charCodeAt(index) - jumpOffset;
                          if (slot >>> 0 >= branchCount)
                              break trie;
                          const stored = decodeTree[nodeIndex + 1 + slot];
                          if (stored === 0)
                              break trie;
                          // End-relative: branch data ends at nodeIndex+1+branchCount.
                          nodeIndex =
                              (nodeIndex + branchCount + stored) & 0xff_ff;
                      }
                      current = decodeTree[nodeIndex];
                      index += 1;
                      /*
                       * `charCodeAt` past the end returns NaN, which would
                       * alias to slot 0 after `>>> 0` — bail out explicitly.
                       */
                      if (index >= inputLength)
                          break trie;
                  }
                  // FLAG13 without a value marks a compact run.
                  if ((current &
                      (BinTrieFlags.VALUE_LENGTH | BinTrieFlags.FLAG13)) ===
                      BinTrieFlags.FLAG13) {
                      const runLength = (current & BinTrieFlags.BRANCH_LENGTH) >> 7;
                      // Check first char (stored in JUMP_TABLE bits).
                      if (input.charCodeAt(index) !==
                          (current & BinTrieFlags.JUMP_TABLE)) {
                          // eslint-disable-next-line unicorn/no-break-in-nested-loop
                          break;
                      }
                      index += 1;
                      // Check remaining characters (packed two per uint16 word).
                      const remaining = runLength - 1;
                      let wordIndex = nodeIndex + 1;
                      let charIndexInPacked = 0;
                      /*
                       * Process pairs: read one packed word, compare low byte then high byte.
                       * No explicit bounds check needed — charCodeAt returns NaN for OOB,
                       * which never equals an integer, so the mismatch break fires naturally.
                       */
                      for (; charIndexInPacked + 1 < remaining; charIndexInPacked += 2) {
                          const packed = decodeTree[wordIndex];
                          if (input.charCodeAt(index) !== (packed & 0xff))
                              break trie;
                          index += 1;
                          if (input.charCodeAt(index) !== ((packed >> 8) & 0xff))
                              break trie;
                          index += 1;
                          wordIndex += 1;
                      }
                      // Handle odd trailing char.
                      if (charIndexInPacked < remaining) {
                          if (input.charCodeAt(index) !==
                              (decodeTree[wordIndex] & 0xff))
                              // eslint-disable-next-line unicorn/no-break-in-nested-loop
                              break;
                          index += 1;
                      }
                      nodeIndex += 1 + (runLength >> 1);
                      current = decodeTree[nodeIndex];
                      // eslint-disable-next-line unicorn/no-break-in-nested-loop
                      continue;
                  }
                  // Header plus out-of-line value words; 0 means no value.
                  const valueLength = current >>> 14;
                  const char = input.charCodeAt(index);
                  /*
                   * Check current node for a value before navigating.
                   * This handles both: (a) values reached via compact runs on the
                   * previous iteration, and (b) values at regular branch targets.
                   */
                  if (valueLength !== 0) {
                      // If char is `;`, emit immediately.
                      if (char === CharCodes.SEMI) {
                          consumed = index - entityStart + 1;
                          // Inline leaves carry the value in the low 13 bits.
                          value =
                              valueLength === 1
                                  ? String.fromCharCode(current & BinTrieFlags.VALUE_MASK)
                                  : readTrieValue(decodeTree, nodeIndex, valueLength);
                          // eslint-disable-next-line unicorn/no-break-in-nested-loop
                          break;
                      }
                      // Record non-terminated (legacy) match (FLAG13 clear = semicolon optional).
                      if (!isStrict && (current & BinTrieFlags.FLAG13) === 0) {
                          consumed = index - entityStart;
                          bestNodeIndex = nodeIndex;
                          bestValueLength = valueLength;
                      }
                      /*
                       * A valueLength of 1 means the value is packed inline in the header
                       * word — these are always leaf nodes with no branches, so we can
                       * stop walking the trie.
                       */
                      // eslint-disable-next-line unicorn/no-break-in-nested-loop
                      if (valueLength === 1)
                          break;
                  }
                  // Navigate to the next node (valueLength || 1: skip past value words, minimum 1 for header).
                  const next = determineBranch(decodeTree, current, nodeIndex + (valueLength || 1), char);
                  // eslint-disable-next-line unicorn/no-break-in-nested-loop
                  if (next < 0)
                      break;
                  nodeIndex = next;
                  current = decodeTree[nodeIndex];
                  index += 1;
              }
              /*
               * Post-loop: if the semicolon path didn't set value,
               * check for a final legacy match. The last navigation may
               * have landed on a legacy node whose value hasn't been
               * recorded yet (loop exited before the top-of-loop check
               * could run).
               */
              if (value === "") {
                  const finalVL = current >>> 14;
                  if (finalVL !== 0 &&
                      !isStrict &&
                      (current & BinTrieFlags.FLAG13) === 0) {
                      consumed = index - entityStart;
                      bestNodeIndex = nodeIndex;
                      bestValueLength = finalVL;
                  }
                  if (consumed > 0) {
                      value = readTrieValue(decodeTree, bestNodeIndex, bestValueLength);
                  }
              }
          }
          else {
              consumed = 0;
              value = "";
          }
          /*
           * The attribute end-char rule (HTML spec §13.2.5.73) only applies to
           * unterminated *named* references.  Semicolon-terminated entities and
           * numeric entities are always accepted, matching EntityDecoder behavior.
           *
           * When `attribute` is false (the common case), short-circuit skips all
           * the unterminated-named checks entirely.
           */
          if (consumed === 0 ||
              (isAttribute &&
                  firstChar !== CharCodes.NUM &&
                  input.charCodeAt(entityStart + consumed - 1) !==
                      CharCodes.SEMI &&
                  entityStart + consumed < inputLength &&
                  isEntityInAttributeInvalidEnd(input.charCodeAt(entityStart + consumed)))) {
              // Rejected: leave `&` in the pending chunk, scan past it.
              offset = entityStart;
          }
          else {
              if (chunkStart < offset) {
                  result += input.slice(chunkStart, offset);
              }
              result += value;
              offset = chunkStart = entityStart + consumed;
          }
          /*
           * Adjacent entities (`&x;&y;`) are common in entity-dense input;
           * checking the single character at `offset` first skips the
           * `indexOf` call (and its per-call overhead) for that case.
           */
          if (input.charCodeAt(offset) !== CharCodes.AMP) {
              offset = input.indexOf("&", offset);
          }
      } while (offset >= 0);
      return result + input.slice(chunkStart);
  }
  /**
   * Decodes an HTML string.
   * @param htmlString The string to decode.
   * @param mode The decoding mode.
   * @returns The decoded string.
   */
  function decodeHTML(htmlString, mode = DecodingMode.Legacy) {
      return decodeWithTrie(htmlString, mode === DecodingMode.Strict, mode === DecodingMode.Attribute);
  }
  /**
   * Decodes an HTML string in an attribute.
   * @param htmlAttribute The string to decode.
   * @returns The decoded string.
   */
  function decodeHTMLAttribute(htmlAttribute) {
      return decodeWithTrie(htmlAttribute, false, true);
  }
  /**
   * Decodes an HTML string, requiring all entities to be terminated by a semicolon.
   * @param htmlString The string to decode.
   * @returns The decoded string.
   */
  function decodeHTMLStrict(htmlString) {
      return decodeWithTrie(htmlString, true, false);
  }
  /**
   * Decodes an XML string, requiring all entities to be terminated by a semicolon.
   *
   * Uses a hand-coded fast path for the 5 XML named entities (amp, lt, gt,
   * quot, apos) plus numeric entities, bypassing the trie entirely.
   * @param xmlString The string to decode.
   * @returns The decoded string.
   */
  function decodeXML(xmlString) {
      let offset = xmlString.indexOf("&");
      if (offset < 0)
          return xmlString;
      let lastIndex = 0;
      let result = "";
      do {
          const start = offset + 1;
          let consumed = 0;
          let value = "";
          const c1 = xmlString.charCodeAt(start);
          if (c1 === CharCodes.NUM) {
              const packed = parseNumericEntity(xmlString, start, xmlString.length);
              consumed = unpackConsumed(packed);
              // XML is always strict — require semicolon.
              if (consumed === 0 ||
                  xmlString.charCodeAt(start + consumed - 1) !== CharCodes.SEMI) {
                  consumed = 0;
              }
              else {
                  const codePoint = packed & CODE_POINT_MASK;
                  // Nonzero BMP values below the surrogate range need no replacement.
                  value =
                      (codePoint - 1) >>> 0 < 0xd7_ff
                          ? String.fromCharCode(codePoint)
                          : String.fromCodePoint(replaceCodePointXML(codePoint));
              }
          }
          else {
              /* eslint-disable unicorn/no-break-in-nested-loop -- Keep XML name dispatch inline with the decode loop. */
              switch (c1) {
                  // &lt; / &gt;
                  case 0x6c:
                  case 0x67: {
                      if (xmlString.charCodeAt(start + 1) === 0x74 &&
                          xmlString.charCodeAt(start + 2) === CharCodes.SEMI) {
                          consumed = 3;
                          value = c1 === 0x6c ? "<" : ">";
                      }
                      break;
                  }
                  // &amp; / &apos;
                  case 0x61: {
                      const c2 = xmlString.charCodeAt(start + 1);
                      if (c2 === 0x6d &&
                          xmlString.charCodeAt(start + 2) === 0x70 &&
                          xmlString.charCodeAt(start + 3) === CharCodes.SEMI) {
                          consumed = 4;
                          value = "&";
                      }
                      else if (c2 === 0x70 &&
                          xmlString.charCodeAt(start + 2) === 0x6f &&
                          xmlString.charCodeAt(start + 3) === 0x73 &&
                          xmlString.charCodeAt(start + 4) === CharCodes.SEMI) {
                          consumed = 5;
                          value = "'";
                      }
                      break;
                  }
                  // &quot;
                  case 0x71: {
                      if (xmlString.charCodeAt(start + 1) === 0x75 &&
                          xmlString.charCodeAt(start + 2) === 0x6f &&
                          xmlString.charCodeAt(start + 3) === 0x74 &&
                          xmlString.charCodeAt(start + 4) === CharCodes.SEMI) {
                          consumed = 5;
                          value = '"';
                      }
                      break;
                  }
              }
              /* eslint-enable unicorn/no-break-in-nested-loop */
          }
          if (consumed > 0) {
              if (lastIndex < offset)
                  result += xmlString.slice(lastIndex, offset);
              result += value;
              offset = lastIndex = start + consumed;
          }
          else {
              offset = start;
          }
          /*
           * Adjacent entities (`&x;&y;`) are common in entity-dense input;
           * checking the single character at `lastIndex` first skips the
           * `indexOf` call (and its per-call overhead) for that case.
           */
          offset =
              xmlString.charCodeAt(offset) === CharCodes.AMP
                  ? offset
                  : xmlString.indexOf("&", offset);
      } while (offset >= 0);
      return result + xmlString.slice(lastIndex);
  }

  /**
   * Get the named reference for an XML special character or U+00A0.
   * @param char Code unit matched by one of the escape regexes.
   */
  function getEscape(char) {
      return char === 34
          ? "&quot;"
          : char === 38
              ? "&amp;"
              : char === 39
                  ? "&apos;"
                  : char === 60
                      ? "&lt;"
                      : char === 62
                          ? "&gt;"
                          : "&nbsp;";
  }
  /**
   * Read a code point at a given index.
   * @param input String to read the code point from.
   * @param index Current read position in the input string.
   * @returns The code point at `index`, or `undefined` if `index` is out of range.
   * @deprecated Use `String.prototype.codePointAt` directly instead; this export
   *   will be removed in the next major.
   */
  const getCodePoint = (input, index) => input.codePointAt(index);
  /**
   * Bitset for ASCII characters that need to be escaped in XML.
   */
  const XML_BITSET_VALUE = 0x50_00_00_c4; // 32..63 -> 34 ("),38 (&),39 ('),60 (<),62 (>)
  /**
   * Matches exactly the characters `encodeXML` escapes: the five XML special
   * characters plus every non-ASCII code unit (lone surrogates included — no
   * `u` flag). Kept in sync with `XML_BITSET_VALUE`.
   *
   * Shared with `encodeNonAsciiHTML` in `encode.ts`. Because the regex is
   * stateful (`g` flag), every call site must set `lastIndex` before use.
   */
  // eslint-disable-next-line unicorn/prefer-unicode-code-point-escapes -- the `\u{...}` form requires the `u` flag, which we deliberately omit so lone surrogates match by code unit
  const xmlEncodeRegex = /["&'<>\u0080-\uFFFF]/g;
  /**
   * Whether `code` (a UTF-16 code unit) is escaped by {@link encodeXML}: a
   * non-ASCII unit, or one of the five XML specials flagged in
   * `XML_BITSET_VALUE` (which is only meaningful for code units 32-63).
   * @param code Code unit to test.
   */
  function isXmlEscapable(code) {
      return (code >= 0x80 ||
          (code >= 32 && code < 64 && ((XML_BITSET_VALUE >>> code) & 1) === 1));
  }
  /**
   * Encodes all non-ASCII characters, as well as characters not valid in XML
   * documents using XML entities.
   *
   * If a character has no equivalent entity, a numeric hexadecimal reference
   * (eg. `&#xfc;`) will be used.
   * @param input Input string to encode.
   */
  function encodeXML(input) {
      const { length } = input;
      let out;
      let last = 0;
      let index = 0;
      while (index < length) {
          const char = input.charCodeAt(index);
          /*
           * Find the next character to escape: scan a short window inline
           * (escapable characters cluster in markup-heavy input), then fall
           * back to the regex, which skips clean spans in native code.
           */
          if (!isXmlEscapable(char)) {
              const bound = Math.min(index + 32, length);
              let next = index + 1;
              while (next < bound && !isXmlEscapable(input.charCodeAt(next))) {
                  next++;
              }
              if (next < bound) {
                  index = next;
                  continue;
              }
              if (next >= length)
                  break;
              xmlEncodeRegex.lastIndex = next;
              if (!xmlEncodeRegex.test(input))
                  break;
              index = xmlEncodeRegex.lastIndex - 1;
              continue;
          }
          if (out === undefined)
              out = input.substring(0, index);
          else if (last !== index)
              out += input.substring(last, index);
          if (char < 64) {
              // Known replacement
              out += getEscape(char);
              last = index += 1;
              continue;
          }
          // Non-ASCII: encode as numeric entity (handle surrogate pair)
          const cp = input.codePointAt(index);
          out += `&#x${cp.toString(16)};`;
          if (cp !== char)
              index++; // Skip trailing surrogate
          last = index += 1;
      }
      if (out === undefined)
          return input;
      if (last < length)
          out += input.substr(last);
      return out;
  }
  /**
   * Encodes all non-ASCII characters, as well as characters not valid in XML
   * documents using numeric hexadecimal reference (eg. `&#xfc;`).
   *
   * Have a look at `escapeUTF8` if you want a more concise output at the expense
   * of reduced transportability.
   * @param data String to escape.
   */
  const escape$1 = encodeXML;
  /**
   * Escape `data` using `re`, mapping each matched character to its entity.
   * Every match is one UTF-16 code unit, so its index is `lastIndex - 1`.
   * @param re Global regex matching exactly the characters to escape
   *   (`"`, `&`, `'`, `<`, `>`, `\u00A0` at most).
   * @param data String to escape.
   */
  function escapeWithRegex(re, data) {
      re.lastIndex = 0;
      if (!re.test(data))
          return data;
      let out = "";
      let last = 0;
      do {
          const index = re.lastIndex - 1;
          if (last !== index)
              out += data.substring(last, index);
          const char = data.charCodeAt(index);
          out += getEscape(char);
          last = index + 1;
      } while (re.test(data));
      return out + data.substring(last);
  }
  const xmlEscapeRegex = /["&'<>]/g;
  /**
   * Encodes all characters not valid in XML documents using XML entities.
   *
   * Note that the output will be character-set dependent.
   * @param data String to escape.
   */
  function escapeUTF8(data) {
      return escapeWithRegex(xmlEscapeRegex, data);
  }
  const attributeEscapeRegex = /["&\u{A0}]/gu;
  /**
   * Encodes all characters that have to be escaped in HTML attributes,
   * following {@link https://html.spec.whatwg.org/multipage/parsing.html#escapingString}.
   * @param data String to escape.
   */
  function escapeAttribute(data) {
      return escapeWithRegex(attributeEscapeRegex, data);
  }
  const textEscapeRegex = /[&<>\u{A0}]/gu;
  /**
   * Encodes all characters that have to be escaped in HTML text,
   * following {@link https://html.spec.whatwg.org/multipage/parsing.html#escapingString}.
   * @param data String to escape.
   */
  function escapeText(data) {
      return escapeWithRegex(textEscapeRegex, data);
  }

  // Generated using scripts/write-encode-map.ts
  var htmlTrieData = "9Tab;NewLine;22excl;quot;num;dollar;percnt;amp;apos;lpar;rpar;ast;plus;comma;1period;sol;10colon;semi;lt;{8402nvlt;}equals;{8421bne;}gt;{8402nvgt;}quest;commat;26lbrack;bsol;rbrack;Hat;lowbar;DiacriticalGrave;5{106fjlig;}20lbrace;verbar;rbrace;34nbsp;iexcl;cent;pound;curren;yen;brvbar;sect;die;copy;ordf;laquo;not;shy;circledR;macr;deg;PlusMinus;sup2;sup3;acute;micro;para;centerdot;cedil;sup1;ordm;raquo;frac14;frac12;frac34;iquest;Agrave;Aacute;Acirc;Atilde;Auml;angst;AElig;Ccedil;Egrave;Eacute;Ecirc;Euml;Igrave;Iacute;Icirc;Iuml;ETH;Ntilde;Ograve;Oacute;Ocirc;Otilde;Ouml;times;Oslash;Ugrave;Uacute;Ucirc;Uuml;Yacute;THORN;szlig;agrave;aacute;acirc;atilde;auml;aring;aelig;ccedil;egrave;eacute;ecirc;euml;igrave;iacute;icirc;iuml;eth;ntilde;ograve;oacute;ocirc;otilde;ouml;div;oslash;ugrave;uacute;ucirc;uuml;yacute;thorn;yuml;Amacr;amacr;Abreve;abreve;Aogon;aogon;Cacute;cacute;Ccirc;ccirc;Cdot;cdot;Ccaron;ccaron;Dcaron;dcaron;Dstrok;dstrok;Emacr;emacr;2Edot;edot;Eogon;eogon;Ecaron;ecaron;Gcirc;gcirc;Gbreve;gbreve;Gdot;gdot;Gcedil;1Hcirc;hcirc;Hstrok;hstrok;Itilde;itilde;Imacr;imacr;2Iogon;iogon;Idot;imath;IJlig;ijlig;Jcirc;jcirc;Kcedil;kcedil;kgreen;Lacute;lacute;Lcedil;lcedil;Lcaron;lcaron;Lmidot;lmidot;Lstrok;lstrok;Nacute;nacute;Ncedil;ncedil;Ncaron;ncaron;napos;ENG;eng;Omacr;omacr;2Odblac;odblac;OElig;oelig;Racute;racute;Rcedil;rcedil;Rcaron;rcaron;Sacute;sacute;Scirc;scirc;Scedil;scedil;Scaron;scaron;Tcedil;tcedil;Tcaron;tcaron;Tstrok;tstrok;Utilde;utilde;Umacr;umacr;Ubreve;ubreve;Uring;uring;Udblac;udblac;Uogon;uogon;Wcirc;wcirc;Ycirc;ycirc;Yuml;Zacute;zacute;Zdot;zdot;Zcaron;zcaron;19fnof;34imped;63gacute;65jmath;142circ;caron;16breve;DiacriticalDot;ring;ogon;DiacriticalTilde;dblac;51DownBreve;127Alpha;Beta;Gamma;Delta;Epsilon;Zeta;Eta;Theta;Iota;Kappa;Lambda;Mu;Nu;Xi;Omicron;Pi;Rho;1Sigma;Tau;Upsilon;Phi;Chi;Psi;ohm;7alpha;beta;gamma;delta;epsi;zeta;eta;theta;iota;kappa;lambda;mu;nu;xi;omicron;pi;rho;sigmaf;sigma;tau;upsi;phi;chi;psi;omega;7thetasym;Upsi;2phiv;piv;5Gammad;digamma;18kappav;rhov;3epsiv;backepsilon;10IOcy;DJcy;GJcy;Jukcy;DScy;Iukcy;YIcy;Jsercy;LJcy;NJcy;TSHcy;KJcy;1Ubrcy;DZcy;Acy;Bcy;Vcy;Gcy;Dcy;IEcy;ZHcy;Zcy;Icy;Jcy;Kcy;Lcy;Mcy;Ncy;Ocy;Pcy;Rcy;Scy;Tcy;Ucy;Fcy;KHcy;TScy;CHcy;SHcy;SHCHcy;HARDcy;Ycy;SOFTcy;Ecy;YUcy;YAcy;acy;bcy;vcy;gcy;dcy;iecy;zhcy;zcy;icy;jcy;kcy;lcy;mcy;ncy;ocy;pcy;rcy;scy;tcy;ucy;fcy;khcy;tscy;chcy;shcy;shchcy;hardcy;ycy;softcy;ecy;yucy;yacy;1iocy;djcy;gjcy;jukcy;dscy;iukcy;yicy;jsercy;ljcy;njcy;tshcy;kjcy;1ubrcy;dzcy;7074ensp;emsp;emsp13;emsp14;1numsp;puncsp;ThinSpace;hairsp;NegativeMediumSpace;zwnj;zwj;lrm;rlm;dash;2ndash;mdash;horbar;Verbar;1lsquo;CloseCurlyQuote;lsquor;1ldquo;CloseCurlyDoubleQuote;bdquo;1dagger;Dagger;bull;2nldr;hellip;9permil;pertenk;prime;Prime;tprime;backprime;3lsaquo;rsaquo;3oline;2caret;1hybull;frasl;10bsemi;7qprime;7MediumSpace;{8202ThickSpace;}NoBreak;af;InvisibleTimes;ic;72euro;46tdot;DotDot;37complexes;2incare;4gscr;hamilt;Hfr;Hopf;planckh;hbar;imagline;Ifr;lagran;ell;1naturals;numero;copysr;weierp;Popf;Qopf;realine;real;reals;rx;3trade;1integers;2mho;zeetrf;iiota;2bernou;Cayleys;1escr;Escr;Fouriertrf;1Mellintrf;order;alefsym;beth;gimel;daleth;12CapitalDifferentialD;dd;ee;ii;10frac13;frac23;frac15;frac25;frac35;frac45;frac16;frac56;frac18;frac38;frac58;frac78;49larr;ShortUpArrow;rarr;darr;harr;updownarrow;nwarr;nearr;LowerRightArrow;LowerLeftArrow;nlarr;nrarr;1rarrw;{824nrarrw;}Larr;Uarr;Rarr;Darr;larrtl;rarrtl;LeftTeeArrow;mapstoup;map;DownTeeArrow;1hookleftarrow;hookrightarrow;larrlp;looparrowright;harrw;nharr;1lsh;rsh;ldsh;rdsh;1crarr;cularr;curarr;2circlearrowleft;circlearrowright;leftharpoonup;DownLeftVector;RightUpVector;LeftUpVector;rharu;DownRightVector;dharr;dharl;RightArrowLeftArrow;udarr;LeftArrowRightArrow;leftleftarrows;upuparrows;rightrightarrows;ddarr;leftrightharpoons;Equilibrium;nlArr;nhArr;nrArr;DoubleLeftArrow;DoubleUpArrow;DoubleRightArrow;dArr;DoubleLeftRightArrow;DoubleUpDownArrow;nwArr;neArr;seArr;swArr;lAarr;rAarr;1zigrarr;6larrb;rarrb;15DownArrowUpArrow;7loarr;roarr;hoarr;forall;comp;part;{824npart;}exist;nexist;empty;1Del;Element;NotElement;1ni;notni;2prod;coprod;sum;minus;MinusPlus;dotplus;1Backslash;lowast;compfn;1radic;2prop;infin;angrt;ang;{8402nang;}angmsd;angsph;mid;nmid;DoubleVerticalBar;NotDoubleVerticalBar;and;or;cap;{65024caps;}cup;{65024cups;}int;Int;iiint;conint;Conint;Cconint;cwint;ClockwiseContourIntegral;awconint;there4;becaus;ratio;Colon;dotminus;1mDDot;homtht;sim;{8402nvsim;}backsim;{817race;}ac;{819acE;}acd;VerticalTilde;NotTilde;eqsim;{824nesim;}sime;NotTildeEqual;cong;simne;ncong;ap;nap;ape;apid;{824napid;}backcong;asympeq;{8402nvap;}bump;{824nbump;}bumpe;{824nbumpe;}doteq;{824nedot;}doteqdot;efDot;erDot;Assign;ecolon;ecir;circeq;1wedgeq;veeeq;1triangleq;2equest;ne;Congruent;{8421bnequiv;}nequiv;1le;{8402nvle;}ge;{8402nvge;}lE;{824nlE;}gE;{824ngE;}lnE;{65024lvertneqq;}gnE;{65024gvertneqq;}ll;{824nLtv;7577nLt;}gg;{824nGtv;7577nGt;}between;NotCupCap;nless;ngt;nle;nge;lesssim;GreaterTilde;nlsim;ngsim;LessGreater;gl;NotLessGreater;NotGreaterLess;pr;sc;prcue;sccue;PrecedesTilde;scsim;{824NotSucceedsTilde;}NotPrecedes;NotSucceeds;sub;{8402NotSubset;}sup;{8402NotSuperset;}nsub;nsup;sube;supe;NotSubsetEqual;NotSupersetEqual;subne;{65024varsubsetneq;}supne;{65024varsupsetneq;}1cupdot;UnionPlus;sqsub;{824NotSquareSubset;}sqsup;{824NotSquareSuperset;}sqsube;sqsupe;sqcap;{65024sqcaps;}sqcup;{65024sqcups;}CirclePlus;CircleMinus;CircleTimes;osol;CircleDot;circledcirc;circledast;1circleddash;boxplus;boxminus;boxtimes;dotsquare;RightTee;dashv;DownTee;bot;1models;DoubleRightTee;Vdash;Vvdash;VDash;nvdash;nvDash;nVdash;nVDash;prurel;1LeftTriangle;RightTriangle;LeftTriangleEqual;{8402nvltrie;}RightTriangleEqual;{8402nvrtrie;}origof;imof;multimap;hercon;intcal;veebar;1barvee;angrtvb;lrtri;bigwedge;bigvee;bigcap;bigcup;diam;sdot;sstarf;divideontimes;bowtie;ltimes;rtimes;leftthreetimes;rightthreetimes;backsimeq;curlyvee;curlywedge;Sub;Sup;Cap;Cup;fork;epar;lessdot;gtdot;Ll;{824nLl;}Gg;{824nGg;}leg;{65024lesg;}gel;{65024gesl;}2cuepr;cuesc;NotPrecedesSlantEqual;NotSucceedsSlantEqual;NotSquareSubsetEqual;NotSquareSupersetEqual;2lnsim;gnsim;precnsim;scnsim;nltri;NotRightTriangle;nltrie;NotRightTriangleEqual;vellip;ctdot;utdot;dtdot;disin;isinsv;isins;isindot;{824notindot;}notinvc;notinvb;1isinE;{824notinE;}nisd;xnis;nis;notnivc;notnivb;6barwed;Barwed;1lceil;rceil;LeftFloor;rfloor;drcrop;dlcrop;urcrop;ulcrop;bnot;1profline;profsurf;1telrec;target;5ulcorn;urcorn;dlcorn;drcorn;2frown;smile;9cylcty;profalar;7topbot;6ovbar;1solbar;60angzarr;51lmoustache;rmoustache;2OverBracket;bbrk;bbrktbrk;37OverParenthesis;UnderParenthesis;OverBrace;UnderBrace;2trpezium;4elinters;59blank;164circledS;55boxh;1boxv;9boxdr;3boxdl;3boxur;3boxul;3boxvr;7boxvl;7boxhd;7boxhu;7boxvh;19boxH;boxV;boxdR;boxDr;boxDR;boxdL;boxDl;boxDL;boxuR;boxUr;boxUR;boxuL;boxUl;boxUL;boxvR;boxVr;boxVR;boxvL;boxVl;boxVL;boxHd;boxhD;boxHD;boxHu;boxhU;boxHU;boxvH;boxVh;boxVH;19uhblk;3lhblk;3block;8blk14;blk12;blk34;13square;8blacksquare;EmptyVerySmallSquare;1rect;marker;2fltns;1bigtriangleup;blacktriangle;triangle;2blacktriangleright;rtri;3bigtriangledown;blacktriangledown;dtri;2blacktriangleleft;ltri;6loz;cir;32tridot;2bigcirc;8ultri;urtri;lltri;EmptySmallSquare;FilledSmallSquare;8bigstar;star;7phone;49female;1male;29spades;2clubs;1hearts;diamondsuit;3sung;2flat;natural;sharp;163check;3cross;8malt;21sext;33VerticalSeparator;25lbbrk;rbbrk;84bsolhsub;suphsol;28LeftDoubleBracket;RightDoubleBracket;lang;rang;Lang;Rang;loang;roang;7longleftarrow;longrightarrow;longleftrightarrow;DoubleLongLeftArrow;DoubleLongRightArrow;DoubleLongLeftRightArrow;1longmapsto;2dzigrarr;258nvlArr;nvrArr;nvHarr;Map;6lbarr;bkarow;lBarr;dbkarow;drbkarow;DDotrahd;UpArrowBar;DownArrowBar;2Rarrtl;2latail;ratail;lAtail;rAtail;larrfs;rarrfs;larrbfs;rarrbfs;2nwarhk;nearhk;hksearow;hkswarow;nwnear;nesear;seswar;swnwar;8rarrc;{824nrarrc;}1cudarrr;ldca;rdca;cudarrl;larrpl;2curarrm;cularrp;7rarrpl;2harrcir;Uarrocir;lurdshar;ldrushar;2LeftRightVector;RightUpDownVector;DownLeftRightVector;LeftUpDownVector;LeftVectorBar;RightVectorBar;RightUpVectorBar;RightDownVectorBar;DownLeftVectorBar;DownRightVectorBar;LeftUpVectorBar;LeftDownVectorBar;LeftTeeVector;RightTeeVector;RightUpTeeVector;RightDownTeeVector;DownLeftTeeVector;DownRightTeeVector;LeftUpTeeVector;LeftDownTeeVector;lHar;uHar;rHar;dHar;luruhar;ldrdhar;ruluhar;rdldhar;lharul;llhard;rharul;lrhard;udhar;duhar;RoundImplies;erarr;simrarr;larrsim;rarrsim;rarrap;ltlarr;1gtrarr;subrarr;1suplarr;lfisht;rfisht;ufisht;dfisht;5lopar;ropar;4lbrke;rbrke;lbrkslu;rbrksld;lbrksld;rbrkslu;langd;rangd;lparlt;rpargt;gtlPar;ltrPar;3vzigzag;1vangrt;angrtvbd;6ange;range;dwangle;uwangle;angmsdaa;angmsdab;angmsdac;angmsdad;angmsdae;angmsdaf;angmsdag;angmsdah;bemptyv;demptyv;cemptyv;raemptyv;laemptyv;ohbar;omid;opar;1operp;1olcross;odsold;1olcir;ofcir;olt;ogt;cirscir;cirE;solb;bsolb;3boxbox;3trisb;rtriltri;LeftTriangleBar;{824NotLeftTriangleBar;}RightTriangleBar;{824NotRightTriangleBar;}11iinfin;infintie;nvinfin;4eparsl;smeparsl;eqvparsl;5blacklozenge;8RuleDelayed;1dsol;9bigodot;bigoplus;bigotimes;1biguplus;1bigsqcup;5iiiint;fpartint;2cirfnint;awint;rppolint;scpolint;npolint;pointint;quatint;intlarhk;10pluscir;plusacir;simplus;plusdu;plussim;plustwo;1mcomma;minusdu;2loplus;roplus;Cross;timesd;timesbar;1smashp;lotimes;rotimes;otimesas;Otimes;odiv;triplus;triminus;tritime;intprod;2amalg;capdot;1ncup;ncap;capand;cupor;cupcap;capcup;cupbrcap;capbrcup;cupcup;capcap;ccups;ccaps;2ccupssm;2And;Or;andand;oror;orslope;andslope;1andv;orv;andd;ord;1wedbar;6sdote;3simdot;2congdot;{824ncongdot;}easter;apacir;apE;{824napE;}eplus;pluse;Esim;Colone;Equal;1ddotseq;equivDD;ltcir;gtcir;ltquest;gtquest;leqslant;{824nleqslant;}geqslant;{824ngeqslant;}lesdot;gesdot;lesdoto;gesdoto;lesdotor;gesdotol;lap;gap;lne;gne;lnap;gnap;lEg;gEl;lsime;gsime;lsimg;gsiml;lgE;glE;lesges;gesles;els;egs;elsdot;egsdot;el;eg;2siml;simg;simlE;simgE;LessLess;{824NotNestedLessLess;}GreaterGreater;{824NotNestedGreaterGreater;}1glj;gla;ltcc;gtcc;lescc;gescc;smt;lat;smte;{65024smtes;}late;{65024lates;}bumpE;PrecedesEqual;{824NotPrecedesEqual;}sce;{824NotSucceedsEqual;}2prE;scE;precneqq;scnE;prap;scap;precnapprox;scnap;Pr;Sc;subdot;supdot;subplus;supplus;submult;supmult;subedot;supedot;subE;{824nsubE;}supE;{824nsupE;}subsim;supsim;2subnE;{65024varsubsetneqq;}supnE;{65024varsupsetneqq;}2csub;csup;csube;csupe;subsup;supsub;subsub;supsup;suphsub;supdsub;forkv;topfork;mlcp;8Dashv;1Vdashl;Barv;vBar;vBarv;1Vbar;Not;bNot;rnmid;cirmid;midcir;topcir;nhpar;parsim;9parsl;{8421nparsl;}53250fflig;filig;fllig;ffilig;ffllig;55703Ascr;1Cscr;Dscr;2Gscr;2Jscr;Kscr;2Nscr;Oscr;Pscr;Qscr;1Sscr;Tscr;Uscr;Vscr;Wscr;Xscr;Yscr;Zscr;ascr;bscr;cscr;dscr;1fscr;1hscr;iscr;jscr;kscr;lscr;mscr;nscr;1pscr;qscr;rscr;sscr;tscr;uscr;vscr;wscr;xscr;yscr;zscr;52Afr;Bfr;1Dfr;Efr;Ffr;Gfr;2Jfr;Kfr;Lfr;Mfr;Nfr;Ofr;Pfr;Qfr;1Sfr;Tfr;Ufr;Vfr;Wfr;Xfr;Yfr;1afr;bfr;cfr;dfr;efr;ffr;gfr;hfr;ifr;jfr;kfr;lfr;mfr;nfr;ofr;pfr;qfr;rfr;sfr;tfr;ufr;vfr;wfr;xfr;yfr;zfr;Aopf;Bopf;1Dopf;Eopf;Fopf;Gopf;1Iopf;Jopf;Kopf;Lopf;Mopf;1Oopf;3Sopf;Topf;Uopf;Vopf;Wopf;Xopf;Yopf;1aopf;bopf;copf;dopf;eopf;fopf;gopf;hopf;iopf;jopf;kopf;lopf;mopf;nopf;oopf;popf;qopf;ropf;sopf;topf;uopf;vopf;wopf;xopf;yopf;zopf;";

  /**
   * Flat lookup table for ASCII entity values (code points 0–127).
   *
   * Built once at startup from the full trie.  For ASCII characters that need
   * encoding, a direct `asciiEntities[charCode]` array index is much faster
   * than `Map.get(charCode)` because it avoids hashing and bucket lookup.
   *
   * A few ASCII characters also start multi-code-point entities
   * (e.g. `<` + U+20D2 → `&nvlt;`).  For those, the table holds the branch
   * node itself (children plus the single-char value), so the ASCII path
   * never consults `htmlTrie`.
   */
  const asciiEntities = /* #__PURE__ */ Array.from({ length: 128 }, () => null);
  const htmlTrie = (() => {
      /**
       * Parse a compact encode trie string into a Map keyed by code point.
       *
       * The serialized format (produced by `scripts/write-encode-map.ts`) stores
       * entries in ascending code-point order with delta encoding:
       *
       *   [gap]name;[{children}]
       *
       * - `gap` is a base-10 integer giving `currentKey - previousKey - 1`.
       *   The very first entry stores the absolute key.  A gap of 0 is omitted.
       * - `name;` is the entity name (without `&` prefix) terminated by `;`.
       *   Because gaps use only digits `[0-9]` and entity names always start with
       *   a letter `[A-Za-z]`, no additional delimiter is needed.
       * - `{…}` is an optional children block using the same scheme recursively.
       *   Children represent the second code unit of multi-character entities
       *   (e.g. `<` + U+20D2 → `&nvlt;`).
       */
      const trie = new Map();
      const data = htmlTrieData;
      let cursor = 0;
      let lastKey = -1;
      function readGap() {
          let value = 0;
          let ch;
          while ((ch = data.charCodeAt(cursor)) >= 48 /* '0' */ &&
              ch <= 57 /* '9' */) {
              value = value * 10 + ch - 48;
              cursor++;
          }
          return value;
      }
      function readEntity() {
          const semi = data.indexOf(";", cursor);
          const entity = `&${data.substring(cursor, semi)};`;
          cursor = semi + 1;
          return entity;
      }
      const astralEntries = [];
      while (cursor < data.length) {
          lastKey += readGap() + 1;
          const entityValue = data.charCodeAt(cursor) === 123 /* '{' */ ? null : readEntity();
          if (data.charCodeAt(cursor) === 123 /* '{' */) {
              cursor++; // Skip '{'
              const next = new Map();
              let childKey = -1;
              while (data.charCodeAt(cursor) !== 125 /* '}' */) {
                  childKey += readGap() + 1;
                  next.set(childKey, readEntity());
              }
              const branch = { value: entityValue, next };
              trie.set(lastKey, branch);
              cursor++; // Skip '}'
              // ASCII fast path holds the branch node itself (children + value).
              if (lastKey < 0x80) {
                  asciiEntities[lastKey] = branch;
              }
          }
          else if (lastKey < 0x80) {
              asciiEntities[lastKey] = entityValue;
          }
          else if (lastKey > 0xff_ff) {
              astralEntries.push([lastKey, entityValue]);
          }
          else {
              trie.set(lastKey, entityValue);
          }
      }
      /*
       * Batch-insert astral entries as surrogate-pair trie nodes.
       * Entries are sorted by code point, so same-high-surrogate groups
       * are contiguous — no intermediate grouping Map needed.
       */
      let astralIndex = 0;
      while (astralIndex < astralEntries.length) {
          const hi = 0xd8_00 | ((astralEntries[astralIndex][0] - 0x1_00_00) >> 10);
          const children = [];
          while (astralIndex < astralEntries.length &&
              (0xd8_00 | ((astralEntries[astralIndex][0] - 0x1_00_00) >> 10)) ===
                  hi) {
              const lo = 0xdc_00 |
                  ((astralEntries[astralIndex][0] - 0x1_00_00) & 0x3_ff);
              children.push([lo, astralEntries[astralIndex][1]]);
              astralIndex++;
          }
          trie.set(hi, { value: null, next: new Map(children) });
      }
      return trie;
  })();
  /**
   * Bitset covering ASCII code points 0–127.  Each of the four 32-bit words
   * covers a 32-code-point range.  A set bit means "this character needs
   * encoding" when used with `encodeHTML`.
   */
  const HTML_BITSET = /* #__PURE__ */ new Uint32Array([
      0x16_00, // 09 (\t), 0A (\n), 0C (\f)
      0xfc_00_ff_fe, // 21-2D (!-.), 2E (.), 2F (/), 3A-3F (:;<=>?)
      0xf8_00_00_01, // 40 (@), 5B-5F ([\]^_)
      0x38_00_00_01, // 60 (`), 7B-7D ({|})
  ]);
  const XML_BITSET = /* #__PURE__ */ new Uint32Array([0, XML_BITSET_VALUE, 0, 0]);
  /*
   * Regex equivalent of `HTML_BITSET` (plus all non-ASCII code units, lone
   * surrogates included — no `u` flag). Must stay in sync with the bitset:
   * the scan uses the regex to find candidates and the bitset to re-check
   * adjacent characters. The XML equivalent is `xmlEncodeRegex`, shared with
   * `escape.ts`.
   */
  // eslint-disable-next-line unicorn/prefer-unicode-code-point-escapes -- the `\u{...}` form requires the `u` flag, which we deliberately omit so lone surrogates match by code unit
  const HTML_ENCODE_RE = /[\t\n\f!-/:-@[-`{-}\u0080-\uFFFF]/g;
  const numericReference = (cp) => `&#x${cp.toString(16)};`;
  /**
   * Encodes all characters in the input using HTML entities. This includes
   * characters that are valid ASCII characters in HTML documents, such as `#`.
   *
   * To get a more compact output, consider using the `encodeNonAsciiHTML`
   * function, which will only encode characters that are not valid in HTML
   * documents, as well as non-ASCII characters.
   *
   * If a character has no equivalent entity, a numeric hexadecimal reference
   * (eg. `&#xfc;`) will be used.
   * @param input Input string to encode.
   */
  function encodeHTML(input) {
      return encodeHTMLTrieRe(HTML_BITSET, HTML_ENCODE_RE, input);
  }
  /**
   * Encodes all non-ASCII characters, as well as characters not valid in HTML
   * documents using HTML entities. This function will not encode characters that
   * are valid in HTML documents, such as `#`.
   *
   * If a character has no equivalent entity, a numeric hexadecimal reference
   * (eg. `&#xfc;`) will be used.
   * @param input Input string to encode.
   */
  function encodeNonAsciiHTML(input) {
      return encodeHTMLTrieRe(XML_BITSET, xmlEncodeRegex, input);
  }
  /**
   * Whether `code` (a UTF-16 code unit) must be encoded: any non-ASCII unit, or
   * an ASCII unit flagged in `bitset`.
   * @param bitset Bitset of ASCII characters to encode.
   * @param code Code unit to test.
   */
  function isEncodable(bitset, code) {
      return code >= 0x80 || ((bitset[code >>> 5] >>> code) & 1) === 1;
  }
  /*
   * The inline scan beats the regex jump only for short gaps (measured
   * break-even is ~7 characters; below it the per-call regex overhead
   * dominates, above it the regex skips clean spans faster in native code).
   * So we scan at most `INLINE_SCAN_WINDOW` characters inline before deferring
   * to the regex. Any gap long enough to exhaust the window switches to
   * long-gap mode, which skips the inline scan entirely; we stay in that mode
   * while total gaps are at least `LONG_GAP_THRESHOLD` characters long and
   * drop back to the inline scan as soon as a shorter gap appears. Gaps are
   * always measured from where they start, so every window-exhausting gap
   * enters long-gap mode and no gap length pays both scans repeatedly.
   */
  /** @internal Exported for tests; not re-exported from the package entry. */
  const INLINE_SCAN_WINDOW = 16;
  const LONG_GAP_THRESHOLD = 8;
  function encodeHTMLTrieRe(bitset, re, input) {
      const { length } = input;
      let out;
      let last = 0; // Start of the next untouched slice.
      let index = 0;
      let wasLongGap = false; // The previous gap was long; skip the inline scan.
      while (index < length) {
          let char = input.charCodeAt(index);
          /*
           * Find the next encodable character (one matching `bitset`, or any
           * non-ASCII unit). Gaps between entities in dense text are only a
           * few characters, so scan a short window inline first; the regex —
           * which matches exactly the same characters and skips clean spans
           * in native code — runs for longer gaps. Gap lengths cluster, so
           * after a window-exhausting gap the window is skipped until a gap
           * shorter than LONG_GAP_THRESHOLD reappears. Once located, the
           * character is captured in `char` and control falls through to the
           * encode logic below instead of re-testing it on the next loop
           * iteration.
           */
          if (!isEncodable(bitset, char)) {
              const gapStart = index;
              let next = index + 1;
              let wasFound = false;
              if (!wasLongGap) {
                  const bound = Math.min(index + INLINE_SCAN_WINDOW, length);
                  while (next < bound &&
                      !isEncodable(bitset, (char = input.charCodeAt(next)))) {
                      next++;
                  }
                  if (next < bound) {
                      // `char` already holds the encodable unit at `next`.
                      index = next;
                      wasFound = true;
                  }
                  else if (next >= length) {
                      break;
                  }
              }
              if (!wasFound) {
                  /*
                   * Every match is a single code unit, so `test` pins it at
                   * `lastIndex - 1` without allocating a match object.
                   */
                  re.lastIndex = next;
                  if (!re.test(input))
                      break;
                  index = re.lastIndex - 1;
                  /*
                   * Reaching the regex from the inline scan means the gap
                   * exhausted the window, so it is long by definition; once
                   * in long-gap mode, stay until a gap shorter than the
                   * threshold appears.
                   */
                  wasLongGap =
                      !wasLongGap || index - gapStart >= LONG_GAP_THRESHOLD;
                  char = input.charCodeAt(index);
              }
          }
          // Lazy-init: copy the prefix before the first character that needs encoding.
          if (out == null)
              out = input.substring(0, index);
          else if (last !== index)
              out += input.substring(last, index);
          if (char < 0x80) {
              const node = asciiEntities[char];
              if (typeof node === "object" && node !== null) {
                  // Multi-code-point entity first (e.g. < + U+20D2 → &nvlt;).
                  if (index + 1 < length) {
                      const value = node.next.get(input.charCodeAt(index + 1));
                      if (value != null) {
                          out += value;
                          last = index += 2;
                          continue;
                      }
                  }
                  out += node.value ?? numericReference(char);
              }
              else {
                  out += node ?? numericReference(char);
              }
          }
          else {
              // Non-ASCII: full trie lookup with multi-char entity support.
              let node = htmlTrie.get(char);
              if (typeof node === "object") {
                  if (index + 1 < length) {
                      const value = node.next.get(input.charCodeAt(index + 1));
                      if (value != null) {
                          out += value;
                          last = index += 2;
                          continue;
                      }
                  }
                  node = node.value;
              }
              if (node == null) {
                  // No named entity exists; emit a hexadecimal numeric reference.
                  const cp = input.codePointAt(index);
                  out += numericReference(cp);
                  // Astral code points consume two UTF-16 code units.
                  if (cp !== char)
                      index++;
              }
              else {
                  out += node;
              }
          }
          last = index += 1;
      }
      // If nothing needed encoding, return the original string (avoids allocation).
      if (out == null)
          return input;
      if (last < length)
          out += input.substr(last);
      return out;
  }

  /** The level of entities to support. */
  var EntityLevel;
  (function (EntityLevel) {
      /** Support only XML entities. */
      EntityLevel[EntityLevel["XML"] = 0] = "XML";
      /** Support HTML entities, which are a superset of XML entities. */
      EntityLevel[EntityLevel["HTML"] = 1] = "HTML";
  })(EntityLevel || (EntityLevel = {}));
  /**
   * Encoding strategy used by `encode`.
   */
  var EncodingMode;
  (function (EncodingMode) {
      /**
       * The output is UTF-8 encoded. Only characters that need escaping within
       * XML will be escaped.
       */
      EncodingMode[EncodingMode["UTF8"] = 0] = "UTF8";
      /**
       * The output consists only of ASCII characters. Characters that need
       * escaping within HTML, and characters that aren't ASCII characters will
       * be escaped.
       */
      EncodingMode[EncodingMode["ASCII"] = 1] = "ASCII";
      /**
       * Encode all characters that have an equivalent entity, as well as all
       * characters that are not ASCII characters.
       */
      EncodingMode[EncodingMode["Extensive"] = 2] = "Extensive";
      /**
       * Encode all characters that have to be escaped in HTML attributes,
       * following {@link https://html.spec.whatwg.org/multipage/parsing.html#escapingString}.
       */
      EncodingMode[EncodingMode["Attribute"] = 3] = "Attribute";
      /**
       * Encode all characters that have to be escaped in HTML text,
       * following {@link https://html.spec.whatwg.org/multipage/parsing.html#escapingString}.
       */
      EncodingMode[EncodingMode["Text"] = 4] = "Text";
  })(EncodingMode || (EncodingMode = {}));
  /**
   * Decodes a string with entities.
   * @param input String to decode.
   * @param options Decoding options.
   */
  function decode$1(input, options = EntityLevel.XML) {
      const level = typeof options === "number" ? options : options.level;
      if (level === EntityLevel.HTML) {
          const mode = typeof options === "object" ? options.mode : undefined;
          return decodeHTML(input, mode);
      }
      return decodeXML(input);
  }
  /**
   * Encodes a string with entities.
   * @param input String to encode.
   * @param options Encoding options.
   */
  function encode$1(input, options = EntityLevel.XML) {
      const { mode = EncodingMode.Extensive, level = EntityLevel.XML } = typeof options === "number" ? { level: options } : options;
      switch (mode) {
          case EncodingMode.UTF8: {
              return escapeUTF8(input);
          }
          case EncodingMode.Attribute: {
              return escapeAttribute(input);
          }
          case EncodingMode.Text: {
              return escapeText(input);
          }
          case EncodingMode.ASCII: {
              return (level === EntityLevel.HTML ? encodeNonAsciiHTML : encodeXML)(input);
          }
          // biome-ignore lint/complexity/noUselessSwitchCase: we get an error for the switch not being exhaustive
          case EncodingMode.Extensive:
          default: {
              return (level === EntityLevel.HTML ? encodeHTML : encodeXML)(input);
          }
      }
  }

  //#region src/rebuilder.ts
  var REBuilder = class {
  	src_Any = Any.source;
  	src_Cc = Cc.source;
  	src_Z = Z.source;
  	src_P = P.source;
  	src_ZPCc = [
  		this.src_Z,
  		this.src_P,
  		this.src_Cc
  	].join("|");
  	src_ZCc = [this.src_Z, this.src_Cc].join("|");
  	cache = {};
  	opts = {
  		maxLength: 1e4,
  		urlAuth: false,
  		schema_names: []
  	};
  	constructor(opts = {}) {
  		this.opts = {
  			...this.opts,
  			...opts
  		};
  	}
  	set(opts = {}) {
  		this.opts = {
  			...this.opts,
  			...opts
  		};
  		this.cache = {};
  		return this;
  	}
  	escapeRE(str) {
  		return str.replace(/[.?*+^$[\]\\(){}|-]/g, "\\$&");
  	}
  	nestedPairRE(open, close, depth = 4) {
  		const openRE = this.escapeRE(open);
  		const closeRE = this.escapeRE(close);
  		const atom = `(?:(?!${this.src_ZCc}|${openRE}|${closeRE}).)`;
  		let pair = `${openRE}${atom}{0,1000}${closeRE}`;
  		for (let level = 2; level <= depth; level++) pair = `${openRE}(?:${atom}|${pair}){0,1000}${closeRE}`;
  		return pair;
  	}
  	get_text_separators() {
  		return this.cache.text_separators ??= /[><\uff5c]/;
  	}
  	get_pseudo_letter() {
  		return this.cache.src_pseudo_letter ??= new RegExp(`(?:(?!${this.get_text_separators().source}|${this.src_ZPCc})(?:${this.src_Any}))`);
  	}
  	get_ipv4_addr() {
  		return this.cache.src_ip4 ??= /* @__PURE__ */ new RegExp("(?:(?:25[0-5]|2[0-4][0-9]|1[0-9]{2}|[1-9][0-9]|[0-9])[.]){3}(?:25[0-5]|2[0-4][0-9]|1[0-9]{2}|[1-9][0-9]|[0-9])");
  	}
  	get_ipv6_addr() {
  		const h16 = "[0-9A-Fa-f]{1,4}";
  		const ls32 = `(?:(?:${h16}:${h16})|${this.get_ipv4_addr().source})`;
  		return this.cache.src_ip6_addr ??= new RegExp(`(?:(?:${h16}:){6}${ls32}|::(?:${h16}:){5}${ls32}|(?:${h16})?::(?:${h16}:){4}${ls32}|(?:(?:${h16}:){0,1}${h16})?::(?:${h16}:){3}${ls32}|(?:(?:${h16}:){0,2}${h16})?::(?:${h16}:){2}${ls32}|(?:(?:${h16}:){0,3}${h16})?::${h16}:${ls32}|(?:(?:${h16}:){0,4}${h16})?::${ls32}|(?:(?:${h16}:){0,5}${h16})?::${h16}|(?:(?:${h16}:){0,6}${h16})?::)`);
  	}
  	get_ipv6_url_host() {
  		return this.cache.src_ip6_host ??= new RegExp(`\\[${this.get_ipv6_addr().source}\\]`);
  	}
  	get_ipv6_mail_host() {
  		return this.cache.src_ipv6_mail_host ??= new RegExp(`\\[IPv6:${this.get_ipv6_addr().source}\\]`);
  	}
  	get_auth() {
  		return this.cache.src_auth ??= new RegExp(`(?:(?:(?!${this.src_ZCc}|[@/\\[\\]()]).){1,50}@)?`);
  	}
  	get_port() {
  		return this.cache.src_port ??= /* @__PURE__ */ new RegExp("(?::(?:6(?:[0-4]\\d{3}|5(?:[0-4]\\d{2}|5(?:[0-2]\\d|3[0-5])))|[1-5]?\\d{1,4}))?");
  	}
  	get_host_terminator() {
  		return this.cache.src_host_terminator ??= new RegExp(`(?=$|${this.get_text_separators().source}|${this.src_ZPCc})(?!${this.opts["---"] ? "-(?!--)|" : "-|"}_|:\\d|\\.-|\\.(?!$|${this.src_ZPCc}))`);
  	}
  	get_path_terminator() {
  		return this.cache.src_path_terminator ??= new RegExp(`${this.src_ZPCc}|${this.get_text_separators().source}`);
  	}
  	get_path() {
  		return this.cache.src_path ??= new RegExp(`(?:[/?#](?:${this.nestedPairRE("[", "]")}|${this.nestedPairRE("(", ")")}|${this.nestedPairRE("{", "}")}|\\"(?:(?!${this.src_ZCc}|["]).){1,100}\\"|\\'(?:(?!${this.src_ZCc}|[']).){1,100}\\'|\\'(?=${this.get_pseudo_letter().source}|[-]|:[a-zA-Z0-9])|\\.{2,20}[:]?[a-zA-Z0-9%/&]|\\.(?!${this.src_ZCc}|[.)]|$)|` + (this.opts["---"] ? "\\-(?!--(?:[^-]|$))(?:-{0,19})|" : "\\-{1,20}|") + `,(?!${this.src_ZCc}|$)|;(?!${this.src_ZCc}|$)|\\!{1,20}(?!${this.src_ZCc}|[!]|$)|\\?(?!${this.src_ZCc}|[?]|$)|` + this.get_path_extra().source + `[\\\\/:%@#&=_~*]|(?!${this.get_path_terminator().source}).){1,${this.opts.maxLength}}|\\/)?`);
  	}
  	get_mail_name() {
  		return this.cache.src_mail_name ??= /* @__PURE__ */ new RegExp("[-!#$%&'*+/=?^_`{|}~a-zA-Z0-9](?:[-!#$%&'*+/=?^_`{|}~a-zA-Z0-9]|[.](?=[-!#$%&'*+/=?^_`{|}~a-zA-Z0-9])){0,63}");
  	}
  	get_xn() {
  		return this.cache.src_xn ??= /* @__PURE__ */ new RegExp("xn--[a-z0-9\\-]{1,59}");
  	}
  	get_tld() {
  		if (this.cache.tld) return this.cache.tld;
  		const tlds_src = [...new Set(this.opts.tlds || [])].sort().reverse().join("|");
  		this.cache.tld = new RegExp(`${tlds_src || "$#none#$"}|${this.get_xn().source}`);
  		return this.cache.tld;
  	}
  	get_domain_root() {
  		return this.cache.src_domain_root ??= new RegExp("(?:" + this.get_xn().source + `|${this.get_pseudo_letter().source}{1,63})`);
  	}
  	get_domain() {
  		return this.cache.src_domain ??= new RegExp(`(?:(?:${this.get_pseudo_letter().source})|(?:${this.get_pseudo_letter().source}(?:-|${this.get_pseudo_letter().source}){0,61}${this.get_pseudo_letter().source}))`);
  	}
  	get_url_host_port() {
  		return this.cache.url_host_port ??= new RegExp("(?:" + this.get_ipv6_url_host().source + `|(?:(?:(?:${this.get_domain().source})\\.){0,10}${this.get_domain().source}))` + this.get_port().source + this.get_host_terminator().source);
  	}
  	get_fuzzy_url_host() {
  		return this.cache.fuzzy_url_host ??= new RegExp(`(?:(?:${this.get_domain().source})\\.){1,10}(?:${this.get_tld().source})` + this.get_host_terminator().source, "i");
  	}
  	get_mail_host() {
  		return this.cache.src_mail_host ??= new RegExp("(?:" + this.get_ipv6_mail_host().source + `|(?:(?:(?:${this.get_domain().source})\\.){0,4}${this.get_domain().source}))` + this.get_host_terminator().source);
  	}
  	get_fuzzy_mail_host() {
  		return this.cache.src_fuzzy_mail_host ??= new RegExp("(?:" + this.get_ipv6_mail_host().source + `|(?:(?:(?:${this.get_domain().source})[.]){1,4}${this.get_domain_root().source}))` + this.get_host_terminator().source);
  	}
  	get_path_extra() {
  		return this.cache.src_path_extra ??= /* @__PURE__ */ new RegExp("");
  	}
  	get_fuzzy_mail_host_search() {
  		return this.cache.mail_fuzzy_host_search ??= new RegExp(`@${this.get_fuzzy_mail_host().source}`, "ig");
  	}
  	get_tld_search() {
  		return this.cache.tld_search ??= new RegExp(`\\.(?:${this.get_tld().source})` + this.get_host_terminator().source, "ig");
  	}
  	get_fuzzy_ipv4_search() {
  		return this.cache.fuzzy_ipv4_search ??= new RegExp(`(?:^|(?![.:/\\-_@])(?:[$+<=>^\`|\uff5c]|${this.src_ZPCc}))(${this.get_ipv4_addr().source})` + this.get_host_terminator().source, "ig");
  	}
  	get_fuzzy_link_host_validator() {
  		return this.cache.fuzzy_link_host_validator ??= new RegExp(`(?![.:/\\-_@])(?:[$+<=>^\`|\uff5c]|${this.src_ZPCc})((?![$+<=>^\`|\uff5c])${this.get_fuzzy_url_host().source})$`, "i");
  	}
  	get_fuzzy_link_host_at_start_validator() {
  		return this.cache.fuzzy_link_host_at_start_validator ??= new RegExp(`(?:^|(?![.:/\\-_@])(?:[$+<=>^\`|\uff5c]|${this.src_ZPCc}))((?![$+<=>^\`|\uff5c])${this.get_fuzzy_url_host().source})$`, "i");
  	}
  	get_path_validator() {
  		return this.cache.path_validator ??= new RegExp(this.get_path().source, "iy");
  	}
  	get_http_validator() {
  		return this.cache.http_validator ??= new RegExp("\\/\\/" + (this.opts.urlAuth ? this.get_auth().source : "") + this.get_url_host_port().source + this.get_path().source, "iy");
  	}
  	get_relative_proto_validator() {
  		return this.cache.relative_proto_validator ??= new RegExp((this.opts.urlAuth ? this.get_auth().source : "") + `(?:localhost|${this.get_ipv6_url_host().source}|(?:(?:${this.get_domain().source})[.]){1,10}${this.get_domain_root().source})` + this.get_port().source + this.get_host_terminator().source + this.get_path().source, "iy");
  	}
  	get_mail_name_validator() {
  		return this.cache.mail_name_validator ??= new RegExp(`(?:^|${this.get_text_separators().source}|"|\\(|${this.src_ZCc})(${this.get_mail_name().source})$`);
  	}
  	get_mailto_validator() {
  		return this.cache.mailto_validator ??= new RegExp(`${this.get_mail_name().source}@${this.get_mail_host().source}`, "iy");
  	}
  	get_schema_names() {
  		return this.cache.schema_names ??= new RegExp((this.opts.schema_names || []).map((name) => this.escapeRE(name)).join("|"));
  	}
  	get_schema_search() {
  		return this.cache.schema_search ??= new RegExp(`(^|(?!_)(?:[><\uff5c]|${this.src_ZPCc}))(${this.get_schema_names().source})`, "ig");
  	}
  	get_schema_at_start() {
  		return this.cache.schema_at_start ??= new RegExp(`^${this.get_schema_search().source}`, "i");
  	}
  };
  //#endregion
  //#region src/linkifyit.ts
  var web_schema = {
  	validate: (text, pos, self) => {
  		const re = self.re.get_http_validator();
  		re.lastIndex = pos;
  		const m = re.exec(text);
  		return m ? m[0].length : 0;
  	},
  	normalize: (match, self) => self.normalize(match)
  };
  var defaultSchemas = {
  	"http:": web_schema,
  	"https:": web_schema,
  	"ftp:": web_schema,
  	"//": {
  		validate: function(text, pos, self) {
  			if (pos >= 3 && (text[pos - 3] === ":" || text[pos - 3] === "/")) return 0;
  			const re = self.re.get_relative_proto_validator();
  			re.lastIndex = pos;
  			const m = re.exec(text);
  			return m ? m[0].length : 0;
  		},
  		normalize: (match, self) => self.normalize(match)
  	},
  	"mailto:": {
  		validate: function(text, pos, self) {
  			const re = self.re.get_mailto_validator();
  			re.lastIndex = pos;
  			const m = re.exec(text);
  			return m ? m[0].length : 0;
  		},
  		normalize: (match, self) => self.normalize(match)
  	}
  };
  var tlds_2ch = "a:cdefgilmnoqrstuwxz|b:abdefghijmnorstvwyz|c:acdfghiklmnoruvwxyz|d:ejkmoz|e:cegrstu|f:ijkmor|g:abdefghilmnpqrstuwy|h:kmnrtu|i:delmnoqrst|j:emop|k:eghimnprwyz|l:abcikrstuvy|m:acdeghklmnopqrstuvwxyz|n:acefgilopruz|o:m|p:aefghklmnrstwy|q:a|r:eosuw|s:abcdeghijklmnortuvxyz|t:cdfghjklmnortvwz|u:agksyz|v:aceginu|w:fs|y:et|z:amw";
  var tlds_default = "biz|com|edu|gov|net|org|pro|web|xxx|aero|asia|coop|info|museum|name|shop|рф";
  function unpackTlds() {
  	const result = tlds_default.split("|");
  	tlds_2ch.split("|").forEach((item) => {
  		const sep = item.indexOf(":");
  		const prefix = item.slice(0, sep);
  		for (const suffix of item.slice(sep + 1)) result.push(prefix + suffix);
  	});
  	return result;
  }
  var defaultOptions = {
  	fuzzyLink: false,
  	fuzzyEmail: true,
  	fuzzyIP: false,
  	"---": false,
  	tlds: unpackTlds(),
  	urlAuth: false,
  	maxLength: 1e4
  };
  /**
  * Match result returned by {@link LinkifyIt.match} and
  * {@link LinkifyIt.matchAtStart}.
  *
  * @category types
  */
  var Match = class {
  	/** Prefix (protocol) for matched string. Empty for fuzzy links. */
  	schema;
  	/** First position of matched string. */
  	index;
  	/** Next position after matched string. */
  	lastIndex;
  	/** Matched string. */
  	raw;
  	/** Normalized text of matched string. */
  	text;
  	/** Normalized URL of matched string. */
  	url;
  	constructor(text, schema, index, lastIndex) {
  		const raw = text.slice(index, lastIndex);
  		this.schema = schema.toLowerCase();
  		this.index = index;
  		this.lastIndex = lastIndex;
  		this.raw = raw;
  		this.text = raw;
  		this.url = raw;
  	}
  };
  /** Linkifier instance. */
  var LinkifyIt = class {
  	__opts__;
  	__schemas__;
  	re;
  	/**
  	* Creates new linkifier instance.
  	*
  	* By default understands:
  	*
  	* - `http(s)://...` , `ftp://...`, `mailto:...` & `//...` links
  	* - "fuzzy" emails (foo@bar.com).
  	*
  	* See {@link LinkifyConstructorOptions} for available options.
  	*
  	* @param options Recognition options.
  	*
  	* @example
  	* ```javascript
  	* import { LinkifyIt } from 'linkify-it'
  	*
  	* const linkify = new LinkifyIt({ fuzzyLink: true })
  	*
  	* linkify
  	*   .tlds(require('tlds'))       // Reload with full TLD list
  	*   .tlds('onion', true)         // Add unofficial `.onion` domain
  	*   .add('ftp:', null)           // Disable `ftp:` protocol
  	*   .set({ fuzzyIP: true })      // Enable IPs in fuzzy links
  	*
  	* console.log(linkify.test('Site github.com!')) // true
  	* console.log(linkify.match('Site github.com!'))
  	* ```
  	*/
  	constructor(options = {}) {
  		const { rebuilder, ...linkifyOptions } = options;
  		this.__opts__ = {
  			...defaultOptions,
  			...linkifyOptions
  		};
  		this.__schemas__ = { ...defaultSchemas };
  		this.re = rebuilder || new REBuilder();
  		this.re.set({
  			...this.__opts__,
  			schema_names: Object.keys(this.__schemas__)
  		});
  	}
  	/**
  	* Add new rule definition.
  	*
  	* `schema` is a link prefix (usually, protocol name with `:` at the end,
  	* `skype:` for example). `linkify-it` makes sure that prefix is not
  	* preceded with alphanumeric char and symbols. Only whitespaces and
  	* punctuation allowed.
  	*
  	* `definition` is a rule to check tail after link prefix. To disable an
  	* existing rule, pass `null`.
  	*
  	* @param schema Rule name (fixed pattern prefix).
  	* @param definition Schema definition, or `null` to disable the rule.
  	*
  	* See [twitter mentions example](https://github.com/markdown-it/linkify-it/blob/master/examples/twitter.mjs).
  	*/
  	add(schema, definition = null) {
  		if (!definition) delete this.__schemas__[schema];
  		else {
  			const def = {
  				normalize: (match, self) => self.normalize(match),
  				...definition
  			};
  			this.__schemas__[schema] = def;
  		}
  		this.re.set({
  			...this.__opts__,
  			schema_names: Object.keys(this.__schemas__)
  		});
  		return this;
  	}
  	/**
  	* Set recognition options for links without schema.
  	*
  	* @param options Recognition options.
  	*/
  	set(options = {}) {
  		this.__opts__ = {
  			...this.__opts__,
  			...options
  		};
  		this.re.set({
  			...this.__opts__,
  			schema_names: Object.keys(this.__schemas__)
  		});
  		return this;
  	}
  	/**
  	* Searches linkifiable pattern and returns `true` on success or `false` on fail.
  	*
  	* @param text Text to scan.
  	*/
  	test(text) {
  		if (!text.length) return false;
  		let m, re;
  		re = this.re.get_schema_search();
  		re.lastIndex = 0;
  		while ((m = re.exec(text)) !== null) if (this.testSchemaAt(text, m[2], re.lastIndex)) return true;
  		if (this.__opts__.fuzzyLink && this.__schemas__["http:"]) {
  			if (this.__opts__.fuzzyIP) {
  				re = this.re.get_fuzzy_ipv4_search();
  				re.lastIndex = 0;
  				if (re.test(text)) return true;
  			}
  			if (this.findFuzzyLinkHost(text, 0)) return true;
  		}
  		if (this.__opts__.fuzzyEmail && this.__schemas__["mailto:"]) {
  			if (text.indexOf("@") >= 0) {
  				const mailHostRe = this.re.get_fuzzy_mail_host_search();
  				const mailNameRe = this.re.get_mail_name_validator();
  				mailHostRe.lastIndex = 0;
  				while ((m = mailHostRe.exec(text)) !== null) {
  					const name = text.slice(Math.max(0, m.index - 65), m.index);
  					if (mailNameRe.test(name)) return true;
  				}
  			}
  		}
  		return false;
  	}
  	findFuzzyLinkHost(text, pos) {
  		const re = this.re.get_tld_search();
  		re.lastIndex = pos;
  		let m;
  		while ((m = re.exec(text)) !== null) {
  			let start = Math.max(0, pos - 2, m.index - 64);
  			if (start > 0 && text.charCodeAt(start) >= 56320 && text.charCodeAt(start) <= 57343 && text.charCodeAt(start - 1) >= 55296 && text.charCodeAt(start - 1) <= 56319) start--;
  			const host = (start === 0 ? this.re.get_fuzzy_link_host_at_start_validator() : this.re.get_fuzzy_link_host_validator()).exec(text.slice(start, re.lastIndex));
  			if (!host) continue;
  			const index = re.lastIndex - host[1].length;
  			if (index < pos) continue;
  			if (this.__opts__["---"] && text[re.lastIndex] === "-") {
  				const fullHost = this.re.get_fuzzy_url_host().exec(text.slice(index));
  				if (fullHost && fullHost[0].length > host[1].length) continue;
  			}
  			return {
  				schema: "",
  				index,
  				lastIndex: re.lastIndex
  			};
  		}
  	}
  	/**
  	* Similar to {@link LinkifyIt.test} but checks only specific protocol tail exactly
  	* at given position. Returns length of found pattern (0 on fail).
  	*
  	* @param text Text to scan.
  	* @param schema Rule (schema) name.
  	* @param pos Text offset to check from.
  	*/
  	testSchemaAt(text, schema, pos) {
  		if (!this.__schemas__[schema.toLowerCase()]) return 0;
  		return this.__schemas__[schema.toLowerCase()].validate(text.slice(0, pos + this.__opts__.maxLength), pos, this);
  	}
  	/**
  	* Returns array of found link descriptions or `null` on fail. We strongly
  	* recommend to use {@link LinkifyIt.test} first, for best speed.
  	*
  	* @param text Text to scan.
  	*/
  	match(text) {
  		const result = [];
  		const schemaRe = this.re.get_schema_search();
  		let fuzzyIPRe;
  		let mailHostRe;
  		let mailNameRe;
  		let fuzzyDomainCandidate;
  		let fuzzyIPCandidate;
  		let fuzzyLinkCandidate;
  		let fuzzyEmailCandidate;
  		let schemaPrefix;
  		let schemaDone = false;
  		let fuzzyDomainDone = !this.__opts__.fuzzyLink || !this.__schemas__["http:"];
  		let fuzzyIPDone = fuzzyDomainDone || !this.__opts__.fuzzyIP;
  		let fuzzyEmailDone = false;
  		let pos = 0;
  		if (!text.length) return null;
  		schemaRe.lastIndex = 0;
  		if (!fuzzyIPDone) {
  			fuzzyIPRe = this.re.get_fuzzy_ipv4_search();
  			fuzzyIPRe.lastIndex = 0;
  		}
  		if (this.__opts__.fuzzyEmail && this.__schemas__["mailto:"]) {
  			mailHostRe = this.re.get_fuzzy_mail_host_search();
  			mailHostRe.lastIndex = 0;
  			mailNameRe = this.re.get_mail_name_validator();
  		}
  		for (;;) {
  			const scanFrom = Math.max(pos - 1, 0);
  			if (mailHostRe && mailNameRe && !fuzzyEmailDone && (!fuzzyEmailCandidate || fuzzyEmailCandidate.index < pos)) {
  				if (mailHostRe.lastIndex < scanFrom) mailHostRe.lastIndex = scanFrom;
  				for (;;) {
  					const m = mailHostRe.exec(text);
  					if (!m) {
  						fuzzyEmailDone = true;
  						fuzzyEmailCandidate = void 0;
  						break;
  					}
  					const name = mailNameRe.exec(text.slice(Math.max(0, m.index - 65), m.index));
  					if (!name) continue;
  					fuzzyEmailCandidate = {
  						schema: "mailto:",
  						index: m.index - name[1].length,
  						lastIndex: m.index + m[0].length
  					};
  					if (fuzzyEmailCandidate.index >= pos) break;
  					if (mailHostRe.lastIndex < scanFrom) mailHostRe.lastIndex = scanFrom;
  				}
  			}
  			if ((!fuzzyDomainDone || !fuzzyIPDone) && (!fuzzyLinkCandidate || fuzzyLinkCandidate.index < pos)) {
  				if (!fuzzyDomainDone && (!fuzzyDomainCandidate || fuzzyDomainCandidate.index < pos)) {
  					fuzzyDomainCandidate = this.findFuzzyLinkHost(text, pos);
  					if (!fuzzyDomainCandidate) fuzzyDomainDone = true;
  				}
  				if (fuzzyIPRe && !fuzzyIPDone && (!fuzzyIPCandidate || fuzzyIPCandidate.index < pos)) {
  					if (fuzzyIPRe.lastIndex < pos - 2) fuzzyIPRe.lastIndex = pos - 2;
  					for (;;) {
  						const m = fuzzyIPRe.exec(text);
  						if (!m) {
  							fuzzyIPDone = true;
  							fuzzyIPCandidate = void 0;
  							break;
  						}
  						fuzzyIPCandidate = {
  							schema: "",
  							index: fuzzyIPRe.lastIndex - m[1].length,
  							lastIndex: fuzzyIPRe.lastIndex
  						};
  						if (fuzzyIPCandidate.index >= pos) break;
  					}
  				}
  				fuzzyLinkCandidate = fuzzyDomainCandidate;
  				if (fuzzyIPCandidate && (!fuzzyLinkCandidate || fuzzyIPCandidate.index <= fuzzyLinkCandidate.index)) fuzzyLinkCandidate = fuzzyIPCandidate;
  			}
  			let fuzzyCandidate = fuzzyEmailCandidate;
  			if (!fuzzyCandidate || fuzzyLinkCandidate && fuzzyLinkCandidate.index < fuzzyCandidate.index) fuzzyCandidate = fuzzyLinkCandidate;
  			let schemaCandidate;
  			if (!schemaDone) for (;;) {
  				if (!schemaPrefix) {
  					if (schemaRe.lastIndex < scanFrom) schemaRe.lastIndex = scanFrom;
  					const m = schemaRe.exec(text);
  					if (!m) {
  						schemaDone = true;
  						break;
  					}
  					schemaPrefix = {
  						schema: m[2],
  						index: m.index + m[1].length,
  						lastIndex: m.index + m[0].length
  					};
  				}
  				if (schemaPrefix.index < pos) {
  					schemaPrefix = void 0;
  					continue;
  				}
  				if (fuzzyCandidate && schemaPrefix.index > fuzzyCandidate.index) break;
  				const prefix = schemaPrefix;
  				schemaPrefix = void 0;
  				const len = this.testSchemaAt(text, prefix.schema, prefix.lastIndex);
  				if (len) {
  					schemaCandidate = {
  						schema: prefix.schema,
  						index: prefix.index,
  						lastIndex: prefix.lastIndex + len
  					};
  					break;
  				}
  			}
  			let candidate = schemaCandidate;
  			if (!candidate || fuzzyEmailCandidate && (fuzzyEmailCandidate.index < candidate.index || fuzzyEmailCandidate.index === candidate.index && fuzzyEmailCandidate.lastIndex > candidate.lastIndex)) candidate = fuzzyEmailCandidate;
  			if (fuzzyLinkCandidate && (!candidate || fuzzyLinkCandidate.index <= candidate.index)) {
  				const pathRe = this.re.get_path_validator();
  				pathRe.lastIndex = fuzzyLinkCandidate.lastIndex;
  				const path = pathRe.exec(text);
  				fuzzyLinkCandidate = {
  					schema: "",
  					index: fuzzyLinkCandidate.index,
  					lastIndex: path ? pathRe.lastIndex : fuzzyLinkCandidate.lastIndex
  				};
  			}
  			if (!candidate || fuzzyLinkCandidate && (fuzzyLinkCandidate.index < candidate.index || fuzzyLinkCandidate.index === candidate.index && fuzzyLinkCandidate.lastIndex > candidate.lastIndex)) candidate = fuzzyLinkCandidate;
  			if (!candidate) break;
  			if (candidate === fuzzyEmailCandidate) fuzzyEmailCandidate = void 0;
  			else if (candidate === fuzzyLinkCandidate) fuzzyLinkCandidate = void 0;
  			const match = new Match(text, candidate.schema, candidate.index, candidate.lastIndex);
  			if (match.schema) this.__schemas__[match.schema].normalize(match, this);
  			else this.normalize(match);
  			result.push(match);
  			pos = candidate.lastIndex;
  		}
  		if (result.length) return result;
  		return null;
  	}
  	/**
  	* Returns fully-formed (not fuzzy) link if it starts at the beginning
  	* of the string, and null otherwise.
  	*
  	* @param text Text to scan.
  	*/
  	matchAtStart(text) {
  		if (!text.length) return null;
  		const m = this.re.get_schema_at_start().exec(text);
  		if (!m) return null;
  		const len = this.testSchemaAt(text, m[2], m[0].length);
  		if (!len) return null;
  		const match = new Match(text, m[2], m.index + m[1].length, m.index + m[0].length + len);
  		this.__schemas__[match.schema].normalize(match, this);
  		return match;
  	}
  	/**
  	* Load (or merge) new TLDs list. Those are used for fuzzy links (without
  	* prefix) to avoid false positives. By default this algorithm is used:
  	*
  	* - hostname with any 2-letter root zones are ok.
  	* - biz|com|edu|gov|net|org|pro|web|xxx|aero|asia|coop|info|museum|name|shop|рф
  	*   are ok.
  	* - encoded (`xn--...`) root zones are ok.
  	*
  	* If list is replaced, then exact match for 2-chars root zones will be checked.
  	*
  	* @param list List of TLDs.
  	* @param keepOld Merge with current list if `true` (`false` by default).
  	*/
  	tlds(list, keepOld = false) {
  		list = Array.isArray(list) ? list : [list];
  		if (!keepOld) this.__opts__.tlds = list;
  		else this.__opts__.tlds = this.__opts__.tlds.concat(list);
  		this.re.set({
  			...this.__opts__,
  			schema_names: Object.keys(this.__schemas__)
  		});
  		return this;
  	}
  	/**
  	* Default normalizer (if schema does not define its own).
  	*
  	* @param match Match to normalize.
  	*/
  	normalize(match) {
  		if (!match.schema) match.url = `http://${match.url}`;
  		if (match.schema === "mailto:" && !/^mailto:/i.test(match.url)) match.url = `mailto:${match.url}`;
  	}
  };
  function linkifyit(options = {}) {
  	return new LinkifyIt(options);
  }

  'use strict';

  /** Highest positive signed 32-bit float value */
  const maxInt = 2147483647; // aka. 0x7FFFFFFF or 2^31-1

  /** Bootstring parameters */
  const base = 36;
  const tMin = 1;
  const tMax = 26;
  const skew = 38;
  const damp = 700;
  const initialBias = 72;
  const initialN = 128; // 0x80
  const delimiter = '-'; // '\x2D'

  /** Regular expressions */
  const regexPunycode = /^xn--/;
  const regexNonASCII = /[^\0-\x7F]/; // Note: U+007F DEL is excluded too.
  const regexSeparators = /[\x2E\u3002\uFF0E\uFF61]/g; // RFC 3490 separators

  /** Error messages */
  const errors = {
  	'overflow': 'Overflow: input needs wider integers to process',
  	'not-basic': 'Illegal input >= 0x80 (not a basic code point)',
  	'invalid-input': 'Invalid input'
  };

  /** Convenience shortcuts */
  const baseMinusTMin = base - tMin;
  const floor = Math.floor;
  const stringFromCharCode = String.fromCharCode;

  /*--------------------------------------------------------------------------*/

  /**
   * A generic error utility function.
   * @private
   * @param {String} type The error type.
   * @returns {Error} Throws a `RangeError` with the applicable error message.
   */
  function error(type) {
  	throw new RangeError(errors[type]);
  }

  /**
   * A generic `Array#map` utility function.
   * @private
   * @param {Array} array The array to iterate over.
   * @param {Function} callback The function that gets called for every array
   * item.
   * @returns {Array} A new array of values returned by the callback function.
   */
  function map(array, callback) {
  	const result = [];
  	let length = array.length;
  	while (length--) {
  		result[length] = callback(array[length]);
  	}
  	return result;
  }

  /**
   * A simple `Array#map`-like wrapper to work with domain name strings or email
   * addresses.
   * @private
   * @param {String} domain The domain name or email address.
   * @param {Function} callback The function that gets called for every
   * character.
   * @returns {String} A new string of characters returned by the callback
   * function.
   */
  function mapDomain(domain, callback) {
  	const parts = domain.split('@');
  	let result = '';
  	if (parts.length > 1) {
  		// In email addresses, only the domain name should be punycoded. Leave
  		// the local part (i.e. everything up to `@`) intact.
  		result = parts[0] + '@';
  		domain = parts[1];
  	}
  	// Avoid `split(regex)` for IE8 compatibility. See #17.
  	domain = domain.replace(regexSeparators, '\x2E');
  	const labels = domain.split('.');
  	const encoded = map(labels, callback).join('.');
  	return result + encoded;
  }

  /**
   * Creates an array containing the numeric code points of each Unicode
   * character in the string. While JavaScript uses UCS-2 internally,
   * this function will convert a pair of surrogate halves (each of which
   * UCS-2 exposes as separate characters) into a single code point,
   * matching UTF-16.
   * @see `punycode.ucs2.encode`
   * @see <https://mathiasbynens.be/notes/javascript-encoding>
   * @memberOf punycode.ucs2
   * @name decode
   * @param {String} string The Unicode input string (UCS-2).
   * @returns {Array} The new array of code points.
   */
  function ucs2decode(string) {
  	const output = [];
  	let counter = 0;
  	const length = string.length;
  	while (counter < length) {
  		const value = string.charCodeAt(counter++);
  		if (value >= 0xD800 && value <= 0xDBFF && counter < length) {
  			// It's a high surrogate, and there is a next character.
  			const extra = string.charCodeAt(counter++);
  			if ((extra & 0xFC00) == 0xDC00) { // Low surrogate.
  				output.push(((value & 0x3FF) << 10) + (extra & 0x3FF) + 0x10000);
  			} else {
  				// It's an unmatched surrogate; only append this code unit, in case the
  				// next code unit is the high surrogate of a surrogate pair.
  				output.push(value);
  				counter--;
  			}
  		} else {
  			output.push(value);
  		}
  	}
  	return output;
  }

  /**
   * Creates a string based on an array of numeric code points.
   * @see `punycode.ucs2.decode`
   * @memberOf punycode.ucs2
   * @name encode
   * @param {Array} codePoints The array of numeric code points.
   * @returns {String} The new Unicode string (UCS-2).
   */
  const ucs2encode = codePoints => String.fromCodePoint(...codePoints);

  /**
   * Converts a basic code point into a digit/integer.
   * @see `digitToBasic()`
   * @private
   * @param {Number} codePoint The basic numeric code point value.
   * @returns {Number} The numeric value of a basic code point (for use in
   * representing integers) in the range `0` to `base - 1`, or `base` if
   * the code point does not represent a value.
   */
  const basicToDigit = function(codePoint) {
  	if (codePoint >= 0x30 && codePoint < 0x3A) {
  		return 26 + (codePoint - 0x30);
  	}
  	if (codePoint >= 0x41 && codePoint < 0x5B) {
  		return codePoint - 0x41;
  	}
  	if (codePoint >= 0x61 && codePoint < 0x7B) {
  		return codePoint - 0x61;
  	}
  	return base;
  };

  /**
   * Converts a digit/integer into a basic code point.
   * @see `basicToDigit()`
   * @private
   * @param {Number} digit The numeric value of a basic code point.
   * @returns {Number} The basic code point whose value (when used for
   * representing integers) is `digit`, which needs to be in the range
   * `0` to `base - 1`. If `flag` is non-zero, the uppercase form is
   * used; else, the lowercase form is used. The behavior is undefined
   * if `flag` is non-zero and `digit` has no uppercase form.
   */
  const digitToBasic = function(digit, flag) {
  	//  0..25 map to ASCII a..z or A..Z
  	// 26..35 map to ASCII 0..9
  	return digit + 22 + 75 * (digit < 26) - ((flag != 0) << 5);
  };

  /**
   * Bias adaptation function as per section 3.4 of RFC 3492.
   * https://tools.ietf.org/html/rfc3492#section-3.4
   * @private
   */
  const adapt = function(delta, numPoints, firstTime) {
  	let k = 0;
  	delta = firstTime ? floor(delta / damp) : delta >> 1;
  	delta += floor(delta / numPoints);
  	for (/* no initialization */; delta > baseMinusTMin * tMax >> 1; k += base) {
  		delta = floor(delta / baseMinusTMin);
  	}
  	return floor(k + (baseMinusTMin + 1) * delta / (delta + skew));
  };

  /**
   * Converts a Punycode string of ASCII-only symbols to a string of Unicode
   * symbols.
   * @memberOf punycode
   * @param {String} input The Punycode string of ASCII-only symbols.
   * @returns {String} The resulting string of Unicode symbols.
   */
  const decode = function(input) {
  	// Don't use UCS-2.
  	const output = [];
  	const inputLength = input.length;
  	let i = 0;
  	let n = initialN;
  	let bias = initialBias;

  	// Handle the basic code points: let `basic` be the number of input code
  	// points before the last delimiter, or `0` if there is none, then copy
  	// the first basic code points to the output.

  	let basic = input.lastIndexOf(delimiter);
  	if (basic < 0) {
  		basic = 0;
  	}

  	for (let j = 0; j < basic; ++j) {
  		// if it's not a basic code point
  		if (input.charCodeAt(j) >= 0x80) {
  			error('not-basic');
  		}
  		output.push(input.charCodeAt(j));
  	}

  	// Main decoding loop: start just after the last delimiter if any basic code
  	// points were copied; start at the beginning otherwise.

  	for (let index = basic > 0 ? basic + 1 : 0; index < inputLength; /* no final expression */) {

  		// `index` is the index of the next character to be consumed.
  		// Decode a generalized variable-length integer into `delta`,
  		// which gets added to `i`. The overflow checking is easier
  		// if we increase `i` as we go, then subtract off its starting
  		// value at the end to obtain `delta`.
  		const oldi = i;
  		for (let w = 1, k = base; /* no condition */; k += base) {

  			if (index >= inputLength) {
  				error('invalid-input');
  			}

  			const digit = basicToDigit(input.charCodeAt(index++));

  			if (digit >= base) {
  				error('invalid-input');
  			}
  			if (digit > floor((maxInt - i) / w)) {
  				error('overflow');
  			}

  			i += digit * w;
  			const t = k <= bias ? tMin : (k >= bias + tMax ? tMax : k - bias);

  			if (digit < t) {
  				break;
  			}

  			const baseMinusT = base - t;
  			if (w > floor(maxInt / baseMinusT)) {
  				error('overflow');
  			}

  			w *= baseMinusT;

  		}

  		const out = output.length + 1;
  		bias = adapt(i - oldi, out, oldi == 0);

  		// `i` was supposed to wrap around from `out` to `0`,
  		// incrementing `n` each time, so we'll fix that now:
  		if (floor(i / out) > maxInt - n) {
  			error('overflow');
  		}

  		n += floor(i / out);
  		i %= out;

  		// Insert `n` at position `i` of the output.
  		output.splice(i++, 0, n);

  	}

  	return String.fromCodePoint(...output);
  };

  /**
   * Converts a string of Unicode symbols (e.g. a domain name label) to a
   * Punycode string of ASCII-only symbols.
   * @memberOf punycode
   * @param {String} input The string of Unicode symbols.
   * @returns {String} The resulting Punycode string of ASCII-only symbols.
   */
  const encode = function(input) {
  	const output = [];

  	// Convert the input in UCS-2 to an array of Unicode code points.
  	input = ucs2decode(input);

  	// Cache the length.
  	const inputLength = input.length;

  	// Initialize the state.
  	let n = initialN;
  	let delta = 0;
  	let bias = initialBias;

  	// Handle the basic code points.
  	for (const currentValue of input) {
  		if (currentValue < 0x80) {
  			output.push(stringFromCharCode(currentValue));
  		}
  	}

  	const basicLength = output.length;
  	let handledCPCount = basicLength;

  	// `handledCPCount` is the number of code points that have been handled;
  	// `basicLength` is the number of basic code points.

  	// Finish the basic string with a delimiter unless it's empty.
  	if (basicLength) {
  		output.push(delimiter);
  	}

  	// Main encoding loop:
  	while (handledCPCount < inputLength) {

  		// All non-basic code points < n have been handled already. Find the next
  		// larger one:
  		let m = maxInt;
  		for (const currentValue of input) {
  			if (currentValue >= n && currentValue < m) {
  				m = currentValue;
  			}
  		}

  		// Increase `delta` enough to advance the decoder's <n,i> state to <m,0>,
  		// but guard against overflow.
  		const handledCPCountPlusOne = handledCPCount + 1;
  		if (m - n > floor((maxInt - delta) / handledCPCountPlusOne)) {
  			error('overflow');
  		}

  		delta += (m - n) * handledCPCountPlusOne;
  		n = m;

  		for (const currentValue of input) {
  			if (currentValue < n && ++delta > maxInt) {
  				error('overflow');
  			}
  			if (currentValue === n) {
  				// Represent delta as a generalized variable-length integer.
  				let q = delta;
  				for (let k = base; /* no condition */; k += base) {
  					const t = k <= bias ? tMin : (k >= bias + tMax ? tMax : k - bias);
  					if (q < t) {
  						break;
  					}
  					const qMinusT = q - t;
  					const baseMinusT = base - t;
  					output.push(
  						stringFromCharCode(digitToBasic(t + qMinusT % baseMinusT, 0))
  					);
  					q = floor(qMinusT / baseMinusT);
  				}

  				output.push(stringFromCharCode(digitToBasic(q, 0)));
  				bias = adapt(delta, handledCPCountPlusOne, handledCPCount === basicLength);
  				delta = 0;
  				++handledCPCount;
  			}
  		}

  		++delta;
  		++n;

  	}
  	return output.join('');
  };

  /**
   * Converts a Punycode string representing a domain name or an email address
   * to Unicode. Only the Punycoded parts of the input will be converted, i.e.
   * it doesn't matter if you call it on a string that has already been
   * converted to Unicode.
   * @memberOf punycode
   * @param {String} input The Punycoded domain name or email address to
   * convert to Unicode.
   * @returns {String} The Unicode representation of the given Punycode
   * string.
   */
  const toUnicode = function(input) {
  	return mapDomain(input, function(string) {
  		return regexPunycode.test(string)
  			? decode(string.slice(4).toLowerCase())
  			: string;
  	});
  };

  /**
   * Converts a Unicode string representing a domain name or an email address to
   * Punycode. Only the non-ASCII parts of the domain name will be converted,
   * i.e. it doesn't matter if you call it with a domain that's already in
   * ASCII.
   * @memberOf punycode
   * @param {String} input The domain name or email address to convert, as a
   * Unicode string.
   * @returns {String} The Punycode representation of the given domain name or
   * email address.
   */
  const toASCII = function(input) {
  	return mapDomain(input, function(string) {
  		return regexNonASCII.test(string)
  			? 'xn--' + encode(string)
  			: string;
  	});
  };

  /*--------------------------------------------------------------------------*/

  /** Define the public API */
  const punycode = {
  	/**
  	 * A string representing the current Punycode.js version number.
  	 * @memberOf punycode
  	 * @type String
  	 */
  	'version': '2.3.1',
  	/**
  	 * An object of methods to convert from JavaScript's internal character
  	 * representation (UCS-2) to Unicode code points, and back.
  	 * @see <https://mathiasbynens.be/notes/javascript-encoding>
  	 * @memberOf punycode
  	 * @type Object
  	 */
  	'ucs2': {
  		'decode': ucs2decode,
  		'encode': ucs2encode
  	},
  	'decode': decode,
  	'encode': encode,
  	'toASCII': toASCII,
  	'toUnicode': toUnicode
  };

  /*! markdown-it 15.1.0 https://github.com/markdown-it/markdown-it @license MIT */
  // \0rolldown/runtime.js
  var __defProp = Object.defineProperty;
  var __exportAll = (all, flags) => {
  	let target = Object.setPrototypeOf({}, null);
  	for (var name in all) __defProp(target, name, {
  		get: all[name],
  		enumerable: true
  	});
  	if (!(flags & 1)) __defProp(target, Symbol.toStringTag, { value: "Module" });
  	return flags & 2 ? target : Object.preventExtensions(target);
  };
  // src/common/utils.ts
  /**
  * Common utility functions exposed through `md.utils` for use by plugins.
  *
  * @module md.utils
  */
  var utils_exports = /* @__PURE__ */ __exportAll({
  	arrayReplaceAt: () => arrayReplaceAt,
  	asciiTrim: () => asciiTrim,
  	callable: () => callable,
  	escapeHtml: () => escapeHtml,
  	escapeRE: () => escapeRE,
  	fromCodePoint: () => fromCodePoint,
  	isMdAsciiPunct: () => isMdAsciiPunct,
  	isPunctChar: () => isPunctChar,
  	isPunctCharCode: () => isPunctCharCode,
  	isSpace: () => isSpace,
  	isValidEntityCode: () => isValidEntityCode,
  	isWhiteSpace: () => isWhiteSpace,
  	lib: () => lib,
  	normalizeReference: () => normalizeReference,
  	unescapeAll: () => unescapeAll,
  	unescapeMd: () => unescapeMd
  });
  function callable(cls) {
  	const wrapper = function(...args) {
  		return Reflect.construct(cls, args, new.target && new.target !== wrapper ? new.target : cls);
  	};
  	Object.defineProperty(wrapper, "name", { value: cls.name });
  	Object.setPrototypeOf(wrapper, cls);
  	wrapper.prototype = cls.prototype;
  	return wrapper;
  }
  /**
  * Returns a copy of a token array with the token at `pos` replaced by
  * `newElements`. Used to transform token streams without modifying the
  * original array.
  */
  function arrayReplaceAt(src, pos, newElements) {
  	return [].concat(src.slice(0, pos), newElements, src.slice(pos + 1));
  }
  /** Checks whether a code point can be decoded from a numeric HTML entity. */
  function isValidEntityCode(c) {
  	if (c >= 55296 && c <= 57343) return false;
  	if (c >= 64976 && c <= 65007) return false;
  	if ((c & 65535) === 65535 || (c & 65535) === 65534) return false;
  	if (c >= 0 && c <= 8) return false;
  	if (c === 11) return false;
  	if (c >= 14 && c <= 31) return false;
  	if (c >= 127 && c <= 159) return false;
  	if (c > 1114111) return false;
  	return true;
  }
  /**
  * Converts a Unicode code point to a string, like `String.fromCodePoint()`,
  * but does not throw for invalid input.
  */
  function fromCodePoint(c) {
  	if (c > 65535) {
  		c -= 65536;
  		const surrogate1 = 55296 + (c >> 10);
  		const surrogate2 = 56320 + (c & 1023);
  		return String.fromCharCode(surrogate1, surrogate2);
  	}
  	return String.fromCharCode(c);
  }
  var UNESCAPE_MD_RE = /\\([!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~])/g;
  var UNESCAPE_ALL_RE = new RegExp(`${UNESCAPE_MD_RE.source}|${/&([a-z#][a-z0-9]{1,31});/gi.source}`, "gi");
  var DIGITAL_ENTITY_TEST_RE = /^#((?:x[a-f0-9]{1,8}|[0-9]{1,8}))$/i;
  function replaceEntityPattern(match, name) {
  	if (name.charCodeAt(0) === 35 && DIGITAL_ENTITY_TEST_RE.test(name)) {
  		const code = name[1].toLowerCase() === "x" ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
  		if (isValidEntityCode(code)) return fromCodePoint(code);
  		return match;
  	}
  	const decoded = decodeHTMLStrict(match);
  	if (decoded !== match) return decoded;
  	return match;
  }
  /** Decodes Markdown backslash escapes. */
  function unescapeMd(str) {
  	if (str.indexOf("\\") < 0) return str;
  	return str.replace(UNESCAPE_MD_RE, "$1");
  }
  /**
  * Decodes Markdown backslash escapes and HTML character references in link
  * destinations, link titles, and fenced code info strings.
  */
  function unescapeAll(str) {
  	if (str.indexOf("\\") < 0 && str.indexOf("&") < 0) return str;
  	return str.replace(UNESCAPE_ALL_RE, function(match, escaped, entity) {
  		if (escaped) return escaped;
  		return replaceEntityPattern(match, entity);
  	});
  }
  var HTML_ESCAPE_TEST_RE = /[&<>"]/;
  var HTML_ESCAPE_REPLACE_RE = /[&<>"]/g;
  var HTML_REPLACEMENTS = {
  	"&": "&amp;",
  	"<": "&lt;",
  	">": "&gt;",
  	"\"": "&quot;"
  };
  function replaceUnsafeChar(ch) {
  	return HTML_REPLACEMENTS[ch];
  }
  /** Escapes HTML special characters in a string. */
  function escapeHtml(str) {
  	if (HTML_ESCAPE_TEST_RE.test(str)) return str.replace(HTML_ESCAPE_REPLACE_RE, replaceUnsafeChar);
  	return str;
  }
  var REGEXP_ESCAPE_RE = /[.?*+^$[\]\\(){}|-]/g;
  /** Escapes regular expression metacharacters in a string. */
  function escapeRE(str) {
  	return str.replace(REGEXP_ESCAPE_RE, "\\$&");
  }
  /** Checks whether a character code is an ASCII space or tab. */
  function isSpace(code) {
  	switch (code) {
  		case 9:
  		case 32: return true;
  	}
  	return false;
  }
  /**
  * Checks whether a character code is whitespace recognized by Markdown.
  *
  * Matches the Unicode `Zs` category or `\t`, `\f`, `\v`, `\r`, `\n`.
  */
  function isWhiteSpace(code) {
  	if (code >= 8192 && code <= 8202) return true;
  	switch (code) {
  		case 9:
  		case 10:
  		case 11:
  		case 12:
  		case 13:
  		case 32:
  		case 160:
  		case 5760:
  		case 8239:
  		case 8287:
  		case 12288: return true;
  	}
  	return false;
  }
  /**
  * Checks whether a character is Unicode punctuation or a symbol.
  *
  * Does not support astral characters.
  */
  function isPunctChar(ch) {
  	return P.test(ch) || S.test(ch);
  }
  /** Checks whether a Unicode code point is punctuation or a symbol. */
  function isPunctCharCode(code) {
  	if (code < 128) return isMdAsciiPunct(code);
  	return isPunctChar(fromCodePoint(code));
  }
  /**
  * Markdown ASCII punctuation characters.
  *
  *     !, ", #, $, %, &, ', (, ), *, +, ,, -, ., /, :, ;, <, =, >, ?, @,
  *     [, \, ], ^, _, `, {, |, }, or ~
  *
  * http://spec.commonmark.org/0.15/#ascii-punctuation-character
  *
  * Don't confuse with Unicode punctuation. It lacks some characters in the
  * ASCII range.
  */
  function isMdAsciiPunct(ch) {
  	switch (ch) {
  		case 33:
  		case 34:
  		case 35:
  		case 36:
  		case 37:
  		case 38:
  		case 39:
  		case 40:
  		case 41:
  		case 42:
  		case 43:
  		case 44:
  		case 45:
  		case 46:
  		case 47:
  		case 58:
  		case 59:
  		case 60:
  		case 61:
  		case 62:
  		case 63:
  		case 64:
  		case 91:
  		case 92:
  		case 93:
  		case 94:
  		case 95:
  		case 96:
  		case 123:
  		case 124:
  		case 125:
  		case 126: return true;
  		default: return false;
  	}
  }
  /** Normalizes `[reference labels]` for case-insensitive lookup. */
  function normalizeReference(str) {
  	str = asciiTrim(str).replace(/[ \t\n\r]+/g, " ");
  	return str.toLowerCase().toUpperCase();
  }
  function isAsciiTrimmable(c) {
  	return c === 32 || c === 9 || c === 10 || c === 13;
  }
  /**
  * "Light" `.trim()` for blocks (headings, paragraphs), where Unicode spaces
  * should be preserved.
  */
  function asciiTrim(str) {
  	let start = 0;
  	for (; start < str.length; start++) if (!isAsciiTrimmable(str.charCodeAt(start))) break;
  	let end = str.length - 1;
  	for (; end >= start; end--) if (!isAsciiTrimmable(str.charCodeAt(end))) break;
  	return str.slice(start, end + 1);
  }
  /**
  * Libraries commonly used by markdown-it and its plugins, re-exported to
  * reduce duplicate dependencies in browser bundles.
  */
  var lib = {
  	mdurl,
  	ucmicro
  };
  // src/helpers/parse_link_label.ts
  /** Finds the end of a link or image label (`[label]`). */
  function parseLinkLabel(state, start, disableNested) {
  	let level, found, marker, prevPos;
  	const max = state.posMax;
  	const oldPos = state.pos;
  	state.pos = start + 1;
  	level = 1;
  	while (state.pos < max) {
  		marker = state.src.charCodeAt(state.pos);
  		if (marker === 93) {
  			level--;
  			if (level === 0) {
  				found = true;
  				break;
  			}
  		}
  		prevPos = state.pos;
  		state.md.inline.skipToken(state);
  		if (marker === 91) {
  			if (prevPos === state.pos - 1) level++;
  			else if (disableNested) {
  				state.pos = oldPos;
  				return -1;
  			}
  		}
  	}
  	let labelEnd = -1;
  	if (found) labelEnd = state.pos;
  	state.pos = oldPos;
  	return labelEnd;
  }
  // src/helpers/parse_link_destination.ts
  /** Parses the destination in `[label](destination "title")`. */
  function parseLinkDestination(str, start, max) {
  	let code;
  	let pos = start;
  	const result = {
  		ok: false,
  		pos: 0,
  		str: ""
  	};
  	if (str.charCodeAt(pos) === 60) {
  		pos++;
  		while (pos < max) {
  			code = str.charCodeAt(pos);
  			if (code === 10) return result;
  			if (code === 60) return result;
  			if (code === 62) {
  				result.pos = pos + 1;
  				result.str = unescapeAll(str.slice(start + 1, pos));
  				result.ok = true;
  				return result;
  			}
  			if (code === 92 && pos + 1 < max) {
  				pos += 2;
  				continue;
  			}
  			pos++;
  		}
  		return result;
  	}
  	let level = 0;
  	while (pos < max) {
  		code = str.charCodeAt(pos);
  		if (code === 32) break;
  		if (code < 32 || code === 127) break;
  		if (code === 92 && pos + 1 < max) {
  			if (str.charCodeAt(pos + 1) === 32) {
  				pos++;
  				continue;
  			}
  			pos += 2;
  			continue;
  		}
  		if (code === 40) {
  			level++;
  			if (level > 32) return result;
  		}
  		if (code === 41) {
  			if (level === 0) break;
  			level--;
  		}
  		pos++;
  	}
  	if (start === pos) return result;
  	if (level !== 0) return result;
  	result.str = unescapeAll(str.slice(start, pos));
  	result.pos = pos;
  	result.ok = true;
  	return result;
  }
  // src/helpers/parse_link_title.ts
  /**
  * Parses the optional title in `[label](destination "title")` or
  * `[label]: destination "title"`.
  *
  * `prev_state` continues a reference title on the next source line.
  */
  function parseLinkTitle(str, start, max, prev_state) {
  	let code;
  	let pos = start;
  	const state = {
  		ok: false,
  		can_continue: false,
  		pos: 0,
  		str: "",
  		marker: 0
  	};
  	if (prev_state) {
  		state.str = prev_state.str;
  		state.marker = prev_state.marker;
  	} else {
  		if (pos >= max) return state;
  		let marker = str.charCodeAt(pos);
  		if (marker !== 34 && marker !== 39 && marker !== 40) return state;
  		start++;
  		pos++;
  		if (marker === 40) marker = 41;
  		state.marker = marker;
  	}
  	while (pos < max) {
  		code = str.charCodeAt(pos);
  		if (code === state.marker) {
  			state.pos = pos + 1;
  			state.str += unescapeAll(str.slice(start, pos));
  			state.ok = true;
  			return state;
  		} else if (code === 40 && state.marker === 41) return state;
  		else if (code === 92 && pos + 1 < max) pos++;
  		pos++;
  	}
  	state.can_continue = true;
  	state.str += unescapeAll(str.slice(start, pos));
  	return state;
  }
  // src/helpers/index.ts
  /**
  * Functions used to parse links and images, split out of parser rules because
  * of their size.
  *
  * @module md.helpers
  */
  var helpers_exports = /* @__PURE__ */ __exportAll({
  	parseLinkDestination: () => parseLinkDestination,
  	parseLinkLabel: () => parseLinkLabel,
  	parseLinkTitle: () => parseLinkTitle
  });
  // src/token.ts
  /**
  * Represents one item in the parsed token stream, storing parsed data and
  * providing helpers for managing HTML attributes.
  */
  var Token = class {
  	constructor(type, tag, nesting) {
  		this.map = null;
  		this.level = 0;
  		this.children = null;
  		this.content = "";
  		this.markup = "";
  		this.info = "";
  		this.block = false;
  		this.hidden = false;
  		this.type = type;
  		this.tag = tag;
  		this.attrs = null;
  		this.nesting = nesting;
  		this.meta = null;
  	}
  	/**
  	* Search attribute index by name.
  	*/
  	attrIndex(name) {
  		if (!this.attrs) return -1;
  		const attrs = this.attrs;
  		for (let i = 0, len = attrs.length; i < len; i++) if (attrs[i][0] === name) return i;
  		return -1;
  	}
  	/**
  	* Add `[ name, value ]` attribute to list. Init attrs if necessary
  	*/
  	attrPush(attrData) {
  		if (this.attrs) this.attrs.push(attrData);
  		else this.attrs = [attrData];
  	}
  	/**
  	* Set `name` attribute to `value`. Override old value if exists.
  	*/
  	attrSet(name, value) {
  		const idx = this.attrIndex(name);
  		const attrData = [name, value];
  		if (idx < 0) this.attrPush(attrData);
  		else this.attrs[idx] = attrData;
  	}
  	/**
  	* Get the value of attribute `name`, or null if it does not exist.
  	*/
  	attrGet(name) {
  		const idx = this.attrIndex(name);
  		let value = null;
  		if (idx >= 0) value = this.attrs[idx][1];
  		return value;
  	}
  	/**
  	* Join value to existing attribute via space. Or create new attribute if not
  	* exists. Useful to operate with token classes.
  	*/
  	attrJoin(name, value) {
  		const idx = this.attrIndex(name);
  		if (idx < 0) this.attrPush([name, value]);
  		else this.attrs[idx][1] = `${this.attrs[idx][1]} ${value}`;
  	}
  };
  // \0@oxc-project+runtime@0.161.0/helpers/esm/typeof.js
  function _typeof(o) {
  	"@babel/helpers - typeof";
  	return _typeof = "function" == typeof Symbol && "symbol" == typeof Symbol.iterator ? function(o) {
  		return typeof o;
  	} : function(o) {
  		return o && "function" == typeof Symbol && o.constructor === Symbol && o !== Symbol.prototype ? "symbol" : typeof o;
  	}, _typeof(o);
  }
  // \0@oxc-project+runtime@0.161.0/helpers/esm/toPrimitive.js
  function toPrimitive(t, e) {
  	if ("object" != _typeof(t) || !t) return t;
  	var r;
  	if ("undefined" != typeof Symbol && void 0 !== (r = t[Symbol.toPrimitive])) {
  		var i = r.call(t, e || "default");
  		if ("object" != _typeof(i)) return i;
  		throw new TypeError("@@toPrimitive must return a primitive value.");
  	}
  	return ("string" === e ? String : Number)(t);
  }
  // \0@oxc-project+runtime@0.161.0/helpers/esm/toPropertyKey.js
  function toPropertyKey(t) {
  	var i = toPrimitive(t, "string");
  	return "symbol" == _typeof(i) ? i : i + "";
  }
  // \0@oxc-project+runtime@0.161.0/helpers/esm/defineProperty.js
  function _defineProperty(e, r, t) {
  	return (r = toPropertyKey(r)) in e ? Object.defineProperty(e, r, {
  		value: t,
  		enumerable: !0,
  		configurable: !0,
  		writable: !0
  	}) : e[r] = t, e;
  }
  // src/ruler.ts
  /**
  * Helper class, used by {@link MarkdownIt.core}, {@link MarkdownIt.block} and
  * {@link MarkdownIt.inline} to manage sequences of functions (rules):
  *
  * - keep rules in defined order
  * - assign the name to each rule
  * - enable/disable rules
  * - add/replace rules
  * - allow assign rules to additional named chains (in the same)
  * - cacheing lists of active rules
  *
  * You will not need use this class directly until write plugins. For simple
  * rules control use {@link MarkdownIt.disable}, {@link MarkdownIt.enable} and
  * {@link MarkdownIt.use}.
  */
  var Ruler = class {
  	constructor() {
  		_defineProperty(
  			this,
  			/** @internal */
  			"__rules__",
  			[]
  		);
  		_defineProperty(
  			this,
  			/** @internal */
  			"__cache__",
  			null
  		);
  	}
  	/** @internal */
  	__find__(name) {
  		for (let i = 0; i < this.__rules__.length; i++) if (this.__rules__[i].name === name) return i;
  		return -1;
  	}
  	/** @internal */
  	__compile__() {
  		const chains = /* @__PURE__ */ new Set();
  		this.__rules__.forEach((rule) => {
  			if (!rule.enabled) return;
  			rule.alt.forEach((altName) => {
  				if (altName) chains.add(altName);
  			});
  		});
  		this.__cache__ = Object.create(null);
  		this.__cache__[""] = [];
  		this.__rules__.forEach((rule) => {
  			if (rule.enabled) this.__cache__[""].push(rule.fn);
  		});
  		chains.forEach((chain) => {
  			this.__cache__[chain] = [];
  			this.__rules__.forEach((rule) => {
  				if (rule.enabled && rule.alt.indexOf(chain) >= 0) this.__cache__[chain].push(rule.fn);
  			});
  		});
  	}
  	/**
  	* Replace rule by name with new function & options. Throws error if name not
  	* found.
  	*
  	* @example Replace existing typographer replacement rule with new one
  	* ```javascript
  	* import MarkdownIt from 'markdown-it'
  	* const md = new MarkdownIt()
  	*
  	* md.core.ruler.at('replacements', function replace(state) {
  	*   //...
  	* });
  	* ```
  	*/
  	at(name, fn, options = {}) {
  		const index = this.__find__(name);
  		if (index === -1) throw new Error(`Parser rule not found: ${name}`);
  		this.__rules__[index].fn = fn;
  		this.__rules__[index].alt = options.alt || [];
  		this.__cache__ = null;
  	}
  	/**
  	* Add new rule to chain before one with given name. See also
  	* {@link Ruler.after}, {@link Ruler.push}.
  	*
  	* @example
  	* ```javascript
  	* import MarkdownIt from 'markdown-it'
  	* const md = new MarkdownIt()
  	*
  	* md.block.ruler.before('paragraph', 'my_rule', function replace(state) {
  	*   //...
  	* });
  	* ```
  	*/
  	before(beforeName, ruleName, fn, options = {}) {
  		const index = this.__find__(beforeName);
  		if (index === -1) throw new Error(`Parser rule not found: ${beforeName}`);
  		this.__rules__.splice(index, 0, {
  			name: ruleName,
  			enabled: true,
  			fn,
  			alt: options.alt || []
  		});
  		this.__cache__ = null;
  	}
  	/**
  	* Add new rule to chain after one with given name. See also
  	* {@link Ruler.before}, {@link Ruler.push}.
  	*
  	* @example
  	* ```javascript
  	* import MarkdownIt from 'markdown-it'
  	* const md = new MarkdownIt()
  	*
  	* md.inline.ruler.after('text', 'my_rule', function replace(state) {
  	*   //...
  	* });
  	* ```
  	*/
  	after(afterName, ruleName, fn, options = {}) {
  		const index = this.__find__(afterName);
  		if (index === -1) throw new Error(`Parser rule not found: ${afterName}`);
  		this.__rules__.splice(index + 1, 0, {
  			name: ruleName,
  			enabled: true,
  			fn,
  			alt: options.alt || []
  		});
  		this.__cache__ = null;
  	}
  	/**
  	* Push new rule to the end of chain. See also
  	* {@link Ruler.before}, {@link Ruler.after}.
  	*
  	* @example
  	* ```javascript
  	* import MarkdownIt from 'markdown-it'
  	* const md = new MarkdownIt()
  	*
  	* md.core.ruler.push('my_rule', function replace(state) {
  	*   //...
  	* });
  	* ```
  	*/
  	push(ruleName, fn, options = {}) {
  		this.__rules__.push({
  			name: ruleName,
  			enabled: true,
  			fn,
  			alt: options.alt || []
  		});
  		this.__cache__ = null;
  	}
  	/**
  	* Enable rules with given names. If any rule name not found - throw Error.
  	* Errors can be disabled by second param.
  	*
  	* See also {@link Ruler.disable}, {@link Ruler.enableOnly}.
  	*
  	* Returns list of found rule names (if no exception happened).
  	*/
  	enable(list, ignoreInvalid = false) {
  		if (!Array.isArray(list)) list = [list];
  		const result = [];
  		list.forEach((name) => {
  			const idx = this.__find__(name);
  			if (idx < 0) {
  				if (ignoreInvalid) return;
  				throw new Error(`Rules manager: invalid rule name ${name}`);
  			}
  			this.__rules__[idx].enabled = true;
  			result.push(name);
  		});
  		this.__cache__ = null;
  		return result;
  	}
  	/**
  	* Enable rules with given names, and disable everything else. If any rule name
  	* not found - throw Error. Errors can be disabled by second param.
  	*
  	* See also {@link Ruler.disable}, {@link Ruler.enable}.
  	*/
  	enableOnly(list, ignoreInvalid = false) {
  		if (!Array.isArray(list)) list = [list];
  		this.__rules__.forEach((rule) => {
  			rule.enabled = false;
  		});
  		this.enable(list, ignoreInvalid);
  	}
  	/**
  	* Disable rules with given names. If any rule name not found - throw Error.
  	* Errors can be disabled by second param.
  	*
  	* See also {@link Ruler.enable}, {@link Ruler.enableOnly}.
  	*
  	* Returns list of found rule names (if no exception happened).
  	*/
  	disable(list, ignoreInvalid = false) {
  		if (!Array.isArray(list)) list = [list];
  		const result = [];
  		list.forEach((name) => {
  			const idx = this.__find__(name);
  			if (idx < 0) {
  				if (ignoreInvalid) return;
  				throw new Error(`Rules manager: invalid rule name ${name}`);
  			}
  			this.__rules__[idx].enabled = false;
  			result.push(name);
  		});
  		this.__cache__ = null;
  		return result;
  	}
  	/**
  	* Return array of active functions (rules) for given chain name. It analyzes
  	* rules configuration, compiles caches if not exists and returns result.
  	*
  	* Default chain name is `''` (empty string). It can't be skipped. That's
  	* done intentionally, to keep signature monomorphic for high speed.
  	*/
  	getRules(chainName) {
  		if (!this.__cache__) this.__compile__();
  		return this.__cache__[chainName] || [];
  	}
  };
  // src/renderer.ts
  var default_rules = {};
  default_rules.code_inline = function(tokens, idx, options, env, slf) {
  	const token = tokens[idx];
  	return `<code${slf.renderAttrs(token)}>${escapeHtml(token.content)}</code>`;
  };
  default_rules.code_block = function(tokens, idx, options, env, slf) {
  	const token = tokens[idx];
  	return `<pre${slf.renderAttrs(token)}><code>${escapeHtml(tokens[idx].content)}</code></pre>\n`;
  };
  default_rules.fence = function(tokens, idx, options, env, slf) {
  	const token = tokens[idx];
  	const info = token.info ? unescapeAll(token.info).trim() : "";
  	let langName = "";
  	let langAttrs = "";
  	if (info) {
  		const arr = info.split(/(\s+)/g);
  		langName = arr[0];
  		langAttrs = arr.slice(2).join("");
  	}
  	let highlighted;
  	if (options.highlight) highlighted = options.highlight(token.content, langName, langAttrs) || escapeHtml(token.content);
  	else highlighted = escapeHtml(token.content);
  	if (highlighted.indexOf("<pre") === 0) return highlighted + "\n";
  	if (info) {
  		const i = token.attrIndex("class");
  		const tmpAttrs = token.attrs ? token.attrs.slice() : [];
  		if (i < 0) tmpAttrs.push(["class", `${options.langPrefix}${langName}`]);
  		else {
  			tmpAttrs[i] = [tmpAttrs[i][0], tmpAttrs[i][1]];
  			tmpAttrs[i][1] += ` ${options.langPrefix}${langName}`;
  		}
  		const tmpToken = { attrs: tmpAttrs };
  		return `<pre><code${slf.renderAttrs(tmpToken)}>${highlighted}</code></pre>\n`;
  	}
  	return `<pre><code${slf.renderAttrs(token)}>${highlighted}</code></pre>\n`;
  };
  default_rules.image = function(tokens, idx, options, env, slf) {
  	const token = tokens[idx];
  	token.attrs[token.attrIndex("alt")][1] = slf.renderInlineAsText(token.children, options, env);
  	return slf.renderToken(tokens, idx, options);
  };
  default_rules.hardbreak = function(tokens, idx, options) {
  	return options.xhtmlOut ? "<br />\n" : "<br>\n";
  };
  default_rules.softbreak = function(tokens, idx, options) {
  	return options.breaks ? options.xhtmlOut ? "<br />\n" : "<br>\n" : "\n";
  };
  default_rules.text = function(tokens, idx) {
  	return escapeHtml(tokens[idx].content);
  };
  default_rules.html_block = function(tokens, idx) {
  	return tokens[idx].content;
  };
  default_rules.html_inline = function(tokens, idx) {
  	return tokens[idx].content;
  };
  /**
  * Generates HTML from parsed token stream. Each instance has independent
  * copy of rules. Those can be rewritten with ease. Also, you can add new
  * rules if you create plugin and adds new token types.
  *
  * Creates new renderer instance and fills {@link Renderer.rules} with defaults.
  */
  var Renderer = class {
  	constructor() {
  		_defineProperty(
  			this,
  			/**
  			* Contains render rules for tokens. Can be updated and extended.
  			*
  			* See [source code](https://github.com/markdown-it/markdown-it/blob/master/src/renderer.ts)
  			* for more details and examples.
  			*
  			* @example Custom render rules
  			* ```javascript
  			* import MarkdownIt from 'markdown-it'
  			* const md = new MarkdownIt()
  			*
  			* md.renderer.rules.strong_open  = function () { return '<b>'; };
  			* md.renderer.rules.strong_close = function () { return '</b>'; };
  			*
  			* const result = md.renderInline(...);
  			* ```
  			*
  			* @example Each rule is called as independent static function with fixed signature
  			* ```javascript
  			* function my_token_render(tokens, idx, options, env, renderer) {
  			*   // ...
  			*   return renderedHTML;
  			* }
  			* ```
  			*/
  			"rules",
  			Object.assign({}, default_rules)
  		);
  	}
  	/**
  	* Render token attributes to string.
  	*/
  	renderAttrs(token) {
  		let i, l, result;
  		if (!token.attrs) return "";
  		result = "";
  		for (i = 0, l = token.attrs.length; i < l; i++) result += ` ${escapeHtml(token.attrs[i][0])}="${escapeHtml(String(token.attrs[i][1]))}"`;
  		return result;
  	}
  	/**
  	* Default token renderer. Can be overriden by custom function
  	* in {@link Renderer.rules}.
  	*/
  	renderToken(tokens, idx, options) {
  		const token = tokens[idx];
  		let result = "";
  		if (token.hidden) return "";
  		let prev = idx - 1;
  		while (prev >= 0 && tokens[prev].hidden && tokens[prev].nesting === 0) prev--;
  		if (token.block && token.nesting !== -1 && prev >= 0 && tokens[prev].hidden && tokens[prev].nesting === -1) result += "\n";
  		result += (token.nesting === -1 ? "</" : "<") + token.tag;
  		result += this.renderAttrs(token);
  		if (token.nesting === 0 && options.xhtmlOut) result += " /";
  		let needLf = false;
  		if (token.block) {
  			needLf = true;
  			if (token.nesting === 1) {
  				let next = idx + 1;
  				while (next < tokens.length && tokens[next].hidden && tokens[next].nesting === 0) next++;
  				if (next < tokens.length) {
  					const nextToken = tokens[next];
  					if (nextToken.type === "inline" || nextToken.hidden) needLf = false;
  					else if (nextToken.nesting === -1 && nextToken.tag === token.tag) needLf = false;
  				}
  			}
  		}
  		result += needLf ? ">\n" : ">";
  		return result;
  	}
  	/**
  	* The same as {@link Renderer.render}, but for single token of `inline` type.
  	*/
  	renderInline(tokens, options, env) {
  		let result = "";
  		const rules = this.rules;
  		for (let i = 0, len = tokens.length; i < len; i++) {
  			const type = tokens[i].type;
  			if (typeof rules[type] !== "undefined") result += rules[type](tokens, i, options, env, this);
  			else result += this.renderToken(tokens, i, options);
  		}
  		return result;
  	}
  	/**
  	* Special kludge for image `alt` attributes to conform CommonMark spec.
  	* Don't try to use it! Spec requires to show `alt` content with stripped markup,
  	* instead of simple escaping.
  	*/
  	renderInlineAsText(tokens, options, env) {
  		let result = "";
  		for (let i = 0, len = tokens.length; i < len; i++) switch (tokens[i].type) {
  			case "text":
  			case "code_inline":
  				result += tokens[i].content;
  				break;
  			case "image":
  				result += this.renderInlineAsText(tokens[i].children, options, env);
  				break;
  			case "html_inline":
  			case "html_block":
  				result += tokens[i].content;
  				break;
  			case "softbreak":
  			case "hardbreak": result += "\n";
  		}
  		return result;
  	}
  	/**
  	* Takes token stream and generates HTML. Probably, you will never need to call
  	* this method directly.
  	*/
  	render(tokens, options, env) {
  		let result = "";
  		const rules = this.rules;
  		for (let i = 0, len = tokens.length; i < len; i++) {
  			const type = tokens[i].type;
  			if (type === "inline") result += this.renderInline(tokens[i].children, options, env);
  			else if (typeof rules[type] !== "undefined") result += rules[type](tokens, i, options, env, this);
  			else result += this.renderToken(tokens, i, options);
  		}
  		return result;
  	}
  };
  // src/rules_core/state_core.ts
  /** Mutable state passed through the core rules chain. */
  var StateCore = class {
  	constructor(src, md, env) {
  		_defineProperty(this, "tokens", []);
  		_defineProperty(this, "inlineMode", false);
  		_defineProperty(this, "Token", Token);
  		this.src = src;
  		this.env = env;
  		this.md = md;
  	}
  };
  // src/rules_core/normalize.ts
  var UNNORMALIZED_NEWLINE_RE = /\r\n?/g;
  var NULL_RE = /\0/g;
  function normalize(state) {
  	let str = state.src;
  	if (str.indexOf("\r") >= 0) str = str.replace(UNNORMALIZED_NEWLINE_RE, "\n");
  	if (str.indexOf("\0") >= 0) str = str.replace(NULL_RE, "�");
  	state.src = str;
  }
  // src/rules_core/block.ts
  function block(state) {
  	let token;
  	if (state.inlineMode) {
  		token = new state.Token("inline", "", 0);
  		token.content = state.src;
  		token.map = [0, 1];
  		token.children = [];
  		state.tokens.push(token);
  	} else state.md.block.parse(state.src, state.md, state.env, state.tokens);
  }
  // src/rules_core/strip_references.ts
  function strip_references(state) {
  	const tokens = state.tokens;
  	let last = 0;
  	for (let curr = 0; curr < tokens.length; curr++) {
  		if (tokens[curr].type === "reference_definition") continue;
  		if (curr !== last) tokens[last] = tokens[curr];
  		last++;
  	}
  	if (tokens.length !== last) tokens.length = last;
  }
  // src/rules_core/inline.ts
  function inline(state) {
  	var _state$env;
  	const tokens = state.tokens;
  	if ((_state$env = state.env) === null || _state$env === void 0 ? void 0 : _state$env.references) state.env.referenceBudget = Math.max(1e5, state.src.length);
  	for (let i = 0, l = tokens.length; i < l; i++) {
  		const tok = tokens[i];
  		if (tok.type === "inline") state.md.inline.parse(tok.content, state.md, state.env, tok.children);
  	}
  }
  // src/rules_core/linkify.ts
  function isLinkOpen$1(str) {
  	return /^<a[>\s]/i.test(str);
  }
  function isLinkClose$1(str) {
  	return /^<\/a\s*>/i.test(str);
  }
  function linkify$1(state) {
  	const blockTokens = state.tokens;
  	if (!state.md.options.linkify) return;
  	for (let j = 0, l = blockTokens.length; j < l; j++) {
  		if (blockTokens[j].type !== "inline" || !state.md.linkify.test(blockTokens[j].content)) continue;
  		const tokens = blockTokens[j].children;
  		const replacements = [];
  		let htmlLinkLevel = 0;
  		for (let i = tokens.length - 1; i >= 0; i--) {
  			const currentToken = tokens[i];
  			if (currentToken.type === "link_close") {
  				i--;
  				while (tokens[i].level !== currentToken.level && tokens[i].type !== "link_open") i--;
  				continue;
  			}
  			if (currentToken.type === "html_inline") {
  				if (isLinkOpen$1(currentToken.content) && htmlLinkLevel > 0) htmlLinkLevel--;
  				if (isLinkClose$1(currentToken.content)) htmlLinkLevel++;
  			}
  			if (htmlLinkLevel > 0) continue;
  			if (currentToken.type === "text" && state.md.linkify.test(currentToken.content)) {
  				const text = currentToken.content;
  				let links = state.md.linkify.match(text);
  				const nodes = [];
  				let level = currentToken.level;
  				let lastPos = 0;
  				if (links.length > 0 && links[0].index === 0 && i > 0 && tokens[i - 1].type === "text_special") links = links.slice(1);
  				for (let ln = 0; ln < links.length; ln++) {
  					const url = links[ln].url;
  					const fullUrl = state.md.normalizeLink(url);
  					if (!state.md.validateLink(fullUrl)) continue;
  					let urlText = links[ln].text;
  					if (!links[ln].schema) urlText = state.md.normalizeLinkText(`http://${urlText}`).replace(/^http:\/\//, "");
  					else if (links[ln].schema === "mailto:" && !/^mailto:/i.test(urlText)) urlText = state.md.normalizeLinkText(`mailto:${urlText}`).replace(/^mailto:/, "");
  					else urlText = state.md.normalizeLinkText(urlText);
  					const pos = links[ln].index;
  					if (pos > lastPos) {
  						const token = new state.Token("text", "", 0);
  						token.content = text.slice(lastPos, pos);
  						token.level = level;
  						nodes.push(token);
  					}
  					const token_o = new state.Token("link_open", "a", 1);
  					token_o.attrs = [["href", fullUrl]];
  					token_o.level = level++;
  					token_o.markup = "linkify";
  					token_o.info = "auto";
  					nodes.push(token_o);
  					const token_t = new state.Token("text", "", 0);
  					token_t.content = urlText;
  					token_t.level = level;
  					nodes.push(token_t);
  					const token_c = new state.Token("link_close", "a", -1);
  					token_c.level = --level;
  					token_c.markup = "linkify";
  					token_c.info = "auto";
  					nodes.push(token_c);
  					lastPos = links[ln].lastIndex;
  				}
  				if (lastPos < text.length) {
  					const token = new state.Token("text", "", 0);
  					token.content = text.slice(lastPos);
  					token.level = level;
  					nodes.push(token);
  				}
  				replacements.push({
  					index: i,
  					nodes
  				});
  			}
  		}
  		if (replacements.length > 0) {
  			let newTokensLength = tokens.length;
  			for (const replacement of replacements) newTokensLength += replacement.nodes.length - 1;
  			const newTokens = new Array(newTokensLength);
  			let replacementIndex = 0;
  			let newTokenIndex = 0;
  			replacements.reverse();
  			for (let i = 0; i < tokens.length; i++) {
  				const replacement = replacements[replacementIndex];
  				if ((replacement === null || replacement === void 0 ? void 0 : replacement.index) === i) {
  					for (const node of replacement.nodes) newTokens[newTokenIndex++] = node;
  					replacementIndex++;
  				} else newTokens[newTokenIndex++] = tokens[i];
  			}
  			blockTokens[j].children = newTokens;
  		}
  	}
  }
  // src/rules_core/replacements.ts
  var RARE_RE = /\+-|\.\.|\?\?\?\?|!!!!|,,|--/;
  var SCOPED_ABBR_TEST_RE = /\((c|tm|r)\)/i;
  var SCOPED_ABBR_RE = /\((c|tm|r)\)/gi;
  var SCOPED_ABBR = {
  	c: "©",
  	r: "®",
  	tm: "™"
  };
  function replaceFn(match, name) {
  	return SCOPED_ABBR[name.toLowerCase()];
  }
  function replace_scoped(inlineTokens) {
  	let inside_autolink = 0;
  	for (let i = inlineTokens.length - 1; i >= 0; i--) {
  		const token = inlineTokens[i];
  		if (token.type === "text" && !inside_autolink) token.content = token.content.replace(SCOPED_ABBR_RE, replaceFn);
  		if (token.type === "link_open" && token.info === "auto") inside_autolink--;
  		if (token.type === "link_close" && token.info === "auto") inside_autolink++;
  	}
  }
  function replace_rare(inlineTokens) {
  	let inside_autolink = 0;
  	for (let i = inlineTokens.length - 1; i >= 0; i--) {
  		const token = inlineTokens[i];
  		if (token.type === "text" && !inside_autolink) {
  			if (RARE_RE.test(token.content)) token.content = token.content.replace(/\+-/g, "±").replace(/\.{2,}/g, "…").replace(/([?!])…/g, "$1..").replace(/([?!]){4,}/g, "$1$1$1").replace(/,{2,}/g, ",").replace(/(^|[^-])---(?=[^-]|$)/gm, "$1—").replace(/(^|\s)--(?=\s|$)/gm, "$1–").replace(/(^|[^-\s])--(?=[^-\s]|$)/gm, "$1–");
  		}
  		if (token.type === "link_open" && token.info === "auto") inside_autolink--;
  		if (token.type === "link_close" && token.info === "auto") inside_autolink++;
  	}
  }
  function replace(state) {
  	let blkIdx;
  	if (!state.md.options.typographer) return;
  	for (blkIdx = state.tokens.length - 1; blkIdx >= 0; blkIdx--) {
  		if (state.tokens[blkIdx].type !== "inline") continue;
  		if (SCOPED_ABBR_TEST_RE.test(state.tokens[blkIdx].content)) replace_scoped(state.tokens[blkIdx].children);
  		if (RARE_RE.test(state.tokens[blkIdx].content)) replace_rare(state.tokens[blkIdx].children);
  	}
  }
  // src/rules_core/smartquotes.ts
  var QUOTE_TEST_RE = /['"]/;
  var QUOTE_RE = /['"]/g;
  var APOSTROPHE = "’";
  var MAX_OPENERS = 1e3;
  function truncateStack(stack, heads, length) {
  	while (stack.length > length) {
  		const item = stack.pop();
  		if (item.isSingleQuote) heads.single = item.prevSameQuoteIdx;
  		else heads.double = item.prevSameQuoteIdx;
  	}
  }
  function addReplacement(replacements, tokenIdx, pos, ch) {
  	if (!replacements[tokenIdx]) replacements[tokenIdx] = [];
  	replacements[tokenIdx].push({
  		pos,
  		ch
  	});
  }
  function applyReplacements(str, replacements) {
  	let result = "";
  	let lastPos = 0;
  	replacements.sort((a, b) => a.pos - b.pos);
  	for (let i = 0; i < replacements.length; i++) {
  		const replacement = replacements[i];
  		result += str.slice(lastPos, replacement.pos) + replacement.ch;
  		lastPos = replacement.pos + 1;
  	}
  	return result + str.slice(lastPos);
  }
  function process_inlines(tokens, state) {
  	let j;
  	const stack = [];
  	const heads = {
  		single: -1,
  		double: -1
  	};
  	const replacements = {};
  	for (let i = 0; i < tokens.length; i++) {
  		const token = tokens[i];
  		const thisLevel = tokens[i].level;
  		for (j = stack.length - 1; j >= 0; j--) if (stack[j].level <= thisLevel) break;
  		truncateStack(stack, heads, j + 1);
  		if (token.type !== "text") continue;
  		const text = token.content;
  		let pos = 0;
  		const max = text.length;
  		OUTER: while (pos < max) {
  			QUOTE_RE.lastIndex = pos;
  			const t = QUOTE_RE.exec(text);
  			if (!t) break;
  			let canOpen = true;
  			let canClose = true;
  			pos = t.index + 1;
  			const isSingle = t[0] === "'";
  			let lastChar = 32;
  			if (t.index - 1 >= 0) lastChar = text.charCodeAt(t.index - 1);
  			else for (j = i - 1; j >= 0; j--) {
  				if (tokens[j].type === "softbreak" || tokens[j].type === "hardbreak") break;
  				if (!tokens[j].content) continue;
  				lastChar = tokens[j].content.charCodeAt(tokens[j].content.length - 1);
  				break;
  			}
  			let nextChar = 32;
  			if (pos < max) nextChar = text.charCodeAt(pos);
  			else for (j = i + 1; j < tokens.length; j++) {
  				if (tokens[j].type === "softbreak" || tokens[j].type === "hardbreak") break;
  				if (!tokens[j].content) continue;
  				nextChar = tokens[j].content.charCodeAt(0);
  				break;
  			}
  			const isLastPunctChar = isPunctCharCode(lastChar);
  			const isNextPunctChar = isPunctCharCode(nextChar);
  			const isLastWhiteSpace = isWhiteSpace(lastChar);
  			const isNextWhiteSpace = isWhiteSpace(nextChar);
  			if (isNextWhiteSpace) canOpen = false;
  			else if (isNextPunctChar) {
  				if (!(isLastWhiteSpace || isLastPunctChar)) canOpen = false;
  			}
  			if (isLastWhiteSpace) canClose = false;
  			else if (isLastPunctChar) {
  				if (!(isNextWhiteSpace || isNextPunctChar)) canClose = false;
  			}
  			if (nextChar === 34 && t[0] === "\"") {
  				if (lastChar >= 48 && lastChar <= 57) canClose = canOpen = false;
  			}
  			if (canOpen && canClose) {
  				canOpen = isLastPunctChar;
  				canClose = isNextPunctChar;
  			}
  			if (!canOpen && !canClose) {
  				if (isSingle) addReplacement(replacements, i, t.index, APOSTROPHE);
  				continue;
  			}
  			if (canClose) {
  				j = isSingle ? heads.single : heads.double;
  				if (j >= 0 && stack[j].level === thisLevel) {
  					const item = stack[j];
  					let openQuote;
  					let closeQuote;
  					if (isSingle) {
  						openQuote = state.md.options.quotes[2];
  						closeQuote = state.md.options.quotes[3];
  					} else {
  						openQuote = state.md.options.quotes[0];
  						closeQuote = state.md.options.quotes[1];
  					}
  					addReplacement(replacements, i, t.index, closeQuote);
  					addReplacement(replacements, item.tokenIdx, item.contentPos, openQuote);
  					truncateStack(stack, heads, j);
  					continue OUTER;
  				}
  			}
  			if (canOpen) {
  				if (stack.length >= MAX_OPENERS) return;
  				stack.push({
  					tokenIdx: i,
  					contentPos: t.index,
  					isSingleQuote: isSingle,
  					level: thisLevel,
  					prevSameQuoteIdx: isSingle ? heads.single : heads.double
  				});
  				if (isSingle) heads.single = stack.length - 1;
  				else heads.double = stack.length - 1;
  			} else if (canClose && isSingle) addReplacement(replacements, i, t.index, APOSTROPHE);
  		}
  	}
  	Object.keys(replacements).forEach(function(tokenIdx) {
  		const idx = Number(tokenIdx);
  		tokens[idx].content = applyReplacements(tokens[idx].content, replacements[tokenIdx]);
  	});
  }
  function smartquotes(state) {
  	if (!state.md.options.typographer) return;
  	for (let blkIdx = state.tokens.length - 1; blkIdx >= 0; blkIdx--) {
  		if (state.tokens[blkIdx].type !== "inline" || !QUOTE_TEST_RE.test(state.tokens[blkIdx].content)) continue;
  		process_inlines(state.tokens[blkIdx].children, state);
  	}
  }
  // src/rules_core/text_join.ts
  function join_alt(tokens) {
  	let curr, last;
  	const max = tokens.length;
  	for (curr = 0; curr < max; curr++) if (tokens[curr].type === "text_special") tokens[curr].type = "text";
  	for (curr = last = 0; curr < max; curr++) if (tokens[curr].type === "text" && curr + 1 < max && tokens[curr + 1].type === "text") tokens[curr + 1].content = tokens[curr].content + tokens[curr + 1].content;
  	else {
  		if (curr !== last) tokens[last] = tokens[curr];
  		last++;
  	}
  	if (curr !== last) tokens.length = last;
  }
  function text_join(state) {
  	let curr, last;
  	const blockTokens = state.tokens;
  	const l = blockTokens.length;
  	for (let j = 0; j < l; j++) {
  		if (blockTokens[j].type !== "inline") continue;
  		const tokens = blockTokens[j].children;
  		const max = tokens.length;
  		for (curr = 0; curr < max; curr++) {
  			if (tokens[curr].type === "text_special") tokens[curr].type = "text";
  			if (tokens[curr].children) join_alt(tokens[curr].children);
  		}
  		for (curr = last = 0; curr < max; curr++) if (tokens[curr].type === "text" && curr + 1 < max && tokens[curr + 1].type === "text") tokens[curr + 1].content = tokens[curr].content + tokens[curr + 1].content;
  		else {
  			if (curr !== last) tokens[last] = tokens[curr];
  			last++;
  		}
  		if (curr !== last) tokens.length = last;
  	}
  }
  // src/parser_core.ts
  var _rules$2 = [
  	["normalize", normalize],
  	["block", block],
  	["strip_references", strip_references],
  	["inline", inline],
  	["linkify", linkify$1],
  	["replacements", replace],
  	["smartquotes", smartquotes],
  	["text_join", text_join]
  ];
  /**
  * Top-level rules executor. Glues block/inline parsers and does intermediate
  * transformations.
  */
  var ParserCore = class {
  	constructor() {
  		_defineProperty(
  			this,
  			/**
  			* {@link Ruler} instance. Keep configuration of core rules.
  			*/
  			"ruler",
  			new Ruler()
  		);
  		_defineProperty(this, "State", StateCore);
  		for (let i = 0; i < _rules$2.length; i++) this.ruler.push(_rules$2[i][0], _rules$2[i][1]);
  	}
  	/**
  	* Executes core chain rules.
  	*/
  	process(state) {
  		const rules = this.ruler.getRules("");
  		for (let i = 0, l = rules.length; i < l; i++) rules[i](state);
  	}
  };
  // src/rules_block/state_block.ts
  /** Mutable state passed to block rules while tokenizing a source document. */
  var StateBlock = class {
  	constructor(src, md, env, tokens) {
  		_defineProperty(this, "bMarks", []);
  		_defineProperty(this, "eMarks", []);
  		_defineProperty(this, "tShift", []);
  		_defineProperty(this, "sCount", []);
  		_defineProperty(this, "bsCount", []);
  		_defineProperty(this, "blkIndent", 0);
  		_defineProperty(this, "line", 0);
  		_defineProperty(this, "lineMax", 0);
  		_defineProperty(this, "tight", false);
  		_defineProperty(this, "listIndent", -1);
  		_defineProperty(this, "parentType", "root");
  		_defineProperty(this, "level", 0);
  		_defineProperty(this, "Token", Token);
  		this.src = src;
  		this.md = md;
  		this.env = env;
  		this.tokens = tokens;
  		const s = this.src;
  		for (let start = 0, pos = 0, indent = 0, offset = 0, len = s.length, indent_found = false; pos < len; pos++) {
  			const ch = s.charCodeAt(pos);
  			if (!indent_found) {
  				if (isSpace(ch)) {
  					indent++;
  					if (ch === 9) offset += 4 - offset % 4;
  					else offset++;
  					continue;
  				} else indent_found = true;
  			}
  			if (ch === 10 || pos === len - 1) {
  				if (ch !== 10) pos++;
  				this.bMarks.push(start);
  				this.eMarks.push(pos);
  				this.tShift.push(indent);
  				this.sCount.push(offset);
  				this.bsCount.push(0);
  				indent_found = false;
  				indent = 0;
  				offset = 0;
  				start = pos + 1;
  			}
  		}
  		this.bMarks.push(s.length);
  		this.eMarks.push(s.length);
  		this.tShift.push(0);
  		this.sCount.push(0);
  		this.bsCount.push(0);
  		this.lineMax = this.bMarks.length - 1;
  	}
  	push(type, tag, nesting) {
  		const token = new Token(type, tag, nesting);
  		token.block = true;
  		if (nesting < 0) this.level--;
  		token.level = this.level;
  		if (nesting > 0) this.level++;
  		this.tokens.push(token);
  		return token;
  	}
  	isEmpty(line) {
  		return this.bMarks[line] + this.tShift[line] >= this.eMarks[line];
  	}
  	skipEmptyLines(from) {
  		for (let max = this.lineMax; from < max; from++) if (this.bMarks[from] + this.tShift[from] < this.eMarks[from]) break;
  		return from;
  	}
  	skipSpaces(pos) {
  		for (let max = this.src.length; pos < max; pos++) if (!isSpace(this.src.charCodeAt(pos))) break;
  		return pos;
  	}
  	skipSpacesBack(pos, min) {
  		if (pos <= min) return pos;
  		while (pos > min) if (!isSpace(this.src.charCodeAt(--pos))) return pos + 1;
  		return pos;
  	}
  	skipChars(pos, code) {
  		for (let max = this.src.length; pos < max; pos++) if (this.src.charCodeAt(pos) !== code) break;
  		return pos;
  	}
  	skipCharsBack(pos, code, min) {
  		if (pos <= min) return pos;
  		while (pos > min) if (code !== this.src.charCodeAt(--pos)) return pos + 1;
  		return pos;
  	}
  	getLines(begin, end, indent, keepLastLF) {
  		if (begin >= end) return "";
  		const queue = new Array(end - begin);
  		for (let i = 0, line = begin; line < end; line++, i++) {
  			let lineIndent = 0;
  			const lineStart = this.bMarks[line];
  			let first = lineStart;
  			let last;
  			if (line + 1 < end || keepLastLF) last = this.eMarks[line] + 1;
  			else last = this.eMarks[line];
  			while (first < last && lineIndent < indent) {
  				const ch = this.src.charCodeAt(first);
  				if (isSpace(ch)) {
  					if (ch === 9) lineIndent += 4 - (lineIndent + this.bsCount[line]) % 4;
  					else lineIndent++;
  				} else if (first - lineStart < this.tShift[line]) lineIndent++;
  				else break;
  				first++;
  			}
  			if (lineIndent > indent) queue[i] = new Array(lineIndent - indent + 1).join(" ") + this.src.slice(first, last);
  			else queue[i] = this.src.slice(first, last);
  		}
  		return queue.join("");
  	}
  };
  // src/rules_block/table.ts
  function getLine(state, line) {
  	const pos = state.bMarks[line] + state.tShift[line];
  	const max = state.eMarks[line];
  	return state.src.slice(pos, max);
  }
  function escapedSplit(str) {
  	const result = [];
  	const max = str.length;
  	let pos = 0;
  	let ch = str.charCodeAt(pos);
  	let isEscaped = false;
  	let lastPos = 0;
  	let current = "";
  	while (pos < max) {
  		if (ch === 124) {
  			if (!isEscaped) {
  				result.push(current + str.substring(lastPos, pos));
  				current = "";
  				lastPos = pos + 1;
  			} else {
  				current += str.substring(lastPos, pos - 1);
  				lastPos = pos;
  			}
  		}
  		isEscaped = ch === 92;
  		pos++;
  		ch = str.charCodeAt(pos);
  	}
  	result.push(current + str.substring(lastPos));
  	return result;
  }
  function table(state, startLine, endLine, silent) {
  	var _state$env, _state$env2, _state$env2$tableCell;
  	if (startLine + 2 > endLine) return false;
  	let nextLine = startLine + 1;
  	if (state.sCount[nextLine] < state.blkIndent) return false;
  	if (state.sCount[nextLine] - state.blkIndent >= 4) return false;
  	let pos = state.bMarks[nextLine] + state.tShift[nextLine];
  	if (pos >= state.eMarks[nextLine]) return false;
  	const firstCh = state.src.charCodeAt(pos++);
  	if (firstCh !== 124 && firstCh !== 45 && firstCh !== 58) return false;
  	if (pos >= state.eMarks[nextLine]) return false;
  	const secondCh = state.src.charCodeAt(pos++);
  	if (secondCh !== 124 && secondCh !== 45 && secondCh !== 58 && !isSpace(secondCh)) return false;
  	if (firstCh === 45 && isSpace(secondCh)) return false;
  	while (pos < state.eMarks[nextLine]) {
  		const ch = state.src.charCodeAt(pos);
  		if (ch !== 124 && ch !== 45 && ch !== 58 && !isSpace(ch)) return false;
  		pos++;
  	}
  	let lineText = getLine(state, startLine + 1);
  	let columns = lineText.split("|");
  	const aligns = [];
  	for (let i = 0; i < columns.length; i++) {
  		const t = columns[i].trim();
  		if (!t) {
  			if (i === 0 || i === columns.length - 1) continue;
  			else return false;
  		}
  		if (!/^:?-+:?$/.test(t)) return false;
  		if (t.charCodeAt(t.length - 1) === 58) aligns.push(t.charCodeAt(0) === 58 ? "center" : "right");
  		else if (t.charCodeAt(0) === 58) aligns.push("left");
  		else aligns.push("");
  	}
  	lineText = getLine(state, startLine).trim();
  	if (lineText.indexOf("|") === -1) return false;
  	if (state.sCount[startLine] - state.blkIndent >= 4) return false;
  	columns = escapedSplit(lineText);
  	if (columns.length && columns[0] === "") columns.shift();
  	if (columns.length && columns[columns.length - 1] === "") columns.pop();
  	const columnCount = columns.length;
  	if (columnCount === 0 || columnCount !== aligns.length) return false;
  	if (silent) return true;
  	(_state$env = state.env) !== null && _state$env !== void 0 || (state.env = {});
  	(_state$env2$tableCell = (_state$env2 = state.env).tableCellBudget) !== null && _state$env2$tableCell !== void 0 || (_state$env2.tableCellBudget = 1e5);
  	const oldParentType = state.parentType;
  	state.parentType = "table";
  	const terminatorRules = state.md.block.ruler.getRules("blockquote");
  	const token_to = state.push("table_open", "table", 1);
  	const tableLines = [startLine, 0];
  	token_to.map = tableLines;
  	const token_tho = state.push("thead_open", "thead", 1);
  	token_tho.map = [startLine, startLine + 1];
  	const token_htro = state.push("tr_open", "tr", 1);
  	token_htro.map = [startLine, startLine + 1];
  	for (let i = 0; i < columns.length; i++) {
  		const token_ho = state.push("th_open", "th", 1);
  		if (aligns[i]) token_ho.attrs = [["style", `text-align:${aligns[i]}`]];
  		const token_il = state.push("inline", "", 0);
  		token_il.content = columns[i].trim();
  		token_il.children = [];
  		state.push("th_close", "th", -1);
  	}
  	state.push("tr_close", "tr", -1);
  	state.push("thead_close", "thead", -1);
  	let tbodyLines;
  	for (nextLine = startLine + 2; nextLine < endLine; nextLine++) {
  		if (state.sCount[nextLine] < state.blkIndent) break;
  		let terminate = false;
  		for (let i = 0, l = terminatorRules.length; i < l; i++) if (terminatorRules[i](state, nextLine, endLine, true)) {
  			terminate = true;
  			break;
  		}
  		if (terminate) break;
  		lineText = getLine(state, nextLine).trim();
  		if (!lineText) break;
  		if (state.sCount[nextLine] - state.blkIndent >= 4) break;
  		columns = escapedSplit(lineText);
  		if (columns.length && columns[0] === "") columns.shift();
  		if (columns.length && columns[columns.length - 1] === "") columns.pop();
  		const missingCells = Math.max(0, columnCount - columns.length);
  		if (missingCells > state.env.tableCellBudget) break;
  		state.env.tableCellBudget -= missingCells;
  		if (nextLine === startLine + 2) {
  			const token_tbo = state.push("tbody_open", "tbody", 1);
  			token_tbo.map = tbodyLines = [startLine + 2, 0];
  		}
  		const token_tro = state.push("tr_open", "tr", 1);
  		token_tro.map = [nextLine, nextLine + 1];
  		for (let i = 0; i < columnCount; i++) {
  			const token_tdo = state.push("td_open", "td", 1);
  			if (aligns[i]) token_tdo.attrs = [["style", `text-align:${aligns[i]}`]];
  			const token_il = state.push("inline", "", 0);
  			token_il.content = columns[i] ? columns[i].trim() : "";
  			token_il.children = [];
  			state.push("td_close", "td", -1);
  		}
  		state.push("tr_close", "tr", -1);
  	}
  	if (tbodyLines) {
  		state.push("tbody_close", "tbody", -1);
  		tbodyLines[1] = nextLine;
  	}
  	state.push("table_close", "table", -1);
  	tableLines[1] = nextLine;
  	state.parentType = oldParentType;
  	state.line = nextLine;
  	return true;
  }
  // src/rules_block/code.ts
  function code(state, startLine, endLine) {
  	if (state.sCount[startLine] - state.blkIndent < 4) return false;
  	let nextLine = startLine + 1;
  	let last = nextLine;
  	while (nextLine < endLine) {
  		if (state.isEmpty(nextLine)) {
  			nextLine++;
  			continue;
  		}
  		if (state.sCount[nextLine] - state.blkIndent >= 4) {
  			nextLine++;
  			last = nextLine;
  			continue;
  		}
  		break;
  	}
  	state.line = last;
  	const token = state.push("code_block", "code", 0);
  	token.content = state.getLines(startLine, last, 4 + state.blkIndent, false) + "\n";
  	token.map = [startLine, state.line];
  	return true;
  }
  // src/rules_block/fence.ts
  function fence(state, startLine, endLine, silent) {
  	let pos = state.bMarks[startLine] + state.tShift[startLine];
  	let max = state.eMarks[startLine];
  	if (state.sCount[startLine] - state.blkIndent >= 4) return false;
  	if (pos + 3 > max) return false;
  	const marker = state.src.charCodeAt(pos);
  	if (marker !== 126 && marker !== 96) return false;
  	let mem = pos;
  	pos = state.skipChars(pos, marker);
  	let len = pos - mem;
  	if (len < 3) return false;
  	const markup = state.src.slice(mem, pos);
  	const params = state.src.slice(pos, max);
  	if (marker === 96) {
  		if (params.indexOf(String.fromCharCode(marker)) >= 0) return false;
  	}
  	if (silent) return true;
  	let nextLine = startLine;
  	let haveEndMarker = false;
  	for (;;) {
  		nextLine++;
  		if (nextLine >= endLine) break;
  		pos = mem = state.bMarks[nextLine] + state.tShift[nextLine];
  		max = state.eMarks[nextLine];
  		if (pos < max && state.sCount[nextLine] < state.blkIndent) break;
  		if (state.src.charCodeAt(pos) !== marker) continue;
  		if (state.sCount[nextLine] - state.blkIndent >= 4) continue;
  		pos = state.skipChars(pos, marker);
  		if (pos - mem < len) continue;
  		pos = state.skipSpaces(pos);
  		if (pos < max) continue;
  		haveEndMarker = true;
  		break;
  	}
  	len = state.sCount[startLine];
  	state.line = nextLine + (haveEndMarker ? 1 : 0);
  	const token = state.push("fence", "code", 0);
  	token.info = params;
  	token.content = state.getLines(startLine + 1, nextLine, len, true);
  	token.markup = markup;
  	token.map = [startLine, state.line];
  	return true;
  }
  // src/rules_block/blockquote.ts
  function blockquote(state, startLine, endLine, silent) {
  	let pos = state.bMarks[startLine] + state.tShift[startLine];
  	let max = state.eMarks[startLine];
  	const oldLineMax = state.lineMax;
  	if (state.sCount[startLine] - state.blkIndent >= 4) return false;
  	if (state.src.charCodeAt(pos) !== 62) return false;
  	if (silent) return true;
  	const oldBMarks = [];
  	const oldBSCount = [];
  	const oldSCount = [];
  	const oldTShift = [];
  	const terminatorRules = state.md.block.ruler.getRules("blockquote");
  	const oldParentType = state.parentType;
  	state.parentType = "blockquote";
  	let lastLineEmpty = false;
  	let nextLine;
  	for (nextLine = startLine; nextLine < endLine; nextLine++) {
  		const isOutdented = state.sCount[nextLine] < state.blkIndent;
  		pos = state.bMarks[nextLine] + state.tShift[nextLine];
  		max = state.eMarks[nextLine];
  		if (pos >= max) break;
  		if (state.src.charCodeAt(pos++) === 62 && !isOutdented) {
  			let initial = state.sCount[nextLine] + 1;
  			let spaceAfterMarker;
  			let adjustTab;
  			if (state.src.charCodeAt(pos) === 32) {
  				pos++;
  				initial++;
  				adjustTab = false;
  				spaceAfterMarker = true;
  			} else if (state.src.charCodeAt(pos) === 9) {
  				spaceAfterMarker = true;
  				if ((state.bsCount[nextLine] + initial) % 4 === 3) {
  					pos++;
  					initial++;
  					adjustTab = false;
  				} else adjustTab = true;
  			} else spaceAfterMarker = false;
  			let offset = initial;
  			oldBMarks.push(state.bMarks[nextLine]);
  			state.bMarks[nextLine] = pos;
  			while (pos < max) {
  				const ch = state.src.charCodeAt(pos);
  				if (isSpace(ch)) {
  					if (ch === 9) offset += 4 - (offset + state.bsCount[nextLine] + (adjustTab ? 1 : 0)) % 4;
  					else offset++;
  				} else break;
  				pos++;
  			}
  			lastLineEmpty = pos >= max;
  			oldBSCount.push(state.bsCount[nextLine]);
  			state.bsCount[nextLine] = state.sCount[nextLine] + 1 + (spaceAfterMarker ? 1 : 0);
  			oldSCount.push(state.sCount[nextLine]);
  			state.sCount[nextLine] = offset - initial;
  			oldTShift.push(state.tShift[nextLine]);
  			state.tShift[nextLine] = pos - state.bMarks[nextLine];
  			continue;
  		}
  		if (lastLineEmpty) break;
  		let terminate = false;
  		for (let i = 0, l = terminatorRules.length; i < l; i++) if (terminatorRules[i](state, nextLine, endLine, true)) {
  			terminate = true;
  			break;
  		}
  		if (terminate) {
  			state.lineMax = nextLine;
  			if (state.blkIndent !== 0) {
  				oldBMarks.push(state.bMarks[nextLine]);
  				oldBSCount.push(state.bsCount[nextLine]);
  				oldTShift.push(state.tShift[nextLine]);
  				oldSCount.push(state.sCount[nextLine]);
  				state.sCount[nextLine] -= state.blkIndent;
  			}
  			break;
  		}
  		oldBMarks.push(state.bMarks[nextLine]);
  		oldBSCount.push(state.bsCount[nextLine]);
  		oldTShift.push(state.tShift[nextLine]);
  		oldSCount.push(state.sCount[nextLine]);
  		state.sCount[nextLine] = -1;
  	}
  	const oldIndent = state.blkIndent;
  	state.blkIndent = 0;
  	const token_o = state.push("blockquote_open", "blockquote", 1);
  	token_o.markup = ">";
  	const lines = [startLine, 0];
  	token_o.map = lines;
  	state.md.block.tokenize(state, startLine, nextLine);
  	const token_c = state.push("blockquote_close", "blockquote", -1);
  	token_c.markup = ">";
  	state.lineMax = oldLineMax;
  	state.parentType = oldParentType;
  	lines[1] = state.line;
  	for (let i = 0; i < oldTShift.length; i++) {
  		state.bMarks[i + startLine] = oldBMarks[i];
  		state.tShift[i + startLine] = oldTShift[i];
  		state.sCount[i + startLine] = oldSCount[i];
  		state.bsCount[i + startLine] = oldBSCount[i];
  	}
  	state.blkIndent = oldIndent;
  	return true;
  }
  // src/rules_block/hr.ts
  function hr(state, startLine, endLine, silent) {
  	const max = state.eMarks[startLine];
  	if (state.sCount[startLine] - state.blkIndent >= 4) return false;
  	let pos = state.bMarks[startLine] + state.tShift[startLine];
  	const marker = state.src.charCodeAt(pos++);
  	if (marker !== 42 && marker !== 45 && marker !== 95) return false;
  	let cnt = 1;
  	while (pos < max) {
  		const ch = state.src.charCodeAt(pos++);
  		if (ch !== marker && !isSpace(ch)) return false;
  		if (ch === marker) cnt++;
  	}
  	if (cnt < 3) return false;
  	if (silent) return true;
  	state.line = startLine + 1;
  	const token = state.push("hr", "hr", 0);
  	token.map = [startLine, state.line];
  	token.markup = Array(cnt + 1).join(String.fromCharCode(marker));
  	return true;
  }
  // src/rules_block/list.ts
  function skipBulletListMarker(state, startLine) {
  	const max = state.eMarks[startLine];
  	let pos = state.bMarks[startLine] + state.tShift[startLine];
  	const marker = state.src.charCodeAt(pos++);
  	if (marker !== 42 && marker !== 45 && marker !== 43) return -1;
  	if (pos < max) {
  		if (!isSpace(state.src.charCodeAt(pos))) return -1;
  	}
  	return pos;
  }
  function skipOrderedListMarker(state, startLine) {
  	const start = state.bMarks[startLine] + state.tShift[startLine];
  	const max = state.eMarks[startLine];
  	let pos = start;
  	if (pos + 1 >= max) return -1;
  	let ch = state.src.charCodeAt(pos++);
  	if (ch < 48 || ch > 57) return -1;
  	for (;;) {
  		if (pos >= max) return -1;
  		ch = state.src.charCodeAt(pos++);
  		if (ch >= 48 && ch <= 57) {
  			if (pos - start >= 10) return -1;
  			continue;
  		}
  		if (ch === 41 || ch === 46) break;
  		return -1;
  	}
  	if (pos < max) {
  		ch = state.src.charCodeAt(pos);
  		if (!isSpace(ch)) return -1;
  	}
  	return pos;
  }
  function markTightParagraphs(state, idx) {
  	const level = state.level + 2;
  	for (let i = idx + 2, l = state.tokens.length - 2; i < l; i++) if (state.tokens[i].level === level && state.tokens[i].type === "paragraph_open") {
  		state.tokens[i + 2].hidden = true;
  		state.tokens[i].hidden = true;
  		i += 2;
  	}
  }
  function list(state, startLine, endLine, silent) {
  	let max, pos, start, token;
  	let nextLine = startLine;
  	let tight = true;
  	if (state.sCount[nextLine] - state.blkIndent >= 4) return false;
  	if (state.listIndent >= 0 && state.sCount[nextLine] - state.listIndent >= 4 && state.sCount[nextLine] < state.blkIndent) return false;
  	let isTerminatingParagraph = false;
  	if (silent && state.parentType === "paragraph") {
  		if (state.sCount[nextLine] >= state.blkIndent) isTerminatingParagraph = true;
  	}
  	let isOrdered;
  	let markerValue;
  	let posAfterMarker;
  	if ((posAfterMarker = skipOrderedListMarker(state, nextLine)) >= 0) {
  		isOrdered = true;
  		start = state.bMarks[nextLine] + state.tShift[nextLine];
  		markerValue = Number(state.src.slice(start, posAfterMarker - 1));
  		if (isTerminatingParagraph && markerValue !== 1) return false;
  	} else if ((posAfterMarker = skipBulletListMarker(state, nextLine)) >= 0) isOrdered = false;
  	else return false;
  	if (isTerminatingParagraph) {
  		if (state.skipSpaces(posAfterMarker) >= state.eMarks[nextLine]) return false;
  	}
  	if (silent) return true;
  	const markerCharCode = state.src.charCodeAt(posAfterMarker - 1);
  	const listTokIdx = state.tokens.length;
  	if (isOrdered) {
  		token = state.push("ordered_list_open", "ol", 1);
  		if (markerValue !== 1) token.attrs = [["start", markerValue]];
  	} else token = state.push("bullet_list_open", "ul", 1);
  	const listLines = [nextLine, 0];
  	token.map = listLines;
  	token.markup = String.fromCharCode(markerCharCode);
  	let prevEmptyEnd = false;
  	const terminatorRules = state.md.block.ruler.getRules("list");
  	const oldParentType = state.parentType;
  	state.parentType = "list";
  	while (nextLine < endLine) {
  		pos = posAfterMarker;
  		max = state.eMarks[nextLine];
  		const initial = state.sCount[nextLine] + posAfterMarker - (state.bMarks[nextLine] + state.tShift[nextLine]);
  		let offset = initial;
  		while (pos < max) {
  			const ch = state.src.charCodeAt(pos);
  			if (ch === 9) offset += 4 - (offset + state.bsCount[nextLine]) % 4;
  			else if (ch === 32) offset++;
  			else break;
  			pos++;
  		}
  		const contentStart = pos;
  		let indentAfterMarker;
  		if (contentStart >= max) indentAfterMarker = 1;
  		else indentAfterMarker = offset - initial;
  		if (indentAfterMarker > 4) indentAfterMarker = 1;
  		const indent = initial + indentAfterMarker;
  		token = state.push("list_item_open", "li", 1);
  		token.markup = String.fromCharCode(markerCharCode);
  		const itemLines = [nextLine, 0];
  		token.map = itemLines;
  		if (isOrdered) token.info = state.src.slice(start, posAfterMarker - 1);
  		const oldTight = state.tight;
  		const oldTShift = state.tShift[nextLine];
  		const oldSCount = state.sCount[nextLine];
  		const oldListIndent = state.listIndent;
  		state.listIndent = state.blkIndent;
  		state.blkIndent = indent;
  		state.tight = true;
  		state.tShift[nextLine] = contentStart - state.bMarks[nextLine];
  		state.sCount[nextLine] = offset;
  		if (contentStart >= max && state.isEmpty(nextLine + 1)) state.line = Math.min(state.line + 2, endLine);
  		else state.md.block.tokenize(state, nextLine, endLine);
  		if (!state.tight || prevEmptyEnd) tight = false;
  		prevEmptyEnd = state.line - nextLine > 1 && state.isEmpty(state.line - 1);
  		state.blkIndent = state.listIndent;
  		state.listIndent = oldListIndent;
  		state.tShift[nextLine] = oldTShift;
  		state.sCount[nextLine] = oldSCount;
  		state.tight = oldTight;
  		token = state.push("list_item_close", "li", -1);
  		token.markup = String.fromCharCode(markerCharCode);
  		nextLine = state.line;
  		itemLines[1] = nextLine;
  		if (nextLine >= endLine) break;
  		if (state.sCount[nextLine] < state.blkIndent) break;
  		if (state.sCount[nextLine] - state.blkIndent >= 4) break;
  		let terminate = false;
  		for (let i = 0, l = terminatorRules.length; i < l; i++) if (terminatorRules[i](state, nextLine, endLine, true)) {
  			terminate = true;
  			break;
  		}
  		if (terminate) break;
  		if (isOrdered) {
  			posAfterMarker = skipOrderedListMarker(state, nextLine);
  			if (posAfterMarker < 0) break;
  			start = state.bMarks[nextLine] + state.tShift[nextLine];
  		} else {
  			posAfterMarker = skipBulletListMarker(state, nextLine);
  			if (posAfterMarker < 0) break;
  		}
  		if (markerCharCode !== state.src.charCodeAt(posAfterMarker - 1)) break;
  	}
  	if (isOrdered) token = state.push("ordered_list_close", "ol", -1);
  	else token = state.push("bullet_list_close", "ul", -1);
  	token.markup = String.fromCharCode(markerCharCode);
  	listLines[1] = nextLine;
  	state.line = nextLine;
  	state.parentType = oldParentType;
  	if (tight) markTightParagraphs(state, listTokIdx);
  	return true;
  }
  // src/rules_block/reference.ts
  var MAX_LABEL_LENGTH = 999;
  function countCodePoints(str) {
  	let length = str.length;
  	for (let i = 0; i < str.length - 1; i++) {
  		const high = str.charCodeAt(i);
  		if (high < 55296 || high > 56319) continue;
  		const low = str.charCodeAt(i + 1);
  		if (low >= 56320 && low <= 57343) {
  			length--;
  			i++;
  		}
  	}
  	return length;
  }
  function lineEnd(state, line) {
  	return Math.min(state.eMarks[line] + 1, state.src.length);
  }
  function getNextLinePos(state, nextLine) {
  	const endLine = state.lineMax;
  	if (nextLine >= endLine || state.isEmpty(nextLine)) return -1;
  	let isContinuation = false;
  	if (state.sCount[nextLine] - state.blkIndent > 3) isContinuation = true;
  	if (state.sCount[nextLine] < 0) isContinuation = true;
  	if (!isContinuation) {
  		const terminatorRules = state.md.block.ruler.getRules("reference");
  		const oldParentType = state.parentType;
  		state.parentType = "reference";
  		let terminate = false;
  		for (let i = 0, l = terminatorRules.length; i < l; i++) if (terminatorRules[i](state, nextLine, endLine, true)) {
  			terminate = true;
  			break;
  		}
  		state.parentType = oldParentType;
  		if (terminate) return -1;
  	}
  	return state.bMarks[nextLine] + state.tShift[nextLine];
  }
  function reference(state, startLine, _endLine, silent) {
  	const src = state.src;
  	let pos = state.bMarks[startLine] + state.tShift[startLine];
  	let nextLine = startLine + 1;
  	if (state.sCount[startLine] - state.blkIndent >= 4) return false;
  	if (src.charCodeAt(pos) !== 91) return false;
  	let max = lineEnd(state, startLine);
  	let rawLabel = "";
  	let labelEnd = -1;
  	let segmentStart = ++pos;
  	while (pos < max) {
  		if (rawLabel.length + pos - segmentStart > MAX_LABEL_LENGTH * 2) return false;
  		let ch = src.charCodeAt(pos);
  		if (ch === 91) return false;
  		if (ch === 93) {
  			labelEnd = pos;
  			break;
  		}
  		if (ch === 92) ch = src.charCodeAt(++pos);
  		if (ch === 10 && pos < max) {
  			const nextPos = getNextLinePos(state, nextLine);
  			if (nextPos < 0) return false;
  			rawLabel += src.slice(segmentStart, max);
  			pos = segmentStart = nextPos;
  			max = lineEnd(state, nextLine++);
  			continue;
  		}
  		pos++;
  	}
  	if (labelEnd < 0 || src.charCodeAt(labelEnd + 1) !== 58) return false;
  	rawLabel += src.slice(segmentStart, labelEnd);
  	if (rawLabel.length > MAX_LABEL_LENGTH && countCodePoints(rawLabel) > MAX_LABEL_LENGTH) return false;
  	pos = labelEnd + 2;
  	while (pos < max) {
  		const ch = src.charCodeAt(pos);
  		if (ch === 10) {
  			const nextPos = getNextLinePos(state, nextLine);
  			if (nextPos < 0) break;
  			pos = nextPos;
  			max = lineEnd(state, nextLine++);
  		} else if (isSpace(ch)) pos++;
  		else break;
  	}
  	const destRes = state.md.helpers.parseLinkDestination(src, pos, max);
  	if (!destRes.ok) return false;
  	const href = state.md.normalizeLink(destRes.str);
  	if (!state.md.validateLink(href)) return false;
  	pos = destRes.pos;
  	const destEndPos = pos;
  	const destEndMax = max;
  	const destEndLineNo = nextLine;
  	while (pos < max) {
  		const ch = src.charCodeAt(pos);
  		if (ch === 10) {
  			const nextPos = getNextLinePos(state, nextLine);
  			if (nextPos < 0) break;
  			pos = nextPos;
  			max = lineEnd(state, nextLine++);
  		} else if (isSpace(ch)) pos++;
  		else break;
  	}
  	const titleStart = pos;
  	let titleRes = state.md.helpers.parseLinkTitle(src, pos, max);
  	while (titleRes.can_continue) {
  		const nextPos = getNextLinePos(state, nextLine);
  		if (nextPos < 0) break;
  		pos = nextPos;
  		max = lineEnd(state, nextLine++);
  		titleRes = state.md.helpers.parseLinkTitle(src, pos, max, titleRes);
  	}
  	let title;
  	if (titleStart !== destEndPos && titleRes.ok) {
  		title = titleRes.str;
  		pos = titleRes.pos;
  	} else {
  		title = "";
  		pos = destEndPos;
  		max = destEndMax;
  		nextLine = destEndLineNo;
  	}
  	while (pos < max) {
  		if (!isSpace(src.charCodeAt(pos))) break;
  		pos++;
  	}
  	if (pos < max && src.charCodeAt(pos) !== 10) {
  		if (title) {
  			title = "";
  			pos = destEndPos;
  			max = destEndMax;
  			nextLine = destEndLineNo;
  			while (pos < max) {
  				if (!isSpace(src.charCodeAt(pos))) break;
  				pos++;
  			}
  		}
  	}
  	if (pos < max && src.charCodeAt(pos) !== 10) return false;
  	const label = normalizeReference(rawLabel);
  	if (!label) return false;
  	/* istanbul ignore if */
  	if (silent) return true;
  	if (typeof state.env.references === "undefined") state.env.references = {};
  	if (typeof state.env.references[label] === "undefined") state.env.references[label] = {
  		title,
  		href
  	};
  	const token = state.push("reference_definition", "", 0);
  	token.map = [startLine, nextLine];
  	token.hidden = true;
  	const meta = Object.create(null);
  	meta.label = label;
  	token.meta = meta;
  	state.line = nextLine;
  	return true;
  }
  // src/common/html_blocks.ts
  var html_blocks_default = [
  	"address",
  	"article",
  	"aside",
  	"base",
  	"basefont",
  	"blockquote",
  	"body",
  	"caption",
  	"center",
  	"col",
  	"colgroup",
  	"dd",
  	"details",
  	"dialog",
  	"dir",
  	"div",
  	"dl",
  	"dt",
  	"fieldset",
  	"figcaption",
  	"figure",
  	"footer",
  	"form",
  	"frame",
  	"frameset",
  	"h1",
  	"h2",
  	"h3",
  	"h4",
  	"h5",
  	"h6",
  	"head",
  	"header",
  	"hr",
  	"html",
  	"iframe",
  	"legend",
  	"li",
  	"link",
  	"main",
  	"menu",
  	"menuitem",
  	"nav",
  	"noframes",
  	"ol",
  	"optgroup",
  	"option",
  	"p",
  	"param",
  	"search",
  	"section",
  	"summary",
  	"table",
  	"tbody",
  	"td",
  	"tfoot",
  	"th",
  	"thead",
  	"title",
  	"tr",
  	"track",
  	"ul"
  ];
  // src/common/html_re.ts
  var attr_name = "[a-zA-Z_:][a-zA-Z0-9:._-]*";
  var attr_value = `(?:[^"'=<>\`\\x00-\\x20]+|'[^']*'|"[^"]*")`;
  var ws = "[ \\t\\n\\r]";
  var open_tag = `<[A-Za-z][A-Za-z0-9\\-]*${`(?:${ws}+${attr_name}(?:${ws}*=${ws}*${attr_value})?)`}*${ws}*\\/?>`;
  var close_tag = `<\\/[A-Za-z][A-Za-z0-9\\-]*${ws}*>`;
  new RegExp(`^(?:${open_tag}|${close_tag}|<!---?>|<!--(?:[^-]|-[^-]|--[^>])*-->|<[?][\\s\\S]*?[?]>|<![A-Za-z][^>]*>|<!\\[CDATA\\[[\\s\\S]*?\\]\\]>)`);
  var HTML_OPEN_CLOSE_TAG_RE = new RegExp(`^(?:${open_tag}|${close_tag})`);
  // src/rules_block/html_block.ts
  var HTML_SEQUENCES = [
  	[
  		/^<(script|pre|style|textarea)(?=([ \t]|>|$))/i,
  		/<\/(script|pre|style|textarea)>/i,
  		true
  	],
  	[
  		/^<!--/,
  		/-->/,
  		true
  	],
  	[
  		/^<\?/,
  		/\?>/,
  		true
  	],
  	[
  		/^<![A-Za-z]/,
  		/>/,
  		true
  	],
  	[
  		/^<!\[CDATA\[/,
  		/\]\]>/,
  		true
  	],
  	[
  		new RegExp(`^</?(${html_blocks_default.join("|")})(?=([ \\t]|/?>|$))`, "i"),
  		/^$/,
  		true
  	],
  	[
  		new RegExp(`${HTML_OPEN_CLOSE_TAG_RE.source}[ \\t]*$`),
  		/^$/,
  		false
  	]
  ];
  function html_block(state, startLine, endLine, silent) {
  	let pos = state.bMarks[startLine] + state.tShift[startLine];
  	let max = state.eMarks[startLine];
  	if (state.sCount[startLine] - state.blkIndent >= 4) return false;
  	if (!state.md.options.html) return false;
  	if (state.src.charCodeAt(pos) !== 60) return false;
  	let lineText = state.src.slice(pos, max);
  	let i = 0;
  	for (; i < HTML_SEQUENCES.length; i++) if (HTML_SEQUENCES[i][0].test(lineText)) break;
  	if (i === HTML_SEQUENCES.length) return false;
  	if (silent) return HTML_SEQUENCES[i][2];
  	let nextLine = startLine + 1;
  	const endsOnBlankLine = HTML_SEQUENCES[i][1].test("");
  	if (!HTML_SEQUENCES[i][1].test(lineText)) for (; nextLine < endLine; nextLine++) {
  		if (state.sCount[nextLine] < state.blkIndent) {
  			if (endsOnBlankLine || !state.isEmpty(nextLine)) break;
  		}
  		pos = state.bMarks[nextLine] + state.tShift[nextLine];
  		max = state.eMarks[nextLine];
  		lineText = state.src.slice(pos, max);
  		if (HTML_SEQUENCES[i][1].test(lineText)) {
  			if (lineText.length !== 0) nextLine++;
  			break;
  		}
  	}
  	state.line = nextLine;
  	const token = state.push("html_block", "", 0);
  	token.map = [startLine, nextLine];
  	token.content = state.getLines(startLine, nextLine, state.blkIndent, true);
  	return true;
  }
  // src/rules_block/heading.ts
  function heading(state, startLine, endLine, silent) {
  	let pos = state.bMarks[startLine] + state.tShift[startLine];
  	let max = state.eMarks[startLine];
  	if (state.sCount[startLine] - state.blkIndent >= 4) return false;
  	let ch = state.src.charCodeAt(pos);
  	if (ch !== 35 || pos >= max) return false;
  	let level = 1;
  	ch = state.src.charCodeAt(++pos);
  	while (ch === 35 && pos < max && level <= 6) {
  		level++;
  		ch = state.src.charCodeAt(++pos);
  	}
  	if (level > 6 || pos < max && !isSpace(ch)) return false;
  	if (silent) return true;
  	max = state.skipSpacesBack(max, pos);
  	const tmp = state.skipCharsBack(max, 35, pos);
  	if (tmp > pos && isSpace(state.src.charCodeAt(tmp - 1))) max = tmp;
  	state.line = startLine + 1;
  	const token_o = state.push("heading_open", `h${level}`, 1);
  	token_o.markup = "########".slice(0, level);
  	token_o.map = [startLine, state.line];
  	const token_i = state.push("inline", "", 0);
  	token_i.content = asciiTrim(state.src.slice(pos, max));
  	token_i.map = [startLine, state.line];
  	token_i.children = [];
  	const token_c = state.push("heading_close", `h${level}`, -1);
  	token_c.markup = "########".slice(0, level);
  	return true;
  }
  // src/rules_block/lheading.ts
  function lheading(state, startLine, endLine) {
  	const terminatorRules = state.md.block.ruler.getRules("paragraph");
  	if (state.sCount[startLine] - state.blkIndent >= 4) return false;
  	const oldParentType = state.parentType;
  	state.parentType = "paragraph";
  	let level = 0;
  	let marker;
  	let nextLine = startLine + 1;
  	for (; nextLine < endLine && !state.isEmpty(nextLine); nextLine++) {
  		if (state.sCount[nextLine] - state.blkIndent > 3) continue;
  		if (state.sCount[nextLine] >= state.blkIndent) {
  			let pos = state.bMarks[nextLine] + state.tShift[nextLine];
  			const max = state.eMarks[nextLine];
  			if (pos < max) {
  				marker = state.src.charCodeAt(pos);
  				if (marker === 45 || marker === 61) {
  					pos = state.skipChars(pos, marker);
  					pos = state.skipSpaces(pos);
  					if (pos >= max) {
  						level = marker === 61 ? 1 : 2;
  						break;
  					}
  				}
  			}
  		}
  		if (state.sCount[nextLine] < 0) continue;
  		let terminate = false;
  		for (let i = 0, l = terminatorRules.length; i < l; i++) if (terminatorRules[i](state, nextLine, endLine, true)) {
  			terminate = true;
  			break;
  		}
  		if (terminate) break;
  	}
  	if (!level) {
  		state.parentType = oldParentType;
  		return false;
  	}
  	const content = asciiTrim(state.getLines(startLine, nextLine, state.blkIndent, false));
  	state.line = nextLine + 1;
  	const token_o = state.push("heading_open", `h${level}`, 1);
  	token_o.markup = String.fromCharCode(marker);
  	token_o.map = [startLine, state.line];
  	const token_i = state.push("inline", "", 0);
  	token_i.content = content;
  	token_i.map = [startLine, state.line - 1];
  	token_i.children = [];
  	const token_c = state.push("heading_close", `h${level}`, -1);
  	token_c.markup = String.fromCharCode(marker);
  	state.parentType = oldParentType;
  	return true;
  }
  // src/rules_block/paragraph.ts
  function paragraph(state, startLine, endLine) {
  	const terminatorRules = state.md.block.ruler.getRules("paragraph");
  	const oldParentType = state.parentType;
  	let nextLine = startLine + 1;
  	state.parentType = "paragraph";
  	for (; nextLine < endLine && !state.isEmpty(nextLine); nextLine++) {
  		if (state.sCount[nextLine] - state.blkIndent > 3) continue;
  		if (state.sCount[nextLine] < 0) continue;
  		let terminate = false;
  		for (let i = 0, l = terminatorRules.length; i < l; i++) if (terminatorRules[i](state, nextLine, endLine, true)) {
  			terminate = true;
  			break;
  		}
  		if (terminate) break;
  	}
  	const content = asciiTrim(state.getLines(startLine, nextLine, state.blkIndent, false));
  	state.line = nextLine;
  	const token_o = state.push("paragraph_open", "p", 1);
  	token_o.map = [startLine, state.line];
  	const token_i = state.push("inline", "", 0);
  	token_i.content = content;
  	token_i.map = [startLine, state.line];
  	token_i.children = [];
  	state.push("paragraph_close", "p", -1);
  	state.parentType = oldParentType;
  	return true;
  }
  // src/parser_block.ts
  var _rules$1 = [
  	[
  		"table",
  		table,
  		["paragraph", "reference"]
  	],
  	["code", code],
  	[
  		"fence",
  		fence,
  		[
  			"paragraph",
  			"reference",
  			"blockquote",
  			"list"
  		]
  	],
  	[
  		"blockquote",
  		blockquote,
  		[
  			"paragraph",
  			"reference",
  			"blockquote",
  			"list"
  		]
  	],
  	[
  		"hr",
  		hr,
  		[
  			"paragraph",
  			"reference",
  			"blockquote",
  			"list"
  		]
  	],
  	[
  		"list",
  		list,
  		[
  			"paragraph",
  			"reference",
  			"blockquote"
  		]
  	],
  	["reference", reference],
  	[
  		"html_block",
  		html_block,
  		[
  			"paragraph",
  			"reference",
  			"blockquote"
  		]
  	],
  	[
  		"heading",
  		heading,
  		[
  			"paragraph",
  			"reference",
  			"blockquote"
  		]
  	],
  	["lheading", lheading],
  	["paragraph", paragraph]
  ];
  /**
  * Block-level tokenizer.
  */
  var ParserBlock = class {
  	constructor() {
  		_defineProperty(
  			this,
  			/**
  			* {@link Ruler} instance. Keep configuration of block rules.
  			*/
  			"ruler",
  			new Ruler()
  		);
  		_defineProperty(this, "State", StateBlock);
  		for (let i = 0; i < _rules$1.length; i++) this.ruler.push(_rules$1[i][0], _rules$1[i][1], { alt: (_rules$1[i][2] || []).slice() });
  	}
  	tokenize(state, startLine, endLine) {
  		const rules = this.ruler.getRules("");
  		const len = rules.length;
  		const maxNesting = state.md.options.maxNesting;
  		let line = startLine;
  		let hasEmptyLines = false;
  		while (line < endLine) {
  			state.line = line = state.skipEmptyLines(line);
  			if (line >= endLine) break;
  			if (state.sCount[line] < state.blkIndent) break;
  			if (state.level >= maxNesting) {
  				state.line = endLine;
  				break;
  			}
  			const prevLine = state.line;
  			let ok = false;
  			for (let i = 0; i < len; i++) {
  				ok = rules[i](state, line, endLine, false);
  				if (ok) {
  					if (prevLine >= state.line) throw new Error("block rule didn't increment state.line");
  					break;
  				}
  			}
  			if (!ok) throw new Error("none of the block rules matched");
  			state.tight = !hasEmptyLines;
  			if (state.isEmpty(state.line - 1)) hasEmptyLines = true;
  			line = state.line;
  			if (line < endLine && state.isEmpty(line)) {
  				hasEmptyLines = true;
  				line++;
  				state.line = line;
  			}
  		}
  	}
  	/**
  	* Process input string and push block tokens into `outTokens`
  	*/
  	parse(src, md, env, outTokens) {
  		if (!src) return;
  		const state = new this.State(src, md, env, outTokens);
  		this.tokenize(state, state.line, state.lineMax);
  	}
  };
  // src/rules_inline/state_inline.ts
  /** Mutable state passed to inline rules while tokenizing inline content. */
  var StateInline = class {
  	constructor(src, md, env, outTokens) {
  		_defineProperty(this, "pos", 0);
  		_defineProperty(this, "level", 0);
  		_defineProperty(this, "pending", "");
  		_defineProperty(this, "pendingLevel", 0);
  		_defineProperty(this, "cache", {});
  		_defineProperty(this, "backticks", {});
  		_defineProperty(this, "backticksScanned", false);
  		_defineProperty(this, "skipHtmlSpecial", false);
  		_defineProperty(this, "linkLevel", 0);
  		_defineProperty(this, "delimiters", []);
  		_defineProperty(this, "_prev_delimiters", []);
  		_defineProperty(this, "Token", Token);
  		this.src = src;
  		this.env = env;
  		this.md = md;
  		this.tokens = outTokens;
  		this.tokens_meta = Array(outTokens.length);
  		this.posMax = this.src.length;
  	}
  	pushPending() {
  		const token = new Token("text", "", 0);
  		token.content = this.pending;
  		token.level = this.pendingLevel;
  		this.tokens.push(token);
  		this.pending = "";
  		return token;
  	}
  	push(type, tag, nesting) {
  		if (this.pending) this.pushPending();
  		const token = new Token(type, tag, nesting);
  		let token_meta = void 0;
  		if (nesting < 0) {
  			this.level--;
  			this.delimiters = this._prev_delimiters.pop();
  		}
  		token.level = this.level;
  		if (nesting > 0) {
  			this.level++;
  			this._prev_delimiters.push(this.delimiters);
  			this.delimiters = [];
  			token_meta = { delimiters: this.delimiters };
  		}
  		this.pendingLevel = this.level;
  		this.tokens.push(token);
  		this.tokens_meta.push(token_meta);
  		return token;
  	}
  	scanDelims(start, canSplitWord) {
  		const max = this.posMax;
  		const marker = this.src.charCodeAt(start);
  		let lastChar;
  		if (start === 0) lastChar = 32;
  		else if (start === 1) {
  			lastChar = this.src.charCodeAt(0);
  			if ((lastChar & 63488) === 55296) lastChar = 65533;
  		} else {
  			lastChar = this.src.charCodeAt(start - 1);
  			if ((lastChar & 64512) === 56320) {
  				const highSurr = this.src.charCodeAt(start - 2);
  				lastChar = (highSurr & 64512) === 55296 ? 65536 + (highSurr - 55296 << 10) + (lastChar - 56320) : 65533;
  			} else if ((lastChar & 64512) === 55296) lastChar = 65533;
  		}
  		let pos = start;
  		while (pos < max && this.src.charCodeAt(pos) === marker) pos++;
  		const count = pos - start;
  		let nextChar = pos < max ? this.src.charCodeAt(pos) : 32;
  		if ((nextChar & 64512) === 55296) {
  			const lowSurr = this.src.charCodeAt(pos + 1);
  			nextChar = (lowSurr & 64512) === 56320 ? 65536 + (nextChar - 55296 << 10) + (lowSurr - 56320) : 65533;
  		} else if ((nextChar & 64512) === 56320) nextChar = 65533;
  		const isLastPunctChar = isPunctCharCode(lastChar);
  		const isNextPunctChar = isPunctCharCode(nextChar);
  		const isLastWhiteSpace = isWhiteSpace(lastChar);
  		const isNextWhiteSpace = isWhiteSpace(nextChar);
  		const left_flanking = !isNextWhiteSpace && (!isNextPunctChar || isLastWhiteSpace || isLastPunctChar);
  		const right_flanking = !isLastWhiteSpace && (!isLastPunctChar || isNextWhiteSpace || isNextPunctChar);
  		return {
  			can_open: left_flanking && (canSplitWord || !right_flanking || isLastPunctChar),
  			can_close: right_flanking && (canSplitWord || !left_flanking || isNextPunctChar),
  			length: count
  		};
  	}
  };
  // src/rules_inline/text.ts
  function isTerminatorChar(ch) {
  	switch (ch) {
  		case 10:
  		case 33:
  		case 35:
  		case 36:
  		case 37:
  		case 38:
  		case 42:
  		case 43:
  		case 45:
  		case 58:
  		case 60:
  		case 61:
  		case 62:
  		case 64:
  		case 91:
  		case 92:
  		case 93:
  		case 94:
  		case 95:
  		case 96:
  		case 123:
  		case 125:
  		case 126: return true;
  		default: return false;
  	}
  }
  function text$1(state, silent) {
  	let pos = state.pos;
  	while (pos < state.posMax && !isTerminatorChar(state.src.charCodeAt(pos))) pos++;
  	if (pos === state.pos) return false;
  	if (!silent) state.pending += state.src.slice(state.pos, pos);
  	state.pos = pos;
  	return true;
  }
  // src/rules_inline/linkify.ts
  function isAsciiAlpha(code) {
  	return code >= 65 && code <= 90 || code >= 97 && code <= 122;
  }
  function isSchemeChar(code) {
  	return code >= 65 && code <= 90 || code >= 97 && code <= 122 || code >= 48 && code <= 57 || code === 43 || code === 45 || code === 46;
  }
  function linkify(state, silent) {
  	if (!state.md.options.linkify) return false;
  	if (state.linkLevel > 0) return false;
  	const pos = state.pos;
  	const max = state.posMax;
  	if (pos + 3 > max) return false;
  	if (state.src.charCodeAt(pos) !== 58) return false;
  	if (state.src.charCodeAt(pos + 1) !== 47) return false;
  	if (state.src.charCodeAt(pos + 2) !== 47) return false;
  	const protoMin = pos - Math.min(10, state.pending.length, pos);
  	let protoStart = pos;
  	while (protoStart > protoMin && isSchemeChar(state.src.charCodeAt(protoStart - 1))) protoStart--;
  	if (protoStart === pos || !isAsciiAlpha(state.src.charCodeAt(protoStart))) return false;
  	const protoLength = pos - protoStart;
  	const link = state.md.linkify.matchAtStart(state.src.slice(protoStart));
  	if (!link) return false;
  	let url = link.url;
  	if (url.length <= protoLength) return false;
  	let urlEnd = url.length;
  	while (urlEnd > 0 && url.charCodeAt(urlEnd - 1) === 42) urlEnd--;
  	if (urlEnd !== url.length) url = url.slice(0, urlEnd);
  	const fullUrl = state.md.normalizeLink(url);
  	if (!state.md.validateLink(fullUrl)) return false;
  	if (!silent) {
  		state.pending = state.pending.slice(0, -protoLength);
  		const token_o = state.push("link_open", "a", 1);
  		token_o.attrs = [["href", fullUrl]];
  		token_o.markup = "linkify";
  		token_o.info = "auto";
  		const token_t = state.push("text", "", 0);
  		token_t.content = state.md.normalizeLinkText(url);
  		const token_c = state.push("link_close", "a", -1);
  		token_c.markup = "linkify";
  		token_c.info = "auto";
  	}
  	state.pos += url.length - protoLength;
  	return true;
  }
  // src/rules_inline/newline.ts
  function newline(state, silent) {
  	let pos = state.pos;
  	if (state.src.charCodeAt(pos) !== 10) return false;
  	const pmax = state.pending.length - 1;
  	const max = state.posMax;
  	if (!silent) {
  		if (pmax >= 0 && state.pending.charCodeAt(pmax) === 32) {
  			if (pmax >= 1 && state.pending.charCodeAt(pmax - 1) === 32) {
  				let ws = pmax - 1;
  				while (ws >= 1 && state.pending.charCodeAt(ws - 1) === 32) ws--;
  				state.pending = state.pending.slice(0, ws);
  				state.push("hardbreak", "br", 0);
  			} else {
  				state.pending = state.pending.slice(0, -1);
  				state.push("softbreak", "br", 0);
  			}
  		} else state.push("softbreak", "br", 0);
  	}
  	pos++;
  	while (pos < max && isSpace(state.src.charCodeAt(pos))) pos++;
  	state.pos = pos;
  	return true;
  }
  // src/rules_inline/escape.ts
  var ESCAPED = [];
  for (let i = 0; i < 256; i++) ESCAPED.push(0);
  "\\!\"#$%&'()*+,./:;<=>?@[]^_`{|}~-".split("").forEach(function(ch) {
  	ESCAPED[ch.charCodeAt(0)] = 1;
  });
  function escape(state, silent) {
  	let pos = state.pos;
  	const max = state.posMax;
  	if (state.src.charCodeAt(pos) !== 92) return false;
  	pos++;
  	if (pos >= max) return false;
  	let ch1 = state.src.charCodeAt(pos);
  	if (ch1 === 10) {
  		if (!silent) state.push("hardbreak", "br", 0);
  		pos++;
  		while (pos < max) {
  			ch1 = state.src.charCodeAt(pos);
  			if (!isSpace(ch1)) break;
  			pos++;
  		}
  		state.pos = pos;
  		return true;
  	}
  	if (ch1 === 32) {
  		if (!silent) {
  			const token = state.push("text_special", "", 0);
  			token.content = "\\";
  			token.markup = "\\";
  			token.info = "escape";
  		}
  		state.pos = pos;
  		return true;
  	}
  	let escapedStr = state.src[pos];
  	if (ch1 >= 55296 && ch1 <= 56319 && pos + 1 < max) {
  		const ch2 = state.src.charCodeAt(pos + 1);
  		if (ch2 >= 56320 && ch2 <= 57343) {
  			escapedStr += state.src[pos + 1];
  			pos++;
  		}
  	}
  	const origStr = "\\" + escapedStr;
  	if (!silent) {
  		const token = state.push("text_special", "", 0);
  		if (ch1 < 256 && ESCAPED[ch1] !== 0) token.content = escapedStr;
  		else token.content = origStr;
  		token.markup = origStr;
  		token.info = "escape";
  	}
  	state.pos = pos + 1;
  	return true;
  }
  // src/rules_inline/backticks.ts
  function buildLastRuns(src) {
  	const lastRuns = {};
  	let pos = 0;
  	while ((pos = src.indexOf("`", pos)) !== -1) {
  		const start = pos;
  		while (src.charCodeAt(++pos) === 96);
  		lastRuns[pos - start] = start;
  	}
  	return lastRuns;
  }
  function backtick(state, silent) {
  	var _state$backticks$open;
  	const start = state.pos;
  	if (state.src.charCodeAt(start) !== 96) return false;
  	const max = state.posMax;
  	let pos = start + 1;
  	while (pos < max && state.src.charCodeAt(pos) === 96) pos++;
  	const marker = state.src.slice(start, pos);
  	const openerLength = marker.length;
  	if (!state.backticksScanned) {
  		state.backticks = buildLastRuns(state.src);
  		state.backticksScanned = true;
  	}
  	if (((_state$backticks$open = state.backticks[openerLength]) !== null && _state$backticks$open !== void 0 ? _state$backticks$open : -1) >= pos) {
  		let matchEnd = pos;
  		let matchStart;
  		while ((matchStart = state.src.indexOf("`", matchEnd)) !== -1 && matchStart < max) {
  			matchEnd = matchStart + 1;
  			while (state.src.charCodeAt(matchEnd) === 96) matchEnd++;
  			if (matchEnd > max) break;
  			if (matchEnd - matchStart === openerLength) {
  				if (!silent) {
  					const token = state.push("code_inline", "code", 0);
  					token.markup = marker;
  					let content = state.src.slice(pos, matchStart).replace(/\n/g, " ");
  					if (content.startsWith(" ") && content.endsWith(" ") && /[^ ]/.test(content)) content = content.slice(1, -1);
  					token.content = content;
  				}
  				state.pos = matchEnd;
  				return true;
  			}
  		}
  	}
  	if (!silent) state.pending += marker;
  	state.pos = pos;
  	return true;
  }
  // src/rules_inline/strikethrough.ts
  function strikethrough_tokenize(state, silent) {
  	const start = state.pos;
  	const marker = state.src.charCodeAt(start);
  	if (silent) return false;
  	if (marker !== 126) return false;
  	const scanned = state.scanDelims(state.pos, true);
  	let len = scanned.length;
  	const ch = String.fromCharCode(marker);
  	if (len < 2) return false;
  	let token;
  	if (len % 2) {
  		token = state.push("text", "", 0);
  		token.content = ch;
  		len--;
  	}
  	for (let i = 0; i < len; i += 2) {
  		token = state.push("text", "", 0);
  		token.content = ch + ch;
  		state.delimiters.push({
  			marker,
  			length: 0,
  			token: state.tokens.length - 1,
  			end: -1,
  			open: scanned.can_open,
  			close: scanned.can_close
  		});
  	}
  	state.pos += scanned.length;
  	return true;
  }
  function postProcess$1(state, delimiters) {
  	let token;
  	const loneMarkers = [];
  	const max = delimiters.length;
  	for (let i = 0; i < max; i++) {
  		const startDelim = delimiters[i];
  		if (startDelim.marker !== 126) continue;
  		if (startDelim.end === -1) continue;
  		const endDelim = delimiters[startDelim.end];
  		token = state.tokens[startDelim.token];
  		token.type = "s_open";
  		token.tag = "s";
  		token.nesting = 1;
  		token.markup = "~~";
  		token.content = "";
  		token = state.tokens[endDelim.token];
  		token.type = "s_close";
  		token.tag = "s";
  		token.nesting = -1;
  		token.markup = "~~";
  		token.content = "";
  		if (state.tokens[endDelim.token - 1].type === "text" && state.tokens[endDelim.token - 1].content === "~") loneMarkers.push(endDelim.token - 1);
  	}
  	while (loneMarkers.length) {
  		const i = loneMarkers.pop();
  		let j = i + 1;
  		while (j < state.tokens.length && state.tokens[j].type === "s_close") j++;
  		j--;
  		if (i !== j) {
  			token = state.tokens[j];
  			state.tokens[j] = state.tokens[i];
  			state.tokens[i] = token;
  		}
  	}
  }
  function strikethrough_postProcess(state) {
  	const tokens_meta = state.tokens_meta;
  	const max = state.tokens_meta.length;
  	postProcess$1(state, state.delimiters);
  	for (let curr = 0; curr < max; curr++) {
  		var _tokens_meta$curr;
  		const delimiters = (_tokens_meta$curr = tokens_meta[curr]) === null || _tokens_meta$curr === void 0 ? void 0 : _tokens_meta$curr.delimiters;
  		if (delimiters) postProcess$1(state, delimiters);
  	}
  }
  var strikethrough_default = {
  	tokenize: strikethrough_tokenize,
  	postProcess: strikethrough_postProcess
  };
  // src/rules_inline/emphasis.ts
  function emphasis_tokenize(state, silent) {
  	const start = state.pos;
  	const marker = state.src.charCodeAt(start);
  	if (silent) return false;
  	if (marker !== 95 && marker !== 42) return false;
  	const scanned = state.scanDelims(state.pos, marker === 42);
  	for (let i = 0; i < scanned.length; i++) {
  		const token = state.push("text", "", 0);
  		token.content = String.fromCharCode(marker);
  		state.delimiters.push({
  			marker,
  			length: scanned.length,
  			token: state.tokens.length - 1,
  			end: -1,
  			open: scanned.can_open,
  			close: scanned.can_close
  		});
  	}
  	state.pos += scanned.length;
  	return true;
  }
  function postProcess(state, delimiters) {
  	const max = delimiters.length;
  	for (let i = max - 1; i >= 0; i--) {
  		const startDelim = delimiters[i];
  		if (startDelim.marker !== 95 && startDelim.marker !== 42) continue;
  		if (startDelim.end === -1) continue;
  		const endDelim = delimiters[startDelim.end];
  		const isStrong = i > 0 && delimiters[i - 1].end === startDelim.end + 1 && delimiters[i - 1].marker === startDelim.marker && delimiters[i - 1].token === startDelim.token - 1 && delimiters[startDelim.end + 1].token === endDelim.token + 1;
  		const ch = String.fromCharCode(startDelim.marker);
  		const token_o = state.tokens[startDelim.token];
  		token_o.type = isStrong ? "strong_open" : "em_open";
  		token_o.tag = isStrong ? "strong" : "em";
  		token_o.nesting = 1;
  		token_o.markup = isStrong ? ch + ch : ch;
  		token_o.content = "";
  		const token_c = state.tokens[endDelim.token];
  		token_c.type = isStrong ? "strong_close" : "em_close";
  		token_c.tag = isStrong ? "strong" : "em";
  		token_c.nesting = -1;
  		token_c.markup = isStrong ? ch + ch : ch;
  		token_c.content = "";
  		if (isStrong) {
  			state.tokens[delimiters[i - 1].token].content = "";
  			state.tokens[delimiters[startDelim.end + 1].token].content = "";
  			i--;
  		}
  	}
  }
  function emphasis_post_process(state) {
  	const tokens_meta = state.tokens_meta;
  	const max = state.tokens_meta.length;
  	postProcess(state, state.delimiters);
  	for (let curr = 0; curr < max; curr++) {
  		var _tokens_meta$curr;
  		const delimiters = (_tokens_meta$curr = tokens_meta[curr]) === null || _tokens_meta$curr === void 0 ? void 0 : _tokens_meta$curr.delimiters;
  		if (delimiters) postProcess(state, delimiters);
  	}
  }
  var emphasis_default = {
  	tokenize: emphasis_tokenize,
  	postProcess: emphasis_post_process
  };
  // src/rules_inline/link.ts
  function link(state, silent) {
  	let code, label, res, ref;
  	let href = "";
  	let title = "";
  	let start = state.pos;
  	let parseReference = true;
  	if (state.src.charCodeAt(state.pos) !== 91) return false;
  	const oldPos = state.pos;
  	const max = state.posMax;
  	const labelStart = state.pos + 1;
  	const labelEnd = state.md.helpers.parseLinkLabel(state, state.pos, true);
  	if (labelEnd < 0) return false;
  	let pos = labelEnd + 1;
  	if (pos < max && state.src.charCodeAt(pos) === 40) {
  		parseReference = false;
  		pos++;
  		for (; pos < max; pos++) {
  			code = state.src.charCodeAt(pos);
  			if (!isSpace(code) && code !== 10) break;
  		}
  		if (pos >= max) return false;
  		start = pos;
  		res = state.md.helpers.parseLinkDestination(state.src, pos, state.posMax);
  		if (res.ok) {
  			href = state.md.normalizeLink(res.str);
  			if (state.md.validateLink(href)) pos = res.pos;
  			else href = "";
  			start = pos;
  			for (; pos < max; pos++) {
  				code = state.src.charCodeAt(pos);
  				if (!isSpace(code) && code !== 10) break;
  			}
  			res = state.md.helpers.parseLinkTitle(state.src, pos, state.posMax);
  			if (pos < max && start !== pos && res.ok) {
  				title = res.str;
  				pos = res.pos;
  				for (; pos < max; pos++) {
  					code = state.src.charCodeAt(pos);
  					if (!isSpace(code) && code !== 10) break;
  				}
  			}
  		}
  		if (pos >= max || state.src.charCodeAt(pos) !== 41) parseReference = true;
  		pos++;
  	}
  	if (parseReference) {
  		if (typeof state.env.references === "undefined") return false;
  		if (pos < max && state.src.charCodeAt(pos) === 91) {
  			start = pos + 1;
  			pos = state.md.helpers.parseLinkLabel(state, pos);
  			if (pos >= 0) label = state.src.slice(start, pos++);
  			else pos = labelEnd + 1;
  		} else pos = labelEnd + 1;
  		if (!label) label = state.src.slice(labelStart, labelEnd);
  		label = normalizeReference(label);
  		ref = state.env.references[label];
  		if (!ref) {
  			state.pos = oldPos;
  			return false;
  		}
  		href = ref.href;
  		title = ref.title;
  		if (state.env.referenceBudget !== void 0) {
  			var _title$length;
  			const cost = href.length + ((_title$length = title === null || title === void 0 ? void 0 : title.length) !== null && _title$length !== void 0 ? _title$length : 0);
  			if (cost > state.env.referenceBudget) {
  				state.pos = oldPos;
  				return false;
  			}
  			if (!silent) state.env.referenceBudget -= cost;
  		}
  	}
  	if (!silent) {
  		state.pos = labelStart;
  		state.posMax = labelEnd;
  		const token_o = state.push("link_open", "a", 1);
  		const attrs = [["href", href]];
  		token_o.attrs = attrs;
  		if (title) attrs.push(["title", title]);
  		if (label) {
  			const meta = Object.create(null);
  			meta.label = label;
  			token_o.meta = meta;
  		}
  		state.linkLevel++;
  		state.md.inline.tokenize(state);
  		state.linkLevel--;
  		state.push("link_close", "a", -1);
  	}
  	state.pos = pos;
  	state.posMax = max;
  	return true;
  }
  // src/rules_inline/image.ts
  function image(state, silent) {
  	let code, content, label, pos, ref, res, title, start;
  	let href = "";
  	const oldPos = state.pos;
  	const max = state.posMax;
  	if (state.src.charCodeAt(state.pos) !== 33) return false;
  	if (state.src.charCodeAt(state.pos + 1) !== 91) return false;
  	const labelStart = state.pos + 2;
  	const labelEnd = state.md.helpers.parseLinkLabel(state, state.pos + 1, false);
  	if (labelEnd < 0) return false;
  	pos = labelEnd + 1;
  	if (pos < max && state.src.charCodeAt(pos) === 40) {
  		pos++;
  		for (; pos < max; pos++) {
  			code = state.src.charCodeAt(pos);
  			if (!isSpace(code) && code !== 10) break;
  		}
  		if (pos >= max) return false;
  		start = pos;
  		res = state.md.helpers.parseLinkDestination(state.src, pos, state.posMax);
  		if (res.ok) {
  			href = state.md.normalizeLink(res.str);
  			if (state.md.validateLink(href)) pos = res.pos;
  			else href = "";
  		}
  		start = pos;
  		for (; pos < max; pos++) {
  			code = state.src.charCodeAt(pos);
  			if (!isSpace(code) && code !== 10) break;
  		}
  		res = state.md.helpers.parseLinkTitle(state.src, pos, state.posMax);
  		if (pos < max && start !== pos && res.ok) {
  			title = res.str;
  			pos = res.pos;
  			for (; pos < max; pos++) {
  				code = state.src.charCodeAt(pos);
  				if (!isSpace(code) && code !== 10) break;
  			}
  		} else title = "";
  		if (pos >= max || state.src.charCodeAt(pos) !== 41) {
  			state.pos = oldPos;
  			return false;
  		}
  		pos++;
  	} else {
  		if (typeof state.env.references === "undefined") return false;
  		if (pos < max && state.src.charCodeAt(pos) === 91) {
  			start = pos + 1;
  			pos = state.md.helpers.parseLinkLabel(state, pos);
  			if (pos >= 0) label = state.src.slice(start, pos++);
  			else pos = labelEnd + 1;
  		} else pos = labelEnd + 1;
  		if (!label) label = state.src.slice(labelStart, labelEnd);
  		label = normalizeReference(label);
  		ref = state.env.references[label];
  		if (!ref) {
  			state.pos = oldPos;
  			return false;
  		}
  		href = ref.href;
  		title = ref.title;
  		if (state.env.referenceBudget !== void 0) {
  			var _title$length;
  			const cost = href.length + ((_title$length = title === null || title === void 0 ? void 0 : title.length) !== null && _title$length !== void 0 ? _title$length : 0);
  			if (cost > state.env.referenceBudget) {
  				state.pos = oldPos;
  				return false;
  			}
  			if (!silent) state.env.referenceBudget -= cost;
  		}
  	}
  	if (!silent) {
  		content = state.src.slice(labelStart, labelEnd);
  		const tokens = [];
  		state.md.inline.parse(content, state.md, state.env, tokens);
  		const token = state.push("image", "img", 0);
  		const attrs = [["src", href], ["alt", ""]];
  		token.attrs = attrs;
  		token.children = tokens;
  		token.content = content;
  		if (title) attrs.push(["title", title]);
  		if (label) {
  			const meta = Object.create(null);
  			meta.label = label;
  			token.meta = meta;
  		}
  	}
  	state.pos = pos;
  	state.posMax = max;
  	return true;
  }
  // src/rules_inline/autolink.ts
  var EMAIL_RE = /^([a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*)$/;
  var AUTOLINK_RE = /^([a-zA-Z][a-zA-Z0-9+.-]{1,31}):([^<>\x00-\x20]*)$/;
  function autolink(state, silent) {
  	let pos = state.pos;
  	if (state.src.charCodeAt(pos) !== 60) return false;
  	const start = state.pos;
  	const max = state.posMax;
  	for (;;) {
  		if (++pos >= max) return false;
  		const ch = state.src.charCodeAt(pos);
  		if (ch === 60) return false;
  		if (ch === 62) break;
  	}
  	const url = state.src.slice(start + 1, pos);
  	if (AUTOLINK_RE.test(url)) {
  		const fullUrl = state.md.normalizeLink(url);
  		if (!state.md.validateLink(fullUrl)) return false;
  		if (!silent) {
  			const token_o = state.push("link_open", "a", 1);
  			token_o.attrs = [["href", fullUrl]];
  			token_o.markup = "autolink";
  			token_o.info = "auto";
  			const token_t = state.push("text", "", 0);
  			token_t.content = state.md.normalizeLinkText(url);
  			const token_c = state.push("link_close", "a", -1);
  			token_c.markup = "autolink";
  			token_c.info = "auto";
  		}
  		state.pos += url.length + 2;
  		return true;
  	}
  	if (EMAIL_RE.test(url)) {
  		const fullUrl = state.md.normalizeLink(`mailto:${url}`);
  		if (!state.md.validateLink(fullUrl)) return false;
  		if (!silent) {
  			const token_o = state.push("link_open", "a", 1);
  			token_o.attrs = [["href", fullUrl]];
  			token_o.markup = "autolink";
  			token_o.info = "auto";
  			const token_t = state.push("text", "", 0);
  			token_t.content = state.md.normalizeLinkText(url);
  			const token_c = state.push("link_close", "a", -1);
  			token_c.markup = "autolink";
  			token_c.info = "auto";
  		}
  		state.pos += url.length + 2;
  		return true;
  	}
  	return false;
  }
  // src/rules_inline/html_inline.ts
  function isLinkOpen(str) {
  	return /^<a[>\s]/i.test(str);
  }
  function isLinkClose(str) {
  	return /^<\/a\s*>/i.test(str);
  }
  function isLetter(ch) {
  	const lc = ch | 32;
  	return lc >= 97 && lc <= 122;
  }
  function scanSpecial(state, pos) {
  	const src = state.src;
  	let start;
  	let terminator;
  	if (src.startsWith("<!--", pos)) {
  		if (src.startsWith(">", pos + 4)) return pos + 5;
  		if (src.startsWith("->", pos + 4)) return pos + 6;
  		start = pos + 4;
  		terminator = "-->";
  	} else if (src.startsWith("<![CDATA[", pos)) {
  		start = pos + 9;
  		terminator = "]]>";
  	} else if (src.charCodeAt(pos + 1) === 63) {
  		start = pos + 2;
  		terminator = "?>";
  	} else if (isLetter(src.charCodeAt(pos + 2))) {
  		start = pos + 3;
  		terminator = ">";
  	} else return -1;
  	if (state.skipHtmlSpecial) return -1;
  	const end = src.indexOf(terminator, start);
  	if (end < 0) {
  		state.skipHtmlSpecial = true;
  		return -1;
  	}
  	return end + terminator.length;
  }
  function html_inline(state, silent) {
  	if (!state.md.options.html) return false;
  	const max = state.posMax;
  	const pos = state.pos;
  	if (state.src.charCodeAt(pos) !== 60 || pos + 2 >= max) return false;
  	let end;
  	const ch = state.src.charCodeAt(pos + 1);
  	if (ch === 33 || ch === 63) end = scanSpecial(state, pos);
  	else if (ch === 47 || isLetter(ch)) {
  		const match = state.src.slice(pos).match(HTML_OPEN_CLOSE_TAG_RE);
  		end = match ? pos + match[0].length : -1;
  	} else return false;
  	if (end < 0) return false;
  	if (!silent) {
  		const token = state.push("html_inline", "", 0);
  		token.content = state.src.slice(pos, end);
  		if (isLinkOpen(token.content)) state.linkLevel++;
  		if (isLinkClose(token.content)) state.linkLevel--;
  	}
  	state.pos = end;
  	return true;
  }
  // src/rules_inline/entity.ts
  var DIGITAL_RE = /^&#((?:x[a-f0-9]{1,6}|[0-9]{1,7}));/i;
  var NAMED_RE = /^&([a-z][a-z0-9]{1,31});/i;
  function entity(state, silent) {
  	const pos = state.pos;
  	const max = state.posMax;
  	if (state.src.charCodeAt(pos) !== 38) return false;
  	if (pos + 1 >= max) return false;
  	if (state.src.charCodeAt(pos + 1) === 35) {
  		const match = state.src.slice(pos).match(DIGITAL_RE);
  		if (match) {
  			if (!silent) {
  				const code = match[1][0].toLowerCase() === "x" ? parseInt(match[1].slice(1), 16) : parseInt(match[1], 10);
  				const token = state.push("text_special", "", 0);
  				token.content = isValidEntityCode(code) ? fromCodePoint(code) : fromCodePoint(65533);
  				token.markup = match[0];
  				token.info = "entity";
  			}
  			state.pos += match[0].length;
  			return true;
  		}
  	} else {
  		const match = state.src.slice(pos).match(NAMED_RE);
  		if (match) {
  			const decoded = decodeHTMLStrict(match[0]);
  			if (decoded !== match[0]) {
  				if (!silent) {
  					const token = state.push("text_special", "", 0);
  					token.content = decoded;
  					token.markup = match[0];
  					token.info = "entity";
  				}
  				state.pos += match[0].length;
  				return true;
  			}
  		}
  	}
  	return false;
  }
  // src/rules_inline/balance_pairs.ts
  function processDelimiters(delimiters) {
  	const openersBottom = {};
  	const max = delimiters.length;
  	if (!max) return;
  	let headerIdx = 0;
  	let lastTokenIdx = -2;
  	const jumps = [];
  	for (let closerIdx = 0; closerIdx < max; closerIdx++) {
  		const closer = delimiters[closerIdx];
  		jumps.push(0);
  		if (delimiters[headerIdx].marker !== closer.marker || lastTokenIdx !== closer.token - 1) headerIdx = closerIdx;
  		lastTokenIdx = closer.token;
  		closer.length = closer.length || 0;
  		if (!closer.close) continue;
  		if (!openersBottom.hasOwnProperty(closer.marker)) openersBottom[closer.marker] = [
  			-1,
  			-1,
  			-1,
  			-1,
  			-1,
  			-1
  		];
  		const minOpenerIdx = openersBottom[closer.marker][(closer.open ? 3 : 0) + closer.length % 3];
  		let openerIdx = headerIdx - jumps[headerIdx] - 1;
  		let newMinOpenerIdx = openerIdx;
  		for (; openerIdx > minOpenerIdx; openerIdx -= jumps[openerIdx] + 1) {
  			const opener = delimiters[openerIdx];
  			if (opener.marker !== closer.marker) continue;
  			if (opener.open && opener.end < 0) {
  				let isOddMatch = false;
  				if (opener.close || closer.open) {
  					if ((opener.length + closer.length) % 3 === 0) {
  						if (opener.length % 3 !== 0 || closer.length % 3 !== 0) isOddMatch = true;
  					}
  				}
  				if (!isOddMatch) {
  					const lastJump = openerIdx > 0 && !delimiters[openerIdx - 1].open ? jumps[openerIdx - 1] + 1 : 0;
  					jumps[closerIdx] = closerIdx - openerIdx + lastJump;
  					jumps[openerIdx] = lastJump;
  					closer.open = false;
  					opener.end = closerIdx;
  					opener.close = false;
  					newMinOpenerIdx = -1;
  					lastTokenIdx = -2;
  					break;
  				}
  			}
  		}
  		if (newMinOpenerIdx !== -1) openersBottom[closer.marker][(closer.open ? 3 : 0) + (closer.length || 0) % 3] = newMinOpenerIdx;
  	}
  }
  function link_pairs(state) {
  	const tokens_meta = state.tokens_meta;
  	const max = state.tokens_meta.length;
  	processDelimiters(state.delimiters);
  	for (let curr = 0; curr < max; curr++) {
  		var _tokens_meta$curr;
  		const delimiters = (_tokens_meta$curr = tokens_meta[curr]) === null || _tokens_meta$curr === void 0 ? void 0 : _tokens_meta$curr.delimiters;
  		if (delimiters) processDelimiters(delimiters);
  	}
  }
  // src/rules_inline/fragments_join.ts
  function fragments_join(state) {
  	let curr, last;
  	let level = 0;
  	const tokens = state.tokens;
  	const max = state.tokens.length;
  	for (curr = last = 0; curr < max; curr++) {
  		if (tokens[curr].nesting < 0) level--;
  		tokens[curr].level = level;
  		if (tokens[curr].nesting > 0) level++;
  		if (tokens[curr].type === "text" && curr + 1 < max && tokens[curr + 1].type === "text") tokens[curr + 1].content = tokens[curr].content + tokens[curr + 1].content;
  		else {
  			if (curr !== last) tokens[last] = tokens[curr];
  			last++;
  		}
  	}
  	if (curr !== last) tokens.length = last;
  }
  // src/parser_inline.ts
  var _rules = [
  	["text", text$1],
  	["linkify", linkify],
  	["newline", newline],
  	["escape", escape],
  	["backticks", backtick],
  	["strikethrough", strikethrough_default.tokenize],
  	["emphasis", emphasis_default.tokenize],
  	["link", link],
  	["image", image],
  	["autolink", autolink],
  	["html_inline", html_inline],
  	["entity", entity]
  ];
  var _rules2 = [
  	["balance_pairs", link_pairs],
  	["strikethrough", strikethrough_default.postProcess],
  	["emphasis", emphasis_default.postProcess],
  	["fragments_join", fragments_join]
  ];
  /**
  * Tokenizes paragraph content.
  */
  var ParserInline = class {
  	constructor() {
  		_defineProperty(
  			this,
  			/**
  			* {@link Ruler} instance. Keep configuration of inline rules.
  			*/
  			"ruler",
  			new Ruler()
  		);
  		_defineProperty(
  			this,
  			/**
  			* {@link Ruler} instance. Second ruler used for post-processing
  			* (e.g. in emphasis-like rules).
  			*/
  			"ruler2",
  			new Ruler()
  		);
  		_defineProperty(this, "State", StateInline);
  		for (let i = 0; i < _rules.length; i++) this.ruler.push(_rules[i][0], _rules[i][1]);
  		for (let i = 0; i < _rules2.length; i++) this.ruler2.push(_rules2[i][0], _rules2[i][1]);
  	}
  	skipToken(state) {
  		const pos = state.pos;
  		const rules = this.ruler.getRules("");
  		const len = rules.length;
  		const maxNesting = state.md.options.maxNesting;
  		const cache = state.cache;
  		if (typeof cache[pos] !== "undefined") {
  			state.pos = cache[pos];
  			return;
  		}
  		let ok = false;
  		if (state.level < maxNesting) for (let i = 0; i < len; i++) {
  			state.level++;
  			ok = rules[i](state, true);
  			state.level--;
  			if (ok) {
  				if (pos >= state.pos) throw new Error("inline rule didn't increment state.pos");
  				break;
  			}
  		}
  		else state.pos = state.posMax;
  		if (!ok) state.pos++;
  		cache[pos] = state.pos;
  	}
  	tokenize(state) {
  		const rules = this.ruler.getRules("");
  		const len = rules.length;
  		const end = state.posMax;
  		const maxNesting = state.md.options.maxNesting;
  		while (state.pos < end) {
  			const prevPos = state.pos;
  			let ok = false;
  			if (state.level < maxNesting) for (let i = 0; i < len; i++) {
  				ok = rules[i](state, false);
  				if (ok) {
  					if (prevPos >= state.pos) throw new Error("inline rule didn't increment state.pos");
  					break;
  				}
  			}
  			if (ok) {
  				if (state.pos >= end) break;
  				continue;
  			}
  			state.pending += state.src[state.pos++];
  		}
  		if (state.pending) state.pushPending();
  	}
  	/**
  	* Process input string and push inline tokens into `outTokens`
  	*/
  	parse(str, md, env, outTokens) {
  		if (!str) return;
  		const state = new this.State(str, md, env, outTokens);
  		this.tokenize(state);
  		const rules = this.ruler2.getRules("");
  		const len = rules.length;
  		for (let i = 0; i < len; i++) rules[i](state);
  	}
  };
  // src/markdownit.ts
  var config = {
  	default: {
  		options: {
  			html: false,
  			xhtmlOut: false,
  			breaks: false,
  			langPrefix: "language-",
  			linkify: false,
  			typographer: false,
  			quotes: "“”‘’",
  			highlight: null,
  			maxNesting: 100
  		},
  		components: {
  			core: {},
  			block: {},
  			inline: {}
  		}
  	},
  	zero: {
  		options: {
  			html: false,
  			xhtmlOut: false,
  			breaks: false,
  			langPrefix: "language-",
  			linkify: false,
  			typographer: false,
  			quotes: "“”‘’",
  			highlight: null,
  			maxNesting: 20
  		},
  		components: {
  			core: { rules: [
  				"normalize",
  				"block",
  				"strip_references",
  				"inline",
  				"text_join"
  			] },
  			block: { rules: ["paragraph"] },
  			inline: {
  				rules: ["text"],
  				rules2: ["balance_pairs", "fragments_join"]
  			}
  		}
  	},
  	commonmark: {
  		options: {
  			html: true,
  			xhtmlOut: true,
  			breaks: false,
  			langPrefix: "language-",
  			linkify: false,
  			typographer: false,
  			quotes: "“”‘’",
  			highlight: null,
  			maxNesting: 20
  		},
  		components: {
  			core: { rules: [
  				"normalize",
  				"block",
  				"strip_references",
  				"inline",
  				"text_join"
  			] },
  			block: { rules: [
  				"blockquote",
  				"code",
  				"fence",
  				"heading",
  				"hr",
  				"html_block",
  				"lheading",
  				"list",
  				"reference",
  				"paragraph"
  			] },
  			inline: {
  				rules: [
  					"autolink",
  					"backticks",
  					"emphasis",
  					"entity",
  					"escape",
  					"html_inline",
  					"image",
  					"link",
  					"newline",
  					"text"
  				],
  				rules2: [
  					"balance_pairs",
  					"emphasis",
  					"fragments_join"
  				]
  			}
  		}
  	}
  };
  var BAD_PROTO_RE = /^(vbscript|javascript|file|data):/;
  var GOOD_DATA_RE = /^data:image\/(gif|png|jpeg|webp);/;
  var RECODE_HOSTNAME_FOR = [
  	"http:",
  	"https:",
  	"mailto:"
  ];
  /**
  * Parses Markdown into tokens and renders them to HTML.
  *
  * @category Main
  */
  var MarkdownIt = class {
  	/**
  	* Link validation function. CommonMark allows too much in links. By default
  	* we disable `javascript:`, `vbscript:`, `file:` schemas, and almost all `data:...` schemas
  	* except some embedded image types.
  	*
  	* You can change this behaviour:
  	*
  	* @example
  	* ```javascript
  	* import MarkdownIt from 'markdown-it'
  	* const md = new MarkdownIt()
  	*
  	* // enable everything
  	* md.validateLink = function () { return true; }
  	* ```
  	*/
  	validateLink(url) {
  		const str = url.trim().toLowerCase();
  		return BAD_PROTO_RE.test(str) ? GOOD_DATA_RE.test(str) : true;
  	}
  	/**
  	* Function used to encode link url to a machine-readable format,
  	* which includes url-encoding, punycode, etc.
  	*/
  	normalizeLink(url) {
  		const parsed = urlParse(url, true);
  		if (parsed.hostname) {
  			if (!parsed.protocol || RECODE_HOSTNAME_FOR.indexOf(parsed.protocol) >= 0) try {
  				parsed.hostname = punycode.toASCII(parsed.hostname);
  			} catch (er) {}
  		}
  		if (parsed.auth) parsed.auth = encode$2(parsed.auth);
  		if (parsed.hostname) parsed.hostname = encode$2(parsed.hostname);
  		if (parsed.pathname) parsed.pathname = encode$2(parsed.pathname);
  		if (parsed.search) parsed.search = encode$2(parsed.search);
  		if (parsed.hash) parsed.hash = encode$2(parsed.hash);
  		return format(parsed);
  	}
  	/**
  	* Function used to decode link url to a human-readable format`
  	*/
  	normalizeLinkText(url) {
  		const parsed = urlParse(url, true);
  		if (parsed.hostname) {
  			if (!parsed.protocol || RECODE_HOSTNAME_FOR.indexOf(parsed.protocol) >= 0) try {
  				parsed.hostname = punycode.toUnicode(parsed.hostname);
  			} catch (er) {}
  		}
  		return decode$2(format(parsed), decode$2.defaultChars + "%");
  	}
  	constructor(...args) {
  		_defineProperty(
  			this,
  			/**
  			* Instance of {@link ParserInline}. You may need it to add new rules when
  			* writing plugins. For simple rules control use {@link MarkdownIt.disable}
  			* and {@link MarkdownIt.enable}.
  			*/
  			"inline",
  			new ParserInline()
  		);
  		_defineProperty(
  			this,
  			/**
  			* Instance of {@link ParserBlock}. You may need it to add new rules when
  			* writing plugins. For simple rules control use {@link MarkdownIt.disable}
  			* and {@link MarkdownIt.enable}.
  			*/
  			"block",
  			new ParserBlock()
  		);
  		_defineProperty(
  			this,
  			/**
  			* Instance of {@link ParserCore} chain executor. You may need it to add new
  			* rules when writing plugins. For simple rules control use
  			* {@link MarkdownIt.disable} and {@link MarkdownIt.enable}.
  			*/
  			"core",
  			new ParserCore()
  		);
  		_defineProperty(
  			this,
  			/**
  			* Instance of {@link Renderer}. Use it to modify output look. Or to add rendering
  			* rules for new token types, generated by plugins.
  			*
  			* See {@link Renderer} docs and
  			* [source code](https://github.com/markdown-it/markdown-it/blob/master/src/renderer.ts).
  			*
  			* @example
  			* ```javascript
  			* import MarkdownIt from 'markdown-it'
  			* const md = new MarkdownIt()
  			*
  			* function myToken(tokens, idx, options, env, self) {
  			*   //...
  			*   return result;
  			* };
  			*
  			* md.renderer.rules['my_token'] = myToken
  			* ```
  			*/
  			"renderer",
  			new Renderer()
  		);
  		_defineProperty(
  			this,
  			/**
  			* [linkify-it](https://github.com/markdown-it/linkify-it) instance.
  			* Used by [linkify](https://github.com/markdown-it/markdown-it/blob/master/src/rules_core/linkify.ts)
  			* rule.
  			*/
  			"linkify",
  			new LinkifyIt()
  		);
  		_defineProperty(
  			this,
  			/**
  			* Assorted utility functions, useful to write plugins. See details
  			* [here](https://github.com/markdown-it/markdown-it/blob/master/src/common/utils.ts).
  			*/
  			"utils",
  			utils_exports
  		);
  		_defineProperty(
  			this,
  			/**
  			* Link components parser functions, useful to write plugins. See details
  			* [here](https://github.com/markdown-it/markdown-it/blob/master/src/helpers).
  			*/
  			"helpers",
  			Object.assign({}, helpers_exports)
  		);
  		const [presetNameOrOptions, options] = args;
  		if (typeof presetNameOrOptions === "string") {
  			this.configure(presetNameOrOptions);
  			if (options) this.set(options);
  		} else {
  			this.configure("default");
  			this.set(presetNameOrOptions || {});
  		}
  	}
  	/**
  	* Set parser options (in the same format as in constructor). Probably, you
  	* will never need it, but you can change options after constructor call.
  	*
  	* __Note:__ To achieve the best possible performance, don't modify a
  	* `markdown-it` instance options on the fly. If you need multiple configurations
  	* it's best to create multiple instances and initialize each with separate
  	* config.
  	*
  	* @example
  	* ```javascript
  	* import MarkdownIt from 'markdown-it'
  	*
  	* const md = new MarkdownIt()
  	*   .set({ html: true, breaks: true })
  	*   .set({ typographer: true })
  	* ```
  	*/
  	set(options) {
  		Object.assign(this.options, options);
  		return this;
  	}
  	/**
  	* Batch load of all options and compenent settings. This is internal method,
  	* and you probably will not need it. But if you will - see available presets
  	* and data structure [here](https://github.com/markdown-it/markdown-it/tree/master/src/presets)
  	*
  	* We strongly recommend to use presets instead of direct config loads. That
  	* will give better compatibility with next versions.
  	*/
  	configure(presets) {
  		let p;
  		if (typeof presets === "string") {
  			const presetName = presets;
  			p = config[presetName];
  			if (!p) throw new Error(`Wrong 'markdown-it' preset "${presetName}", check name`);
  		} else p = presets;
  		if (!p) throw new Error("Wrong `markdown-it` preset, can't be empty");
  		if (p.options) this.options = { ...p.options };
  		const components = p.components;
  		if (components) {
  			var _components$inline;
  			[
  				"core",
  				"block",
  				"inline"
  			].forEach((name) => {
  				var _components$name;
  				const rules = (_components$name = components[name]) === null || _components$name === void 0 ? void 0 : _components$name.rules;
  				if (rules) this[name].ruler.enableOnly(rules);
  			});
  			const rules2 = (_components$inline = components.inline) === null || _components$inline === void 0 ? void 0 : _components$inline.rules2;
  			if (rules2) this.inline.ruler2.enableOnly(rules2);
  		}
  		return this;
  	}
  	/**
  	* Enable list or rules. It will automatically find appropriate components,
  	* containing rules with given names. If rule not found, and `ignoreInvalid`
  	* not set - throws exception.
  	*
  	* @example
  	* ```javascript
  	* import MarkdownIt from 'markdown-it'
  	*
  	* const md = new MarkdownIt()
  	*   .enable(['sub', 'sup'])
  	*   .disable('smartquotes')
  	* ```
  	*/
  	enable(list, ignoreInvalid = false) {
  		let result = [];
  		if (!Array.isArray(list)) list = [list];
  		[
  			"core",
  			"block",
  			"inline"
  		].forEach((chain) => {
  			result = result.concat(this[chain].ruler.enable(list, true));
  		});
  		result = result.concat(this.inline.ruler2.enable(list, true));
  		const missed = list.filter((name) => result.indexOf(name) < 0);
  		if (missed.length && !ignoreInvalid) throw new Error(`MarkdownIt. Failed to enable unknown rule(s): ${missed}`);
  		return this;
  	}
  	/**
  	* The same as {@link MarkdownIt.enable}, but turn specified rules off.
  	*/
  	disable(list, ignoreInvalid = false) {
  		let result = [];
  		if (!Array.isArray(list)) list = [list];
  		[
  			"core",
  			"block",
  			"inline"
  		].forEach((chain) => {
  			result = result.concat(this[chain].ruler.disable(list, true));
  		});
  		result = result.concat(this.inline.ruler2.disable(list, true));
  		const missed = list.filter((name) => result.indexOf(name) < 0);
  		if (missed.length && !ignoreInvalid) throw new Error(`MarkdownIt. Failed to disable unknown rule(s): ${missed}`);
  		return this;
  	}
  	/**
  	* Load specified plugin with given params into current parser instance.
  	* It's just a sugar to call `plugin(md, params)` with curring.
  	*
  	* @example
  	* ```javascript
  	* import MarkdownIt from 'markdown-it'
  	* import iterator from 'markdown-it-for-inline'
  	*
  	* const md = new MarkdownIt()
  	*   .use(iterator, 'foo_replace', 'text', function (tokens, idx) {
  	*     tokens[idx].content = tokens[idx].content.replace(/foo/g, 'bar')
  	*   })
  	* ```
  	*/
  	use(plugin, ...params) {
  		plugin.apply(plugin, [this, ...params]);
  		return this;
  	}
  	/**
  	* Parse input string and return list of block tokens (special token type
  	* "inline" will contain list of inline tokens). You should not call this
  	* method directly, until you write custom renderer (for example, to produce
  	* AST).
  	*
  	* `env` is used to pass data between "distributed" rules and return additional
  	* metadata like reference info, needed for the renderer. It also can be used to
  	* inject data in specific cases. Usually, you will be ok to pass `{}`,
  	* and then pass updated object to renderer.
  	*/
  	parse(src, env) {
  		if (typeof src !== "string") throw new Error("Input data should be a String");
  		const state = new this.core.State(src, this, env);
  		this.core.process(state);
  		return state.tokens;
  	}
  	/**
  	* Render markdown string into html. It does all magic for you :).
  	*
  	* `env` can be used to inject additional metadata (`{}` by default).
  	* But you will not need it with high probability. See also comment
  	* in {@link MarkdownIt.parse}.
  	*/
  	render(src, env = {}) {
  		return this.renderer.render(this.parse(src, env), this.options, env);
  	}
  	/**
  	* The same as {@link MarkdownIt.parse} but skip all block rules. It returns
  	* the block tokens list with the single `inline` element, containing parsed
  	* inline tokens in `children` property. Also updates `env` object.
  	*/
  	parseInline(src, env) {
  		const state = new this.core.State(src, this, env);
  		state.inlineMode = true;
  		this.core.process(state);
  		return state.tokens;
  	}
  	/**
  	* Similar to {@link MarkdownIt.render} but for single paragraph content.
  	* Result will NOT be wrapped into `<p>` tags.
  	*/
  	renderInline(src, env = {}) {
  		return this.renderer.render(this.parseInline(src, env), this.options, env);
  	}
  };
  _defineProperty(MarkdownIt, "Token", Token);
  _defineProperty(MarkdownIt, "Ruler", Ruler);
  _defineProperty(MarkdownIt, "Renderer", Renderer);
  _defineProperty(MarkdownIt, "ParserCore", ParserCore);
  _defineProperty(MarkdownIt, "StateCore", StateCore);
  _defineProperty(MarkdownIt, "ParserBlock", ParserBlock);
  _defineProperty(MarkdownIt, "StateBlock", StateBlock);
  _defineProperty(MarkdownIt, "ParserInline", ParserInline);
  _defineProperty(MarkdownIt, "StateInline", StateInline);
  // src/index.ts
  /**
  * Default package export.
  *
  * For backward compatibility, the {@link MarkdownIt} class is wrapped so
  * legacy code can call it without `new`. New code should instantiate it as a
  * regular class with `new`. The compatibility wrapper may be removed in a
  * future release.
  *
  * @category Main
  */
  var MarkdownItCallable = callable(MarkdownIt);

  /*! @license DOMPurify 3.5.1 | (c) Cure53 and other contributors | Released under the Apache license 2.0 and Mozilla Public License 2.0 | github.com/cure53/DOMPurify/blob/3.5.1/LICENSE */
  function _OverloadYield(e, d) {
  	this.v = e, this.k = d;
  }
  function _arrayLikeToArray(r, a) {
  	(null == a || a > r.length) && (a = r.length);
  	for (var e = 0, n = Array(a); e < a; e++) n[e] = r[e];
  	return n;
  }
  function _iterableToArrayLimit(r, t) {
  	var e = null == r ? null : "undefined" != typeof Symbol && r[Symbol.iterator] || r["@@iterator"];
  	if (Array.isArray(r) && (null == e || e === ("undefined" != typeof Symbol && [][Symbol.iterator]) || e === []["@@iterator"])) return r;
  	if (null != e) {
  		var l, n, i, a, u = [], o = !0, f = !1;
  		try {
  			if (i = (e = e.call(r)).next, 0 === t) {
  				if (Object(e) !== e) return;
  				o = !1;
  			} else for (; !(o = (l = i.call(e)).done) && (u.push(l.value), u.length !== t); o = !0);
  		} catch (r) {
  			f = !0, n = r;
  		} finally {
  			try {
  				if (!o && null != e.return && (a = e.return(), Object(a) !== a)) return;
  			} finally {
  				if (f) throw n;
  			}
  		}
  		return u;
  	}
  }
  function _nonIterableRest() {
  	throw new TypeError("Invalid attempt to destructure non-iterable instance.\nIn order to be iterable, non-array objects must have a [Symbol.iterator]() method.");
  }
  /*! regenerator-runtime -- Copyright (c) 2014-present, Facebook, Inc. -- license (MIT): https://github.com/babel/babel/blob/main/packages/babel-helpers/LICENSE */
  function _slicedToArray(r, e) {
  	return _iterableToArrayLimit(r, e) || _unsupportedIterableToArray(r, e) || _nonIterableRest();
  }
  function _unsupportedIterableToArray(r, a) {
  	if (r) {
  		if ("string" == typeof r) return _arrayLikeToArray(r, a);
  		var t = {}.toString.call(r).slice(8, -1);
  		return "Object" === t && r.constructor && (t = r.constructor.name), "Map" === t || "Set" === t ? Array.from(r) : "Arguments" === t || /^(?:Ui|I)nt(?:8|16|32)(?:Clamped)?Array$/.test(t) ? _arrayLikeToArray(r, a) : void 0;
  	}
  }
  function AsyncGenerator(e) {
  	var t, n;
  	function resume(t, n) {
  		try {
  			var r = e[t](n), o = r.value, u = o instanceof _OverloadYield;
  			Promise.resolve(u ? o.v : o).then(function(n) {
  				if (u) {
  					var i = "return" === t && o.k ? t : "next";
  					if (!o.k || n.done) return resume(i, n);
  					n = e[i](n).value;
  				}
  				settle(!!r.done, n);
  			}, function(e) {
  				resume("throw", e);
  			});
  		} catch (e) {
  			settle(2, e);
  		}
  	}
  	function settle(e, r) {
  		2 === e ? t.reject(r) : t.resolve({
  			value: r,
  			done: e
  		}), (t = t.next) ? resume(t.key, t.arg) : n = null;
  	}
  	this._invoke = function(e, r) {
  		return new Promise(function(o, u) {
  			var i = {
  				key: e,
  				arg: r,
  				resolve: o,
  				reject: u,
  				next: null
  			};
  			n ? n = n.next = i : (t = n = i, resume(e, r));
  		});
  	}, "function" != typeof e.return && (this.return = void 0);
  }
  AsyncGenerator.prototype["function" == typeof Symbol && Symbol.asyncIterator || "@@asyncIterator"] = function() {
  	return this;
  }, AsyncGenerator.prototype.next = function(e) {
  	return this._invoke("next", e);
  }, AsyncGenerator.prototype.throw = function(e) {
  	return this._invoke("throw", e);
  }, AsyncGenerator.prototype.return = function(e) {
  	return this._invoke("return", e);
  };
  const entries = Object.entries;
  const objectKeys = Object.keys;
  const setPrototypeOf = Object.setPrototypeOf;
  const isFrozen = Object.isFrozen;
  const getPrototypeOf = Object.getPrototypeOf;
  const getOwnPropertyDescriptor = Object.getOwnPropertyDescriptor;
  let freeze = Object.freeze;
  let seal = Object.seal;
  let create = Object.create;
  let _ref = typeof Reflect !== "undefined" && Reflect;
  let apply = _ref.apply;
  let construct = _ref.construct;
  if (!freeze) freeze = function freeze(x) {
  	return x;
  };
  if (!seal) seal = function seal(x) {
  	return x;
  };
  if (!apply) apply = function apply(func, thisArg) {
  	for (var _len = arguments.length, args = new Array(_len > 2 ? _len - 2 : 0), _key = 2; _key < _len; _key++) args[_key - 2] = arguments[_key];
  	return func.apply(thisArg, args);
  };
  if (!construct) construct = function construct(Func) {
  	for (var _len2 = arguments.length, args = new Array(_len2 > 1 ? _len2 - 1 : 0), _key2 = 1; _key2 < _len2; _key2++) args[_key2 - 1] = arguments[_key2];
  	return new Func(...args);
  };
  const arrayForEach = unapply(Array.prototype.forEach);
  const arrayLastIndexOf = unapply(Array.prototype.lastIndexOf);
  const arrayPop = unapply(Array.prototype.pop);
  const arrayPush = unapply(Array.prototype.push);
  const arraySlice = unapply(Array.prototype.slice);
  const arraySplice = unapply(Array.prototype.splice);
  const arrayIsArray = Array.isArray;
  const setCreate = unconstruct(Set);
  const setAdd = unapply(Set.prototype.add);
  const setHas = unapply(Set.prototype.has);
  const setDelete = unapply(Set.prototype.delete);
  const mapCreate = unconstruct(Map);
  const mapGet = unapply(Map.prototype.get);
  const mapSet = unapply(Map.prototype.set);
  const stringToLowerCase = unapply(String.prototype.toLowerCase);
  const stringToString = unapply(String.prototype.toString);
  const stringMatch = unapply(String.prototype.match);
  const stringReplace = unapply(String.prototype.replace);
  const stringIndexOf = unapply(String.prototype.indexOf);
  const stringTrim = unapply(String.prototype.trim);
  const numberToString = unapply(Number.prototype.toString);
  const booleanToString = unapply(Boolean.prototype.toString);
  const bigintToString = typeof BigInt === "undefined" ? null : unapply(BigInt.prototype.toString);
  const symbolToString = typeof Symbol === "undefined" ? null : unapply(Symbol.prototype.toString);
  const objectHasOwnProperty = unapply(Object.prototype.hasOwnProperty);
  const objectToString = unapply(Object.prototype.toString);
  const regExpTestRaw = RegExp.prototype.test;
  const regExpTest = function regExpTest(regExp, value) {
  	if (regExp instanceof RegExp) regExp.lastIndex = 0;
  	return apply(regExpTestRaw, regExp, [value]);
  };
  const typeErrorCreate = unconstruct(TypeError);
  /**
  * Creates a new function that calls the given function with a specified thisArg and arguments.
  *
  * @param func - The function to be wrapped and called.
  * @returns A new function that calls the given function with a specified thisArg and arguments.
  */
  function unapply(func) {
  	return function(thisArg) {
  		for (var _len3 = arguments.length, args = new Array(_len3 > 1 ? _len3 - 1 : 0), _key3 = 1; _key3 < _len3; _key3++) args[_key3 - 1] = arguments[_key3];
  		return apply(func, thisArg, args);
  	};
  }
  /**
  * Creates a new function that constructs an instance of the given constructor function with the provided arguments.
  *
  * @param func - The constructor function to be wrapped and called.
  * @returns A new function that constructs an instance of the given constructor function with the provided arguments.
  */
  function unconstruct(Func) {
  	return function() {
  		for (var _len4 = arguments.length, args = new Array(_len4), _key4 = 0; _key4 < _len4; _key4++) args[_key4] = arguments[_key4];
  		return construct(Func, args);
  	};
  }
  /**
  * Add properties to a lookup table
  *
  * @param set - The set to which elements will be added.
  * @param array - The array containing elements to be added to the set.
  * @param transformCaseFunc - An optional function to transform the case of each element before adding to the set.
  * @returns The modified set with added elements.
  */
  function addToSet(set, array) {
  	let transformCaseFunc = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : stringToLowerCase;
  	if (setPrototypeOf) setPrototypeOf(set, null);
  	if (!arrayIsArray(array)) return set;
  	let l = array.length;
  	while (l--) {
  		let element = array[l];
  		if (typeof element === "string") {
  			const lcElement = transformCaseFunc(element);
  			if (lcElement !== element) {
  				if (!isFrozen(array)) array[l] = lcElement;
  				element = lcElement;
  			}
  		}
  		set[element] = true;
  	}
  	return set;
  }
  /**
  * Clean up an array to harden against CSPP
  *
  * @param array - The array to be cleaned.
  * @returns The cleaned version of the array
  */
  function cleanArray(array) {
  	for (let index = 0; index < array.length; index++) if (!objectHasOwnProperty(array, index)) array[index] = null;
  	return array;
  }
  /**
  * Shallow clone an object
  *
  * @param object - The object to be cloned.
  * @returns A new object that copies the original.
  */
  function clone(object) {
  	const newObject = create(null);
  	for (const _ref2 of entries(object)) {
  		var _ref3 = _slicedToArray(_ref2, 2);
  		const property = _ref3[0];
  		const value = _ref3[1];
  		if (objectHasOwnProperty(object, property)) {
  			if (arrayIsArray(value)) newObject[property] = cleanArray(value);
  			else if (value && typeof value === "object" && value.constructor === Object) newObject[property] = clone(value);
  			else newObject[property] = value;
  		}
  	}
  	return newObject;
  }
  /**
  * Copy a flat lookup table
  *
  * @param set - The set to copy.
  * @returns A new prototype-free set with the same entries.
  */
  function cloneSet(set) {
  	const newSet = create(null);
  	const keys = objectKeys(set);
  	let l = keys.length;
  	while (l--) newSet[keys[l]] = set[keys[l]];
  	return newSet;
  }
  /**
  * Convert non-node values into strings without depending on direct property access.
  *
  * @param value - The value to stringify.
  * @returns A string representation of the provided value.
  */
  function stringifyValue(value) {
  	switch (typeof value) {
  		case "string": return value;
  		case "number": return numberToString(value);
  		case "boolean": return booleanToString(value);
  		case "bigint": return bigintToString ? bigintToString(value) : "0";
  		case "symbol": return symbolToString ? symbolToString(value) : "Symbol()";
  		case "undefined": return objectToString(value);
  		case "function":
  		case "object": {
  			if (value === null) return objectToString(value);
  			const valueAsRecord = value;
  			const valueToString = lookupGetter(valueAsRecord, "toString");
  			if (typeof valueToString === "function") {
  				const stringified = valueToString(valueAsRecord);
  				return typeof stringified === "string" ? stringified : objectToString(stringified);
  			}
  			return objectToString(value);
  		}
  		default: return objectToString(value);
  	}
  }
  /**
  * This method automatically checks if the prop is function or getter and behaves accordingly.
  *
  * @param object - The object to look up the getter function in its prototype chain.
  * @param prop - The property name for which to find the getter function.
  * @returns The getter function found in the prototype chain or a fallback function.
  */
  function lookupGetter(object, prop) {
  	while (object !== null) {
  		const desc = getOwnPropertyDescriptor(object, prop);
  		if (desc) {
  			if (desc.get) return unapply(desc.get);
  			if (typeof desc.value === "function") return unapply(desc.value);
  		}
  		object = getPrototypeOf(object);
  	}
  	function fallbackValue() {
  		return null;
  	}
  	return fallbackValue;
  }
  /**
  * Like lookupGetter, but for accessor properties only, and returns null
  * instead of a null-returning fallback when no getter exists on the chain.
  * Lets a caller fall back to a direct property read in environments that
  * lack the getter, where a fallback returning null would be indistinguishable
  * from a legitimate null value (e.g. namespaceURI of a no-namespace element).
  *
  * @param object - The object (usually a prototype) to start the lookup at.
  * @param prop - The accessor property name.
  * @returns The unapplied getter, or null if none was found.
  */
  function lookupAccessor(object, prop) {
  	while (object !== null) {
  		const desc = getOwnPropertyDescriptor(object, prop);
  		if (desc) return desc.get ? unapply(desc.get) : null;
  		object = getPrototypeOf(object);
  	}
  	return null;
  }
  function isRegex(value) {
  	if (!value) return false;
  	try {
  		regExpTest(value, "");
  		return true;
  	} catch (_unused) {
  		return false;
  	}
  }
  const html$1 = freeze([
  	"a",
  	"abbr",
  	"acronym",
  	"address",
  	"area",
  	"article",
  	"aside",
  	"audio",
  	"b",
  	"bdi",
  	"bdo",
  	"big",
  	"blink",
  	"blockquote",
  	"body",
  	"br",
  	"button",
  	"canvas",
  	"caption",
  	"center",
  	"cite",
  	"code",
  	"col",
  	"colgroup",
  	"content",
  	"data",
  	"datalist",
  	"dd",
  	"decorator",
  	"del",
  	"details",
  	"dfn",
  	"dialog",
  	"dir",
  	"div",
  	"dl",
  	"dt",
  	"element",
  	"em",
  	"fieldset",
  	"figcaption",
  	"figure",
  	"font",
  	"footer",
  	"form",
  	"h1",
  	"h2",
  	"h3",
  	"h4",
  	"h5",
  	"h6",
  	"head",
  	"header",
  	"hgroup",
  	"hr",
  	"html",
  	"i",
  	"img",
  	"input",
  	"ins",
  	"kbd",
  	"label",
  	"legend",
  	"li",
  	"main",
  	"map",
  	"mark",
  	"marquee",
  	"menu",
  	"menuitem",
  	"meter",
  	"nav",
  	"nobr",
  	"ol",
  	"optgroup",
  	"option",
  	"output",
  	"p",
  	"picture",
  	"pre",
  	"progress",
  	"q",
  	"rp",
  	"rt",
  	"ruby",
  	"s",
  	"samp",
  	"search",
  	"section",
  	"select",
  	"shadow",
  	"slot",
  	"small",
  	"source",
  	"spacer",
  	"span",
  	"strike",
  	"strong",
  	"style",
  	"sub",
  	"summary",
  	"sup",
  	"table",
  	"tbody",
  	"td",
  	"template",
  	"textarea",
  	"tfoot",
  	"th",
  	"thead",
  	"time",
  	"tr",
  	"track",
  	"tt",
  	"u",
  	"ul",
  	"var",
  	"video",
  	"wbr"
  ]);
  const svg$1 = freeze([
  	"svg",
  	"a",
  	"altglyph",
  	"altglyphdef",
  	"altglyphitem",
  	"animatecolor",
  	"animatemotion",
  	"animatetransform",
  	"circle",
  	"clippath",
  	"defs",
  	"desc",
  	"ellipse",
  	"filter",
  	"font",
  	"g",
  	"glyph",
  	"glyphref",
  	"hkern",
  	"image",
  	"line",
  	"lineargradient",
  	"marker",
  	"mask",
  	"metadata",
  	"mpath",
  	"path",
  	"pattern",
  	"polygon",
  	"polyline",
  	"radialgradient",
  	"rect",
  	"stop",
  	"style",
  	"switch",
  	"symbol",
  	"text",
  	"textpath",
  	"title",
  	"tref",
  	"tspan",
  	"view",
  	"vkern"
  ]);
  const svgFilters = freeze([
  	"feBlend",
  	"feColorMatrix",
  	"feComponentTransfer",
  	"feComposite",
  	"feConvolveMatrix",
  	"feDiffuseLighting",
  	"feDisplacementMap",
  	"feDistantLight",
  	"feDropShadow",
  	"feFlood",
  	"feFuncA",
  	"feFuncB",
  	"feFuncG",
  	"feFuncR",
  	"feGaussianBlur",
  	"feImage",
  	"feMerge",
  	"feMergeNode",
  	"feMorphology",
  	"feOffset",
  	"fePointLight",
  	"feSpecularLighting",
  	"feSpotLight",
  	"feTile",
  	"feTurbulence"
  ]);
  const svgDisallowed = freeze([
  	"animate",
  	"color-profile",
  	"cursor",
  	"discard",
  	"font-face",
  	"font-face-format",
  	"font-face-name",
  	"font-face-src",
  	"font-face-uri",
  	"foreignobject",
  	"hatch",
  	"hatchpath",
  	"mesh",
  	"meshgradient",
  	"meshpatch",
  	"meshrow",
  	"missing-glyph",
  	"script",
  	"set",
  	"solidcolor",
  	"unknown",
  	"use"
  ]);
  const mathMl$1 = freeze([
  	"math",
  	"menclose",
  	"merror",
  	"mfenced",
  	"mfrac",
  	"mglyph",
  	"mi",
  	"mlabeledtr",
  	"mmultiscripts",
  	"mn",
  	"mo",
  	"mover",
  	"mpadded",
  	"mphantom",
  	"mroot",
  	"mrow",
  	"ms",
  	"mspace",
  	"msqrt",
  	"mstyle",
  	"msub",
  	"msup",
  	"msubsup",
  	"mtable",
  	"mtd",
  	"mtext",
  	"mtr",
  	"munder",
  	"munderover",
  	"mprescripts"
  ]);
  const mathMlDisallowed = freeze([
  	"maction",
  	"maligngroup",
  	"malignmark",
  	"mlongdiv",
  	"mscarries",
  	"mscarry",
  	"msgroup",
  	"mstack",
  	"msline",
  	"msrow",
  	"semantics",
  	"annotation",
  	"annotation-xml",
  	"mprescripts",
  	"none"
  ]);
  const text = freeze(["#text"]);
  const html = freeze([
  	"accept",
  	"action",
  	"align",
  	"alt",
  	"autocapitalize",
  	"autocomplete",
  	"autopictureinpicture",
  	"autoplay",
  	"background",
  	"bgcolor",
  	"border",
  	"capture",
  	"cellpadding",
  	"cellspacing",
  	"checked",
  	"cite",
  	"class",
  	"clear",
  	"color",
  	"cols",
  	"colspan",
  	"command",
  	"commandfor",
  	"controls",
  	"controlslist",
  	"coords",
  	"crossorigin",
  	"datetime",
  	"decoding",
  	"default",
  	"dir",
  	"disabled",
  	"disablepictureinpicture",
  	"disableremoteplayback",
  	"download",
  	"draggable",
  	"enctype",
  	"enterkeyhint",
  	"exportparts",
  	"face",
  	"for",
  	"headers",
  	"height",
  	"hidden",
  	"high",
  	"href",
  	"hreflang",
  	"id",
  	"inert",
  	"inputmode",
  	"integrity",
  	"ismap",
  	"kind",
  	"label",
  	"lang",
  	"list",
  	"loading",
  	"loop",
  	"low",
  	"max",
  	"maxlength",
  	"media",
  	"method",
  	"min",
  	"minlength",
  	"multiple",
  	"muted",
  	"name",
  	"nonce",
  	"noshade",
  	"novalidate",
  	"nowrap",
  	"open",
  	"optimum",
  	"part",
  	"pattern",
  	"placeholder",
  	"playsinline",
  	"popover",
  	"popovertarget",
  	"popovertargetaction",
  	"poster",
  	"preload",
  	"pubdate",
  	"radiogroup",
  	"readonly",
  	"rel",
  	"required",
  	"rev",
  	"reversed",
  	"role",
  	"rows",
  	"rowspan",
  	"spellcheck",
  	"scope",
  	"selected",
  	"shape",
  	"size",
  	"sizes",
  	"slot",
  	"span",
  	"srclang",
  	"start",
  	"src",
  	"srcset",
  	"step",
  	"style",
  	"summary",
  	"tabindex",
  	"title",
  	"translate",
  	"type",
  	"usemap",
  	"valign",
  	"value",
  	"width",
  	"wrap",
  	"xmlns"
  ]);
  const svg = freeze([
  	"accent-height",
  	"accumulate",
  	"additive",
  	"alignment-baseline",
  	"amplitude",
  	"ascent",
  	"attributename",
  	"attributetype",
  	"azimuth",
  	"basefrequency",
  	"baseline-shift",
  	"begin",
  	"bias",
  	"by",
  	"class",
  	"clip",
  	"clippathunits",
  	"clip-path",
  	"clip-rule",
  	"color",
  	"color-interpolation",
  	"color-interpolation-filters",
  	"color-profile",
  	"color-rendering",
  	"cx",
  	"cy",
  	"d",
  	"dx",
  	"dy",
  	"diffuseconstant",
  	"direction",
  	"display",
  	"divisor",
  	"dominant-baseline",
  	"dur",
  	"edgemode",
  	"elevation",
  	"end",
  	"exponent",
  	"fill",
  	"fill-opacity",
  	"fill-rule",
  	"filter",
  	"filterunits",
  	"flood-color",
  	"flood-opacity",
  	"font-family",
  	"font-size",
  	"font-size-adjust",
  	"font-stretch",
  	"font-style",
  	"font-variant",
  	"font-weight",
  	"fx",
  	"fy",
  	"g1",
  	"g2",
  	"glyph-name",
  	"glyphref",
  	"gradientunits",
  	"gradienttransform",
  	"height",
  	"href",
  	"id",
  	"image-rendering",
  	"in",
  	"in2",
  	"intercept",
  	"k",
  	"k1",
  	"k2",
  	"k3",
  	"k4",
  	"kerning",
  	"keypoints",
  	"keysplines",
  	"keytimes",
  	"lang",
  	"lengthadjust",
  	"letter-spacing",
  	"kernelmatrix",
  	"kernelunitlength",
  	"lighting-color",
  	"local",
  	"marker-end",
  	"marker-mid",
  	"marker-start",
  	"markerheight",
  	"markerunits",
  	"markerwidth",
  	"maskcontentunits",
  	"maskunits",
  	"max",
  	"mask",
  	"mask-type",
  	"media",
  	"method",
  	"mode",
  	"min",
  	"name",
  	"numoctaves",
  	"offset",
  	"operator",
  	"opacity",
  	"order",
  	"orient",
  	"orientation",
  	"origin",
  	"overflow",
  	"paint-order",
  	"path",
  	"pathlength",
  	"patterncontentunits",
  	"patterntransform",
  	"patternunits",
  	"pointer-events",
  	"points",
  	"preservealpha",
  	"preserveaspectratio",
  	"primitiveunits",
  	"r",
  	"rx",
  	"ry",
  	"radius",
  	"refx",
  	"refy",
  	"repeatcount",
  	"repeatdur",
  	"restart",
  	"result",
  	"rotate",
  	"scale",
  	"seed",
  	"shape-rendering",
  	"slope",
  	"specularconstant",
  	"specularexponent",
  	"spreadmethod",
  	"startoffset",
  	"stddeviation",
  	"stitchtiles",
  	"stop-color",
  	"stop-opacity",
  	"stroke-dasharray",
  	"stroke-dashoffset",
  	"stroke-linecap",
  	"stroke-linejoin",
  	"stroke-miterlimit",
  	"stroke-opacity",
  	"stroke",
  	"stroke-width",
  	"style",
  	"surfacescale",
  	"systemlanguage",
  	"tabindex",
  	"tablevalues",
  	"targetx",
  	"targety",
  	"transform",
  	"transform-origin",
  	"text-anchor",
  	"text-decoration",
  	"text-orientation",
  	"text-rendering",
  	"textlength",
  	"type",
  	"u1",
  	"u2",
  	"unicode",
  	"values",
  	"vector-effect",
  	"viewbox",
  	"visibility",
  	"version",
  	"vert-adv-y",
  	"vert-origin-x",
  	"vert-origin-y",
  	"width",
  	"word-spacing",
  	"wrap",
  	"writing-mode",
  	"xchannelselector",
  	"ychannelselector",
  	"x",
  	"x1",
  	"x2",
  	"xmlns",
  	"y",
  	"y1",
  	"y2",
  	"z",
  	"zoomandpan"
  ]);
  const mathMl = freeze([
  	"accent",
  	"accentunder",
  	"align",
  	"bevelled",
  	"close",
  	"columnalign",
  	"columnlines",
  	"columnspacing",
  	"columnspan",
  	"denomalign",
  	"depth",
  	"dir",
  	"display",
  	"displaystyle",
  	"encoding",
  	"fence",
  	"frame",
  	"height",
  	"href",
  	"id",
  	"largeop",
  	"length",
  	"linethickness",
  	"lquote",
  	"lspace",
  	"mathbackground",
  	"mathcolor",
  	"mathsize",
  	"mathvariant",
  	"maxsize",
  	"minsize",
  	"movablelimits",
  	"notation",
  	"numalign",
  	"open",
  	"rowalign",
  	"rowlines",
  	"rowspacing",
  	"rowspan",
  	"rspace",
  	"rquote",
  	"scriptlevel",
  	"scriptminsize",
  	"scriptsizemultiplier",
  	"selection",
  	"separator",
  	"separators",
  	"stretchy",
  	"subscriptshift",
  	"supscriptshift",
  	"symmetric",
  	"voffset",
  	"width",
  	"xmlns"
  ]);
  const xml = freeze([
  	"xlink:href",
  	"xml:id",
  	"xlink:title",
  	"xml:space",
  	"xmlns:xlink"
  ]);
  const MUSTACHE_EXPR = seal(/{{[\w\W]*|^[\w\W]*}}/g);
  const ERB_EXPR = seal(/<%[\w\W]*|^[\w\W]*%>/g);
  const TMPLIT_EXPR = seal(/\${[\w\W]*/g);
  const TMPL_MARKER = seal(/{{|}}|\${|<%|%>/);
  const NON_WHITESPACE = seal(/[^\t\n\f\r ]/);
  const NUL = seal(/\u0000/g);
  const DATA_ATTR = seal(/^data-[\-\w.\u00B7-\uFFFF]+$/);
  const ARIA_ATTR = seal(/^aria-[\-\w]+$/);
  const IS_ALLOWED_URI = seal(/^(?:(?:(?:f|ht)tps?|mailto|tel|callto|sms|cid|xmpp|matrix):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i);
  const IS_SCRIPT_OR_DATA = seal(/^(?:\w+script|data):/i);
  const ATTR_WHITESPACE = seal(/[\u0000-\u0020\u00A0\u1680\u180E\u2000-\u2029\u205F\u3000]/g);
  const DOCTYPE_NAME = seal(/^html$/i);
  const CUSTOM_ELEMENT = seal(/^[a-z][.\w]*(-[.\w]+)+$/i);
  const ELEMENT_MARKUP_PROBE = seal(/<[/\w!]/g);
  const COMMENT_MARKUP_PROBE = seal(/<[/\w]/g);
  const COMMENT_UNSAFE = seal(/<[/\w]|^-?>|--!?>|<!-$/g);
  const FALLBACK_TAG_CLOSE = seal(/<\/no(script|embed|frames)/i);
  const SELF_CLOSING_TAG = seal(/\/>/i);
  const ATTR_VALUE_BREAKOUT = seal(/((--!?|])>)|<\/(style|script|title|xmp|textarea|noscript|iframe|noembed|noframes)/i);
  const LEADING_WHITESPACE = seal(/^[\r\n\t ]+/);
  const NODE_TYPE = {
  	element: 1,
  	text: 3,
  	processingInstruction: 7,
  	comment: 8,
  	document: 9,
  	documentFragment: 11
  };
  const LITERAL_TEXT_ELEMENTS = freeze(addToSet({}, [
  	"style",
  	"script",
  	"xmp",
  	"iframe",
  	"noembed",
  	"noframes",
  	"plaintext",
  	"noscript"
  ]));
  const ESCAPABLE_TEXT_ELEMENTS = freeze(addToSet({}, ["textarea", "title"]));
  const VOID_ELEMENTS = freeze(addToSet({}, [
  	"area",
  	"base",
  	"basefont",
  	"bgsound",
  	"br",
  	"col",
  	"embed",
  	"frame",
  	"hr",
  	"img",
  	"input",
  	"keygen",
  	"link",
  	"meta",
  	"param",
  	"source",
  	"track",
  	"wbr"
  ]));
  const getGlobal = function getGlobal() {
  	return typeof window === "undefined" ? null : window;
  };
  /**
  * Creates a no-op policy for internal use only.
  * Don't export this function outside this module!
  * @param trustedTypes The policy factory.
  * @param purifyHostElement The Script element used to load DOMPurify (to determine policy name suffix).
  * @return The policy created (or null, if Trusted Types
  * are not supported or creating the policy failed).
  */
  const _createTrustedTypesPolicy = function _createTrustedTypesPolicy(trustedTypes, purifyHostElement) {
  	if (typeof trustedTypes !== "object" || typeof trustedTypes.createPolicy !== "function") return null;
  	let suffix = null;
  	const ATTR_NAME = "data-tt-policy-suffix";
  	if (purifyHostElement && purifyHostElement.hasAttribute(ATTR_NAME)) suffix = purifyHostElement.getAttribute(ATTR_NAME);
  	const policyName = "dompurify" + (suffix ? "#" + suffix : "");
  	try {
  		return trustedTypes.createPolicy(policyName, {
  			createHTML(html) {
  				return html;
  			},
  			createScriptURL(scriptUrl) {
  				return scriptUrl;
  			}
  		});
  	} catch (_) {
  		console.warn("TrustedTypes policy " + policyName + " could not be created.");
  		return null;
  	}
  };
  const _createHooksMap = function _createHooksMap() {
  	return {
  		afterSanitizeAttributes: [],
  		afterSanitizeElements: [],
  		afterSanitizeShadowDOM: [],
  		beforeSanitizeAttributes: [],
  		beforeSanitizeElements: [],
  		beforeSanitizeShadowDOM: [],
  		uponSanitizeAttribute: [],
  		uponSanitizeElement: [],
  		uponSanitizeShadowNode: []
  	};
  };
  /**
  * Resolve a set-valued configuration option.
  *
  * @param cfg the cloned, prototype-free configuration object
  * @param key the configuration property to read
  * @param fallback the set to use when the option is absent or not an array
  * @param options case transform, and an optional base set to extend a copy of
  * @returns a fresh set built from cfg[key], or the fallback
  */
  const _resolveSetOption = function _resolveSetOption(cfg, key, fallback, options) {
  	return objectHasOwnProperty(cfg, key) && arrayIsArray(cfg[key]) ? addToSet(options.base ? cloneSet(options.base) : {}, cfg[key], options.transform) : fallback;
  };
  /**
  * Resolve an object-valued configuration option.
  *
  * @param cfg the cloned, prototype-free configuration object
  * @param key the configuration property to read
  * @param fallback the read-only value to use when the option is absent
  * @returns a prototype-free clone of cfg[key], or the fallback
  */
  const _resolveObjectOption = function _resolveObjectOption(cfg, key, fallback) {
  	const value = objectHasOwnProperty(cfg, key) ? cfg[key] : void 0;
  	return value && typeof value === "object" ? clone(value) : fallback;
  };
  function createDOMPurify() {
  	let window = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : getGlobal();
  	const DOMPurify = (root) => createDOMPurify(root);
  	DOMPurify.version = "3.5.1";
  	DOMPurify.removed = [];
  	if (!window || !window.document || window.document.nodeType !== NODE_TYPE.document || !window.Element) {
  		DOMPurify.isSupported = false;
  		return DOMPurify;
  	}
  	let document = window.document;
  	const originalDocument = document;
  	const currentScript = originalDocument.currentScript;
  	const HTMLTemplateElement = window.HTMLTemplateElement, Node = window.Node, Element = window.Element, NodeFilter = window.NodeFilter, DOMParser = window.DOMParser, MutationObserver = window.MutationObserver, trustedTypes = window.trustedTypes;
  	const ElementPrototype = Element.prototype;
  	const remove = lookupGetter(ElementPrototype, "remove");
  	const removeChild = lookupGetter(ElementPrototype, "removeChild");
  	const removeAttributeNode = lookupGetter(ElementPrototype, "removeAttributeNode");
  	const getNextSibling = lookupGetter(ElementPrototype, "nextSibling");
  	const getChildNodes = lookupGetter(ElementPrototype, "childNodes");
  	const getParentNode = lookupGetter(ElementPrototype, "parentNode");
  	const getShadowRoot = lookupGetter(ElementPrototype, "shadowRoot");
  	const getAttributes = lookupGetter(ElementPrototype, "attributes");
  	const getNodeType = Node && Node.prototype ? lookupGetter(Node.prototype, "nodeType") : null;
  	const getNodeName = Node && Node.prototype ? lookupGetter(Node.prototype, "nodeName") : null;
  	const getOwnerDocument = Node && Node.prototype ? lookupGetter(Node.prototype, "ownerDocument") : null;
  	const _readNodeType = function _readNodeType(node) {
  		return getNodeType ? getNodeType(node) : node.nodeType;
  	};
  	const _readNodeName = function _readNodeName(node) {
  		return getNodeName ? getNodeName(node) : node.nodeName;
  	};
  	const getNamespaceURI = lookupAccessor(ElementPrototype, "namespaceURI");
  	const _readNamespaceURI = function _readNamespaceURI(element) {
  		return getNamespaceURI ? getNamespaceURI(element) : element.namespaceURI;
  	};
  	const _readAttributes = function _readAttributes(node) {
  		return _readNodeType(node) === NODE_TYPE.element ? getAttributes(node) : null;
  	};
  	if (typeof HTMLTemplateElement === "function") {
  		const template = document.createElement("template");
  		if (template.content && template.content.ownerDocument) document = template.content.ownerDocument;
  	}
  	let trustedTypesPolicy;
  	let emptyHTML = "";
  	let defaultTrustedTypesPolicy;
  	let defaultTrustedTypesPolicyResolved = false;
  	let IN_TRUSTED_TYPES_POLICY = 0;
  	const _assertNotInTrustedTypesPolicy = function _assertNotInTrustedTypesPolicy() {
  		if (IN_TRUSTED_TYPES_POLICY > 0) throw typeErrorCreate("A configured TRUSTED_TYPES_POLICY callback (createHTML or createScriptURL) must not call DOMPurify.sanitize, as that causes infinite recursion. Do not pass a policy whose callbacks wrap DOMPurify as TRUSTED_TYPES_POLICY; see the \"DOMPurify and Trusted Types\" section of the README.");
  	};
  	const _createTrustedHTML = function _createTrustedHTML(html) {
  		_assertNotInTrustedTypesPolicy();
  		IN_TRUSTED_TYPES_POLICY++;
  		try {
  			return trustedTypesPolicy.createHTML(html);
  		} finally {
  			IN_TRUSTED_TYPES_POLICY--;
  		}
  	};
  	const _signOutput = function _signOutput(html) {
  		return trustedTypesPolicy && RETURN_TRUSTED_TYPE ? _createTrustedHTML(html) : html;
  	};
  	const _createTrustedScriptURL = function _createTrustedScriptURL(scriptUrl) {
  		_assertNotInTrustedTypesPolicy();
  		IN_TRUSTED_TYPES_POLICY++;
  		try {
  			return trustedTypesPolicy.createScriptURL(scriptUrl);
  		} finally {
  			IN_TRUSTED_TYPES_POLICY--;
  		}
  	};
  	const _getDefaultTrustedTypesPolicy = function _getDefaultTrustedTypesPolicy() {
  		if (!defaultTrustedTypesPolicyResolved) {
  			defaultTrustedTypesPolicy = _createTrustedTypesPolicy(trustedTypes, currentScript);
  			defaultTrustedTypesPolicyResolved = true;
  		}
  		return defaultTrustedTypesPolicy;
  	};
  	const _document = document, implementation = _document.implementation, createNodeIterator = _document.createNodeIterator, createDocumentFragment = _document.createDocumentFragment, getElementsByTagName = _document.getElementsByTagName;
  	const importNode = originalDocument.importNode;
  	let hooks = _createHooksMap();
  	/**
  	* Expose whether this browser supports running the full DOMPurify.
  	*/
  	DOMPurify.isSupported = typeof entries === "function" && typeof getParentNode === "function" && implementation && implementation.createHTMLDocument !== void 0;
  	const MUSTACHE_EXPR$1 = MUSTACHE_EXPR, ERB_EXPR$1 = ERB_EXPR, TMPLIT_EXPR$1 = TMPLIT_EXPR, DATA_ATTR$1 = DATA_ATTR, ARIA_ATTR$1 = ARIA_ATTR, IS_SCRIPT_OR_DATA$1 = IS_SCRIPT_OR_DATA, ATTR_WHITESPACE$1 = ATTR_WHITESPACE, CUSTOM_ELEMENT$1 = CUSTOM_ELEMENT;
  	let IS_ALLOWED_URI$1 = IS_ALLOWED_URI;
  	/**
  	* We consider the elements and attributes below to be safe. Ideally
  	* don't add any new ones but feel free to remove unwanted ones.
  	*/
  	let ALLOWED_TAGS = null;
  	const DEFAULT_ALLOWED_TAGS = addToSet({}, [
  		...html$1,
  		...svg$1,
  		...svgFilters,
  		...mathMl$1,
  		...text
  	]);
  	let ALLOWED_ATTR = null;
  	const DEFAULT_ALLOWED_ATTR = addToSet({}, [
  		...html,
  		...svg,
  		...mathMl,
  		...xml
  	]);
  	let CUSTOM_ELEMENT_HANDLING = null;
  	let FORBID_TAGS = null;
  	let FORBID_ATTR = null;
  	const EXTRA_ELEMENT_HANDLING = Object.seal(create(null, {
  		tagCheck: {
  			writable: true,
  			configurable: false,
  			enumerable: true,
  			value: null
  		},
  		attributeCheck: {
  			writable: true,
  			configurable: false,
  			enumerable: true,
  			value: null
  		}
  	}));
  	let ALLOW_ARIA_ATTR = true;
  	let ALLOW_DATA_ATTR = true;
  	let ALLOW_UNKNOWN_PROTOCOLS = false;
  	let ALLOW_SELF_CLOSE_IN_ATTR = true;
  	let SAFE_FOR_TEMPLATES = false;
  	let SAFE_FOR_XML = true;
  	let WHOLE_DOCUMENT = false;
  	let SET_CONFIG = false;
  	let SET_CONFIG_ALLOWED_TAGS = null;
  	let SET_CONFIG_ALLOWED_ATTR = null;
  	let FORCE_BODY = false;
  	let RETURN_DOM = false;
  	let RETURN_DOM_FRAGMENT = false;
  	let RETURN_TRUSTED_TYPE = false;
  	let SANITIZE_DOM = true;
  	let SANITIZE_NAMED_PROPS = false;
  	const SANITIZE_NAMED_PROPS_PREFIX = "user-content-";
  	let KEEP_CONTENT = true;
  	let IN_PLACE = false;
  	let IN_PLACE_VISITED = null;
  	let IN_PLACE_RETURNS = null;
  	let USE_PROFILES = false;
  	let FORBID_CONTENTS = null;
  	const DEFAULT_FORBID_CONTENTS = addToSet({}, [
  		"annotation-xml",
  		"audio",
  		"colgroup",
  		"desc",
  		"foreignobject",
  		"head",
  		"iframe",
  		"math",
  		"mi",
  		"mn",
  		"mo",
  		"ms",
  		"mtext",
  		"noembed",
  		"noframes",
  		"noscript",
  		"plaintext",
  		"script",
  		"selectedcontent",
  		"style",
  		"svg",
  		"template",
  		"thead",
  		"title",
  		"video",
  		"xmp"
  	]);
  	let DATA_URI_TAGS = null;
  	const DEFAULT_DATA_URI_TAGS = addToSet({}, [
  		"audio",
  		"video",
  		"img",
  		"source",
  		"image",
  		"track"
  	]);
  	let URI_SAFE_ATTRIBUTES = null;
  	const DEFAULT_URI_SAFE_ATTRIBUTES = addToSet({}, [
  		"alt",
  		"class",
  		"for",
  		"id",
  		"label",
  		"name",
  		"pattern",
  		"placeholder",
  		"role",
  		"summary",
  		"title",
  		"value",
  		"style",
  		"xmlns"
  	]);
  	const MATHML_NAMESPACE = "http://www.w3.org/1998/Math/MathML";
  	const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
  	const HTML_NAMESPACE = "http://www.w3.org/1999/xhtml";
  	let NAMESPACE = HTML_NAMESPACE;
  	let IS_EMPTY_INPUT = false;
  	let ALLOWED_NAMESPACES = null;
  	const DEFAULT_ALLOWED_NAMESPACES = addToSet({}, [
  		MATHML_NAMESPACE,
  		SVG_NAMESPACE,
  		HTML_NAMESPACE
  	], stringToString);
  	const DEFAULT_MATHML_TEXT_INTEGRATION_POINTS = freeze(addToSet({}, [
  		"mi",
  		"mo",
  		"mn",
  		"ms",
  		"mtext"
  	]));
  	let MATHML_TEXT_INTEGRATION_POINTS = null;
  	const DEFAULT_HTML_INTEGRATION_POINTS = freeze(addToSet({}, ["annotation-xml"]));
  	let HTML_INTEGRATION_POINTS = null;
  	const DEFAULT_CUSTOM_ELEMENT_HANDLING = freeze(create(null));
  	const COMMON_SVG_AND_HTML_ELEMENTS = addToSet({}, [
  		"title",
  		"style",
  		"font",
  		"a",
  		"script"
  	]);
  	let PARSER_MEDIA_TYPE = null;
  	const SUPPORTED_PARSER_MEDIA_TYPES = ["application/xhtml+xml", "text/html"];
  	const DEFAULT_PARSER_MEDIA_TYPE = "text/html";
  	let transformCaseFunc = null;
  	let CONFIG = null;
  	let ACTIVE_CONFIG = null;
  	const formElement = document.createElement("form");
  	const isRegexOrFunction = function isRegexOrFunction(testValue) {
  		return testValue instanceof RegExp || testValue instanceof Function;
  	};
  	/**
  	* _parseConfig
  	*
  	* @param cfg optional config literal
  	*/
  	const _parseConfig = function _parseConfig() {
  		let cfg = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : {};
  		if (!cfg || typeof cfg !== "object") cfg = {};
  		cfg = clone(cfg);
  		PARSER_MEDIA_TYPE = SUPPORTED_PARSER_MEDIA_TYPES.indexOf(cfg.PARSER_MEDIA_TYPE) === -1 ? DEFAULT_PARSER_MEDIA_TYPE : cfg.PARSER_MEDIA_TYPE;
  		transformCaseFunc = PARSER_MEDIA_TYPE === "application/xhtml+xml" ? stringToString : stringToLowerCase;
  		ALLOWED_TAGS = _resolveSetOption(cfg, "ALLOWED_TAGS", DEFAULT_ALLOWED_TAGS, { transform: transformCaseFunc });
  		ALLOWED_ATTR = _resolveSetOption(cfg, "ALLOWED_ATTR", DEFAULT_ALLOWED_ATTR, { transform: transformCaseFunc });
  		ALLOWED_NAMESPACES = _resolveSetOption(cfg, "ALLOWED_NAMESPACES", DEFAULT_ALLOWED_NAMESPACES, { transform: stringToString });
  		URI_SAFE_ATTRIBUTES = _resolveSetOption(cfg, "ADD_URI_SAFE_ATTR", DEFAULT_URI_SAFE_ATTRIBUTES, {
  			transform: transformCaseFunc,
  			base: DEFAULT_URI_SAFE_ATTRIBUTES
  		});
  		DATA_URI_TAGS = _resolveSetOption(cfg, "ADD_DATA_URI_TAGS", DEFAULT_DATA_URI_TAGS, {
  			transform: transformCaseFunc,
  			base: DEFAULT_DATA_URI_TAGS
  		});
  		FORBID_CONTENTS = _resolveSetOption(cfg, "FORBID_CONTENTS", DEFAULT_FORBID_CONTENTS, { transform: transformCaseFunc });
  		FORBID_TAGS = _resolveSetOption(cfg, "FORBID_TAGS", create(null), { transform: transformCaseFunc });
  		FORBID_ATTR = _resolveSetOption(cfg, "FORBID_ATTR", create(null), { transform: transformCaseFunc });
  		USE_PROFILES = objectHasOwnProperty(cfg, "USE_PROFILES") ? cfg.USE_PROFILES && typeof cfg.USE_PROFILES === "object" ? clone(cfg.USE_PROFILES) : cfg.USE_PROFILES : false;
  		ALLOW_ARIA_ATTR = cfg.ALLOW_ARIA_ATTR !== false;
  		ALLOW_DATA_ATTR = cfg.ALLOW_DATA_ATTR !== false;
  		ALLOW_UNKNOWN_PROTOCOLS = cfg.ALLOW_UNKNOWN_PROTOCOLS || false;
  		ALLOW_SELF_CLOSE_IN_ATTR = cfg.ALLOW_SELF_CLOSE_IN_ATTR !== false;
  		SAFE_FOR_TEMPLATES = cfg.SAFE_FOR_TEMPLATES || false;
  		SAFE_FOR_XML = cfg.SAFE_FOR_XML !== false;
  		WHOLE_DOCUMENT = cfg.WHOLE_DOCUMENT || false;
  		RETURN_DOM = cfg.RETURN_DOM || false;
  		RETURN_DOM_FRAGMENT = cfg.RETURN_DOM_FRAGMENT || false;
  		RETURN_TRUSTED_TYPE = cfg.RETURN_TRUSTED_TYPE || false;
  		FORCE_BODY = cfg.FORCE_BODY || false;
  		SANITIZE_DOM = cfg.SANITIZE_DOM !== false;
  		SANITIZE_NAMED_PROPS = cfg.SANITIZE_NAMED_PROPS || false;
  		KEEP_CONTENT = cfg.KEEP_CONTENT !== false;
  		IN_PLACE = cfg.IN_PLACE || false;
  		IS_ALLOWED_URI$1 = isRegex(cfg.ALLOWED_URI_REGEXP) ? cfg.ALLOWED_URI_REGEXP : IS_ALLOWED_URI;
  		NAMESPACE = typeof cfg.NAMESPACE === "string" ? cfg.NAMESPACE : HTML_NAMESPACE;
  		MATHML_TEXT_INTEGRATION_POINTS = _resolveObjectOption(cfg, "MATHML_TEXT_INTEGRATION_POINTS", DEFAULT_MATHML_TEXT_INTEGRATION_POINTS);
  		HTML_INTEGRATION_POINTS = _resolveObjectOption(cfg, "HTML_INTEGRATION_POINTS", DEFAULT_HTML_INTEGRATION_POINTS);
  		const customElementHandling = _resolveObjectOption(cfg, "CUSTOM_ELEMENT_HANDLING", DEFAULT_CUSTOM_ELEMENT_HANDLING);
  		CUSTOM_ELEMENT_HANDLING = create(null);
  		if (objectHasOwnProperty(customElementHandling, "tagNameCheck") && isRegexOrFunction(customElementHandling.tagNameCheck)) CUSTOM_ELEMENT_HANDLING.tagNameCheck = customElementHandling.tagNameCheck;
  		if (objectHasOwnProperty(customElementHandling, "attributeNameCheck") && isRegexOrFunction(customElementHandling.attributeNameCheck)) CUSTOM_ELEMENT_HANDLING.attributeNameCheck = customElementHandling.attributeNameCheck;
  		if (objectHasOwnProperty(customElementHandling, "allowCustomizedBuiltInElements") && typeof customElementHandling.allowCustomizedBuiltInElements === "boolean") CUSTOM_ELEMENT_HANDLING.allowCustomizedBuiltInElements = customElementHandling.allowCustomizedBuiltInElements;
  		seal(CUSTOM_ELEMENT_HANDLING);
  		if (SAFE_FOR_TEMPLATES) ALLOW_DATA_ATTR = false;
  		if (RETURN_DOM_FRAGMENT) RETURN_DOM = true;
  		if (USE_PROFILES) {
  			if ((objectHasOwnProperty(cfg, "ALLOWED_TAGS") || objectHasOwnProperty(cfg, "ALLOWED_ATTR")) && typeof console !== "undefined" && typeof console.warn === "function") console.warn("DOMPurify: USE_PROFILES overrides ALLOWED_TAGS and ALLOWED_ATTR. Do not use these options together.");
  			ALLOWED_TAGS = addToSet({}, text);
  			ALLOWED_ATTR = create(null);
  			if (USE_PROFILES.html === true) {
  				addToSet(ALLOWED_TAGS, html$1);
  				addToSet(ALLOWED_ATTR, html);
  			}
  			if (USE_PROFILES.svg === true) {
  				addToSet(ALLOWED_TAGS, svg$1);
  				addToSet(ALLOWED_ATTR, svg);
  				addToSet(ALLOWED_ATTR, xml);
  			}
  			if (USE_PROFILES.svgFilters === true) {
  				addToSet(ALLOWED_TAGS, svgFilters);
  				addToSet(ALLOWED_ATTR, svg);
  				addToSet(ALLOWED_ATTR, xml);
  			}
  			if (USE_PROFILES.mathMl === true) {
  				addToSet(ALLOWED_TAGS, mathMl$1);
  				addToSet(ALLOWED_ATTR, mathMl);
  				addToSet(ALLOWED_ATTR, xml);
  			}
  		}
  		EXTRA_ELEMENT_HANDLING.tagCheck = null;
  		EXTRA_ELEMENT_HANDLING.attributeCheck = null;
  		if (objectHasOwnProperty(cfg, "ADD_TAGS")) {
  			if (typeof cfg.ADD_TAGS === "function") EXTRA_ELEMENT_HANDLING.tagCheck = cfg.ADD_TAGS;
  			else if (arrayIsArray(cfg.ADD_TAGS)) {
  				if (ALLOWED_TAGS === DEFAULT_ALLOWED_TAGS) ALLOWED_TAGS = cloneSet(ALLOWED_TAGS);
  				addToSet(ALLOWED_TAGS, cfg.ADD_TAGS, transformCaseFunc);
  			}
  		}
  		if (objectHasOwnProperty(cfg, "ADD_ATTR")) {
  			if (typeof cfg.ADD_ATTR === "function") EXTRA_ELEMENT_HANDLING.attributeCheck = cfg.ADD_ATTR;
  			else if (arrayIsArray(cfg.ADD_ATTR)) {
  				if (ALLOWED_ATTR === DEFAULT_ALLOWED_ATTR) ALLOWED_ATTR = cloneSet(ALLOWED_ATTR);
  				addToSet(ALLOWED_ATTR, cfg.ADD_ATTR, transformCaseFunc);
  			}
  		}
  		if (objectHasOwnProperty(cfg, "ADD_FORBID_CONTENTS") && arrayIsArray(cfg.ADD_FORBID_CONTENTS)) {
  			if (FORBID_CONTENTS === DEFAULT_FORBID_CONTENTS) FORBID_CONTENTS = cloneSet(FORBID_CONTENTS);
  			addToSet(FORBID_CONTENTS, cfg.ADD_FORBID_CONTENTS, transformCaseFunc);
  		}
  		if (KEEP_CONTENT) ALLOWED_TAGS["#text"] = true;
  		if (WHOLE_DOCUMENT) addToSet(ALLOWED_TAGS, [
  			"html",
  			"head",
  			"body"
  		]);
  		if (ALLOWED_TAGS.table) {
  			ALLOWED_TAGS.tbody = true;
  			delete FORBID_TAGS.tbody;
  		}
  		if (cfg.TRUSTED_TYPES_POLICY) {
  			if (typeof cfg.TRUSTED_TYPES_POLICY.createHTML !== "function") throw typeErrorCreate("TRUSTED_TYPES_POLICY configuration option must provide a \"createHTML\" hook.");
  			if (typeof cfg.TRUSTED_TYPES_POLICY.createScriptURL !== "function") throw typeErrorCreate("TRUSTED_TYPES_POLICY configuration option must provide a \"createScriptURL\" hook.");
  			const previousTrustedTypesPolicy = trustedTypesPolicy;
  			trustedTypesPolicy = cfg.TRUSTED_TYPES_POLICY;
  			try {
  				emptyHTML = _createTrustedHTML("");
  			} catch (error) {
  				trustedTypesPolicy = previousTrustedTypesPolicy;
  				throw error;
  			}
  		} else if (cfg.TRUSTED_TYPES_POLICY === null) {
  			trustedTypesPolicy = void 0;
  			emptyHTML = "";
  		} else {
  			if (trustedTypesPolicy === void 0) trustedTypesPolicy = _getDefaultTrustedTypesPolicy();
  			if (trustedTypesPolicy && typeof emptyHTML === "string") emptyHTML = _createTrustedHTML("");
  		}
  		CONFIG = freeze(cfg);
  	};
  	const ALL_SVG_TAGS = addToSet({}, [
  		...svg$1,
  		...svgFilters,
  		...svgDisallowed
  	]);
  	const ALL_MATHML_TAGS = addToSet({}, [...mathMl$1, ...mathMlDisallowed]);
  	/**
  	* Namespace rules for an element in the SVG namespace.
  	*
  	* @param tagName the element's lowercase tag name
  	* @param parentNamespace the (possibly simulated) parent's namespace
  	* @param parentTagName the parent's lowercase tag name
  	* @returns true if a spec-compliant parser could produce this element
  	*/
  	const _checkSvgNamespace = function _checkSvgNamespace(tagName, parentNamespace, parentTagName) {
  		if (parentNamespace === HTML_NAMESPACE) return tagName === "svg";
  		if (parentNamespace === MATHML_NAMESPACE) return tagName === "svg" && (parentTagName === "annotation-xml" || MATHML_TEXT_INTEGRATION_POINTS[parentTagName]);
  		return Boolean(ALL_SVG_TAGS[tagName]);
  	};
  	/**
  	* Namespace rules for an element in the MathML namespace.
  	*
  	* @param tagName the element's lowercase tag name
  	* @param parentNamespace the (possibly simulated) parent's namespace
  	* @param parentTagName the parent's lowercase tag name
  	* @returns true if a spec-compliant parser could produce this element
  	*/
  	const _checkMathMlNamespace = function _checkMathMlNamespace(tagName, parentNamespace, parentTagName) {
  		if (parentNamespace === HTML_NAMESPACE) return tagName === "math";
  		if (parentNamespace === SVG_NAMESPACE) return tagName === "math" && HTML_INTEGRATION_POINTS[parentTagName];
  		return Boolean(ALL_MATHML_TAGS[tagName]);
  	};
  	/**
  	* Namespace rules for an element in the HTML namespace.
  	*
  	* @param tagName the element's lowercase tag name
  	* @param parentNamespace the (possibly simulated) parent's namespace
  	* @param parentTagName the parent's lowercase tag name
  	* @returns true if a spec-compliant parser could produce this element
  	*/
  	const _checkHtmlNamespace = function _checkHtmlNamespace(tagName, parentNamespace, parentTagName) {
  		if (parentNamespace === SVG_NAMESPACE && !HTML_INTEGRATION_POINTS[parentTagName]) return false;
  		if (parentNamespace === MATHML_NAMESPACE && !MATHML_TEXT_INTEGRATION_POINTS[parentTagName]) return false;
  		return !ALL_MATHML_TAGS[tagName] && (COMMON_SVG_AND_HTML_ELEMENTS[tagName] || !ALL_SVG_TAGS[tagName]);
  	};
  	/**
  	* @param element a DOM element whose namespace is being checked
  	* @returns Return false if the element has a
  	*  namespace that a spec-compliant parser would never
  	*  return. Return true otherwise.
  	*/
  	const _checkValidNamespace = function _checkValidNamespace(element) {
  		const elementNamespace = _readNamespaceURI(element);
  		const tagName = stringToLowerCase(_readNodeName(element));
  		const parentNode = getParentNode(element);
  		let parentNamespace = NAMESPACE;
  		let parentTagName = "template";
  		if (parentNode && _readNodeType(parentNode) === NODE_TYPE.element) {
  			parentNamespace = _readNamespaceURI(parentNode);
  			parentTagName = stringToLowerCase(_readNodeName(parentNode));
  		}
  		if (!ALLOWED_NAMESPACES[elementNamespace]) return false;
  		if (elementNamespace === SVG_NAMESPACE) return _checkSvgNamespace(tagName, parentNamespace, parentTagName);
  		if (elementNamespace === MATHML_NAMESPACE) return _checkMathMlNamespace(tagName, parentNamespace, parentTagName);
  		if (elementNamespace === HTML_NAMESPACE) return _checkHtmlNamespace(tagName, parentNamespace, parentTagName);
  		return PARSER_MEDIA_TYPE === "application/xhtml+xml";
  	};
  	/**
  	* _forceRemove
  	*
  	* @param node a DOM node
  	*/
  	const _forceRemove = function _forceRemove(node) {
  		arrayPush(DOMPurify.removed, { element: node });
  		_unmarkVisited(node);
  		try {
  			getParentNode(node).removeChild(node);
  		} catch (_) {
  			remove(node);
  			if (!getParentNode(node)) throw typeErrorCreate("a node selected for removal could not be detached from its tree and cannot be safely returned; refusing to sanitize in place");
  		}
  	};
  	/**
  	* Removes an Attr node as that exact node, without book-keeping. Name-based
  	* removal lowercases the name in HTML documents and would miss a
  	* case-preserved one such as `ONERROR`, so it is only the fallback for
  	* clobbered or detached nodes.
  	*
  	* @param element the element to strip the attribute from
  	* @param attribute the Attr node to remove
  	* @param name the attribute's name, for the fallback path
  	*/
  	const _stripAttributeNode = function _stripAttributeNode(element, attribute, name) {
  		try {
  			removeAttributeNode(element, attribute);
  		} catch (_) {
  			try {
  				element.removeAttribute(name);
  			} catch (_) {}
  		}
  	};
  	/**
  	* Fail-closed teardown of an in-place root: strip every disallowed attribute
  	* in the subtree first, so nothing armed is left behind, then remove all
  	* children and the root's own attributes.
  	*
  	* @param root the in-place root to empty
  	*/
  	const _neutralizeRoot = function _neutralizeRoot(root) {
  		_neutralizeSubtree(root);
  		const childNodes = getChildNodes(root);
  		if (childNodes) arrayForEach(arraySlice(childNodes), (child) => {
  			try {
  				removeChild(root, child);
  			} catch (_) {}
  		});
  		if (_readNodeType(root) === NODE_TYPE.element) _stripAttributes(root, false);
  	};
  	/**
  	* Removes an attribute, preferably as its exact Attr node: name-based
  	* removal lowercases the name in HTML documents and misses case-preserved
  	* names, e.g. from imported XHTML.
  	*
  	* @param name an Attribute name
  	* @param element a DOM node
  	* @param attr the exact Attr node to remove, when the caller has it
  	*/
  	const _removeAttribute = function _removeAttribute(name, element, attr) {
  		if (!attr) try {
  			attr = element.getAttributeNode(name);
  		} catch (_) {
  			attr = null;
  		}
  		arrayPush(DOMPurify.removed, {
  			attribute: attr || null,
  			from: element
  		});
  		if (attr) _stripAttributeNode(element, attr, name);
  		else try {
  			element.removeAttribute(name);
  		} catch (_) {}
  		if (name === "is") {
  			if (RETURN_DOM || RETURN_DOM_FRAGMENT) try {
  				_forceRemove(element);
  			} catch (_) {}
  			else try {
  				element.setAttribute(name, "");
  			} catch (_) {}
  		}
  	};
  	/**
  	* Removes an element's attributes without book-keeping. Used to neutralize
  	* nodes discarded from an in-place tree.
  	*
  	* @param element the element to strip
  	* @param keepAllowed whether attributes on the allowlist stay
  	*/
  	const _stripAttributes = function _stripAttributes(element, keepAllowed) {
  		const attributes = getAttributes(element);
  		if (!attributes) return;
  		for (let i = attributes.length - 1; i >= 0; --i) {
  			const attribute = attributes[i];
  			const name = attribute && attribute.name;
  			if (typeof name === "string" && !(keepAllowed && ALLOWED_ATTR[transformCaseFunc(name)])) _stripAttributeNode(element, attribute, name);
  		}
  	};
  	/**
  	* Iterative depth-first walk, so deep trees cannot overflow the call stack,
  	* reading through the cached getters, so clobbering cannot hide children.
  	* When `visit` returns false, the node's children are skipped. With
  	* `intoShadow`, open shadow roots are walked after their host's children.
  	*
  	* @param root where to start
  	* @param visit called for every node
  	* @param intoShadow whether to enter open shadow roots
  	*/
  	const _walkTree = function _walkTree(root, visit) {
  		let intoShadow = arguments.length > 2 && arguments[2] !== void 0 ? arguments[2] : false;
  		const stack = [root];
  		while (stack.length > 0) {
  			const node = stack.pop();
  			if (visit(node) === false) continue;
  			if (intoShadow && _readNodeType(node) === NODE_TYPE.element) {
  				const shadowRoot = getShadowRoot(node);
  				if (_isDocumentFragment(shadowRoot)) stack.push(shadowRoot);
  			}
  			const childNodes = getChildNodes(node);
  			if (childNodes) for (let i = childNodes.length - 1; i >= 0; --i) stack.push(childNodes[i]);
  		}
  	};
  	/**
  	* Strips disallowed attributes from every element of a discarded subtree,
  	* so a handler that is already queued (a loading image) cannot fire.
  	*
  	* @param root the root of a removed subtree
  	*/
  	const _neutralizeSubtree = function _neutralizeSubtree(root) {
  		_walkTree(root, (node) => {
  			if (_readNodeType(node) === NODE_TYPE.element) _stripAttributes(node, true);
  		});
  	};
  	/**
  	* All nodes under `root`, root first, including open shadow roots. Template
  	* content is not entered, it is inert.
  	*
  	* @param root the in-place root
  	* @return the nodes
  	*/
  	const _collectLiveNodes = function _collectLiveNodes(root) {
  		const nodes = [];
  		_walkTree(root, (node) => {
  			nodes.push(node);
  		}, true);
  		return nodes;
  	};
  	/**
  	* Watches every <selectedcontent> under the in-place root. The engine
  	* re-mirrors the selected <option> into it whenever the walk changes the
  	* selection, and drops the previous copy armed and otherwise out of reach.
  	*
  	* @param before the root's nodes, collected before the walk
  	* @return the observer, or null if there is nothing to watch
  	*/
  	const _observeMirrorTargets = function _observeMirrorTargets(before) {
  		let observer = null;
  		if (!MutationObserver) return observer;
  		arrayForEach(before, (node) => {
  			if (_readNodeType(node) === NODE_TYPE.element && transformCaseFunc(_readNodeName(node)) === "selectedcontent") {
  				observer = observer || new MutationObserver(() => void 0);
  				observer.observe(node, { childList: true });
  			}
  		});
  		return observer;
  	};
  	/**
  	* Neutralizes every mirror copy that entered or left a watched
  	* <selectedcontent>, wherever it is now.
  	*
  	* @param observer the observer from _observeMirrorTargets
  	*/
  	const _neutralizeMirrorCopies = function _neutralizeMirrorCopies(observer) {
  		arrayForEach(observer.takeRecords(), (record) => {
  			arrayForEach(record.addedNodes, _neutralizeSubtree);
  			arrayForEach(record.removedNodes, _neutralizeSubtree);
  		});
  		observer.disconnect();
  	};
  	/**
  	* Strips disallowed attributes from every element that was under the
  	* in-place root when the call started and no longer is, whatever removed
  	* or moved it.
  	*
  	* @param root the in-place root
  	* @param before the root's nodes, collected before the walk
  	*/
  	const _neutralizeEscapedElements = function _neutralizeEscapedElements(root, before) {
  		const reachable = setCreate();
  		arrayForEach(_collectLiveNodes(root), (node) => {
  			if (_readNodeType(node) === NODE_TYPE.element) setAdd(reachable, node);
  		});
  		arrayForEach(before, (node) => {
  			if (_readNodeType(node) === NODE_TYPE.element && !setHas(reachable, node)) _stripAttributes(node, true);
  		});
  	};
  	/**
  	* Neutralizes everything that left the in-place tree during the call: what
  	* DOMPurify removed, and what hooks or custom elements removed or moved out.
  	*
  	* @param root the in-place root
  	* @param before the root's nodes, collected before the walk
  	* @return true if the root itself was removed
  	*/
  	const _neutralizeDiscarded = function _neutralizeDiscarded(root, before) {
  		let rootRemoved = false;
  		arrayForEach(DOMPurify.removed, (entry) => {
  			if (entry.element) {
  				rootRemoved = rootRemoved || entry.element === root;
  				_neutralizeSubtree(entry.element);
  			}
  		});
  		_neutralizeEscapedElements(root, before);
  		return rootRemoved;
  	};
  	/**
  	* Fail-closed teardown of an in-place tree that cannot be returned: empties
  	* the root and neutralizes everything that was under it, open shadow roots
  	* included.
  	*
  	* @param root the in-place root
  	* @param before the root's nodes, collected before the walk
  	*/
  	const _failClosed = function _failClosed(root, before) {
  		_neutralizeRoot(root);
  		_neutralizeDiscarded(root, before);
  	};
  	const MAX_UNVISITED_ROUNDS = 8;
  	/**
  	* The walk only moves forward, so a node moved to a position it already
  	* passed is never visited. Give every original node that is still in the
  	* tree but unvisited the normal treatment, hooks included. Nodes created
  	* during the call are left alone. Fails closed if the tree keeps changing.
  	*
  	* @param root the in-place root
  	* @param before the root's nodes, collected before the walk
  	*/
  	const _sanitizeUnvisitedNodes = function _sanitizeUnvisitedNodes(root, before) {
  		const visited = IN_PLACE_VISITED;
  		let original = null;
  		const getOriginal = () => {
  			if (!original) {
  				original = setCreate();
  				arrayForEach(before, (beforeNode) => {
  					setAdd(original, beforeNode);
  				});
  			}
  			return original;
  		};
  		for (let round = 0;; round++) {
  			const live = _collectLiveNodes(root);
  			const containers = [root];
  			let pending = false;
  			arrayForEach(live, (node) => {
  				if (_readNodeType(node) === NODE_TYPE.documentFragment) arrayPush(containers, node);
  				else if (!pending && !setHas(visited, node)) pending = setHas(getOriginal(), node);
  			});
  			if (!pending) return;
  			if (round >= MAX_UNVISITED_ROUNDS) throw typeErrorCreate("the tree kept changing during in-place sanitization; refusing to return it");
  			arrayForEach(containers, (container, index) => {
  				_sanitizeUnvisitedIn(container, index > 0, root, getOriginal());
  			});
  		}
  	};
  	/**
  	* One _sanitizeUnvisitedNodes pass over the root or an open shadow root.
  	*
  	* @param container the root or an open shadow root
  	* @param inShadow whether container is a shadow root
  	* @param root the in-place root
  	* @param original the root's nodes collected before the walk, as a set
  	*/
  	const _sanitizeUnvisitedIn = function _sanitizeUnvisitedIn(container, inShadow, root, original) {
  		const iterator = _createNodeIterator(container);
  		let node;
  		while (node = iterator.nextNode()) {
  			if (!setHas(original, node) || setHas(IN_PLACE_VISITED, node)) continue;
  			if (inShadow) _executeHooks(hooks.uponSanitizeShadowNode, node, null);
  			_sanitizeNode(node, root);
  		}
  	};
  	/**
  	* Records that _sanitizeElements processed `node`. No-op outside IN_PLACE.
  	* Fails closed when a node that left the tree comes back too often.
  	*
  	* @param node the node being processed
  	*/
  	const _markVisited = function _markVisited(node) {
  		if (!IN_PLACE_VISITED) return;
  		setAdd(IN_PLACE_VISITED, node);
  		const returns = mapGet(IN_PLACE_RETURNS, node);
  		if (returns === void 0) return;
  		if (returns >= MAX_UNVISITED_ROUNDS) throw typeErrorCreate("the tree kept changing during in-place sanitization; refusing to return it");
  		mapSet(IN_PLACE_RETURNS, node, returns + 1);
  	};
  	/**
  	* Forgets that `node` was processed: it was removed or detached. If a hook
  	* or custom element puts it back, _sanitizeUnvisitedNodes handles it again.
  	*
  	* @param node the node that left the tree
  	*/
  	const _unmarkVisited = function _unmarkVisited(node) {
  		if (!IN_PLACE_VISITED) return;
  		setDelete(IN_PLACE_VISITED, node);
  		if (mapGet(IN_PLACE_RETURNS, node) === void 0) mapSet(IN_PLACE_RETURNS, node, 0);
  	};
  	/**
  	* Patch-linkage attributes (declarative partial updates): `patchsrc`
  	* always, `for` everywhere except on <label> and <output>. Gated on
  	* SAFE_FOR_XML. Shared by the IN_PLACE pre-pass and _isValidAttribute.
  	*
  	* @param lcName the transformCaseFunc'd attribute name
  	* @param lcTag the transformCaseFunc'd tag name of the carrying element
  	* @return true if the attribute is patch linkage and must be dropped
  	*/
  	const _isPatchLinkageAttribute = function _isPatchLinkageAttribute(lcName, lcTag) {
  		if (!SAFE_FOR_XML) return false;
  		if (lcName === "patchsrc") return true;
  		return lcName === "for" && lcTag !== "label" && lcTag !== "output";
  	};
  	/**
  	* IN_PLACE pre-pass: sever all patch linkage before the walk, so no patch
  	* can fire mid-walk into a part of the tree the walker already passed.
  	* Removes range markers (processing instructions, comments with markup)
  	* and strips linkage attributes. It cannot undo a patch that already fired.
  	*
  	* TODO: if the shipped feature can patch through `for` on <label>/<output>,
  	* drop that pair here too.
  	*
  	* @param root the in-place root to sweep
  	*/
  	const _neutralizePatchLinkage = function _neutralizePatchLinkage(root) {
  		if (!SAFE_FOR_XML) return;
  		_walkTree(root, (node) => {
  			const nodeType = _readNodeType(node);
  			if (nodeType === NODE_TYPE.processingInstruction || nodeType === NODE_TYPE.comment && regExpTest(COMMENT_MARKUP_PROBE, node.data)) {
  				try {
  					remove(node);
  				} catch (_) {}
  				return false;
  			}
  			if (nodeType === NODE_TYPE.element) {
  				const element = node;
  				const lcTag = transformCaseFunc(_readNodeName(node));
  				try {
  					if (element.hasAttribute && element.hasAttribute("patchsrc")) element.removeAttribute("patchsrc");
  					if (element.hasAttribute && element.hasAttribute("for") && _isPatchLinkageAttribute("for", lcTag)) element.removeAttribute("for");
  				} catch (_) {}
  			}
  			return true;
  		});
  	};
  	/**
  	* _initDocument
  	*
  	* @param dirty - a string of dirty markup
  	* @return a DOM, filled with the dirty markup
  	*/
  	const _initDocument = function _initDocument(dirty) {
  		let doc = null;
  		let leadingWhitespace = null;
  		if (FORCE_BODY) dirty = "<remove></remove>" + dirty;
  		else {
  			const matches = stringMatch(dirty, LEADING_WHITESPACE);
  			leadingWhitespace = matches && matches[0];
  		}
  		if (PARSER_MEDIA_TYPE === "application/xhtml+xml" && NAMESPACE === HTML_NAMESPACE) dirty = "<html xmlns=\"http://www.w3.org/1999/xhtml\"><head></head><body>" + dirty + "</body></html>";
  		const dirtyPayload = trustedTypesPolicy ? _createTrustedHTML(dirty) : dirty;
  		if (NAMESPACE === HTML_NAMESPACE) try {
  			doc = new DOMParser().parseFromString(dirtyPayload, PARSER_MEDIA_TYPE);
  		} catch (_) {}
  		if (!doc || !doc.documentElement) {
  			doc = implementation.createDocument(NAMESPACE, "template", null);
  			try {
  				doc.documentElement.innerHTML = IS_EMPTY_INPUT ? emptyHTML : dirtyPayload;
  			} catch (_) {}
  		}
  		const body = doc.body || doc.documentElement;
  		if (dirty && leadingWhitespace) body.insertBefore(document.createTextNode(leadingWhitespace), body.childNodes[0] || null);
  		if (NAMESPACE === HTML_NAMESPACE) return getElementsByTagName.call(doc, WHOLE_DOCUMENT ? "html" : "body")[0];
  		return WHOLE_DOCUMENT ? doc.documentElement : body;
  	};
  	/**
  	* Creates a NodeIterator over `root`. ownerDocument is read through the
  	* cached getter: a form child named "ownerDocument" shadows the direct
  	* read and would make createNodeIterator throw.
  	*
  	* @param root The node to start traversing on.
  	* @param characterDataOnly whether to skip elements
  	* @return The created NodeIterator
  	*/
  	const _createNodeIterator = function _createNodeIterator(root) {
  		let characterDataOnly = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : false;
  		const doc = getOwnerDocument ? getOwnerDocument(root) : root.ownerDocument;
  		return createNodeIterator.call(doc || root, root, (characterDataOnly ? 0 : NodeFilter.SHOW_ELEMENT) | NodeFilter.SHOW_COMMENT | NodeFilter.SHOW_TEXT | NodeFilter.SHOW_PROCESSING_INSTRUCTION | NodeFilter.SHOW_CDATA_SECTION, null);
  	};
  	/**
  	* Replace template expression syntax (mustache, ERB, template
  	* literal) with a space; shared by all SAFE_FOR_TEMPLATES scrub
  	* sites. Order matters: mustache, then ERB, then template literal.
  	*
  	* @param value the string to scrub
  	* @returns the scrubbed string
  	*/
  	const _stripTemplateExpressions = function _stripTemplateExpressions(value) {
  		value = stringReplace(value, MUSTACHE_EXPR$1, " ");
  		value = stringReplace(value, ERB_EXPR$1, " ");
  		value = stringReplace(value, TMPLIT_EXPR$1, " ");
  		return value;
  	};
  	/**
  	* Strips template expressions from the character data under `node`,
  	* template contents included. Runs after the walk, since an expression can
  	* also form when a removed element leaves two text nodes adjacent. Works on
  	* the nodes rather than on markup, which keeps node references intact and
  	* sees `<%` unescaped. Attribute values are handled in _sanitizeAttributes.
  	*
  	* @param node The root element whose character data should be scrubbed.
  	*/
  	const _scrubTemplateExpressions2 = function _scrubTemplateExpressions(node) {
  		var _node$querySelectorAl;
  		_scrubOwnCharacterData(node);
  		const templates = (_node$querySelectorAl = node.querySelectorAll) === null || _node$querySelectorAl === void 0 ? void 0 : _node$querySelectorAl.call(node, "template");
  		if (templates) arrayForEach(templates, (tmpl) => {
  			if (_isDocumentFragment(tmpl.content)) _scrubTemplateExpressions2(tmpl.content);
  		});
  	};
  	const TABLE_STRUCTURE = "table,tbody,thead,tfoot,tr,colgroup";
  	const TABLE_CONTENT = addToSet({}, [
  		"caption",
  		"colgroup",
  		"col",
  		"thead",
  		"tbody",
  		"tfoot",
  		"tr",
  		"td",
  		"th",
  		"style",
  		"script",
  		"template"
  	]);
  	/**
  	* Moves content the HTML parser would foster-parent to where it would put
  	* it: in front of the table. Only a tree the parser did not build, or one
  	* changed after the parse, holds such content. Without this, a reparse
  	* reorders the text and can join fragments that were not neighbours.
  	*
  	* @param root The root whose tables should be checked.
  	*/
  	const _fosterTableContent = function _fosterTableContent(root) {
  		var _root$querySelectorAl;
  		if (PARSER_MEDIA_TYPE === "application/xhtml+xml") return;
  		const structures = (_root$querySelectorAl = root.querySelectorAll) === null || _root$querySelectorAl === void 0 ? void 0 : _root$querySelectorAl.call(root, TABLE_STRUCTURE);
  		if (!structures || structures.length === 0) return;
  		arrayForEach(structures, (structure) => {
  			arrayForEach(arraySlice(getChildNodes(structure)), (child) => {
  				const nodeType = _readNodeType(child);
  				if (!(nodeType === NODE_TYPE.text ? regExpTest(NON_WHITESPACE, child.data) : nodeType === NODE_TYPE.element && !TABLE_CONTENT[stringToLowerCase(_readNodeName(child))])) return;
  				let table = structure;
  				while (table && stringToLowerCase(_readNodeName(table)) !== "table") table = table === root ? null : getParentNode(table);
  				const tableParent = table && table !== root ? getParentNode(table) : null;
  				if (tableParent) try {
  					tableParent.insertBefore(child, table);
  				} catch (_) {}
  			});
  		});
  	};
  	/**
  	* Normalizes `node` and strips template expressions from its own character
  	* data. Template contents and shadow roots are not entered, their own
  	* _sanitizeShadowDOM call scrubs them.
  	*
  	* @param node The root whose own character data should be scrubbed.
  	*/
  	const _scrubOwnCharacterData = function _scrubOwnCharacterData(node) {
  		_fosterTableContent(node);
  		node.normalize();
  		const walker = _createNodeIterator(node, true);
  		let previousText = null;
  		let currentNode = walker.nextNode();
  		while (currentNode) {
  			let data = currentNode.data;
  			if (regExpTest(NUL, data)) {
  				data = stringReplace(data, NUL, "");
  				currentNode.data = data;
  			}
  			if (regExpTest(TMPL_MARKER, data)) {
  				data = _stripTemplateExpressions(data);
  				currentNode.data = data;
  			}
  			if (data && _readNodeType(currentNode) === NODE_TYPE.text) {
  				if (previousText) {
  					const tail = previousText.data;
  					const boundary = tail[tail.length - 1] + data[0];
  					if (regExpTest(TMPL_MARKER, boundary)) previousText.data = _stripTemplateExpressions(tail + data[0]);
  				}
  				previousText = currentNode;
  			}
  			currentNode = walker.nextNode();
  		}
  	};
  	/**
  	* Detects DOM clobbering on a form, the only element whose named children
  	* shadow its own properties. Each probe compares a direct read with what
  	* the property has to be.
  	*
  	* @param element element to check for clobbering attacks
  	* @return true if clobbered, false if safe
  	*/
  	const _isClobbered = function _isClobbered(element) {
  		const realTagName = getNodeName ? getNodeName(element) : null;
  		if (typeof realTagName !== "string") return false;
  		if (transformCaseFunc(realTagName) !== "form") return false;
  		return typeof element.nodeName !== "string" || typeof element.textContent !== "string" || typeof element.removeChild !== "function" || element.attributes !== getAttributes(element) || typeof element.removeAttribute !== "function" || typeof element.removeAttributeNode !== "function" || typeof element.getAttributeNode !== "function" || typeof element.setAttribute !== "function" || typeof element.namespaceURI !== "string" || typeof element.insertBefore !== "function" || typeof element.hasChildNodes !== "function" || element.nodeType !== getNodeType(element) || element.childNodes !== getChildNodes(element);
  	};
  	/**
  	* Reads nodeType through the cached getter, so the result holds for nodes
  	* from any realm (GHSA-4w3q-35jp-p934) and cannot be clobbered.
  	*
  	* @param value anything
  	* @return the node type, or null if value is not a DOM node
  	*/
  	const _nodeTypeOf = function _nodeTypeOf(value) {
  		if (!getNodeType || typeof value !== "object" || value === null) return null;
  		try {
  			const nodeType = getNodeType(value);
  			return typeof nodeType === "number" ? nodeType : null;
  		} catch (_) {
  			return null;
  		}
  	};
  	const _isDocumentFragment = function _isDocumentFragment(value) {
  		return _nodeTypeOf(value) === NODE_TYPE.documentFragment;
  	};
  	const _isNode = function _isNode(value) {
  		return _nodeTypeOf(value) !== null;
  	};
  	function _executeHooks(hooks, currentNode, data) {
  		if (hooks.length === 0) return;
  		arrayForEach(hooks, (hook) => {
  			hook.call(DOMPurify, currentNode, data, CONFIG);
  		});
  	}
  	/**
  	* Elements in a state the HTML parser never produces: a void element with
  	* children, a text-only element with an element child or, for literal-text
  	* elements, with markup-like text. See VOID_ELEMENTS, LITERAL_TEXT_ELEMENTS
  	* and ESCAPABLE_TEXT_ELEMENTS. Reads textContent, as an XML document
  	* escapes innerHTML. Elements only: a processing instruction's nodeName is
  	* its target and can collide with these names.
  	*
  	* @param currentNode the element to inspect
  	* @param tagName the element's transformCaseFunc'd tag name
  	* @return true if the element must be removed
  	*/
  	const _isMalformedElement = function _isMalformedElement(currentNode, tagName) {
  		const isVoid = Boolean(VOID_ELEMENTS[tagName]);
  		const literal = Boolean(LITERAL_TEXT_ELEMENTS[tagName]);
  		if (!isVoid && !literal && !ESCAPABLE_TEXT_ELEMENTS[tagName]) return false;
  		if (_readNamespaceURI(currentNode) !== HTML_NAMESPACE) return false;
  		if (isVoid) return currentNode.hasChildNodes();
  		if (_isNode(currentNode.firstElementChild)) return true;
  		return literal && typeof currentNode.textContent === "string" && regExpTest(ELEMENT_MARKUP_PROBE, currentNode.textContent);
  	};
  	/**
  	* Structural-threat checks that condemn a node regardless of the
  	* allowlists: mXSS via namespace confusion, risky CSS construction,
  	* processing instructions, markup-bearing comments. Pure predicate;
  	* the caller removes. Check order is load-bearing.
  	*
  	* @param currentNode the node to inspect
  	* @param tagName the node's transformCaseFunc'd tag name
  	* @param nodeType the node's type, read through the cached getter
  	* @param root the current walk root
  	* @return true if the node must be removed
  	*/
  	const _isUnsafeNode = function _isUnsafeNode(currentNode, tagName, nodeType, root) {
  		if (SAFE_FOR_XML && nodeType === NODE_TYPE.element && !(tagName === "body" && getParentNode(currentNode) === root) && currentNode.hasChildNodes() && !_isNode(currentNode.firstElementChild) && regExpTest(ELEMENT_MARKUP_PROBE, currentNode.textContent) && regExpTest(ELEMENT_MARKUP_PROBE, currentNode.innerHTML)) return true;
  		if (SAFE_FOR_XML && nodeType === NODE_TYPE.element && _isMalformedElement(currentNode, tagName)) return true;
  		if (nodeType === NODE_TYPE.processingInstruction) return true;
  		if (SAFE_FOR_XML && nodeType === NODE_TYPE.comment && regExpTest(COMMENT_UNSAFE, currentNode.data)) return true;
  		return false;
  	};
  	/**
  	* Evaluate a CUSTOM_ELEMENT_HANDLING check (a RegExp or a predicate
  	* function, per the validation in _parseConfig) against a name.
  	* Additional arguments are forwarded to predicate functions - the
  	* attributeNameCheck predicate receives the tag name as its second
  	* argument. A null/absent check never matches.
  	*
  	* @param check the configured tagNameCheck / attributeNameCheck value
  	* @param name the name to test
  	* @param args extra arguments forwarded to a predicate function
  	* @return true if the check matches the name
  	*/
  	const _matchesNameCheck = function _matchesNameCheck(check, name) {
  		if (check instanceof RegExp) return regExpTest(check, name);
  		if (check instanceof Function) {
  			for (var _len = arguments.length, args = new Array(_len > 2 ? _len - 2 : 0), _key = 2; _key < _len; _key++) args[_key - 2] = arguments[_key];
  			return Boolean(check(name, ...args));
  		}
  		return false;
  	};
  	/**
  	* Handles a node whose tag is forbidden or not allowlisted: hoists its
  	* content per KEEP_CONTENT and removes it. The one exception is a custom
  	* element allowed via CUSTOM_ELEMENT_HANDLING, which is kept.
  	*
  	* @param currentNode the disallowed node
  	* @param tagName the node's transformCaseFunc'd tag name
  	* @return true if the node was removed, false if kept
  	*/
  	const _sanitizeDisallowedNode = function _sanitizeDisallowedNode(currentNode, tagName, root) {
  		if (!FORBID_TAGS[tagName] && _isBasicCustomElement(tagName) && _matchesNameCheck(CUSTOM_ELEMENT_HANDLING.tagNameCheck, tagName)) return false;
  		if (KEEP_CONTENT && !FORBID_CONTENTS[tagName] && !FORBID_CONTENTS[stringToLowerCase(tagName)]) {
  			const parentNode = getParentNode(currentNode);
  			const childNodes = getChildNodes(currentNode);
  			if (childNodes && parentNode && currentNode !== root) {
  				const childCount = childNodes.length;
  				for (let i = childCount - 1; i >= 0; --i) parentNode.insertBefore(childNodes[i], getNextSibling(currentNode));
  			}
  		}
  		_forceRemove(currentNode);
  		return true;
  	};
  	/**
  	* Forks an allowlist off its shared binding (the instance default or the
  	* setConfig() capture) before a hook sees it, so a hook's widening stays
  	* within the call. A set that is already call-local is returned as is.
  	*
  	* @param hookList the uponSanitize* hook array for this event
  	* @param set the current ALLOWED_TAGS / ALLOWED_ATTR binding
  	* @param defaultSet the per-instance DEFAULT_ALLOWED_* constant
  	* @param setConfigSet the captured setConfig() binding, or null
  	* @return a call-local clone if a hook is present and set is still shared,
  	*   else set unchanged
  	*/
  	const _forkSharedAllowlist = function _forkSharedAllowlist(hookList, set, defaultSet, setConfigSet) {
  		if (hookList.length === 0) return set;
  		return set === defaultSet || set === setConfigSet ? cloneSet(set) : set;
  	};
  	/**
  	* A hook may have detached the node it was called for. If so, treat it as
  	* removed and stop processing it; the walk root is exempt. On the IN_PLACE
  	* path the detached subtree is neutralized right away.
  	*
  	* @param currentNode the node a hook may have detached
  	* @param root the current walk root
  	* @return true if the node was detached
  	*/
  	const _handleHookDetachedNode = function _handleHookDetachedNode(currentNode, root) {
  		if (currentNode === root || getParentNode(currentNode) !== null) return false;
  		if (IN_PLACE) _neutralizeSubtree(currentNode);
  		_unmarkVisited(currentNode);
  		return true;
  	};
  	/**
  	* _sanitizeElements
  	*
  	* @protect nodeName
  	* @protect textContent
  	* @protect removeChild
  	* @param currentNode to check for permission to exist
  	* @return true if node was killed, false if left alive
  	*/
  	const _sanitizeElements = function _sanitizeElements(currentNode, root) {
  		_markVisited(currentNode);
  		_executeHooks(hooks.beforeSanitizeElements, currentNode, null);
  		if (_handleHookDetachedNode(currentNode, root)) return true;
  		if (_isClobbered(currentNode)) {
  			_forceRemove(currentNode);
  			return true;
  		}
  		const tagName = transformCaseFunc(_readNodeName(currentNode));
  		const nodeType = _readNodeType(currentNode);
  		ALLOWED_TAGS = _forkSharedAllowlist(hooks.uponSanitizeElement, ALLOWED_TAGS, DEFAULT_ALLOWED_TAGS, SET_CONFIG_ALLOWED_TAGS);
  		_executeHooks(hooks.uponSanitizeElement, currentNode, {
  			tagName,
  			allowedTags: ALLOWED_TAGS
  		});
  		if (_handleHookDetachedNode(currentNode, root)) return true;
  		if (_isUnsafeNode(currentNode, tagName, nodeType, root)) {
  			_forceRemove(currentNode);
  			return true;
  		}
  		if ((FORBID_TAGS[tagName] || !(EXTRA_ELEMENT_HANDLING.tagCheck instanceof Function && EXTRA_ELEMENT_HANDLING.tagCheck(tagName)) && !ALLOWED_TAGS[tagName]) && _sanitizeDisallowedNode(currentNode, tagName, root)) return true;
  		if (nodeType === NODE_TYPE.element && !_checkValidNamespace(currentNode)) {
  			_forceRemove(currentNode);
  			return true;
  		}
  		if ((tagName === "noscript" || tagName === "noembed" || tagName === "noframes") && regExpTest(FALLBACK_TAG_CLOSE, currentNode.innerHTML)) {
  			_forceRemove(currentNode);
  			return true;
  		}
  		if (SAFE_FOR_TEMPLATES && nodeType === NODE_TYPE.text) {
  			const text = currentNode.textContent;
  			const content = _stripTemplateExpressions(text);
  			if (text !== content) {
  				arrayPush(DOMPurify.removed, { element: currentNode.cloneNode() });
  				currentNode.textContent = content;
  			}
  		}
  		_executeHooks(hooks.afterSanitizeElements, currentNode, null);
  		return _handleHookDetachedNode(currentNode, root);
  	};
  	/**
  	* _isValidAttribute
  	*
  	* @param lcTag Lowercase tag name of containing element.
  	* @param lcName Lowercase attribute name.
  	* @param value Attribute value.
  	* @return Returns true if `value` is valid, otherwise false.
  	*/
  	const _isValidAttribute = function _isValidAttribute(lcTag, lcName, value) {
  		if (FORBID_ATTR[lcName]) return false;
  		if (_isPatchLinkageAttribute(lcName, lcTag)) return false;
  		if (SANITIZE_DOM && (lcName === "id" || lcName === "name") && (value in document || value in formElement)) return false;
  		const nameIsPermitted = ALLOWED_ATTR[lcName] || EXTRA_ELEMENT_HANDLING.attributeCheck instanceof Function && EXTRA_ELEMENT_HANDLING.attributeCheck(lcName, lcTag);
  		if (ALLOW_DATA_ATTR && regExpTest(DATA_ATTR$1, lcName)) return true;
  		if (ALLOW_ARIA_ATTR && regExpTest(ARIA_ATTR$1, lcName)) return true;
  		if (!nameIsPermitted) return _isBasicCustomElement(lcTag) && _matchesNameCheck(CUSTOM_ELEMENT_HANDLING.tagNameCheck, lcTag) && _matchesNameCheck(CUSTOM_ELEMENT_HANDLING.attributeNameCheck, lcName, lcTag) || lcName === "is" && CUSTOM_ELEMENT_HANDLING.allowCustomizedBuiltInElements && _matchesNameCheck(CUSTOM_ELEMENT_HANDLING.tagNameCheck, value);
  		if (URI_SAFE_ATTRIBUTES[lcName]) return true;
  		const compactValue = stringReplace(value, ATTR_WHITESPACE$1, "");
  		if (regExpTest(IS_ALLOWED_URI$1, compactValue)) return true;
  		if ((lcName === "src" || lcName === "xlink:href" || lcName === "href") && lcTag !== "script" && stringIndexOf(value, "data:") === 0 && DATA_URI_TAGS[lcTag]) return true;
  		if (ALLOW_UNKNOWN_PROTOCOLS && !regExpTest(IS_SCRIPT_OR_DATA$1, compactValue)) return true;
  		return !value;
  	};
  	const RESERVED_CUSTOM_ELEMENT_NAMES = addToSet({}, [
  		"annotation-xml",
  		"color-profile",
  		"font-face",
  		"font-face-format",
  		"font-face-name",
  		"font-face-src",
  		"font-face-uri",
  		"missing-glyph"
  	]);
  	/**
  	* _isBasicCustomElement
  	* checks if at least one dash is included in tagName, and it's not the first char
  	* for more sophisticated checking see https://github.com/sindresorhus/validate-element-name
  	*
  	* @param tagName name of the tag of the node to sanitize
  	* @returns Returns true if the tag name meets the basic criteria for a custom element, otherwise false.
  	*/
  	const _isBasicCustomElement = function _isBasicCustomElement(tagName) {
  		return !RESERVED_CUSTOM_ELEMENT_NAMES[stringToLowerCase(tagName)] && regExpTest(CUSTOM_ELEMENT$1, tagName);
  	};
  	/**
  	* Wrap an attribute value in the matching Trusted Types object when
  	* the active policy requires it. Namespaced attributes pass through
  	* unchanged (no TT support yet, see
  	* https://bugs.chromium.org/p/chromium/issues/detail?id=1305293).
  	*
  	* @param lcTag lowercase tag name of the containing element
  	* @param lcName lowercase attribute name
  	* @param namespaceURI the attribute's namespace, if any
  	* @param value the attribute value to wrap
  	* @return the value, wrapped when Trusted Types demand it
  	*/
  	const _applyTrustedTypesToAttribute = function _applyTrustedTypesToAttribute(lcTag, lcName, namespaceURI, value) {
  		if (trustedTypesPolicy && typeof trustedTypes === "object" && typeof trustedTypes.getAttributeType === "function" && !namespaceURI) switch (trustedTypes.getAttributeType(lcTag, lcName)) {
  			case "TrustedHTML": return _createTrustedHTML(value);
  			case "TrustedScriptURL": return _createTrustedScriptURL(value);
  		}
  		return value;
  	};
  	/**
  	* Writes a changed attribute value back. If the new value clobbers, the
  	* element is removed; if the write fails, the attribute is.
  	*
  	* @param currentNode the element carrying the attribute
  	* @param name the attribute name as present on the element
  	* @param namespaceURI the attribute's namespace, if any
  	* @param value the new attribute value
  	* @return true if the value was written without introducing clobbering
  	*/
  	const _setAttributeValue = function _setAttributeValue(currentNode, name, namespaceURI, value) {
  		try {
  			if (namespaceURI) currentNode.setAttributeNS(namespaceURI, name, value);
  			else currentNode.setAttribute(name, value);
  			if (_isClobbered(currentNode)) {
  				_forceRemove(currentNode);
  				return false;
  			}
  			return true;
  		} catch (_) {
  			_removeAttribute(name, currentNode);
  			return false;
  		}
  	};
  	/**
  	* Value checks that apply before a hook can force-keep an attribute. Also
  	* used by isValidAttribute(), so it never approves a value that sanitize()
  	* would strip.
  	*
  	* @param name the attribute name as found on the node (case preserved)
  	* @param value the attribute value
  	* @returns true if the attribute must be removed because of its value
  	*/
  	const _isUnsafeAttributeValue = function _isUnsafeAttributeValue(name, value) {
  		if (SAFE_FOR_XML && regExpTest(ATTR_VALUE_BREAKOUT, value)) return true;
  		return stringToLowerCase(name) === "attributename" && stringIndexOf(value, "href") !== -1;
  	};
  	/**
  	* _sanitizeAttributes
  	*
  	* @protect attributes
  	* @protect nodeName
  	* @protect removeAttribute
  	* @protect setAttribute
  	*
  	* @param currentNode to sanitize
  	* @param root the current walk root
  	*/
  	const _sanitizeAttributes = function _sanitizeAttributes(currentNode, root) {
  		_executeHooks(hooks.beforeSanitizeAttributes, currentNode, null);
  		if (_handleHookDetachedNode(currentNode, root)) return;
  		const attributes = _readAttributes(currentNode);
  		if (!attributes || _isClobbered(currentNode)) return;
  		ALLOWED_ATTR = _forkSharedAllowlist(hooks.uponSanitizeAttribute, ALLOWED_ATTR, DEFAULT_ALLOWED_ATTR, SET_CONFIG_ALLOWED_ATTR);
  		const hookEvent = {
  			attrName: "",
  			attrValue: "",
  			keepAttr: true,
  			allowedAttributes: ALLOWED_ATTR,
  			forceKeepAttr: void 0
  		};
  		let l = attributes.length;
  		const lcTag = transformCaseFunc(_readNodeName(currentNode));
  		while (l--) {
  			const attr = attributes[l];
  			if (!attr) continue;
  			const name = attr.name, namespaceURI = attr.namespaceURI, attrValue = attr.value;
  			const lcName = transformCaseFunc(name);
  			const initValue = attrValue;
  			let value = name === "value" ? initValue : stringTrim(initValue);
  			let recreatedNamedProp = false;
  			hookEvent.attrName = lcName;
  			hookEvent.attrValue = value;
  			hookEvent.keepAttr = true;
  			hookEvent.forceKeepAttr = void 0;
  			_executeHooks(hooks.uponSanitizeAttribute, currentNode, hookEvent);
  			value = hookEvent.attrValue;
  			if (SANITIZE_NAMED_PROPS && (lcName === "id" || lcName === "name") && stringIndexOf(value, SANITIZE_NAMED_PROPS_PREFIX) !== 0) {
  				_removeAttribute(name, currentNode, attr);
  				value = SANITIZE_NAMED_PROPS_PREFIX + value;
  				recreatedNamedProp = true;
  			}
  			if (_isUnsafeAttributeValue(name, value)) {
  				_removeAttribute(name, currentNode, attr);
  				continue;
  			}
  			if (hookEvent.forceKeepAttr) continue;
  			if (!hookEvent.keepAttr) {
  				_removeAttribute(name, currentNode, attr);
  				continue;
  			}
  			if (!ALLOW_SELF_CLOSE_IN_ATTR && regExpTest(SELF_CLOSING_TAG, value)) {
  				_removeAttribute(name, currentNode, attr);
  				continue;
  			}
  			if (SAFE_FOR_TEMPLATES) value = _stripTemplateExpressions(value);
  			if (!_isValidAttribute(lcTag, lcName, value)) {
  				_removeAttribute(name, currentNode, attr);
  				continue;
  			}
  			value = _applyTrustedTypesToAttribute(lcTag, lcName, namespaceURI, value);
  			if (value !== initValue) {
  				if (_setAttributeValue(currentNode, name, namespaceURI, value) && recreatedNamedProp) arrayPop(DOMPurify.removed);
  			}
  		}
  		_executeHooks(hooks.afterSanitizeAttributes, currentNode, null);
  		_handleHookDetachedNode(currentNode, root);
  	};
  	/**
  	* Sanitizes one node: the node itself, its attributes and, for a
  	* template, its content.
  	*
  	* @param node the node to sanitize
  	* @param root the current walk root
  	*/
  	const _sanitizeNode = function _sanitizeNode(node, root) {
  		_sanitizeElements(node, root);
  		_sanitizeAttributes(node, root);
  		if (_isDocumentFragment(node.content)) _sanitizeShadowDOM2(node.content);
  	};
  	/**
  	* _sanitizeShadowDOM
  	*
  	* @param fragment to iterate over recursively
  	*/
  	const _sanitizeShadowDOM2 = function _sanitizeShadowDOM(fragment) {
  		let shadowNode = null;
  		const shadowIterator = _createNodeIterator(fragment);
  		_executeHooks(hooks.beforeSanitizeShadowDOM, fragment, null);
  		while (shadowNode = shadowIterator.nextNode()) {
  			_executeHooks(hooks.uponSanitizeShadowNode, shadowNode, null);
  			_sanitizeNode(shadowNode, fragment);
  			if (_readNodeType(shadowNode) === NODE_TYPE.element) {
  				const innerSr = getShadowRoot(shadowNode);
  				if (_isDocumentFragment(innerSr)) {
  					_sanitizeAttachedShadowRoots(innerSr);
  					_sanitizeShadowDOM2(innerSr);
  				}
  			}
  		}
  		if (SAFE_FOR_TEMPLATES) _scrubOwnCharacterData(fragment);
  		_executeHooks(hooks.afterSanitizeShadowDOM, fragment, null);
  	};
  	/**
  	* Sanitizes every attached shadow root under `root`, since the node
  	* iterator does not enter shadow trees. Needed for IN_PLACE input and for
  	* DOM input whose clonable shadow roots were copied by importNode().
  	*
  	* @param root the subtree root to walk for attached shadow roots
  	*/
  	const _sanitizeAttachedShadowRoots = function _sanitizeAttachedShadowRoots(root) {
  		const stack = [{
  			node: root,
  			shadow: null
  		}];
  		while (stack.length > 0) {
  			const item = stack.pop();
  			if (item.shadow) {
  				_sanitizeShadowDOM2(item.shadow);
  				continue;
  			}
  			const node = item.node;
  			const isElement = _readNodeType(node) === NODE_TYPE.element;
  			const childNodes = getChildNodes(node);
  			if (childNodes) for (let i = childNodes.length - 1; i >= 0; --i) stack.push({
  				node: childNodes[i],
  				shadow: null
  			});
  			if (isElement) {
  				const rootName = getNodeName ? getNodeName(node) : null;
  				if (typeof rootName === "string" && transformCaseFunc(rootName) === "template") {
  					const content = node.content;
  					if (_isDocumentFragment(content)) stack.push({
  						node: content,
  						shadow: null
  					});
  				}
  			}
  			if (isElement) {
  				const sr = getShadowRoot(node);
  				if (_isDocumentFragment(sr)) stack.push({
  					node: null,
  					shadow: sr
  				}, {
  					node: sr,
  					shadow: null
  				});
  			}
  		}
  	};
  	const _sanitize = function _sanitize(dirty) {
  		let cfg = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : {};
  		let body = null;
  		let importedNode = null;
  		let currentNode = null;
  		let returnNode = null;
  		IS_EMPTY_INPUT = !dirty;
  		if (IS_EMPTY_INPUT) dirty = "<!-->";
  		if (typeof dirty !== "string" && !_isNode(dirty)) {
  			dirty = stringifyValue(dirty);
  			if (typeof dirty !== "string") throw typeErrorCreate("dirty is not a string, aborting");
  		}
  		if (!DOMPurify.isSupported) return dirty;
  		if (SET_CONFIG) {
  			ALLOWED_TAGS = SET_CONFIG_ALLOWED_TAGS;
  			ALLOWED_ATTR = SET_CONFIG_ALLOWED_ATTR;
  		} else _parseConfig(cfg);
  		ACTIVE_CONFIG = CONFIG;
  		DOMPurify.removed = [];
  		const inPlace = IN_PLACE && typeof dirty !== "string" && _isNode(dirty);
  		let inPlaceNodes = [];
  		const outerVisited = IN_PLACE_VISITED;
  		const outerReturns = IN_PLACE_RETURNS;
  		if (inPlace) {
  			_neutralizePatchLinkage(dirty);
  			inPlaceNodes = _collectLiveNodes(dirty);
  			const nn = _readNodeName(dirty);
  			if (typeof nn === "string") {
  				const tagName = transformCaseFunc(nn);
  				if (!ALLOWED_TAGS[tagName] || FORBID_TAGS[tagName]) {
  					_failClosed(dirty, inPlaceNodes);
  					throw typeErrorCreate("root node is forbidden and cannot be sanitized in-place");
  				}
  			}
  			if (_isClobbered(dirty)) {
  				_failClosed(dirty, inPlaceNodes);
  				throw typeErrorCreate("root node is clobbered and cannot be sanitized in-place");
  			}
  			IN_PLACE_VISITED = setCreate();
  			IN_PLACE_RETURNS = mapCreate();
  		} else if (_isNode(dirty)) {
  			body = _initDocument("<!---->");
  			const scratchDocument = body.ownerDocument;
  			importedNode = scratchDocument.importNode(dirty, true);
  			const isHtmlElement = importedNode.nodeType === NODE_TYPE.element && _readNamespaceURI(importedNode) === HTML_NAMESPACE;
  			if (isHtmlElement && scratchDocument.body && importedNode.nodeName === "BODY") {
  				scratchDocument.documentElement.replaceChild(importedNode, scratchDocument.body);
  				body = importedNode;
  			} else if (isHtmlElement && importedNode.nodeName === "HTML") {
  				scratchDocument.replaceChild(importedNode, scratchDocument.documentElement);
  				body = importedNode;
  			} else body.appendChild(importedNode);
  			_sanitizeAttachedShadowRoots(body);
  		} else {
  			if (!RETURN_DOM && !SAFE_FOR_TEMPLATES && !WHOLE_DOCUMENT && dirty.indexOf("<") === -1) return _signOutput(dirty);
  			body = _initDocument(dirty);
  			if (!body) return RETURN_DOM ? null : RETURN_TRUSTED_TYPE ? emptyHTML : "";
  		}
  		if (body && FORCE_BODY) _forceRemove(body.firstChild);
  		const walkRoot = inPlace ? dirty : body;
  		let mirrorObserver = null;
  		try {
  			if (inPlace) {
  				mirrorObserver = _observeMirrorTargets(inPlaceNodes);
  				_sanitizeAttachedShadowRoots(dirty);
  			}
  			const nodeIterator = _createNodeIterator(walkRoot);
  			while (currentNode = nodeIterator.nextNode()) _sanitizeNode(currentNode, walkRoot);
  			if (inPlace) _sanitizeUnvisitedNodes(dirty, inPlaceNodes);
  		} catch (error) {
  			if (inPlace) _failClosed(dirty, inPlaceNodes);
  			throw error;
  		} finally {
  			if (mirrorObserver) _neutralizeMirrorCopies(mirrorObserver);
  			IN_PLACE_VISITED = outerVisited;
  			IN_PLACE_RETURNS = outerReturns;
  		}
  		if (inPlace) {
  			if (_neutralizeDiscarded(dirty, inPlaceNodes)) throw typeErrorCreate("a node selected for removal could not be safely returned; refusing to sanitize in place");
  			if (SAFE_FOR_TEMPLATES) _scrubTemplateExpressions2(dirty);
  			return dirty;
  		}
  		if (RETURN_DOM) {
  			if (SAFE_FOR_TEMPLATES) _scrubTemplateExpressions2(body);
  			if (RETURN_DOM_FRAGMENT) {
  				returnNode = createDocumentFragment.call(body.ownerDocument);
  				while (body.firstChild) returnNode.appendChild(body.firstChild);
  			} else returnNode = body;
  			if (ALLOWED_ATTR.shadowroot || ALLOWED_ATTR.shadowrootmode) returnNode = importNode.call(originalDocument, returnNode, true);
  			return returnNode;
  		}
  		if (SAFE_FOR_TEMPLATES) _scrubOwnCharacterData(body);
  		let serializedHTML = WHOLE_DOCUMENT ? body.outerHTML : body.innerHTML;
  		if (WHOLE_DOCUMENT && ALLOWED_TAGS["!doctype"] && body.ownerDocument && body.ownerDocument.doctype && body.ownerDocument.doctype.name && regExpTest(DOCTYPE_NAME, body.ownerDocument.doctype.name)) serializedHTML = "<!DOCTYPE " + body.ownerDocument.doctype.name + ">\n" + serializedHTML;
  		return _signOutput(serializedHTML);
  	};
  	DOMPurify.sanitize = function(dirty) {
  		let cfg = arguments.length > 1 && arguments[1] !== void 0 ? arguments[1] : {};
  		const outerConfig = ACTIVE_CONFIG;
  		const outerTags = ALLOWED_TAGS;
  		const outerAttr = ALLOWED_ATTR;
  		const outerRemoved = DOMPurify.removed;
  		ACTIVE_CONFIG = null;
  		try {
  			return _sanitize(dirty, cfg);
  		} finally {
  			ACTIVE_CONFIG = outerConfig;
  			if (outerConfig) {
  				if (!SET_CONFIG) _parseConfig(outerConfig);
  				ALLOWED_TAGS = outerTags;
  				ALLOWED_ATTR = outerAttr;
  				DOMPurify.removed = outerRemoved;
  			}
  		}
  	};
  	DOMPurify.setConfig = function() {
  		let cfg = arguments.length > 0 && arguments[0] !== void 0 ? arguments[0] : {};
  		_parseConfig(cfg);
  		SET_CONFIG = true;
  		SET_CONFIG_ALLOWED_TAGS = ALLOWED_TAGS;
  		SET_CONFIG_ALLOWED_ATTR = ALLOWED_ATTR;
  	};
  	DOMPurify.clearConfig = function() {
  		CONFIG = null;
  		SET_CONFIG = false;
  		SET_CONFIG_ALLOWED_TAGS = null;
  		SET_CONFIG_ALLOWED_ATTR = null;
  		trustedTypesPolicy = defaultTrustedTypesPolicy;
  		emptyHTML = "";
  	};
  	DOMPurify.isValidAttribute = function(tag, attr, value) {
  		if (!CONFIG) _parseConfig({});
  		const lcTag = transformCaseFunc(tag);
  		const lcName = transformCaseFunc(attr);
  		if (typeof value === "string" && (_isUnsafeAttributeValue(attr, value) || !ALLOW_SELF_CLOSE_IN_ATTR && regExpTest(SELF_CLOSING_TAG, value))) return false;
  		return _isValidAttribute(lcTag, lcName, value);
  	};
  	DOMPurify.addHook = function(entryPoint, hookFunction) {
  		if (typeof hookFunction !== "function") return;
  		if (!objectHasOwnProperty(hooks, entryPoint)) return;
  		arrayPush(hooks[entryPoint], hookFunction);
  	};
  	DOMPurify.removeHook = function(entryPoint, hookFunction) {
  		if (!objectHasOwnProperty(hooks, entryPoint)) return;
  		if (hookFunction !== void 0) {
  			const index = arrayLastIndexOf(hooks[entryPoint], hookFunction);
  			return index === -1 ? void 0 : arraySplice(hooks[entryPoint], index, 1)[0];
  		}
  		return arrayPop(hooks[entryPoint]);
  	};
  	DOMPurify.removeHooks = function(entryPoint) {
  		if (!objectHasOwnProperty(hooks, entryPoint)) return;
  		hooks[entryPoint] = [];
  	};
  	DOMPurify.removeAllHooks = function() {
  		hooks = _createHooksMap();
  	};
  	return DOMPurify;
  }
  var purify_default = createDOMPurify();

  "use strict";
  (function (global) {
      let config = { serverURL: '' };
      const storageKey = 'artitalk:currentUser';
      global.localStorage.removeItem(storageKey);
      function storedUser() {
          const raw = global.sessionStorage && global.sessionStorage.getItem(storageKey);
          if (!raw)
              return null;
          try {
              return JSON.parse(raw);
          }
          catch (_a) {
              global.sessionStorage.removeItem(storageKey);
              return null;
          }
      }
      function baseUrl() {
          return (config.serverURL || '').replace(/\/$/, '');
      }
      function apiUrl(path, params) {
          const query = params ? '?' + new URLSearchParams(params).toString() : '';
          return baseUrl() + '/api' + path + query;
      }
      function request(path, options) {
          var _a;
          options = options || {};
          options.headers = Object.assign({ 'Content-Type': 'application/json' }, options.headers || {});
          const token = options.authenticated ? (_a = storedUser()) === null || _a === void 0 ? void 0 : _a.sessionToken : undefined;
          if (options.authenticated) {
              if (token)
                  options.headers['X-LC-Session'] = token;
          }
          delete options.authenticated;
          return global.fetch(apiUrl(path, options.params), options).then(function (response) {
              var _a;
              if (response.status === 401 && token && token === ((_a = storedUser()) === null || _a === void 0 ? void 0 : _a.sessionToken)) {
                  global.sessionStorage.removeItem(storageKey);
              }
              return response.json().then(function (json) {
                  if (!response.ok) {
                      const error = new Error(json.error || 'Request failed');
                      error.rawMessage = json.error;
                      throw error;
                  }
                  return json;
              });
          });
      }
      function inflateObject(className, raw) {
          const object = new AVObject(className, raw.objectId || raw.id);
          object.id = (raw.objectId || raw.id);
          object.createdAt = raw.createdAt ? new Date(raw.createdAt) : undefined;
          object.updatedAt = raw.updatedAt ? new Date(raw.updatedAt) : undefined;
          object.attributes = Object.assign({}, raw.attributes || {});
          return object;
      }
      class AVObject {
          constructor(className, id) {
              this.className = className;
              this.id = id;
              this.attributes = {};
          }
          set(key, value) {
              this.attributes[key] = value;
          }
          save() {
              const method = this.id ? 'PUT' : 'POST';
              const path = '/classes/' + encodeURIComponent(this.className) + (this.id ? '/' + encodeURIComponent(this.id) : '');
              const self = this;
              return request(path, {
                  method: method,
                  body: JSON.stringify(this.attributes),
                  authenticated: this.className !== 'atComment' || storedUser() !== null
              }).then(function (raw) {
                  const saved = inflateObject(self.className, raw);
                  self.id = saved.id;
                  self.createdAt = saved.createdAt;
                  self.updatedAt = saved.updatedAt;
                  self.attributes = saved.attributes;
                  return self;
              });
          }
          destroy() {
              return request('/classes/' + encodeURIComponent(this.className) + '/' + encodeURIComponent(this.id), {
                  method: 'DELETE',
                  authenticated: true
              });
          }
      }
      class Query {
          constructor(className) {
              this.className = className;
              this._where = {};
              this._order = [];
              this._limit = undefined;
              this._skip = undefined;
          }
          equalTo(key, value) {
              this._where[key] = value;
              return this;
          }
          descending(key) {
              this._order = ['-' + key];
              return this;
          }
          addDescending(key) {
              this._order.push('-' + key);
              return this;
          }
          limit(value) {
              this._limit = value;
              return this;
          }
          skip(value) {
              this._skip = value;
              return this;
          }
          find() {
              const params = {};
              if (Object.keys(this._where).length)
                  params.where = JSON.stringify(this._where);
              if (this._order.length)
                  params.order = this._order.join(',');
              if (this._limit !== undefined)
                  params.limit = String(this._limit);
              if (this._skip !== undefined)
                  params.skip = String(this._skip);
              const className = this.className;
              return request('/classes/' + encodeURIComponent(className), { params: params }).then(function (json) {
                  return (json.results || []).map(function (raw) {
                      return inflateObject(className, raw);
                  });
              });
          }
      }
      const AV = {
          init: function (options) {
              config = Object.assign({}, config, options || {});
          },
          User: {
              current: function () {
                  return storedUser();
              },
              logIn: function (username, password) {
                  return request('/login', {
                      method: 'POST',
                      body: JSON.stringify({ username: username, password: password })
                  }).then(function (response) {
                      var _a;
                      const raw = response;
                      const user = {
                          id: raw.id || raw.objectId,
                          createdAt: raw.createdAt,
                          updatedAt: raw.updatedAt,
                          attributes: Object.assign({}, raw.attributes || {}, { username: raw.username || ((_a = raw.attributes) === null || _a === void 0 ? void 0 : _a.username) }),
                          sessionToken: raw.sessionToken
                      };
                      if (global.sessionStorage)
                          global.sessionStorage.setItem(storageKey, JSON.stringify(user));
                      return user;
                  });
              },
              logOut: function () {
                  const clear = () => global.sessionStorage.removeItem(storageKey);
                  return request('/logout', { method: 'POST', authenticated: true }).then(clear, error => {
                      clear();
                      throw error;
                  });
              }
          },
          Object: {
              extend: function (className) {
                  return class LeanCloudObject extends AVObject {
                      constructor() {
                          super(className);
                      }
                  };
              },
              createWithoutData: function (className, id) {
                  return new AVObject(className, id);
              }
          },
          Query: Query
      };
      global.AV = AV;
  })((typeof window !== 'undefined' ? window : globalThis));
  ;
  ;
  (function (window, document) {
      class Engine {
          constructor() {
              this.name = null;
              this.version = null;
          }
      }
      class System {
          constructor() {
              this.name = null;
              this.version = null;
          }
      }
      class Browser {
          constructor() {
              this.name = null; // 浏览器名称
              this.version = null; // 浏览器版本号
          }
      }
      const Client = function () {
          this.browser = new Browser();
          this.engine = new Engine();
          this.system = new System();
          this.init();
          console.log('Engine ：' + this.engine.name + ' ' + this.engine.version);
          console.log('Browser：' + this.browser.name + ' ' + this.browser.version);
          console.log('System ：' + this.system.name + ' ' + this.system.version);
          return { browser: this.browser, engine: this.engine, system: this.system };
      };
      Client.prototype = {
          init: function () {
              this.judgeBrowser();
              this.judgeSystem();
          },
          judgeBrowser: function () {
              const ua = navigator.userAgent.toString();
              if (/AppleWebKit\/(\S+)/.test(ua)) { // 匹配Webkit内核浏览器(Chrome、Safari、新Opera、新Konqueror)
                  this.engine.name = 'WebKit';
                  this.engine.version = RegExp.$1;
                  if (/OPR\/(\S+)/.test(ua)) { // 确定是不是引用了Webkit内核的Opera
                      this.browser.name = 'Opera';
                      this.browser.version = RegExp.$1;
                  }
                  else if (/Edge\/(\S+)/.test(ua)) {
                      this.browser.name = 'Edge';
                      this.browser.version = RegExp.$1;
                  }
                  else if (/Chrome\/(\S+)/.test(ua)) { // 确定是不是Chrome
                      this.browser.name = 'Chrome';
                      this.browser.version = RegExp.$1;
                  }
                  else if (/konqueror\/(\S+)/.test(ua)) {
                      this.browser.name = 'Konqueror';
                      this.browser.version = RegExp.$1;
                  }
                  else if (/Safari\/(\S+)/.test(ua)) { // 确定是不是高版本（3+）的Safari
                      this.browser.name = 'Safari';
                      if (/Version\/(\S+)/.test(ua)) {
                          this.browser.version = RegExp.$1;
                      }
                      else { // 近似地确定低版本Safafi版本号
                          let SafariVersion = 1;
                          const wk = parseFloat(String(this.engine.version));
                          if (wk < 100) {
                              SafariVersion = 1;
                          }
                          else if (wk < 312) {
                              SafariVersion = 1.2;
                          }
                          else if (wk < 412) {
                              SafariVersion = 1.3;
                          }
                          else {
                              SafariVersion = 2;
                          }
                          this.browser.version = SafariVersion;
                      }
                  }
              }
              else if (window.opera) { // 只匹配拥有Presto内核的老版本Opera 5+(12.15-)
                  this.engine.name = 'Presto';
                  this.browser.name = 'Opera';
                  this.engine.version = this.browser.version = window.opera.version();
              }
              else if (/Opera[\/\s](\S+)/.test(ua)) { // 匹配不支持window.opera的Opera 5-或伪装的Opera
                  this.engine.name = 'Presto';
                  this.browser.name = 'Opera';
                  this.engine.version = this.browser.version = RegExp.$1;
              }
              else if (/KHTML\/(\S+)/.test(ua)) { // KHTML内核
                  this.browser.name = 'Konqueror';
                  this.engine.name = 'KHTML';
                  this.engine.version = this.browser.version = RegExp.$1;
              }
              else if (/Konqueror\/([^;]+)/.test(ua)) { // Konqueror内核
                  this.browser.name = 'Konqueror';
                  this.engine.name = 'Konqueror';
                  this.engine.version = this.browser.version = RegExp.$1;
              }
              else if (/rv:([^\)]+)\) Gecko\/\d{8}/.test(ua)) { // 判断是不是基于Gecko内核
                  this.engine.name = 'Gecko';
                  this.engine.version = RegExp.$1;
                  if (/Firefox\/(\S+)/.test(ua)) { // 确定是不是Firefox
                      this.browser.name = 'Firefox';
                      this.browser.version = RegExp.$1;
                  }
              }
              else if (/Trident\/([\d\.]+)/.test(ua)) { // 确定是否是Trident内核的浏览器（IE8+）
                  this.engine.name = 'Trident';
                  this.engine.version = RegExp.$1;
                  if (/rv\:([\d\.]+)/.test(ua) || /MSIE ([^;]+)/.test(ua)) { // 匹配IE8-11+
                      this.browser.name = 'IE';
                      this.browser.version = RegExp.$1;
                  }
              }
              else if (/MSIE ([^;]+)/.test(ua)) { // 匹配IE6、IE7
                  this.engine.name = 'Trident';
                  this.engine.version = Number(this.browser.version) - 4.0; // 模拟IE6、IE7中的Trident值
                  this.browser.name = 'IE';
                  this.browser.version = RegExp.$1;
              }
          },
          judgeSystem: function () {
              const ua = String(navigator.userAgent || '');
              // navigator.appVersion is a legacy property and can be absent in Safari/iOS.
              // The user agent contains the same operating-system tokens, so use it as a fallback.
              const p = String(navigator.appVersion || ua); // 判断操作系统
              this.system.name = p.indexOf('Win') !== -1 ? 'Windows' : this.system.name;
              this.system.name = p.indexOf('Mac') !== -1 ? 'Mac' : this.system.name;
              this.system.name = p.indexOf('like Mac') !== -1 ? 'like Mac' : this.system.name;
              // Android系统的判断需要在linux后面，因为Android的navigator.appVersion属性里包含Linux
              this.system.name = p.indexOf('Linux') !== -1 ? (p.indexOf('Android') !== -1 ? 'Android' : 'Linux')
                  : p.indexOf('SunOS') !== -1 ? 'Solaris'
                      : p.indexOf('FreeBSD') !== -1 ? 'FreeBSD'
                          : p.indexOf('X11') !== -1 ? 'X11'
                              : this.system.name;
              // 华为手机里面有linux和Android，所以放在后面，但不是所有华为手机都是HarmonyOS。。。。。所以这个要不要呢？
              // this.system.name = p.indexOf("HUAWEI") != -1 ? "HarmonyOS" : this.system.name;
              if (this.system.name === 'Windows') {
                  if (/Win(?:dows )?([^do]{2})\s?(\d+\.\d+)?/.test(ua)) {
                      if (RegExp.$1 === 'NT') {
                          const windowsVersions = {
                              '5.0': '2000',
                              5.1: 'XP',
                              '6.0': 'Vista',
                              6.1: '7',
                              6.2: '8',
                              6.3: '8.1',
                              '10.0': '10'
                          };
                          this.system.version = windowsVersions[RegExp.$2] || 'NT ' + RegExp.$2;
                      }
                      else if (RegExp.$1 === '9x') {
                          this.system.version = 'ME';
                      }
                      else {
                          this.system.version = RegExp.$1;
                      }
                  }
              }
          }
      };
      window.Client = Client;
  }(window, document));
  ;
  !(function (n) {
      'use strict';
      function d(n, t) { var r = (65535 & n) + (65535 & t); return (n >> 16) + (t >> 16) + (r >> 16) << 16 | 65535 & r; }
      function f(n, t, r, e, o, u) { return d((c = d(d(t, n), d(e, u))) << (f = o) | c >>> 32 - f, r); var c, f; }
      function l(n, t, r, e, o, u, c) { return f(t & r | ~t & e, n, t, o, u, c); }
      function v(n, t, r, e, o, u, c) { return f(t & e | r & ~e, n, t, o, u, c); }
      function g(n, t, r, e, o, u, c) { return f(t ^ r ^ e, n, t, o, u, c); }
      function m(n, t, r, e, o, u, c) { return f(r ^ (t | ~e), n, t, o, u, c); }
      function i(n, t) { var r, e, o, u; n[t >> 5] |= 128 << t % 32, n[14 + (t + 64 >>> 9 << 4)] = t; for (var c = 1732584193, f = -271733879, i = -1732584194, a = 271733878, h = 0; h < n.length; h += 16)
          c = l(r = c, e = f, o = i, u = a, n[h], 7, -680876936), a = l(a, c, f, i, n[h + 1], 12, -389564586), i = l(i, a, c, f, n[h + 2], 17, 606105819), f = l(f, i, a, c, n[h + 3], 22, -1044525330), c = l(c, f, i, a, n[h + 4], 7, -176418897), a = l(a, c, f, i, n[h + 5], 12, 1200080426), i = l(i, a, c, f, n[h + 6], 17, -1473231341), f = l(f, i, a, c, n[h + 7], 22, -45705983), c = l(c, f, i, a, n[h + 8], 7, 1770035416), a = l(a, c, f, i, n[h + 9], 12, -1958414417), i = l(i, a, c, f, n[h + 10], 17, -42063), f = l(f, i, a, c, n[h + 11], 22, -1990404162), c = l(c, f, i, a, n[h + 12], 7, 1804603682), a = l(a, c, f, i, n[h + 13], 12, -40341101), i = l(i, a, c, f, n[h + 14], 17, -1502002290), c = v(c, f = l(f, i, a, c, n[h + 15], 22, 1236535329), i, a, n[h + 1], 5, -165796510), a = v(a, c, f, i, n[h + 6], 9, -1069501632), i = v(i, a, c, f, n[h + 11], 14, 643717713), f = v(f, i, a, c, n[h], 20, -373897302), c = v(c, f, i, a, n[h + 5], 5, -701558691), a = v(a, c, f, i, n[h + 10], 9, 38016083), i = v(i, a, c, f, n[h + 15], 14, -660478335), f = v(f, i, a, c, n[h + 4], 20, -405537848), c = v(c, f, i, a, n[h + 9], 5, 568446438), a = v(a, c, f, i, n[h + 14], 9, -1019803690), i = v(i, a, c, f, n[h + 3], 14, -187363961), f = v(f, i, a, c, n[h + 8], 20, 1163531501), c = v(c, f, i, a, n[h + 13], 5, -1444681467), a = v(a, c, f, i, n[h + 2], 9, -51403784), i = v(i, a, c, f, n[h + 7], 14, 1735328473), c = g(c, f = v(f, i, a, c, n[h + 12], 20, -1926607734), i, a, n[h + 5], 4, -378558), a = g(a, c, f, i, n[h + 8], 11, -2022574463), i = g(i, a, c, f, n[h + 11], 16, 1839030562), f = g(f, i, a, c, n[h + 14], 23, -35309556), c = g(c, f, i, a, n[h + 1], 4, -1530992060), a = g(a, c, f, i, n[h + 4], 11, 1272893353), i = g(i, a, c, f, n[h + 7], 16, -155497632), f = g(f, i, a, c, n[h + 10], 23, -1094730640), c = g(c, f, i, a, n[h + 13], 4, 681279174), a = g(a, c, f, i, n[h], 11, -358537222), i = g(i, a, c, f, n[h + 3], 16, -722521979), f = g(f, i, a, c, n[h + 6], 23, 76029189), c = g(c, f, i, a, n[h + 9], 4, -640364487), a = g(a, c, f, i, n[h + 12], 11, -421815835), i = g(i, a, c, f, n[h + 15], 16, 530742520), c = m(c, f = g(f, i, a, c, n[h + 2], 23, -995338651), i, a, n[h], 6, -198630844), a = m(a, c, f, i, n[h + 7], 10, 1126891415), i = m(i, a, c, f, n[h + 14], 15, -1416354905), f = m(f, i, a, c, n[h + 5], 21, -57434055), c = m(c, f, i, a, n[h + 12], 6, 1700485571), a = m(a, c, f, i, n[h + 3], 10, -1894986606), i = m(i, a, c, f, n[h + 10], 15, -1051523), f = m(f, i, a, c, n[h + 1], 21, -2054922799), c = m(c, f, i, a, n[h + 8], 6, 1873313359), a = m(a, c, f, i, n[h + 15], 10, -30611744), i = m(i, a, c, f, n[h + 6], 15, -1560198380), f = m(f, i, a, c, n[h + 13], 21, 1309151649), c = m(c, f, i, a, n[h + 4], 6, -145523070), a = m(a, c, f, i, n[h + 11], 10, -1120210379), i = m(i, a, c, f, n[h + 2], 15, 718787259), f = m(f, i, a, c, n[h + 9], 21, -343485551), c = d(c, r), f = d(f, e), i = d(i, o), a = d(a, u); return [c, f, i, a]; }
      function a(n) { for (var t = '', r = 32 * n.length, e = 0; e < r; e += 8)
          t += String.fromCharCode(n[e >> 5] >>> e % 32 & 255); return t; }
      function h(n) { var t = []; for (t[(n.length >> 2) - 1] = void 0, e = 0; e < t.length; e += 1)
          t[e] = 0; for (var r = 8 * n.length, e = 0; e < r; e += 8)
          t[e >> 5] |= (255 & n.charCodeAt(e / 8)) << e % 32; return t; }
      function e(n) { for (var t, r = '0123456789abcdef', e = '', o = 0; o < n.length; o += 1)
          t = n.charCodeAt(o), e += r.charAt(t >>> 4 & 15) + r.charAt(15 & t); return e; }
      function r(n) { return unescape(encodeURIComponent(n)); }
      function o(n) { return a(i(h(t = r(n)), 8 * t.length)); var t; }
      function u(n, t) { return (function (n, t) { var r; var e; var o = h(n); var u = []; var c = []; for (u[15] = c[15] = void 0, o.length > 16 && (o = i(o, 8 * n.length)), r = 0; r < 16; r += 1)
          u[r] = 909522486 ^ o[r], c[r] = 1549556828 ^ o[r]; return e = i(u.concat(h(t)), 512 + 8 * t.length), a(i(c.concat(e), 640)); }(r(n), r(t))); }
      function t(n, t, r) { return t ? r ? u(t, n) : e(u(t, n)) : r ? o(n) : e(o(n)); }
      typeof define === 'function' && define.amd ? define(function () { return t; }) : typeof module === 'object' && module.exports ? module.exports = t : n.md5 = t;
  }(globalThis));
  ;
  'use strict';
  const atVersion = '0.1.1';
  // if (typeof (appID) !== 'undefined') {
  //   const update = confirm('　　3.x版本更新需要修改一下配置，深感抱歉，但是为了更好的体验不得不这样。\n　　如果不想更换，可以继续使用2.4.2版本，这也是比较成熟的版本了，但是以后不会再维护。更换详情请点击确定前往文档查看');
  //   if (update == true) {
  //     location.href = 'https://artitalk.js.org/release.html';
  //   }
  // }
  ;
  // emoji init
  const atEmojiQQ = {
      qq_aini: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/aini.gif',
      qq_aixin: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/aixin.gif',
      qq_aoman: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/aoman.gif',
      qq_baiyan: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/baiyan.gif',
      qq_bangbangtang: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/bangbangtang.gif',
      qq_baojin: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/baojin.gif',
      qq_baoquan: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/baoquan.gif',
      qq_bishi: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/bishi.gif',
      qq_bizui: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/bizui.gif',
      qq_cahan: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/cahan.gif',
      qq_caidao: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/caidao.gif',
      qq_chi: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/chi.gif',
      qq_ciya: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/ciya.gif',
      qq_dabing: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/dabing.gif',
      qq_daku: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/daku.gif',
      qq_dan: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/dan.gif',
      qq_deyi: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/deyi.gif',
      qq_doge: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/doge.gif',
      qq_fadai: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/fadai.gif',
      qq_fanu: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/fanu.gif',
      qq_fendou: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/fendou.gif',
      qq_ganga: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/ganga.gif',
      qq_gouyin: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/gouyin.gif',
      qq_guzhang: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/guzhang.gif',
      qq_haixiu: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/haixiu.gif',
      qq_hanxiao: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/hanxiao.gif',
      qq_haobang: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/haobang.gif',
      qq_haqian: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/haqian.gif',
      qq_hecai: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/hecai.gif',
      qq_hexie: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/hexie.gif',
      qq_huaixiao: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/huaixiao.gif',
      qq_jie: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/jie.gif',
      qq_jingkong: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/jingkong.gif',
      qq_jingxi: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/jingxi.gif',
      qq_jingya: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/jingya.gif',
      qq_juhua: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/juhua.gif',
      qq_keai: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/keai.gif',
      qq_kelian: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/kelian.gif',
      qq_koubi: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/koubi.gif',
      qq_ku: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/ku.gif',
      qq_kuaikule: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/kuaikule.gif',
      qq_kulou: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/kulou.gif',
      qq_kun: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/kun.gif',
      qq_lanqiu: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/lanqiu.gif',
      qq_leiben: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/leiben.gif',
      qq_lenghan: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/lenghan.gif',
      qq_liuhan: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/liuhan.gif',
      qq_liulei: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/liulei.gif',
      qq_nanguo: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/nanguo.gif',
      qq_OK: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/OK.gif',
      qq_penxue: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/penxue.gif',
      qq_piezui: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/piezui.gif',
      qq_pijiu: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/pijiu.gif',
      qq_qiang: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/qiang.gif',
      qq_qiaoda: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/qiaoda.gif',
      qq_qinqin: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/qinqin.gif',
      qq_qiudale: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/qiudale.gif',
      qq_quantou: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/quantou.gif',
      qq_saorao: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/saorao.gif',
      qq_se: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/se.gif',
      qq_shengli: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/shengli.gif',
      qq_shouqiang: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/shouqiang.gif',
      qq_shuai: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/shuai.gif',
      qq_shui: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/shui.gif',
      qq_tiaopi: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/tiaopi.gif',
      qq_touxiao: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/touxiao.gif',
      qq_tu: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/tu.gif',
      qq_tuosai: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/tuosai.gif',
      qq_weiqu: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/weiqu.gif',
      qq_weixiao: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/weixiao.gif',
      qq_woshou: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/woshou.gif',
      qq_wozuimei: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/wozuimei.gif',
      qq_wunai: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/wunai.gif',
      qq_xia: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/xia.gif',
      qq_xiaojiujie: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/xiaojiujie.gif',
      qq_xiaoku: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/xiaoku.gif',
      qq_xiaoyanger: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/xiaoyanger.gif',
      qq_xieyanxiao: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/xieyanxiao.gif',
      qq_xigua: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/xigua.gif',
      qq_xu: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/xu.gif',
      qq_yangtuo: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/yangtuo.gif',
      qq_yinxian: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/yinxian.gif',
      qq_yiwen: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/yiwen.gif',
      qq_youhengheng: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/youhengheng.gif',
      qq_youling: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/youling.gif',
      qq_yun: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/yun.gif',
      qq_zaijian: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/zaijian.gif',
      qq_zhayanjian: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/zhayanjian.gif',
      qq_zhemo: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/zhemo.gif',
      qq_zhouma: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/zhouma.gif',
      qq_zhuakuang: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/zhuakuang.gif',
      qq_zuohengheng: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/zuohengheng.gif'
  };
  const atEmojiTB = {
      OK: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/OK.png',
      what: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/what.png',
      不高兴: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/不高兴.png',
      乖: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/乖.png',
      你懂的: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/你懂的.png',
      便便: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/便便.png',
      勉强: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/勉强.png',
      吐: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/吐.png',
      吐舌: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/吐舌.png',
      呀咩爹: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/呀咩爹.png',
      呵呵: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/呵呵.png',
      哈哈: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/哈哈.png',
      啊: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/啊.png',
      喷: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/喷.png',
      大拇指: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/大拇指.png',
      太开心: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/太开心.png',
      太阳: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/太阳.png',
      委屈: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/委屈.png',
      小乖: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/小乖.png',
      小红脸: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/小红脸.png',
      彩虹: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/彩虹.png',
      心碎: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/心碎.png',
      怒: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/怒.png',
      惊哭: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/惊哭.png',
      惊讶: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/惊讶.png',
      懒得理: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/懒得理.png',
      手纸: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/手纸.png',
      挖鼻: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/挖鼻.png',
      捂嘴笑: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/捂嘴笑.png',
      星星月亮: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/星星月亮.png',
      汗: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/汗.png',
      沙发: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/沙发.png',
      泪: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/泪.png',
      滑稽: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/滑稽.png',
      灯泡: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/灯泡.png',
      爱心: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/爱心.png',
      犀利: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/犀利.png',
      狂汗: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/狂汗.png',
      玫瑰: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/玫瑰.png',
      疑问: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/疑问.png',
      真棒: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/真棒.png',
      睡觉: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/睡觉.png',
      礼物: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/礼物.png',
      笑尿: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/笑尿.png',
      笑眼: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/笑眼.png',
      红领巾: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/红领巾.png',
      胜利: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/胜利.png',
      花心: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/花心.png',
      茶杯: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/茶杯.png',
      药丸: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/药丸.png',
      蛋糕: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/蛋糕.png',
      蜡烛: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/蜡烛.png',
      鄙视: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/鄙视.png',
      酷: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/酷.png',
      酸爽: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/酸爽.png',
      钱币: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/钱币.png',
      阴险: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/阴险.png',
      音乐: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/音乐.png',
      香蕉: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/香蕉.png',
      黑线: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/黑线.png'
  };
  const atEmojiBB = {
      baiyan: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/baiyan.png',
      bishi: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/bishi.png',
      bizui: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/bizui.png',
      chan: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/chan.png',
      daku: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/daku.png',
      dalao: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/dalao.png',
      dalian: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/dalian.png',
      dianzan: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/dianzan.png',
      doge: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/doge.png',
      facai: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/facai.png',
      fadai: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/fadai.png',
      fanu: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/fanu.png',
      ganga: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/ganga.png',
      guilian: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/guilian.png',
      guzhang: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/guzhang.png',
      haixiu: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/haixiu.png',
      heirenwenhao: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/heirenwenhao.png',
      huaixiao: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/huaixiao.png',
      jingxia: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/jingxia.png',
      keai: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/keai.png',
      koubi: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/koubi.png',
      kun2: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/kun2.png',
      lengmo: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/lengmo.png',
      liubixue: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/liubixue.png',
      liuhan: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/liuhan.png',
      liulei: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/liulei.png',
      mudengkoudai: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/mudengkoudai.png',
      nanguo: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/nanguo.png',
      outu: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/outu.png',
      qinqin: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/qinqin.png',
      se: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/se.png',
      shengbing: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/shengbing.png',
      shengqi: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/shengqi.png',
      shuizhao: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/shuizhao.png',
      sikao: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/sikao.png',
      tiaokan: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/tiaokan.png',
      tiaopi: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/tiaopi.png',
      touxiao: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/touxiao.png',
      tuxue: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/tuxue.png',
      weiqu: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/weiqu.png',
      wunai: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/wunai.png',
      xiaoku: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/xiaoku.png',
      xieyanxiao: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/xieyanxiao.png',
      yiwen: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/yiwen.png',
      yun: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/yun.png',
      zaijian: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/zaijian.png',
      zhoumei: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/zhoumei.png',
      zhuakuang: 'https://fastly.jsdelivr.net/gh/Artitalk/Artitalk-emoji/zhuakuang.png'
  };
  var atEmojiQ = '';
  var atEmojiT = '';
  var atEmojiB = '';
  for (const key in atEmojiQQ) {
      atEmojiQ = atEmojiQ + "<img alt='[" + key + "]' title='" + key + "' onclick='insertEmoji(\"[" + key + "]\")' class='atemoji gallery-group-img' src='" + atEmojiQQ[key] + "'/>";
  }
  for (const key in atEmojiTB) {
      atEmojiT = atEmojiT + "<img alt='[" + key + "]' title='" + key + "' onclick='insertEmoji(\"[" + key + "]\")' class='atemoji gallery-group-img' src='" + atEmojiTB[key] + "'/>";
  }
  for (const key in atEmojiBB) {
      atEmojiB = atEmojiB + "<img alt='[" + key + "]' title='" + key + "' onclick='insertEmoji(\"[" + key + "]\")' class='atemoji gallery-group-img' src='" + atEmojiBB[key] + "'/>";
  }
  ;
  const ArtitalkLocales = { "zh": { "authorPrefix": "由", "authorSuffix": "发表", "loadMore": "加载更多...", "preview": "预览", "publish": "发布", "loggedIn": "已登录", "confirm": "确定", "signOut": "退出登录", "username": "用户", "password": "密码", "login": "登录", "cancel": "取消", "postTalk": "发布说说", "addMedia": "添加图片，视频，音乐", "uploadFailed": "(上传失败，若非网络原因，请联系Artitalk开发人员)", "loginRequired": "请先登录", "contentRequired": "内容不能为空", "loginFailed": "登陆失败，请检查用户名及密码是否正确", "avatarUrl": "头像url", "confirmDelete": "确定删除本条说说吗？", "deleteSuccess": "删除成功", "dragMediaHere": "请拖拽图片到此处", "emoji": "表情", "remove": "删除", "emptyTalk": "如果你看到这条说说，恭喜你已经配置成功并且可以正常使用了。当你发布一个说说之后，我将会自动消失。快去探索Artitalk吧<br>欢迎加入Artitalk的QQ交流群：1104585229<br>觉得本项目不错的话可以推荐给你的好友或者去GitHub点一个star，感谢支持", "uploading": "上传中", "image": "图片", "music": "音乐", "video": "视频", "add": "添加", "imageSizeError": "上传的图片最大支持5M，请压缩后或换一个继续上传", "musicSizeError": "上传的音乐最大支持10M，请压缩后或换一个继续上传", "videoSizeError": "上传的视频最大支持30M，请压缩后或换一个继续上传", "imageFormatError": "图片格式错误，请不要上传其他类型的文件", "audioFormatError": "音频格式错误，请不要上传其他类型的文件", "videoFormatError": "视频格式错误，请不要上传其他类型的文件", "uploadInProgress": "上传ing", "loading": "加载中", "usernameRequired": "用户名不能为空", "passwordRequired": "密码不能为空", "editInstructions": "请在下方输入框进行修改然后点击保存即可", "save": "保存", "comments": "评论", "email": "邮箱", "nickname": "昵称", "credentialsMismatch": "用户名与密码不匹配", "loginRequestError": "登陆失败，常见错误有<br><li>网络错误</li><li>域名不在leancloud的域名白名单中被限制登录</li><li>当前页面使用了其他leancloud应用导致登录到了其他应用所以失败</li>", "userNotFound": "未找到此用户", "tooManyLoginAttempts": "尝试错误密码次数过多，请稍后再试", "pin": "置顶", "unpin": "取消置顶", "pinned": "置顶", "backgroundColor": "背景颜色", "colorSaved": "配色已保存", "verificationRequired": "请先完成人机验证" }, "en": { "authorPrefix": "Published by", "authorSuffix": "", "loadMore": "load more...", "preview": "Preview", "publish": "Publish", "loggedIn": "logged", "confirm": "Ok", "signOut": "Sign out", "username": "Username", "password": "Password", "login": "Log in", "cancel": "Cancel", "postTalk": "Post talk", "addMedia": "Add pictures, videos, music", "uploadFailed": "(Upload failed, if not for network reasons, please contact Artitalk developers)", "loginRequired": "Please log in first", "contentRequired": "Content can not be blank", "loginFailed": "Login failed, please check if the username and password are correct", "avatarUrl": "Avatar url", "confirmDelete": "Are you sure you want to devare this article?", "deleteSuccess": "Successfully devared", "dragMediaHere": "Please drag and drop pictures here", "emoji": "emoji", "remove": "Devare", "emptyTalk": "If you see this, congratulations, you have successfully configured and can be used normally. When you post one shuoshuo, I will disappear automatically. Quickly explore Artitalk.<br>Welcome to Artitalk’s QQ group: 1104585229<br>If you think this project is good, you can recommend it to your friends or go to GitHub to order a star.", "uploading": "uploading", "image": "image", "music": "music", "video": "video", "add": "Add", "imageSizeError": "The uploaded image supports a maximum of 5M, please compress or change another one to continue uploading", "musicSizeError": "The uploaded music supports a maximum of 10M, please compress or change another one to continue uploading", "videoSizeError": "The uploaded video supports a maximum of 30M, please compress or change another one to continue uploading", "imageFormatError": "Picture format error, please do not upload other types of files", "audioFormatError": "The audio format is wrong, please do not upload other types of files", "videoFormatError": "Video format error, please do not upload other types of files", "uploadInProgress": "Uploading", "loading": "Loading", "usernameRequired": "Username can not be empty", "passwordRequired": "Password can not be empty", "editInstructions": "Please modify it in the input box below and click save", "save": "save", "comments": "comments", "email": "Mailbox", "nickname": "Nickname", "credentialsMismatch": "The username and password mismatch.", "loginRequestError": "Request has been terminated Possible causes: the network is offline, Origin is not allowed by Access-Control-Allow-Origin, the page is being unloaded, etc.c", "userNotFound": "Could not find user.", "tooManyLoginAttempts": "You have entered incorrect passwords for too many times. Please try later or reset your password.", "pin": "Pin", "unpin": "Unpin", "pinned": "Pinned", "backgroundColor": "Background color", "colorSaved": "Color saved", "verificationRequired": "Please complete the verification first" }, "es": { "authorPrefix": "Publicado por", "authorSuffix": "", "loadMore": "Carga más...", "preview": "Avance", "publish": "Lanzamiento", "loggedIn": "Registrado", "confirm": "Determinar", "signOut": "Desconectar", "username": "Usuario", "password": "Contraseña", "login": "Iniciar sesión", "cancel": "Cancelar", "postTalk": "Publicar charla", "addMedia": "Agrega fotos, videos, música", "uploadFailed": "(Carga fallida, si no es por razones de red, comuníquese con los desarrolladores de Artitalk)", "loginRequired": "Por favor ingresa primero", "contentRequired": "El contenido no puede estar en blanco", "loginFailed": "Error de inicio de sesión, compruebe si el nombre de usuario y la contraseña son correctos", "avatarUrl": "URL del avatar", "confirmDelete": "¿Estás seguro de que deseas eliminar este artículo?", "deleteSuccess": "Eliminado con éxito", "dragMediaHere": "Arrastra y suelta fotos aquí", "emoji": "expresión", "remove": "Eliminar", "emptyTalk": "Si ve este artículo, felicidades, se ha configurado correctamente y se puede usar normalmente. Cuando publiques un comentario, desapareceré automáticamente. Explore rápidamente Artitalk. <br> Bienvenido al grupo QQ de Artitalk: 1104585229 <br> Si cree que este proyecto es bueno, puede recomendarlo a sus amigos o ir a GitHub para pedir una estrella, gracias por su apoyo.", "uploading": "cargando", "image": "imagen", "music": "música", "video": "vídeo", "add": "Añadir", "imageSizeError": "La imagen cargada admite un máximo de 5 M, comprima o cambie otra para continuar cargando", "musicSizeError": "La música cargada admite un máximo de 10 M, comprime o cambia otra para continuar cargando", "videoSizeError": "El video subido admite un máximo de 30 M, comprima o cambie otro para continuar subiendo", "imageFormatError": "Error de formato de imagen, no suba otros tipos de archivos", "audioFormatError": "El formato de audio es incorrecto, no suba otros tipos de archivos", "videoFormatError": "Error de formato de video, no suba otros tipos de archivos", "uploadInProgress": "Cargando", "loading": "Cargando", "usernameRequired": "El nombre de usuario no puede estar vacío", "passwordRequired": "la contraseña no puede estar en blanco", "editInstructions": "Por favor, introduzca las modificaciones en el cuadro de abajo y haga clic en guardar", "save": "guardar", "comments": "comentarios", "email": "Buzón", "nickname": "Apodo", "credentialsMismatch": "El nombre de usuario y la contraseña no coinciden.", "loginRequestError": "La solicitud ha sido cancelada Posibles causas: la red está fuera de línea, Access-Control-Allow-Origin no permite Origin, la página se está descargando, etc.c", "userNotFound": "No se pudo encontrar el usuario.", "tooManyLoginAttempts": "Ha introducido contraseñas incorrectas demasiadas veces. Inténtelo más tarde o restablezca su contraseña.", "pin": "Fijar", "unpin": "Desfijar", "pinned": "Fijado", "backgroundColor": "Color de fondo", "colorSaved": "Color guardado", "verificationRequired": "Complete la verificación primero" } };
  ;
  const ArtitalkSvgAssets = { "comment": "<svg t=\"1599605913184\" class=\"icon\" viewBox=\"0 0 1024 1024\" cursor=\"pointer\" version=\"1.1\" xmlns=\"http://www.w3.org/2000/svg\" p-id=\"3173\" width=\"16\" height=\"16\" fill=\"{{color}}\"><path d=\"M512 0C226.742857 0 0 197.485714 0 446.171429c0 138.971429 73.142857 270.628571 190.171429 351.085714L190.171429 1024l226.742857-138.971429c29.257143 7.314286 65.828571 7.314286 95.085714 7.314286 285.257143 0 512-197.485714 512-446.171429C1024 197.485714 797.257143 0 512 0zM256 512C219.428571 512 190.171429 482.742857 190.171429 446.171429S219.428571 380.342857 256 380.342857c36.571429 0 65.828571 29.257143 65.828571 65.828571S292.571429 512 256 512zM512 512C475.428571 512 446.171429 482.742857 446.171429 446.171429S475.428571 380.342857 512 380.342857c36.571429 0 65.828571 29.257143 65.828571 65.828571S548.571429 512 512 512zM768 512C731.428571 512 702.171429 482.742857 702.171429 446.171429s29.257143-65.828571 65.828571-65.828571c36.571429 0 65.828571 29.257143 65.828571 65.828571S804.571429 512 768 512z\" p-id=\"3174\" fill=\"{{color}}\"></path></svg>", "delete": "<svg t=\"1591347978744\" viewBox=\"0 0 1024 1024\" version=\"1.1\" xmlns=\"http://www.w3.org/2000/svg\" p-id=\"14459\" width=\"20\" height=\"20\" style=\"display: inline\" onclick=\"atEvery.prototype.delete('{{id}}')\"><path d=\"M512 883.2A371.2 371.2 0 1 0 140.8 512 371.2 371.2 0 0 0 512 883.2z m0 64a435.2 435.2 0 1 1 435.2-435.2 435.2 435.2 0 0 1-435.2 435.2z\" p-id=\"14460\" fill=\"{{color}}\"></path><path d=\"M557.056 512l122.368 122.368a31.744 31.744 0 1 1-45.056 45.056L512 557.056l-122.368 122.368a31.744 31.744 0 1 1-45.056-45.056L466.944 512 344.576 389.632a31.744 31.744 0 1 1 45.056-45.056L512 466.944l122.368-122.368a31.744 31.744 0 1 1 45.056 45.056z\" p-id=\"14461\" fill=\"{{color}}\"></path></svg>", "loading-cloud": "<svg version=\"1.1\" id=\"cloud\" xmlns=\"http://www.w3.org/2000/svg\" xmlns:xlink=\"http://www.w3.org/1999/xlink\" x=\"0px\" y=\"0px\" width=\"110px\" height=\"110px\" viewBox=\"0 0 10 10\" enable-background=\"new 0 0 10 10\" xml:space=\"preserve\"><path fill=\"none\" d=\"M8.528,5.624H8.247c-0.085,0-0.156-0.068-0.156-0.154c0-0.694-0.563-1.257-1.257-1.257c-0.098,0-0.197,0.013-0.3,0.038C6.493,4.259,6.45,4.252,6.415,4.229C6.38,4.208,6.356,4.172,6.348,4.131C6.117,3.032,5.135,2.235,4.01,2.235c-1.252,0-2.297,0.979-2.379,2.23c-0.004,0.056-0.039,0.108-0.093,0.13C1.076,4.793,0.776,5.249,0.776,5.752c0,0.693,0.564,1.257,1.257,1.257h6.495c0.383,0,0.695-0.31,0.695-0.692S8.911,5.624,8.528,5.624z\"></path></svg>", "loading-sun": "<svg version=\"1.1\" id=\"sun\" xmlns=\"http://www.w3.org/2000/svg\" xmlns:xlink=\"http://www.w3.org/1999/xlink\" x=\"0px\" y=\"0px\" width=\"10px\" height=\"10px\" viewBox=\"0 0 10 10\" enable-background=\"new 0 0 10 10\" xml:space=\"preserve\" style=\"opacity: 1; margin-left: 0px; margin-top: 0px;\"><g><path fill=\"none\" d=\"M6.942,3.876c-0.4-0.692-1.146-1.123-1.946-1.123c-0.392,0-0.779,0.104-1.121,0.301c-1.072,0.619-1.44,1.994-0.821,3.067C3.454,6.815,4.2,7.245,5,7.245c0.392,0,0.779-0.104,1.121-0.301C6.64,6.644,7.013,6.159,7.167,5.581C7.321,5,7.243,4.396,6.942,3.876z M6.88,5.505C6.745,6.007,6.423,6.427,5.973,6.688C5.676,6.858,5.34,6.948,5,6.948c-0.695,0-1.343-0.373-1.69-0.975C2.774,5.043,3.093,3.849,4.024,3.312C4.32,3.14,4.656,3.05,4.996,3.05c0.695,0,1.342,0.374,1.69,0.975C6.946,4.476,7.015,5,6.88,5.505z\"></path><path fill=\"none\" d=\"M8.759,2.828C8.718,2.757,8.626,2.732,8.556,2.774L7.345,3.473c-0.07,0.041-0.094,0.132-0.053,0.202C7.319,3.723,7.368,3.75,7.419,3.75c0.025,0,0.053-0.007,0.074-0.02l1.211-0.699C8.774,2.989,8.8,2.899,8.759,2.828z\"></path><path fill=\"none\" d=\"M1.238,7.171c0.027,0.047,0.077,0.074,0.128,0.074c0.025,0,0.051-0.008,0.074-0.02l1.211-0.699c0.071-0.041,0.095-0.133,0.054-0.203S2.574,6.228,2.503,6.269l-1.21,0.699C1.221,7.009,1.197,7.101,1.238,7.171z\"></path><path fill=\"none\" d=\"M6.396,2.726c0.052,0,0.102-0.026,0.13-0.075l0.349-0.605C6.915,1.976,6.89,1.885,6.819,1.844c-0.07-0.042-0.162-0.017-0.202,0.054L6.269,2.503C6.228,2.574,6.251,2.666,6.322,2.706C6.346,2.719,6.371,2.726,6.396,2.726z\"></path><path fill=\"none\" d=\"M3.472,7.347L3.123,7.952c-0.041,0.07-0.017,0.162,0.054,0.203C3.2,8.169,3.226,8.175,3.25,8.175c0.052,0,0.102-0.027,0.129-0.074l0.349-0.605c0.041-0.07,0.017-0.16-0.054-0.203C3.603,7.251,3.513,7.276,3.472,7.347z\"></path><path fill=\"none\" d=\"M3.601,2.726c0.025,0,0.051-0.007,0.074-0.02C3.746,2.666,3.77,2.574,3.729,2.503l-0.35-0.604C3.338,1.828,3.248,1.804,3.177,1.844C3.106,1.886,3.082,1.976,3.123,2.047l0.35,0.604C3.5,2.7,3.549,2.726,3.601,2.726z\"></path><path fill=\"none\" d=\"M6.321,7.292c-0.07,0.043-0.094,0.133-0.054,0.203l0.351,0.605c0.026,0.047,0.076,0.074,0.127,0.074c0.025,0,0.051-0.006,0.074-0.02c0.072-0.041,0.096-0.133,0.055-0.203l-0.35-0.605C6.483,7.276,6.393,7.253,6.321,7.292z\"></path><path fill=\"none\" d=\"M2.202,5.146c0.082,0,0.149-0.065,0.149-0.147S2.284,4.851,2.202,4.851H1.503c-0.082,0-0.148,0.066-0.148,0.148s0.066,0.147,0.148,0.147H2.202z\"></path><path fill=\"none\" d=\"M8.493,4.851H7.794c-0.082,0-0.148,0.066-0.148,0.148s0.066,0.147,0.148,0.147l0,0h0.699c0.082,0,0.148-0.065,0.148-0.147S8.575,4.851,8.493,4.851L8.493,4.851z\"></path><path fill=\"none\" d=\"M5.146,2.203V0.805c0-0.082-0.066-0.148-0.148-0.148c-0.082,0-0.148,0.066-0.148,0.148v1.398c0,0.082,0.066,0.149,0.148,0.149C5.08,2.352,5.146,2.285,5.146,2.203z\"></path><path fill=\"none\" d=\"M4.85,7.796v1.396c0,0.082,0.066,0.15,0.148,0.15c0.082,0,0.148-0.068,0.148-0.15V7.796c0-0.082-0.066-0.148-0.148-0.148C4.917,7.647,4.85,7.714,4.85,7.796z\"></path><path fill=\"none\" d=\"M2.651,3.473L1.44,2.774C1.369,2.732,1.279,2.757,1.238,2.828C1.197,2.899,1.221,2.989,1.292,3.031l1.21,0.699c0.023,0.013,0.049,0.02,0.074,0.02c0.051,0,0.101-0.026,0.129-0.075C2.747,3.604,2.722,3.514,2.651,3.473z\"></path><path fill=\"none\" d=\"M8.704,6.968L7.493,6.269c-0.07-0.041-0.162-0.016-0.201,0.055c-0.041,0.07-0.018,0.162,0.053,0.203l1.211,0.699c0.023,0.012,0.049,0.02,0.074,0.02c0.051,0,0.102-0.027,0.129-0.074C8.8,7.101,8.776,7.009,8.704,6.968z\"></path></g></svg>", "os-android": "<svg t=\"1591349177001\"  viewBox=\"0 0 1024 1024\" version=\"1.1\" xmlns=\"http://www.w3.org/2000/svg\" p-id=\"17355\" width=\"10\" height=\"10\"  style=\"display: inline\"><path d=\"M391.405714 276.004571a22.308571 22.308571 0 0 0 0-44.544c-11.995429 0-21.723429 10.276571-21.723428 22.272s9.728 22.272 21.723428 22.272z m241.152 0c11.995429 0 21.723429-10.276571 21.723429-22.272s-9.728-22.272-21.723429-22.272a22.308571 22.308571 0 0 0 0 44.544zM168.539429 381.147429a58.514286 58.514286 0 0 1 58.294857 58.294857v245.723428c0 32.585143-25.709714 58.843429-58.294857 58.843429S109.696 717.714286 109.696 685.165714v-245.723428c0-32 26.294857-58.294857 58.843429-58.294857z m605.732571 10.861714v380.562286c0 34.852571-28.013714 62.866286-62.281143 62.866285h-42.861714v129.718857c0 32.585143-26.294857 58.843429-58.843429 58.843429s-58.843429-26.294857-58.843428-58.843429v-129.718857H472.594286v129.718857c0 32.585143-26.294857 58.843429-58.843429 58.843429a58.660571 58.660571 0 0 1-58.294857-58.843429l-0.585143-129.718857H312.594286a62.683429 62.683429 0 0 1-62.866286-62.866285V392.009143h524.580571z m-132.571429-231.424c80.018286 41.142857 134.290286 119.990857 134.290286 210.870857H247.424c0-90.843429 54.272-169.728 134.838857-210.870857L341.705143 85.723429a8.338286 8.338286 0 0 1 2.852571-11.446858c3.986286-1.718857 9.142857-0.585143 11.446857 3.437715L397.147429 153.161143c34.852571-15.433143 73.728-23.990857 114.870857-23.990857s80.018286 8.557714 114.870857 23.990857l41.142857-75.446857c2.304-3.986286 7.424-5.156571 11.446857-3.437715a8.338286 8.338286 0 0 1 2.852572 11.446858zM914.267429 439.442286v245.723428c0 32.585143-26.294857 58.843429-58.843429 58.843429a58.660571 58.660571 0 0 1-58.294857-58.843429v-245.723428a58.148571 58.148571 0 0 1 58.294857-58.294857c32.585143 0 58.843429 25.709714 58.843429 58.294857z\" fill=\"{{color}}\" p-id=\"17356\"></path></svg>", "os-apple": "<svg t=\"1591349632686\"  viewBox=\"0 0 1084 1024\" version=\"1.1\" xmlns=\"http://www.w3.org/2000/svg\" p-id=\"18688\" width=\"10\" height=\"10\"  style=\"display: inline\"><path d=\"M821.235026 544.015116c-1.287001-129.729651 105.791442-191.891776 110.553344-194.980577-60.102924-88.030835-153.796561-100.12864-187.258574-101.54434-79.794032-7.979403-155.598362 46.975519-196.010178 46.975519-40.411816 0-102.831341-45.688518-168.983167-44.530218-86.872534 1.287001-167.052666 50.57912-211.840284 128.442651-90.347436 156.756662-23.166009 388.931554 64.864826 515.958505 42.985817 62.162125 94.337137 132.046252 161.647264 129.600951 64.864826-2.574001 89.317835-41.956217 167.696167-41.956217s100.38604 41.956217 169.111867 40.669216c69.755428-1.287001 114.028245-63.449125 156.756662-125.86865 49.42082-72.200729 69.755428-142.084856 70.913728-145.559758C957.14228 750.449998 822.522026 698.969977 821.235026 544.015116L821.235026 544.015116 821.235026 544.015116zM692.277575 163.449065c35.778614-43.371917 59.845524-103.474841 53.281821-163.449065-51.48002 2.059201-113.899545 34.234214-150.83646 77.477431C561.647023 115.958746 532.560811 177.21997 540.411514 235.907194 597.811737 240.411695 656.49896 206.692282 692.277575 163.449065L692.277575 163.449065 692.277575 163.449065z\" p-id=\"18689\" fill=\"{{color}}\"></path></svg>", "os-linux": "<svg t=\"1591349455279\"  viewBox=\"0 0 1024 1024\" version=\"1.1\" xmlns=\"http://www.w3.org/2000/svg\" p-id=\"17896\" width=\"10\" height=\"10\"  style=\"display: inline\"><path d=\"M833.828 772.167c-14.708-27.427-28.724-65.173-32.06-95.097-7.064-63.345 7.001-95.581-26.311-157.655-20.001-37.27-47.167-69.818-69.762-105.374-57.008-89.708-35.862-181.666-78.106-273.828-14.677-32.021-39.272-58.288-73.372-69.27-40.023-12.889-88.039-6.905-123.821 15.09-97.955 60.213-26.601 240.65-82.234 332.558-34.997 57.817-72.677 108.993-92.906 175.374-15.962 52.376-11.905 116.451-74.135 139.232-16.782 6.143-41.737 5.268-50.966 23.624-5.79 11.518-1.802 24.689 0.951 36.449 2.356 10.066 3.024 19.861 1.87 30.14-1.651 14.71-7.417 28.869-8.274 43.641-0.878 15.142 8.565 24.551 21.704 30.534 47.398 21.585 113.582 34.279 164.669 43.764 66.028 12.258 59.608-7.377 115.821-23.029 39.692-11.052 88.466-13.955 129.206-6.827 43.073 7.536 72.966 44.046 112.09 48.73 33.22 0 210.129-91.293 212.144-131.077 1.811-35.802-33.736-33.163-46.508-56.979zM561.696 188.612c34.429 24.892-1.788 99.81-14.799 87.114 41.625-32.641-34.982-83.122-29.425-11.704-53.249-11.693-3.247-109.731 44.224-75.41z m-4.039 117.923c1.857 28.37-64.491 48.349-85.296 56.455-79.455-0.65-53.966-82.141 7.617-88.858 11.889-1.296 76.451 13.646 77.679 32.403zM407.938 198.841c42.337-29.134 70.265 43.258 33.357 66.249 16.796-88.043-79.787-11.981-12.48 11.418-26.974 29.286-46.681-59.91-20.877-77.667z m-57.874 731.028c-38.514-10.84-181.601-28.379-200.949-63.937-0.276-0.507-0.351-2.272-0.282-4.883-0.019-0.032-0.042-0.063-0.06-0.095-0.833-1.415-0.113-8.165 1.246-16.547 1.879-19.977 5.394-46.894 6.514-49.347 12.905-28.267 12.771-23.836 21.86-26.291 5.612-3.079 13.887-7.607 27.549-19.429 37.781-32.691 49.648-51.05 71.076-37.382 8.427 2.949 16.297 11.207 25.986 25.067a570.9 570.9 0 0 1 8.53 10.204c16.954 20.727 55.205 71.093 68.786 114.074 13.447 30 13.992 58.501-30.256 68.566z m290.721-232.992c-16.92 43.195-1.196 82.899-35.488 120.646-58.579 64.48-168.292 61.287-220.377 1.598 61.991-24.918-79.397-135.334-84.198-181.037-10.461-99.563 81.484-201.457 102.457-296.773 77.359 82.013 125.198-33.75 189.934 21.718 50.436 43.215 102.409 212.603 87.712 277.829-8.345 37.034-32.364 36.425-40.04 56.019z m103.371 199.109c-159.991 95.734-70.13-147.276-65.785-178.44 11.336 103.265 74.062 18.695 110.579 7.453-17.789 5.477 57.616 96.436 56.788 86.041 3.123 39.223-63.176 61.965-101.582 84.946z\" fill=\"{{color}}\" p-id=\"17897\"></path></svg>", "os-unknown": "<svg t=\"1591349738696\"  viewBox=\"0 0 1168 1024\" version=\"1.1\" xmlns=\"http://www.w3.org/2000/svg\" p-id=\"20407\" width=\"10\" height=\"10\"  style=\"display: inline\"><path d=\"M787.333831 588.946093a75.189984 75.189984 0 0 0-75.093984 75.092984 75.189984 75.189984 0 0 0 75.093984 75.093984 75.165984 75.165984 0 0 0 75.067984-75.093984 75.165984 75.165984 0 0 0-75.067984-75.092984m0 222.841953a147.919968 147.919968 0 0 1-147.749968-147.748969c0-81.455982 66.292986-147.747968 147.749968-147.747968 81.431983 0 147.747968 66.291986 147.747968 147.747968 0 81.480982-66.315986 147.748968-147.747968 147.748969m89.452981 102.106978c0.342 0.244 1.317 0.585 2.315999 0.585h0.122l71.484985-39.496992c-1.706-4.022999-9.605998-23.478995-9.605998-43.739991a113.858976 113.858976 0 0 1 107.739977-113.613975c0.853-4.729999 5.557999-31.524993 5.557998-51.639989s-4.704999-46.88399-5.559998-51.637989a113.858976 113.858976 0 0 1-107.737977-113.565976c0-20.357996 7.923998-39.813991 9.605998-43.81299l-70.313985-39.057992-0.293-0.025a5.339999 5.339999 0 0 0-2.706 0.732 196.753958 196.753958 0 0 1-26.014994 21.819995c-21.699995 15.239997-42.153991 22.967995-60.951987 22.967995-18.919996 0-39.594991-7.874998-61.390987-23.405995a194.705958 194.705958 0 0 1-26.160994-22.283995 5.777999 5.777999 0 0 0-2.729999-0.707h-0.245l-72.824985 40.032992c1.706 4.046999 9.579998 23.479995 9.579998 43.73999A113.858976 113.858976 0 0 1 528.896886 614.350088c-0.854 4.729999-5.509999 31.524993-5.509998 51.639989s4.655999 46.90799 5.533998 51.661989a113.858976 113.858976 0 0 1 107.763977 113.589975c0 20.334996-7.972998 39.863991-9.679998 43.788991l68.973985 38.545992h0.146c1.024 0 1.95-0.365 2.317-0.585a200.849957 200.849957 0 0 1 26.428994-23.161995c22.088995-16.188997 43.079991-24.429995 62.414987-24.429995 19.552996 0 40.715991 8.387998 62.949986 24.917995 14.921997 11.068998 25.259995 22.185995 26.551995 23.575995m22.673995 108.397976c-13.774997-0.025-27.135994-5.704999-35.765993-15.213996-11.775997-12.896997-49.005989-46.44599-79.530982-46.44599-30.280993 0-68.119985 33.767993-78.993984 45.54399-8.606998 9.386998-21.869995 14.969997-35.499992 14.969997-6.483999 0-12.603997-1.243-18.186996-3.706l-0.975-0.414-92.69698-51.833988-0.926-0.683a44.46999 44.46999 0 0 1-14.920996-53.735989c0.049-0.146 8.532998-19.699996 8.532998-37.594992a98.376979 98.376979 0 0 0-98.254979-98.254978h-3.900999c-15.505997 0-28.159994-13.799997-32.182993-35.108993-0.341-1.706-7.923998-42.178991-7.923999-74.044984 0-31.913993 7.557998-72.361984 7.899999-74.117984 4.119999-21.576995 16.992996-35.449992 32.816993-35.083993h3.266999a98.400979 98.400979 0 0 0 98.279979-98.303978c0-17.846996-8.484998-37.399992-8.559998-37.619992a44.34899 44.34899 0 0 1 15.068996-53.661989l0.95-0.658 97.839979-53.759988 1.025-0.415c5.485999-2.364999 11.507998-3.534999 17.895996-3.534999 13.604997 0 26.891994 5.436999 35.595992 14.629997 11.579998 12.115997 48.17699 43.640991 77.774984 43.64099 29.354994 0 65.755986-30.914993 77.287983-42.812991 8.654998-8.996998 21.844995-14.335997 35.302992-14.335997 6.509999 0 12.653997 1.22 18.285997 3.657l0.974999 0.414 94.47698 52.516988 0.95 0.658c16.895996 11.751997 23.332995 34.889993 14.945997 53.735989-0.05 0.146-8.532998 19.699996-8.532999 37.545992a98.400979 98.400979 0 0 0 98.254979 98.279978h3.29c15.775997-0.34 28.719994 13.506997 32.817993 35.107993 0.317 1.707 7.899998 42.203991 7.899998 74.069984 0 31.889993-7.582998 72.410984-7.949998 74.117984-4.045999 21.551995-16.991996 35.424992-32.766993 35.059993h-3.291a98.400979 98.400979 0 0 0-98.254979 98.278978c0 17.846996 8.483998 37.449992 8.556999 37.619992a44.42199 44.42199 0 0 1-15.017997 53.710989l-0.927 0.683-96.133979 53.100988-0.975 0.415a44.88499 44.88499 0 0 1-17.846996 3.583999z m222.061952-705.339848a48.76199 48.76199 0 1 1-97.523979 0V121.977194c0-13.457997-10.873998-24.453995-24.307995-24.453995H121.829974c-13.262997 0-24.306995 10.970998-24.306995 24.453995v584.995874c0 13.457997 10.873998 24.453995 24.307995 24.453995h219.499953a48.76199 48.76199 0 1 1 0 97.523979H48.908989A48.76199 48.76199 0 0 1 0 780.191052V48.76121C0 21.822215 21.893995 0.00022 48.907989 0.00022h1023.706781a48.76199 48.76199 0 0 1 48.907989 48.76199v268.189942zM219.427953 975.23701c0-26.940994 21.991995-48.76199 48.981989-48.761989h194.607959a48.76199 48.76199 0 1 1 0 97.523979H268.433942a48.76199 48.76199 0 0 1-49.005989-48.76199z\" p-id=\"20408\" fill=\"{{color}}\"></path></svg>", "os-windows": "<svg t=\"1591348521231\"  viewBox=\"0 0 1024 1024\" version=\"1.1\" xmlns=\"http://www.w3.org/2000/svg\" p-id=\"16474\" width=\"10\" height=\"10\"  style=\"display: inline\"><path d=\"M412.224 511.904c-47.712-24.512-94.08-36.96-137.888-36.96-5.952 0-11.936 0.192-17.952 0.704-55.872 4.64-106.912 19.36-139.744 30.816-8.704 3.2-17.632 6.56-26.816 10.304l-89.824 311.392c61.696-22.816 116.288-33.952 166.272-33.952 80.832 0 139.52 30.208 188 61.312 22.976-77.92 78.048-266.08 94.496-322.336-11.936-7.296-24.064-14.56-36.512-21.312zM528.352 591.072l-90.432 314.144c26.816 15.36 117.088 64.064 186.208 64.064 55.808 0 118.24-14.304 190.848-43.808l86.368-301.984c-58.624 18.912-114.88 28.512-167.456 28.512-95.936 0-163.104-31.104-205.504-60.96zM292.832 368.8c77.12 0.8 134.144 30.208 181.408 60.512l92.768-317.344c-19.552-11.2-70.816-39.104-107.872-48.608-24.384-5.696-50.016-8.608-77.216-8.608-51.808 0.96-108.384 13.952-172.896 39.808l-88.448 310.592c64.8-24.448 120.64-36.352 172.096-36.352 0.032 0 0.128 0 0.128 0zM1024 198.112c-58.816 22.816-116.192 34.464-171.04 34.464-91.68 0-159.296-31.808-203.104-62.368l-91.936 318.24c61.76 39.712 128.288 59.872 198.112 59.872 56.96 0 115.936-13.664 175.456-40.672l-0.192-2.208 3.744-0.896 88.928-306.432z\" p-id=\"16475\" fill=\"{{color}}\"></path></svg>", "publish": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" width=\"30\" height=\"30\" fill=\"none\" color=\"#707070\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\">\r\n  <circle cx=\"12\" cy=\"12\" r=\"10\"/>\r\n  <path d=\"m6.8 16.8 1-3 6.7-6.7a1.4 1.4 0 0 1 2 2L9.8 15.8l-3 1Z\"/>\r\n  <path d=\"m13.5 8.1 2 2\"/>\r\n</svg>", "reply": "<svg t=\"1599635243920\" cursor=\"pointer\" class=\"icon\" viewBox=\"0 0 1024 1024\" version=\"1.1\" xmlns=\"http://www.w3.org/2000/svg\" p-id=\"2431\" width=\"16\" height=\"16\" fill=\"{{color}}\"><path d=\"M853.3 893.6c-17.5 0-34.6-6.8-47.5-19.8l-44.4-44.4c-77.9-78.3-133-133.6-221.7-147.3v119.6c0 27.3-16.3 51.6-41.5 62.1s-53.9 4.7-73.2-14.6l-302-302c-26.2-26.2-26.2-68.8 0-95l302.1-302.1c19.3-19.3 48-25 73.2-14.6 25.2 10.4 41.5 34.8 41.5 62.1v145.5c140.6 4.1 249.5 73.7 315.4 202.1 48.2 93.9 65.4 206.8 65.4 281.2 0 27.3-16.3 51.7-41.5 62.1-8.3 3.4-17.1 5.1-25.8 5.1zM450.2 589.3H495c153.9 0 235.5 82 330 177l2.5 2.5c-5.4-48.3-18.7-118-52-182.6-52.3-101.9-136.1-153.6-248.8-153.6h-76.5V251.7l-248 248 248 248V589.3z\" p-id=\"2432\" fill=\"{{color}}\"></path></svg>", "time-afternoon": "<svg t=\"1591350596667\"  viewBox=\"0 0 1024 1024\" version=\"1.1\" xmlns=\"http://www.w3.org/2000/svg\" p-id=\"27504\" width=\"10\" height=\"10\"  style=\"display: inline\"><path d=\"M166.4 712.533c-17.067-17.066-17.067-42.666 0-59.733l59.733-59.733C243.2 576 268.8 576 285.867 593.067c17.066 17.066 17.066 42.666 0 59.733l-59.734 59.733c-17.066 17.067-42.666 17.067-59.733 0z m691.2 0c-17.067 17.067-42.667 17.067-59.733 0L738.133 652.8c-17.066-17.067-17.066-42.667 0-59.733C755.2 576 780.8 576 797.867 593.067L857.6 652.8c17.067 17.067 17.067 42.667 0 59.733zM512 896c-25.6 0-42.667-17.067-42.667-42.667V768c0-25.6 17.067-42.667 42.667-42.667S554.667 742.4 554.667 768v85.333C554.667 878.933 537.6 896 512 896z m128-640H384c-25.6 0-42.667-17.067-42.667-42.667S358.4 170.667 384 170.667h256c25.6 0 42.667 17.066 42.667 42.666S665.6 256 640 256z m42.667 170.667H341.333c0 93.866 76.8 170.666 170.667 170.666s170.667-76.8 170.667-170.666z m85.333 0c0 140.8-115.2 256-256 256s-256-115.2-256-256H128c-25.6 0-42.667-17.067-42.667-42.667S102.4 341.333 128 341.333h768c25.6 0 42.667 17.067 42.667 42.667S921.6 426.667 896 426.667H768z\" p-id=\"27505\" fill=\"{{color}}\"></path></svg>", "time-early-morning": "<svg t=\"1591350470149\"  viewBox=\"0 0 1024 1024\" version=\"1.1\" xmlns=\"http://www.w3.org/2000/svg\" p-id=\"25217\" width=\"10\" height=\"10\"  style=\"display: inline\"><path d=\"M574.2 236.3V96.8H454.6v139c19-2.9 38.5-4.4 58.3-4.4 20.8 0 41.3 1.7 61.3 4.9zM245.5 340.1l-114.1-78.5-67.9 98.5 113.8 78.4c17.6-36.1 40.6-69.3 68.2-98.4zM812 588.5c0-164.9-134.2-299.1-299.1-299.1-164.9 0-299.1 134.2-299.1 299.1M778.1 341l114.1-78.5L960 361l-113.8 78.4c-17.5-36.1-40.5-69.3-68.1-98.4zM911.6 746.2H113.8c-26.2 0-47.5-21.3-47.5-47.5s21.3-47.5 47.5-47.5h797.8c26.2 0 47.5 21.3 47.5 47.5 0 26.3-21.3 47.5-47.5 47.5zM766.6 882h-494c-21 0-38-17-38-38s17-38 38-38h494c21 0 38 17 38 38s-17 38-38 38z\" fill=\"{{color}}\" p-id=\"25218\"></path></svg>", "time-evening": "<svg t=\"1591350638906\"  viewBox=\"0 0 1024 1024\" version=\"1.1\" xmlns=\"http://www.w3.org/2000/svg\" p-id=\"27813\" width=\"10\" height=\"10\"  style=\"display: inline\"><path d=\"M736.946238 928.866293H246.668982c-43.317575 0-80.755232-5.869684-111.272269-17.445324-30.91408-11.726066-56.671721-27.753087-76.555583-47.635927-20.088524-20.090571-34.731012-43.647079-43.521213-70.018704-8.473999-25.419949-12.769838-52.570309-12.769838-80.696903 0-28.757974 5.669116-56.32175 16.847713-81.925894 11.04659-25.300222 26.243711-47.905056 45.169759-67.187215 19.017122-19.376303 41.549302-34.82925 66.969251-45.928029 25.605168-11.17962 53.497425-16.848737 82.903152-16.848737 41.588187 0 79.659271 10.957563 113.156176 32.568767 16.228613 10.469446 30.630624 22.576181 43.125193 36.231179 3.105734-15.261589 7.444553-30.498618 13.002128-45.62513 12.695137-34.559097 33.183773-66.134233 60.896952-93.847412 27.629267-27.630291 63.863517-50.215682 107.698885-67.128886 43.512003-16.787338 97.086176-25.299199 159.236677-25.299199 47.696302 0 89.25993 6.14393 123.531478 18.261922 34.490535 12.192693 63.806211 28.589129 87.128383 48.731888 23.38357 20.193925 42.095747 43.782156 55.615668 70.109777 13.068643 25.449625 22.843264 51.652404 29.055756 77.881788 6.088672 25.702382 10.036587 51.129494 11.734253 75.571163 1.65264 23.796986 2.490727 45.302789 2.490727 63.923892 0 30.209022-6.715959 60.043514-19.958564 88.676645-13.204743 28.55229-32.511461 54.019311-57.379849 75.691913-24.514323 21.361517-54.521754 38.871309-89.191368 52.045353-34.738176 13.20065-74.315566 19.893072-117.636211 19.893073zM214.43893 542.112832c-23.733541 0-46.115294 4.517897-66.524112 13.428847-20.594037 8.991792-38.806841 21.468964-54.134945 37.086663-15.421224 15.711843-27.825742 34.180474-36.869722 54.895261-8.91095 20.406772-13.428847 42.460044-13.428847 65.546855 0 23.719214 3.589758 46.514383 10.670013 67.753104 6.763031 20.289092 18.078751 38.464033 33.634029 54.019311 15.760962 15.759939 36.664038 28.64848 62.127989 38.307467 25.863041 9.810437 58.415434 14.784728 96.755647 14.784728h490.277256c38.334073 0 73.019037-5.79396 103.09196-17.22122 30.132274-11.449773 55.986105-26.470885 76.840063-44.642756 20.4958-17.86181 36.348859-38.727023 47.121203-62.016449 10.734482-23.208585 16.177448-47.26242 16.177448-71.493288 0-17.677615-0.804319-38.23072-2.39249-61.087286-1.543146-22.225187-5.15337-45.430702-10.730389-68.972885-5.450129-23.019273-14.075577-46.105061-25.63689-68.617797-11.106965-21.629623-26.569122-41.086767-45.956681-57.82908-19.448958-16.797571-44.352137-30.632671-74.017784-41.119513-29.879518-10.564613-66.850547-15.921621-109.887736-15.921621-57.093323 0-105.711624 7.588839-144.503115 22.555715-38.471197 14.843056-69.925582 34.31862-93.489254 57.883315-23.485901 23.485901-40.784892 50.071396-51.41909 79.018682-10.832719 29.485545-16.324804 59.313897-16.324804 88.655156a20.466124 20.466124 0 0 1-38.772049 9.15245c-13.891382-27.782763-34.630728-50.706869-61.642942-68.133773-27.15036-17.516956-56.905034-26.031886-90.964758-26.031886z\" p-id=\"27814\" fill=\"{{color}}\"></path><path d=\"M275.518031 465.671858c-35.294854 0-69.230758-8.18338-100.865246-24.321941-26.51898-13.440104-49.698912-31.770588-68.847017-54.456263l-31.388895-37.18797 48.532343 3.576455c4.389984 0.323365 8.849552 0.487094 13.256932 0.487093 68.686359 0 130.741693-38.017872 161.949462-99.218745 33.244148-65.309448 24.155143-143.721309-23.161512-199.74937L243.63181 17.665335l48.478107 3.517103c29.582759 2.146896 58.0583 10.119475 84.634586 23.697725 52.919257 26.963095 92.187609 72.954569 110.549815 129.494283 18.36016 56.533574 13.616112 116.824729-13.359262 169.767522-18.97926 37.250392-47.882544 68.264756-83.587743 89.689718-34.71157 20.830421-74.419943 31.840172-114.829282 31.840172z m-104.032378-73.785493a181.122127 181.122127 0 0 0 21.720697 12.977569c25.867134 13.196557 53.54552 19.875676 82.312704 19.875677 68.723198 0 130.777509-38.003546 161.946392-99.178837 22.01234-43.203988 25.883507-92.405573 10.900258-138.542356-14.984273-46.137807-47.026036-83.668585-90.221838-105.676832a182.542476 182.542476 0 0 0-23.326264-9.953699c31.791054 62.529125 32.601512 137.326669-0.188289 201.74277-19.007913 37.275975-47.915289 68.296479-83.604116 89.721441a223.364207 223.364207 0 0 1-79.539544 29.034267z\" p-id=\"27815\" fill=\"{{color}}\"></path></svg>", "time-morning": "<svg t=\"1591350526184\"  viewBox=\"0 0 1024 1024\" version=\"1.1\" xmlns=\"http://www.w3.org/2000/svg\" p-id=\"26011\" width=\"10\" height=\"10\"  style=\"display: inline\"><path d=\"M814.592 409.63l96.075-96.105-81.77-81.77-95.924 95.865a381.803 381.803 0 0 1 81.619 82.01zM881.965 572.597c2.952 18.823 4.427 38.189 4.427 57.826 0 19.606-1.505 38.972-4.427 57.825h136.011V572.597h-136.01zM569.826 259.223V124.446H454.174v134.355c18.402-2.801 37.195-4.247 56.38-4.277 20.15 0 39.936 1.627 59.272 4.699zM289.792 326.415l-94.66-94.66-81.77 81.77 94.42 94.449c22.98-31.202 50.658-58.76 82.01-81.559zM134.686 630.423c0-19.697 1.506-38.973 4.458-57.826H6.024v115.651h133.12c-2.952-18.853-4.458-38.159-4.458-57.825zM227.358 688.67h566.423c3.885-18.823 5.903-38.31 5.903-58.278 0-159.412-129.687-289.16-289.13-289.16-159.382 0-289.099 129.718-289.099 289.16 0 19.968 2.018 39.455 5.903 58.278zM902.837 779.083h-783.06c-33.249 0-60.234 26.986-60.234 60.236s26.985 60.235 60.235 60.235h783.059c33.25 0 60.235-26.986 60.235-60.235s-26.985-60.236-60.235-60.236z\" p-id=\"26012\" fill=\"{{color}}\"></path></svg>", "time-night": "<svg t=\"1591350675688\"  viewBox=\"0 0 1025 1024\" version=\"1.1\" xmlns=\"http://www.w3.org/2000/svg\" p-id=\"28653\" width=\"10\" height=\"10\"  style=\"display: inline\"><path d=\"M784.896 767.488c-291.84 0-528.384-236.544-528.384-528.384 0-81.92 19.456-159.744 52.736-228.864C132.608 95.744 10.24 275.968 10.24 485.376 10.24 777.216 246.784 1013.76 538.624 1013.76c209.408 0 390.144-122.368 475.136-299.008-69.12 33.28-146.944 52.736-228.864 52.736z m-246.272 176.128c-252.416 0-457.728-205.312-457.728-457.728 0-111.104 38.912-214.528 107.52-294.912-1.536 16.384-2.048 32.256-2.048 48.64 0 330.24 268.288 598.528 598.528 598.528 16.384 0 32.256-0.512 48.64-2.048-80.896 68.096-184.32 107.52-294.912 107.52z m127.488-633.344l65.536-32.256 65.536 32.256-9.216-75.264 49.152-55.296-70.656-14.336-34.816-66.56-34.816 66.56-70.656 14.336 49.152 55.296-9.216 75.264zM441.344 432.64l43.52-21.504 43.52 21.504-6.144-50.176 32.768-36.864-47.616-9.728-22.528-44.032-23.04 44.032-47.104 9.728 32.768 36.864-6.144 50.176z m313.344 79.872l-23.04-44.032-23.04 44.032-47.104 9.728 32.768 36.864-6.144 50.176 43.52-21.504 43.52 21.504-6.144-50.176 32.768-36.864-47.104-9.728z\" p-id=\"28654\" fill=\"{{color}}\"></path></svg>", "time-noon": "<svg t=\"1591350817881\"  viewBox=\"0 0 1024 1024\" version=\"1.1\" xmlns=\"http://www.w3.org/2000/svg\" p-id=\"29283\" width=\"10\" height=\"10\"  style=\"display: inline\"><path d=\"M512 272.965905c-135.175679 0-245.151419 109.980857-245.151419 245.152443 0 135.175679 109.976764 245.156536 245.151419 245.156536 135.176702 0 245.156536-109.98188 245.156536-245.156536 0-135.171586-109.979834-245.152443-245.156536-245.152443z m0 416.114163c-94.273107 0-170.956603-76.685543-170.956603-170.96172 0-94.2772 76.683497-170.957627 170.956603-170.957627 94.2772 0 170.962743 76.680427 170.962743 170.957627 0 94.276177-76.685543 170.96172-170.962743 170.96172zM475.28582 65.290005h73.427336v159.101601h-73.427336V65.290005z m0 746.559177h73.427336v146.859789h-73.427336V811.849182z m214.111473-529.185404L801.897529 170.163541l51.92358 51.92358-112.500237 112.500237-51.923579-51.92358zM170.167634 801.897529l103.84409-103.847159 51.92358 51.92358-103.84716 103.847159-51.92051-51.92358z m629.439736-326.611709H958.708971v73.427336H799.60737v-73.427336z m-734.317365 0h146.864906v73.427336H65.290005v-73.427336z m624.107288 266.045286l51.923579-51.92358 112.500237 112.500237-51.92358 51.923579-112.500236-112.500236zM170.162518 222.092237l51.924603-51.923579 103.84716 103.847159-51.92358 51.92358-103.848183-103.84716z m0 0\" p-id=\"29284\" fill=\"{{color}}\"></path></svg>", "time-placeholder": "<svg t=\"1591350675688\"  viewBox=\"0 0 1025 1024\" version=\"1.1\" xmlns=\"http://www.w3.org/2000/svg\" p-id=\"28653\" width=\"10\" height=\"10\" style=\"display: inline\"></svg>", "time-pre-dawn": "<svg t=\"1591350196611\"  viewBox=\"0 0 1024 1024\" version=\"1.1\" xmlns=\"http://www.w3.org/2000/svg\" p-id=\"24683\" width=\"10\" height=\"10\"  style=\"display: inline\"><path d=\"M171.605333 622.933333a341.333333 341.333333 0 1 1 680.789334 0h150.186666a21.333333 21.333333 0 1 1 0 42.666667H21.418667a21.333333 21.333333 0 1 1 0-42.666667h150.229333z m637.994667 0a298.666667 298.666667 0 1 0-595.2 0h595.2z\" fill=\"{{color}}\" p-id=\"24684\"></path></svg>", "time-sunrise": "<svg t=\"1591350273094\"  viewBox=\"0 0 1024 1024\" version=\"1.1\" xmlns=\"http://www.w3.org/2000/svg\" p-id=\"24973\" width=\"10\" height=\"10\"  style=\"display: inline\"><path d=\"M512 409.6c121.6 0 220.8 99.2 220.8 220.8 0 9.6-1.6 19.2-3.2 32l-6.4 36.8h152v8H145.6v-8h152l-6.4-36.8c-1.6-12.8-3.2-22.4-3.2-32 3.2-121.6 102.4-220.8 224-220.8m0-32c-139.2 0-252.8 113.6-252.8 252.8 0 12.8 1.6 24 3.2 36.8H131.2c-9.6 0-17.6 8-17.6 17.6v36.8c0 9.6 8 17.6 17.6 17.6h760c9.6 0 17.6-8 17.6-17.6v-36.8c0-9.6-8-17.6-17.6-17.6h-129.6c1.6-11.2 3.2-24 3.2-36.8 0-140.8-113.6-252.8-252.8-252.8zM817.6 329.6l6.4 6.4-57.6 57.6-6.4-6.4 57.6-57.6m0-38.4c-4.8 0-9.6 1.6-12.8 4.8l-76.8 76.8c-6.4 6.4-6.4 19.2 0 25.6l25.6 25.6c3.2 3.2 8 4.8 12.8 4.8s9.6-1.6 12.8-4.8l76.8-76.8c6.4-6.4 6.4-19.2 0-25.6l-25.6-25.6c-3.2-3.2-8-4.8-12.8-4.8zM516.8 211.2v81.6h-8v-81.6h8m12.8-32h-36.8c-9.6 0-17.6 8-17.6 17.6v108.8c0 9.6 8 17.6 17.6 17.6h36.8c9.6 0 17.6-8 17.6-17.6v-108.8c1.6-9.6-6.4-17.6-17.6-17.6zM232 828.8h560M792 844.8h-560c-9.6 0-16-6.4-16-16s6.4-16 16-16h561.6c9.6 0 16 6.4 16 16s-8 16-17.6 16zM233.6 308.8l57.6 57.6-6.4 6.4-57.6-57.6 6.4-6.4m0-36.8c-4.8 0-9.6 1.6-12.8 4.8l-25.6 25.6c-6.4 6.4-6.4 19.2 0 25.6l76.8 76.8c3.2 3.2 8 4.8 12.8 4.8s9.6-1.6 12.8-4.8l25.6-25.6c6.4-6.4 6.4-19.2 0-25.6l-76.8-76.8c-3.2-3.2-8-4.8-12.8-4.8z\" fill=\"{{color}}\" p-id=\"24974\"></path></svg>", "upload": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" width=\"30\" height=\"30\" fill=\"none\" color=\"#707070\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\">\r\n  <circle cx=\"12\" cy=\"12\" r=\"10\"/>\r\n  <path d=\"M12 16V7m0 0-3.5 3.5M12 7l3.5 3.5\"/>\r\n</svg>", "user": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" width=\"30\" height=\"30\" fill=\"none\" color=\"#707070\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\">\r\n  <circle cx=\"12\" cy=\"12\" r=\"10\"/>\r\n  <circle cx=\"12\" cy=\"9\" r=\"3\"/>\r\n  <path d=\"M6.8 18.2c.8-2.4 2.8-4 5.2-4s4.4 1.6 5.2 4\"/>\r\n</svg>" };
  const ArtitalkSvg = {
      render: function (name, values) {
          const svg = ArtitalkSvgAssets[name];
          if (!svg)
              return '';
          return svg.replace(/\{\{([a-zA-Z0-9_]+)\}\}|currentColor/g, function (placeholder, key) {
              if (placeholder === 'currentColor')
                  return values && values.color ? values.color : placeholder;
              return values && typeof values[key] !== 'undefined' ? values[key] : '';
          });
      }
  };
  ;
  const ArtitalkTemplates = { "main": "<div id=\"artitalk_part1\">\r\n  <div id=\"shuoshuo_content\">\r\n    <div id=\"ccontent\"></div>\r\n    <div id=\"readButton\"><center><button id=\"readmore\" class=\"at_button\" style=\"margin-bottom: 15px; display: none\">{{loadMore}}</button></center></div>\r\n  </div>\r\n  <div id=\"shuoshuo_input\" class=\"shuoshuo_active\" style=\"display: none\">\r\n    <div id=\"shuoshuo_edit\">\r\n      <textarea class=\"shuoshuo_text\" oninput=\"preview()\" id=\"neirong\" placeholder=\"{{shuoPla}}\" style=\"background-image: url({{bgImg}}); z-index: 0\"></textarea>\r\n      <span id=\"drag_area\" class=\"z-index: -1;\"></span>\r\n    </div>\r\n    <div id=\"shuoshuo_parttwo\" class=\"shuoshuo_parttwo\">\r\n      <div id=\"shuoshuo_emoji_Tieba\" class=\"shuoshuo_emoji\" style=\"display: none\"></div>\r\n      <div id=\"shuoshuo_emoji_BiliBili\" class=\"shuoshuo_emoji\" style=\"display: none\"></div>\r\n      <div id=\"shuoshuo_emoji_QQ\" class=\"shuoshuo_emoji\" style=\"display: none\"></div>\r\n      <div id=\"shuoshuo_emoji_custom\" class=\"shuoshuo_emoji\" style=\"display: none\"></div>\r\n      <div id=\"shuoshuo_emojiswitch\" class=\"shuoshuo_emojiswitch\" style=\"display: none\">\r\n        <div id=\"switch_1\" class=\"shuoshuo_emoji_part zuiliangdezai\">Tieba</div><div id=\"switch_2\" class=\"shuoshuo_emoji_part\">BiliBili</div><div id=\"switch_3\" class=\"shuoshuo_emoji_part\">QQ</div><div id=\"switch_4\" class=\"shuoshuo_emoji_part\">Custom</div>\r\n      </div>\r\n      <div id=\"preview\" class=\"preview_now\"></div>\r\n    </div>\r\n    <div class=\"shuoshuo_submit\"><div class=\"shuoshuo_row\">\r\n      <input class=\"artitalk_child shuoshuo_inputs\" style=\"display: none\" id=\"email\" value=\"\" placeholder=\"{{avatarUrl}}\">\r\n      <input class=\"artitalk_child shuoshuo_inputs\" style=\"display: none\" id=\"commentNick\" value=\"\" placeholder=\"{{avatarUrl}}\">\r\n      <input id=\"momentide-honeypot\" value=\"\" tabindex=\"-1\" autocomplete=\"off\" aria-hidden=\"true\" style=\"position: absolute; left: -10000px; width: 1px; height: 1px\">\r\n      <div id=\"momentide-turnstile\" class=\"artitalk_child\" style=\"display: none\"></div>\r\n      <div class=\"artitalk_child\"><button class=\"at_button\" id=\"atSave\" style=\"float: right\">{{publish}}</button><button class=\"at_button\" id=\"commentSave\" style=\"display: none; float: right\">{{publish}}</button><button class=\"at_button\" id=\"atPreview\" style=\"float: right\">{{preview}}</button><button class=\"at_button\" id=\"loadEmoji\" style=\"float: right\">{{emoji}}</button></div>\r\n    </div></div>\r\n  </div>\r\n</div>\r\n<div class=\"power\">\r\n  <div style=\"font-size: 25px; display: none; cursor: pointer\" id=\"pubComment\">{{publishSvg}}</div><div style=\"font-size: 25px; display: inline; cursor: pointer\" id=\"pubShuo\" title=\"{{postTalk}}\">{{publishSvg}}</div><div style=\"font-size: 25px; display: inline; cursor: pointer\" id=\"switchUser\" title=\"{{login}}\">{{userSvg}}</div><div style=\"font-size: 25px; display: {{uploadDisplay}}; cursor: pointer\" id=\"uploadSource\" title=\"{{add}}\">{{uploadSvg}}</div><br>Powered By <a href=\"https://github.com/HappySeashell/momentide\" target=\"_blank\" rel=\"noopener\">Momentide</a><br>{{version}}\r\n</div>\r\n<input type=\"file\" id=\"realUpload\" onchange=\"atEvery.prototype.beginUpload(this.files[0])\" style=\"width: 0; height: 0; display: none\">\r\n", "lazy": "<div id=\"lazy\"><div class=\"preloader\" style=\"opacity: 1\">{{sunSvg}}{{cloudSvg}}<div class=\"rain\"><span class=\"drop\"></span><span class=\"drop\"></span><span class=\"drop\"></span><span class=\"drop\"></span><span class=\"drop\"></span><span class=\"drop\"></span><span class=\"drop\"></span><span class=\"drop\"></span><span class=\"drop\"></span><span class=\"drop\"></span></div><div class=\"artitalk_loading_text\" id=\"loading_txt\">{{loading}}</div></div></div>\r\n", "operator": "<div id=\"shade\" class=\"c1\" style=\"display: none\"></div>\r\n<div id=\"shuoshuo-modal\" class=\"c2\" style=\"display: none\"><center><p>{{username}}：<input type=\"text\" class=\"shuoshuo_input_log\" id=\"username\"></p><p>{{password}}：<input type=\"password\" class=\"shuoshuo_input_log\" id=\"pwd\"></p><p><input type=\"button\" value=\"{{login}}\" class=\"at_button\" id=\"login\">&nbsp;&nbsp;&nbsp;&nbsp;<input type=\"button\" value=\"{{cancel}}\" class=\"at_button\" id=\"celLogin\"></p></center><center><div id=\"logw\" style=\"color: red\"></div></center></div>\r\n<div id=\"userinfo\" class=\"c2\" style=\"display: none\"><center><p><div id=\"status\"></div></p><p><label for=\"userBackgroundColor\">{{backgroundColor}}：</label><input type=\"color\" id=\"userBackgroundColor\" class=\"user-background-color\" aria-label=\"{{backgroundColor}}\"><input type=\"button\" class=\"at_button\" value=\"{{save}}\" id=\"saveUserBackgroundColor\"></p><p id=\"userBackgroundColorStatus\" class=\"user-color-status\" aria-live=\"polite\"></p><p><input type=\"button\" class=\"at_button\" value=\"{{confirm}}\" id=\"hideuser\">&nbsp;&nbsp;&nbsp;&nbsp;<input id=\"tui\" type=\"button\" value=\"{{signOut}}\" class=\"at_button\" style=\"display: none\" onclick=\"Logout();\"></p></center></div>\r\n<div id=\"shanchu\" class=\"c2\" style=\"display: none\"><center><p>{{deleteSuccess}}</p><p><input type=\"button\" class=\"at_button\" value=\"{{confirm}}\" id=\"deleteSus\"></p></center></div>\r\n<div id=\"shanchur\" class=\"c2\" style=\"display: none\"><center><p>{{confirmDelete}}</p><p><div id=\"delete1\"></div></p></center></div>\r\n<div id=\"clickForPreview\"></div>\r\n", "talk": "<li><span class=\"shuoshuo_author_img\" onclick='atEvery.prototype.atEdit(\"{{id}}\")'><img id=\"atAvatar{{id}}\" src=\"{{avatar}}\" class=\"artitalk_avatar gallery-group-img\" width=\"48\" height=\"48\"></span><span class=\"cbp_tmlabel\" id=\"atId{{id}}\"{{userBackgroundAttributes}}><div {{hideIcon}}id=\"operate{{id}}\" class=\"delete_right\">{{deleteSvg}}</div><div id=\"forEdit{{id}}\">{{content}}</div><p class=\"shuoshuo_time\"><span>{{osSvg}}{{os}}</span><span>&nbsp;&nbsp;{{timeSvg}}{{date}} {{time}}</span><span style=\"float: right\"><span style=\"{{commentDisplay}};vertical-align:top\" onclick='atEvery.prototype.commentInit(\"{{id}}\")' id=\"atCoInit{{id}}\">{{commentSvg}}<span style=\"padding: 0 0 0 8px; color: {{color3}}\" id=\"coValue{{id}}\">loading</span></span>&nbsp;<span style=\"vertical-align:top\" id=\"{{id}}\"></span></span></p></span></li>\r\n", "emptyTalk": "<ul class=\"cbp_tmtimeline\" id=\"maina\"><li><span class=\"shuoshuo_author_img\"><img src=\"https://fastly.jsdelivr.net/gh/drew233/cdn/logol.png\" class=\"artitalk_avatar gallery-group-img\" width=\"48\" height=\"48\"></span><span class=\"cbp_tmlabel\"><p>{{emptyTalk}}</p><p class=\"shuoshuo_time\"><span>由Artitalk发表</span><span style=\"float:right\">{{timePlaceholderSvg}} 2020-04-10 20:35:25</span></p></span></li></ul>\r\n", "comment": "<li style=\"margin: 0 0 0 48px\"><span class=\"shuoshuo_author_img\"><img src=\"{{avatar}}\" class=\"artitalk_avatar gallery-group-img\" width=\"48\" height=\"48\"></span><span class=\"cbp_tmlabel\"{{userBackgroundAttributes}}><div>{{content}}</div><p class=\"shuoshuo_time\"><span>{{nickname}}</span><span>&nbsp;&nbsp;{{timeSvg}}{{date}} {{time}}{{replySvg}}</span></p></span></li>\r\n", "pinnedBadge": "<span class=\"at-pinned-badge\">{{label}}</span>\r\n", "pinButton": "<button type=\"button\" class=\"at-pin-button\" title=\"{{label}}\" onclick=\"atEvery.prototype.togglePin('{{id}}', {{isPinned}})\">{{label}}</button>\r\n", "reply": "<span style=\"float: right\"{{clickHandler}}>{{replySvg}}</span>\r\n", "focusedTalk": "<ul class=\"cbp_tmtimeline\" id=\"maina\"><li><span class=\"shuoshuo_author_img\"><img src=\"{{avatar}}\" class=\"artitalk_avatar gallery-group-img\" width=\"48\" height=\"48\"></span><span class=\"cbp_tmlabel\"{{userBackgroundAttributes}}>{{content}}</span></li></ul>\r\n", "endOfList": "已经到底了哦~\r\n", "timeline": "<ul class=\"cbp_tmtimeline\" id=\"maina\">\r\n", "editTalk": "<ul class=\"cbp_tmtimeline\" id=\"maina\"><li><span class=\"shuoshuo_author_img\"><img src=\"https://fastly.jsdelivr.net/gh/drew233/cdn/logol.png\" class=\"artitalk_avatar gallery-group-img\" width=\"48\" height=\"48\"></span><span class=\"cbp_tmlabel\"><p>{{editInstructions}}</p><p class=\"shuoshuo_time\"><span>由Artitalk发表</span><span style=\"float:right\">{{timePlaceholderSvg}} 2020-04-10 20:35:25</span></p></span></li></ul>\r\n", "loginRequired": "<center><pre><code>{{message}}</code></pre></center>\r\n", "deleteActions": "<input type=\"button\" class=\"at_button\" value=\"{{confirm}}\" id=\"Delete\"><input type=\"button\" class=\"at_button\" value=\"{{cancel}}\" id=\"cancelDelete\">\r\n" };
  ArtitalkTemplates.render = function (name, values) {
      return ArtitalkTemplates[name].replace(/{{([A-Za-z0-9]+)}}/g, function (_placeholder, key) {
          const value = values[key] == null ? '' : String(values[key]);
          if (key === 'id' && !/^[a-zA-Z0-9_-]+$/.test(value))
              return '';
          if (key === 'avatar' && !/^(https?:|\/)/i.test(value))
              return '';
          if (['nickname', 'os', 'avatar'].includes(key)) {
              return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
          }
          return value;
      });
  };
  ;
  const ArtitalkI18n = (function () {
      function normalizeLanguage(language) { return typeof language === 'string' && ArtitalkLocales[language] ? language : 'zh'; }
      function getMessages(language) { return ArtitalkLocales[normalizeLanguage(language)]; }
      function translateEmojis(content, customEmojis, markdown = false) { if (typeof content === 'undefined')
          return; let translatedContent = content; [atEmojiQQ, atEmojiTB, atEmojiBB, customEmojis || {}].forEach(function (set) { for (const key in set) {
          const token = '[' + key + ']';
          const image = markdown ? '![emoji](' + encodeURI(set[key]).replace(/\)/g, '%29') + ')' : "<img class='atemoji gallery-group-img' src='" + set[key] + "'/>";
          translatedContent = translatedContent.split(token).join(image);
      } }); return translatedContent; }
      return { normalizeLanguage: normalizeLanguage, getMessages: getMessages, translateEmojis: translateEmojis };
  }());
  ;
  'use strict';
  const ArtitalkDom = {
      byId: function (id) {
          return document.getElementById(id);
      },
      show: function (id) {
          const ele = this.byId(id);
          if (!ele)
              return;
          ele.style.display = '';
      },
      hide: function (id) {
          const ele = this.byId(id);
          if (!ele)
              return;
          ele.style.display = 'none';
      },
      setHtml: function (id, html) {
          const ele = this.byId(id);
          if (!ele)
              return;
          ele.innerHTML = html;
      },
      html: function (id) {
          const ele = this.byId(id);
          return ele ? ele.innerHTML : '';
      },
      setValue: function (id, value) {
          const ele = this.byId(id);
          if (!ele || !('value' in ele))
              return;
          ele.value = value;
      },
      value: function (id) {
          const ele = this.byId(id);
          return ele && 'value' in ele && typeof ele.value === 'string' ? ele.value : '';
      },
      appendToBody: function (ele) {
          document.body.appendChild(ele);
      },
      appendToHead: function (ele) {
          document.head.appendChild(ele);
      },
      loadScript: function (src, onload) {
          const script = document.createElement('script');
          script.setAttribute('type', 'text/javascript');
          script.src = src;
          this.appendToBody(script);
          const legacyWindow = window;
          const legacyScript = script;
          if (legacyWindow.ActiveXObject || 'ActiveXObject' in window) {
              if (legacyScript.readyState) {
                  legacyScript.onreadystatechange = function () {
                      if (legacyScript.readyState === 'loaded' || legacyScript.readyState === 'complete') {
                          onload();
                      }
                  };
              }
              else {
                  script.onload = onload;
              }
          }
          else {
              script.onload = onload;
          }
          return script;
      }
  };
  function Logout() {
      ArtitalkData.logout().then(function () {
          location.reload();
      }).catch(function (error) {
          console.error('Momentide logout failed', error.message);
      });
  }
  function insertEmoji(str) {
      const now = ArtitalkDom.byId('neirong');
      if (!now || !('value' in now) || typeof now.value !== 'string' || !(now instanceof HTMLTextAreaElement || now instanceof HTMLInputElement))
          return;
      const nowlength = now.value.length;
      now.focus();
      const legacyDocument = document;
      if (typeof legacyDocument.selection !== 'undefined') {
          legacyDocument.selection.createRange().text = str;
      }
      else {
          const selectionStart = now.selectionStart || 0;
          now.value = now.value.substr(0, selectionStart) + str + now.value.substring(selectionStart, nowlength);
      }
      preview();
  }
  function preview() {
      const clickPre = ArtitalkDom.byId('clickForPreview');
      if (!clickPre)
          return;
      clickPre.click();
  }
  ;
  var ArtitalkSanitizer = (function () {
      const allowedTags = {
          a: ['href', 'title'],
          blockquote: [],
          br: [],
          code: [],
          del: [],
          s: [],
          em: [],
          h1: [], h2: [], h3: [], h4: [], h5: [], h6: [],
          hr: [],
          img: ['src', 'alt', 'title', 'width', 'height'],
          li: [],
          ol: ['start'],
          p: [],
          pre: [],
          strong: [],
          table: [],
          tbody: [],
          td: [],
          th: [],
          thead: [],
          tr: [],
          ul: [],
          video: ['src', 'poster', 'controls', 'width', 'height'],
          audio: ['src', 'controls'],
          source: ['src', 'type']
      };
      const discardTags = { base: true, embed: true, iframe: true, link: true, math: true, meta: true, object: true, script: true, style: true, svg: true };
      function isSafeUrl(value, image) {
          const url = String(value || '').trim();
          if (url === '' || /[\u0000-\u001F\u007F]/.test(url))
              return false;
          if (/^(https?:|mailto:|tel:|\/|#|\.\.?\/)/i.test(url))
              return true;
          return image && /^data:image\/(?:gif|jpe?g|png|webp);base64,[a-z0-9+/=\s]+$/i.test(url);
      }
      function sanitizeHtml(html) {
          const purified = purify_default.sanitize(String(html || ''), {
              ALLOWED_TAGS: Object.keys(allowedTags), ALLOW_DATA_ATTR: false, ALLOW_ARIA_ATTR: false
          });
          const parser = new DOMParser();
          const source = parser.parseFromString(purified, 'text/html');
          const output = document.createElement('div');
          function copyNodes(from, to) {
              Array.prototype.forEach.call(from.childNodes, function (node) {
                  if (node.nodeType === 3) {
                      to.appendChild(document.createTextNode(node.nodeValue || ''));
                      return;
                  }
                  if (node.nodeType !== 1)
                      return;
                  const element = node;
                  const tag = element.tagName.toLowerCase();
                  if (discardTags[tag])
                      return;
                  if (!Object.prototype.hasOwnProperty.call(allowedTags, tag)) {
                      copyNodes(node, to);
                      return;
                  }
                  const clean = document.createElement(tag);
                  allowedTags[tag].forEach(function (attribute) {
                      if (!element.hasAttribute(attribute))
                          return;
                      const value = element.getAttribute(attribute);
                      if (value === null)
                          return;
                      if ((attribute === 'href' && !isSafeUrl(value, false)) || ((attribute === 'src' || attribute === 'poster') && !isSafeUrl(value, tag === 'img')))
                          return;
                      clean.setAttribute(attribute, value);
                  });
                  if (tag === 'video' || tag === 'audio') {
                      clean.setAttribute('controls', '');
                      clean.setAttribute('preload', 'none');
                  }
                  copyNodes(node, clean);
                  to.appendChild(clean);
              });
          }
          copyNodes(source.body, output);
          return output.innerHTML;
      }
      const author = new MarkdownItCallable({ html: true });
      const guest = new MarkdownItCallable({ html: false });
      function markdownToHtml(markdown, administrator = false) {
          return sanitizeHtml((administrator ? author : guest).render(markdown));
      }
      return { sanitizeHtml: sanitizeHtml, markdownToHtml: markdownToHtml };
  }());
  ;
  'use strict';
  const ArtitalkTurnstile = (function () {
      let siteKey = '';
      let responseToken = '';
      let widgetId = '';
      let loading = false;
      function render(containerId) {
          const container = document.getElementById(containerId);
          if (!container || !siteKey || !window.turnstile)
              return;
          container.style.display = '';
          if (widgetId) {
              window.turnstile.reset(widgetId);
              return;
          }
          widgetId = window.turnstile.render(container, {
              sitekey: siteKey,
              callback: function (token) { responseToken = token; },
              'expired-callback': function () { responseToken = ''; },
              'error-callback': function () { responseToken = ''; }
          });
      }
      return {
          configure: function (value) { siteKey = value || ''; },
          show: function (containerId) {
              if (!siteKey)
                  return;
              if (window.turnstile) {
                  render(containerId);
                  return;
              }
              if (loading)
                  return;
              loading = true;
              const script = document.createElement('script');
              script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
              script.async = true;
              script.defer = true;
              script.onload = function () { loading = false; render(containerId); };
              document.head.appendChild(script);
          },
          token: function () { return responseToken; },
          reset: function () {
              responseToken = '';
              if (window.turnstile && widgetId)
                  window.turnstile.reset(widgetId);
          }
      };
  })();
  ;
  'use strict';
  const ArtitalkData = {
      ensureReady: function (config, callback) {
          if (window.AV) {
              callback();
              return;
          }
      },
      init: function (config) {
          if (config.serverURL !== '') {
              AV.init({
                  appId: config.appId,
                  appKey: config.appKey,
                  serverURL: config.serverURL
              });
          }
          else {
              AV.init({
                  appId: config.appId,
                  appKey: config.appKey
              });
          }
      },
      currentUser: function () {
          return AV.User.current();
      },
      login: function (username, password) {
          return AV.User.logIn(username, password);
      },
      logout: function () {
          return AV.User.logOut();
      },
      updateCurrentUser: function (attributes) {
          const currentUser = AV.User.current();
          if (!currentUser)
              return Promise.reject(new Error('User is not logged in'));
          if (typeof currentUser.set === 'function' && typeof currentUser.save === 'function') {
              Object.keys(attributes).forEach(function (key) {
                  currentUser.set(key, attributes[key]);
              });
              return currentUser.save();
          }
          currentUser.attributes = Object.assign({}, currentUser.attributes, attributes);
          if (window.sessionStorage)
              window.sessionStorage.setItem('artitalk:currentUser', JSON.stringify(currentUser));
          return Promise.resolve(currentUser);
      },
      createTalk: function () {
          const Shuoshuo = AV.Object.extend('shuoshuo');
          return new Shuoshuo();
      },
      talkById: function (id) {
          return AV.Object.createWithoutData('shuoshuo', id);
      },
      commentById: function () {
          const Comment = AV.Object.extend('atComment');
          return new Comment();
      },
      queryTalks: function (pageSize, pageNum) {
          function sortTalks(talks) {
              return talks.sort(function (first, second) {
                  const firstPinned = first.attributes.isPinned === true ? 1 : 0;
                  const secondPinned = second.attributes.isPinned === true ? 1 : 0;
                  if (firstPinned !== secondPinned)
                      return secondPinned - firstPinned;
                  return new Date(second.createdAt).getTime() - new Date(first.createdAt).getTime();
              });
          }
          const query = new AV.Query('shuoshuo');
          query.descending('isPinned');
          query.addDescending('createdAt');
          query.limit(pageSize);
          query.skip(pageSize * pageNum);
          return query.find().catch(function (error) {
              if (!/Unsupported order field/.test(error.message || ''))
                  throw error;
              const legacyQuery = new AV.Query('shuoshuo');
              legacyQuery.descending('createdAt');
              legacyQuery.limit(1000);
              return legacyQuery.find().then(function (talks) {
                  return sortTalks(talks).slice(pageSize * pageNum, pageSize * (pageNum + 1));
              });
          });
      },
      queryTalkById: function (id) {
          const query = new AV.Query('shuoshuo');
          query.equalTo('objectId', id);
          return query.find();
      },
      queryComments: function (talkId) {
          const query = new AV.Query('atComment');
          query.equalTo('atId', talkId);
          query.descending('createdAt');
          return query.find();
      }
  };
  ;
  function Artitalk(options) {
      return new atEvery(options);
  }
  var atEvery = function (option) {
      const root = this;
      root.init(option);
      return root;
  };
  atEvery.prototype.init = function (option) {
      const root = this;
      root.config = option || {};
      ArtitalkData.ensureReady(option, function () {
          !!option && root._init();
      });
      return root;
  };
  ;
  const requiredElement = (id) => {
      const element = document.getElementById(id);
      if (!element)
          throw new Error(`Artitalk element not found: ${id}`);
      return element;
  };
  atEvery.prototype._init = function () {
      const root = this;
      let { appId, appKey, lang, pageSize, atEmoji, bgImg, motion, cssUrl, shuoPla, avatarPla, serverURL, turnstileSiteKey, mediaUploadEnabled, color1, color2, color3, blackAndWhiteTheme, onLogin, onShuoPublished, onCommentsPublished } = root.config;
      lang = ArtitalkI18n.normalizeLanguage(lang);
      const { authorPrefix, authorSuffix, loadMore, preview, publish, loggedIn, confirm, signOut, username, password, login, cancel, postTalk, addMedia, uploadFailed, loginRequired, contentRequired, loginFailed, avatarUrl, confirmDelete, deleteSuccess, dragMediaHere, emoji, remove, emptyTalk, uploading, image, music, video, add, imageSizeError, musicSizeError, videoSizeError, imageFormatError, audioFormatError, videoFormatError, uploadInProgress, loading, usernameRequired, passwordRequired, editInstructions, save, comments, email, nickname, credentialsMismatch, loginRequestError, userNotFound, tooManyLoginAttempts, backgroundColor, colorSaved } = ArtitalkI18n.getMessages(lang);
      bgImg = typeof (bgImg) === 'undefined' || bgImg === '' ? 'https://fastly.jsdelivr.net/gh/drew233/cdn/20200409110727.webp' : bgImg;
      let atEmojiDefault = '';
      for (const key in atEmoji) {
          atEmojiDefault = atEmojiDefault + "<img alt='[" + key + "]' title='" + key + "' onclick='insertEmoji(\"[" + key + "]\")' class='atemoji gallery-group-img' src='" + atEmoji[key] + "'/>";
      }
      shuoPla = typeof (shuoPla) === 'undefined' ? '' : shuoPla;
      avatarPla = typeof (avatarPla) === 'undefined' ? '' : avatarPla;
      color1 = typeof (color1) === 'undefined' || color1 === '' ? 'RGBA(255, 125, 73, 0.75)' : color1;
      color2 = typeof (color2) === 'undefined' || color2 === '' ? '#9BCD9B' : color2;
      color3 = typeof (color3) === 'undefined' || color3 === '' ? 'white' : color3;
      pageSize = typeof (pageSize) === 'undefined' ? '5' : pageSize;
      blackAndWhiteTheme = typeof (blackAndWhiteTheme) === 'undefined' ? false : blackAndWhiteTheme;
      onLogin = typeof (onLogin) === 'function' ? onLogin : function () { };
      onShuoPublished = typeof (onShuoPublished) === 'function' ? onShuoPublished : function () { };
      onCommentsPublished = typeof (onCommentsPublished) === 'function' ? onCommentsPublished : function () { };
      mediaUploadEnabled = mediaUploadEnabled === true;
      ArtitalkTurnstile.configure(turnstileSiteKey);
      const apiUrl = '';
      try {
          ArtitalkData.init({
              appId: appId,
              appKey: appKey,
              serverURL: serverURL
          });
      }
      catch (error) {
          const err = String(error);
          console.error(err);
          if (err.indexOf('appId is not defined') != -1) {
              console.log('appId没找到');
          }
          else if (err.indexOf('appKey is not defined') != -1) {
              console.log('appKey没找到');
          }
      }
      // In & Out
      function fadeIn(id) {
          ArtitalkDom.show(id);
      }
      function fadeOut(id) {
          ArtitalkDom.hide(id);
      }
      function Show() {
          fadeIn('shade');
          fadeIn('shuoshuo-modal');
      }
      function Hide() {
          fadeOut('shade');
          fadeOut('shuoshuo-modal');
      }
      // Load externally compiled styles when a stylesheet URL is configured.
      if (cssUrl && !document.getElementById('add-Artitalk-Style')) {
          const atStyle = document.createElement('link');
          atStyle.rel = 'stylesheet';
          atStyle.href = cssUrl;
          atStyle.id = 'add-Artitalk-Style';
          document.head.appendChild(atStyle);
      }
      const atHtml = ArtitalkTemplates.render('main', {
          loadMore,
          shuoPla,
          bgImg,
          avatarUrl,
          publish,
          preview,
          emoji,
          publishSvg: ArtitalkSvg.render('publish'),
          postTalk,
          userSvg: ArtitalkSvg.render('user'),
          login,
          uploadSvg: ArtitalkSvg.render('upload'),
          uploadDisplay: mediaUploadEnabled ? 'inline' : 'none',
          add,
          version: atVersion
      });
      let motionHtml = ArtitalkTemplates.render('lazy', {
          sunSvg: ArtitalkSvg.render('loading-sun'),
          cloudSvg: ArtitalkSvg.render('loading-cloud'),
          loading
      });
      const atOpHtml = ArtitalkTemplates.render('operator', {
          username,
          password,
          login,
          cancel,
          backgroundColor,
          save,
          confirm,
          signOut,
          deleteSuccess,
          confirmDelete
      });
      var atOp = document.createElement('div');
      atOp.id = 'operare_artitalk';
      document.body.append(atOp);
      requiredElement('operare_artitalk').innerHTML = atOpHtml;
      motionHtml = motion === 0 ? '' : motionHtml;
      requiredElement('artitalk_main').classList.toggle('artitalk-black-and-white', blackAndWhiteTheme);
      requiredElement('artitalk_main').innerHTML = motionHtml + atHtml;
      // 开始加载说说
      root.seeContent(0, root.config);
      const rmButton = requiredElement('readmore'); // readmore
      const pubButton = requiredElement('pubShuo'); // publish shuo
      const switchLogin = requiredElement('switchUser'); // login or exit
      const cancelLogin = requiredElement('celLogin'); // cancel Login
      const loginButton = requiredElement('login'); // Login
      const hideUser = requiredElement('hideuser');
      const userBackgroundColor = requiredElement('userBackgroundColor');
      const saveUserBackgroundColor = requiredElement('saveUserBackgroundColor');
      const userBackgroundColorStatus = requiredElement('userBackgroundColorStatus');
      const loadEmoji = requiredElement('loadEmoji'); // Loading emoji
      const switchTb = requiredElement('switch_1'); // Tieba emoji
      const switchBB = requiredElement('switch_2'); // BiliBili emoji
      const switchQQ = requiredElement('switch_3'); // QQ emoji
      const switchCustom = requiredElement('switch_4'); // custom emoji
      const beginPreview = requiredElement('atPreview'); // preview
      const clickPre = requiredElement('clickForPreview'); // preview
      const saveContent = requiredElement('atSave'); // savecontent
      const deleteSus = requiredElement('deleteSus'); // Delete successful
      const uploadSource = requiredElement('uploadSource'); // Upload image or video
      const realUpload = requiredElement('realUpload');
      realUpload.onchange = function () {
          const file = realUpload.files && realUpload.files[0];
          if (file)
              root.beginUpload(file);
      };
      let pNum = 0;
      rmButton.onclick = function () {
          pNum = pNum + 1;
          root.seeContent(pNum, root.config);
      };
      pubButton.onclick = function () {
          const currentUser = ArtitalkData.currentUser();
          if (currentUser) {
              if (requiredElement('shuoshuo_input').style.display === '') {
                  fadeOut('shuoshuo_input');
              }
              else {
                  fadeIn('shuoshuo_input');
              }
          }
          else {
              requiredElement('logw').innerHTML = ArtitalkTemplates.render('loginRequired', { message: loginRequired });
              Show();
          }
      };
      switchLogin.onclick = function () {
          requiredElement('logw').innerHTML = '';
          const currentUser = ArtitalkData.currentUser();
          fadeIn('shade');
          if (currentUser) {
              fadeIn('userinfo');
              requiredElement('status').textContent = loggedIn + ':\t' + currentUser.attributes.username;
              userBackgroundColor.value = currentUser.attributes.backgroundColor || getUserBackgroundColor(currentUser.id, color1, color2);
              userBackgroundColorStatus.innerHTML = '';
              fadeIn('tui');
          }
          else {
              fadeIn('tui');
              fadeIn('shuoshuo-modal');
              Show();
          }
      };
      cancelLogin.onclick = function () {
          Hide();
      };
      loginButton.onclick = function () {
          const passWord = requiredElement('pwd').value;
          requiredElement('logw').style.color = 'black';
          requiredElement('logw').innerHTML = 'loading...';
          if (passWord === '') {
              requiredElement('logw').style.color = 'red';
              requiredElement('logw').innerHTML = passwordRequired;
              return;
          }
          const userName = requiredElement('username').value;
          if (userName === '') {
              requiredElement('logw').style.color = 'red';
              requiredElement('logw').innerHTML = usernameRequired;
              return;
          }
          ArtitalkData.login(userName, passWord).then((user) => {
              requiredElement('ccontent').innerHTML = '';
              requiredElement('neirong').value = '';
              fadeIn('lazy');
              root.seeContent(0, root.config);
              Hide();
              onLogin(userName);
          }, (error) => {
              let errLogin = error.message;
              requiredElement('logw').style.color = 'red';
              // console.log(errLogin);
              if (errLogin.indexOf('mismatch') != -1) {
                  errLogin = credentialsMismatch;
              }
              else if (errLogin.indexOf('terminated') != -1) {
                  errLogin = loginRequestError;
              }
              else if (errLogin.indexOf('Could not find user.') != -1) {
                  errLogin = userNotFound;
              }
              else if (errLogin.indexOf('Please try later or reset your password.') != -1) {
                  errLogin = tooManyLoginAttempts;
              }
              requiredElement('logw').innerHTML = errLogin;
          });
      };
      hideUser.onclick = function () {
          fadeOut('shade');
          fadeOut('userinfo');
      };
      saveUserBackgroundColor.onclick = function () {
          const selectedColor = userBackgroundColor.value;
          saveUserBackgroundColor.disabled = true;
          ArtitalkData.updateCurrentUser({ backgroundColor: selectedColor }).then(function () {
              userBackgroundColorStatus.innerHTML = colorSaved;
              requiredElement('ccontent').innerHTML = '';
              root.seeContent(0, root.config);
          }).catch(function (error) {
              userBackgroundColorStatus.innerHTML = error.message;
          }).then(function () {
              saveUserBackgroundColor.disabled = false;
          });
      };
      loadEmoji.onclick = function () {
          requiredElement('switch_1').classList.add('zuiliangdezai');
          requiredElement('switch_2').classList.remove('zuiliangdezai');
          requiredElement('switch_3').classList.remove('zuiliangdezai');
          requiredElement('switch_4').classList.remove('zuiliangdezai');
          if (requiredElement('shuoshuo_emojiswitch').style.display === 'none') {
              fadeIn('shuoshuo_emoji_Tieba');
              fadeIn('shuoshuo_emojiswitch');
              requiredElement('shuoshuo_emoji_BiliBili').innerHTML = atEmojiB;
              requiredElement('shuoshuo_emoji_Tieba').innerHTML = atEmojiT;
              requiredElement('shuoshuo_emoji_QQ').innerHTML = atEmojiQ;
              requiredElement('shuoshuo_emoji_custom').innerHTML = atEmojiDefault;
              requiredElement('shuoshuo_emojiswitch').classList.add('pingjun');
          }
          else {
              fadeOut('shuoshuo_emoji_Tieba');
              fadeOut('shuoshuo_emoji_BiliBili');
              fadeOut('shuoshuo_emoji_custom');
              fadeOut('shuoshuo_emoji_QQ');
              fadeOut('shuoshuo_emojiswitch');
              requiredElement('shuoshuo_emojiswitch').classList.remove('pingjun');
          }
      };
      switchTb.onclick = function () {
          switchTb.classList.add('zuiliangdezai');
          switchQQ.classList.remove('zuiliangdezai');
          switchBB.classList.remove('zuiliangdezai');
          switchCustom.classList.remove('zuiliangdezai');
          fadeIn('shuoshuo_emoji_Tieba');
          fadeOut('shuoshuo_emoji_QQ');
          fadeOut('shuoshuo_emoji_BiliBili');
          fadeOut('shuoshuo_emoji_custom');
      };
      switchQQ.onclick = function () {
          switchQQ.classList.add('zuiliangdezai');
          switchTb.classList.remove('zuiliangdezai');
          switchBB.classList.remove('zuiliangdezai');
          switchCustom.classList.remove('zuiliangdezai');
          fadeIn('shuoshuo_emoji_QQ');
          fadeOut('shuoshuo_emoji_Tieba');
          fadeOut('shuoshuo_emoji_BiliBili');
          fadeOut('shuoshuo_emoji_custom');
      };
      switchBB.onclick = function () {
          switchBB.classList.add('zuiliangdezai');
          switchQQ.classList.remove('zuiliangdezai');
          switchTb.classList.remove('zuiliangdezai');
          switchCustom.classList.remove('zuiliangdezai');
          fadeIn('shuoshuo_emoji_BiliBili');
          fadeOut('shuoshuo_emoji_QQ');
          fadeOut('shuoshuo_emoji_Tieba');
          fadeOut('shuoshuo_emoji_custom');
      };
      switchCustom.onclick = function () {
          switchCustom.classList.add('zuiliangdezai');
          switchQQ.classList.remove('zuiliangdezai');
          switchBB.classList.remove('zuiliangdezai');
          switchTb.classList.remove('zuiliangdezai');
          fadeIn('shuoshuo_emoji_custom');
          fadeOut('shuoshuo_emoji_QQ');
          fadeOut('shuoshuo_emoji_BiliBili');
          fadeOut('shuoshuo_emoji_Tieba');
      };
      beginPreview.onclick = function () {
          clickPre.click();
          const preCon = requiredElement('preview');
          if (preCon.className.indexOf('preview_now') !== -1) {
              preCon.classList.remove('preview_now');
          }
          else {
              preCon.classList.add('preview_now');
          }
      };
      saveContent.onclick = function save() {
          const currentUser = ArtitalkData.currentUser();
          if (!currentUser) {
              pubButton.click();
              return;
          }
          let shuoshuoContent = requiredElement('neirong').value;
          if (shuoshuoContent === '')
              throw '说说内容不能为空';
          const atObject = ArtitalkData.createTalk();
          const shuoshuoContentMd = shuoshuoContent;
          atObject.set('atContentMd', shuoshuoContentMd);
          shuoshuoContent = ArtitalkI18n.translateEmojis(shuoshuoContent, atEmoji) || '';
          const shuoshuoContentHtml = ArtitalkSanitizer.markdownToHtml(shuoshuoContent, true);
          const atAvatar = typeof (currentUser.attributes.img) === 'undefined' ? 'https://fastly.jsdelivr.net/gh/drew233/cdn/logol.png' : currentUser.attributes.img;
          // alert(deFaultavatar);
          const userClient = new Client();
          // console.log("Engine ：" + client.engine.name + " " + client.engine.version);
          // console.log("Browser：" + client.browser.name + " " + client.browser.version);
          // console.log("System ：" + client.system.name + " " + client.system.version);
          const userOs = userClient.system.name;
          atObject.set('atContentHtml', shuoshuoContentHtml);
          atObject.set('userOs', userOs);
          atObject.set('avatar', atAvatar);
          atObject.set('authorId', currentUser.id);
          atObject.set('authorName', currentUser.attributes.username);
          atObject.set('authorColor', currentUser.attributes.backgroundColor || '');
          fadeIn('lazy');
          atObject.save().then(function (res) {
              requiredElement('ccontent').innerHTML = '';
              requiredElement('neirong').value = '';
              fadeOut('preview');
              root.seeContent(0, root.config);
              fadeOut('shuoshuo_input');
              onShuoPublished(currentUser.attributes.username || '', shuoshuoContent);
          });
      };
      clickPre.onclick = function () {
          let unPre = requiredElement('neirong').value;
          const authorPreview = !!ArtitalkData.currentUser() && requiredElement('commentSave').style.display === 'none';
          unPre = ArtitalkI18n.translateEmojis(unPre, atEmoji, !authorPreview) || '';
          const finishPre = ArtitalkSanitizer.markdownToHtml(unPre, authorPreview);
          requiredElement('preview').innerHTML = finishPre;
      };
      deleteSus.onclick = function () {
          fadeOut('shanchu');
          fadeOut('shade');
          fadeIn('lazy');
          requiredElement('ccontent').innerHTML = '';
          root.seeContent(0, root.config);
      };
      uploadSource.onclick = function () {
          function Show() {
              fadeIn('shade');
              fadeIn('shuoshuo-modal');
          }
          const currentUser = ArtitalkData.currentUser();
          if (currentUser) {
              // console.log(currentUser);
          }
          else {
              requiredElement('logw').innerHTML = ArtitalkTemplates.render('loginRequired', { message: loginRequired });
              Show();
              return;
          }
          requiredElement('realUpload').click();
      };
      // function beginUpload(file){
      //     console.log(file.files);
      // }
      atEvery.prototype.delete = function (id) {
          function fadeOut(id) {
              ArtitalkDom.hide(id);
          }
          function fadeIn(id) {
              ArtitalkDom.show(id);
          }
          const currentUser = ArtitalkData.currentUser();
          if (currentUser) {
              fadeIn('shade');
              fadeIn('shanchur');
              requiredElement('delete1').innerHTML = ArtitalkTemplates.render('deleteActions', { confirm, cancel });
          }
          else {
              const pubButton = requiredElement('pubShuo');
              pubButton.click();
              return;
          }
          const cancelDelete = requiredElement('cancelDelete');
          const rlyDelete = requiredElement('Delete');
          cancelDelete.onclick = function () {
              fadeOut('shade');
              fadeOut('shanchur');
          };
          rlyDelete.onclick = function () {
              // console.log(id);
              cancelDelete.click();
              fadeIn('lazy');
              const deletes = ArtitalkData.talkById(id);
              deletes.destroy().then(function (success) {
                  fadeIn('shade');
                  fadeIn('shanchu');
              }, function (error) {
                  console.log(error.rawMessage);
              });
          };
      };
  };
  ;
  atEvery.prototype.beginUpload = function (file) {
      const imageUpload = (this.config && this.config.imageUpload) || {};
      const uploadApi = imageUpload.api || 'https://s.ee/api/v1/file/upload';
      const tokenHeader = imageUpload.tokenHeader || 'Authorization';
      function Show() {
          fadeIn('shade');
          fadeIn('shuoshuo-modal');
      }
      const currentUser = ArtitalkData.currentUser();
      if (currentUser) {
          // console.log(currentUser);
      }
      else {
          // document.getElementById('logw').innerHTML= "<center><pre><code>" + text15 + "</code></pre></center>";
          Show();
          return;
      }
      if (!/\.(jpg|gif|jpeg|ico|png|svg|mp4|mov)$/.test(file.name)) {
          alert('不支持的文件类型，支持的文件格式有jpg|gif|jpeg|ico|png|svg|mp4|mov');
          return;
      }
      let fileType = '';
      const sourceSize = Number((file.size / 1024).toFixed(0));
      const sourceSizeLimit = 1024 * 50;
      if (sourceSize > sourceSizeLimit) {
          alert('资源上传最大限制为50M');
          return;
      }
      if (/\.(jpg|gif|jpeg|ico|png|svg)$/.test(file.name)) {
          fileType = 'image';
      }
      else if (/\.(mp4|mov)$/.test(file.name)) {
          fileType = 'video';
      }
      function fadeIn(id) {
          ArtitalkDom.show(id);
      }
      function fadeOut(id) {
          ArtitalkDom.hide(id);
      }
      fadeIn('lazy');
      const data = new FormData();
      data.append('file', file);
      const xhr = new XMLHttpRequest();
      xhr.withCredentials = false;
      xhr.addEventListener('readystatechange', function () {
          if (this.readyState === 4 && this.status === 200) {
              const sourceUrl = JSON.parse(this.responseText);
              // let Md = "![]("+imgUrl.data.url+")";
              let sourceMd = '';
              // insertEmoji(imgMd);
              if (fileType === 'video') {
                  sourceMd = '<video controls width="100%" height="auto"><source src="' + sourceUrl.data.url + '"></video>';
              }
              else if (fileType === 'image') {
                  sourceMd = '![](' + sourceUrl.data.url + ')';
              }
              insertEmoji(sourceMd);
              requiredElement('pubShuo').click();
              fadeOut('lazy');
          }
          else if (this.readyState === 4 && this.status === 500) {
              fadeOut('lazy');
          }
      });
      xhr.open('POST', uploadApi);
      const imgToken = currentUser.attributes.imgToken;
      if (imgToken !== undefined) {
          xhr.setRequestHeader(tokenHeader, imgToken);
      }
      xhr.send(data);
  };
  ;
  function getUserBackgroundColor(userKey, color1, color2) {
      const colors = [
          color1,
          color2,
          '#5b4b8a',
          '#266d7f',
          '#8a4f62',
          '#47715a',
          '#7b5a2e',
          '#3e6388',
          '#6b5a89',
          '#7c4f36'
      ];
      const key = String(userKey || 'artitalk');
      let hash = 0;
      for (let index = 0; index < key.length; index++) {
          hash = ((hash << 5) - hash) + key.charCodeAt(index);
          hash |= 0;
      }
      return colors[(hash >>> 0) % colors.length];
  }
  function getUserBackgroundAttributes(userKey, color1, color2, userColor) {
      const backgroundColor = userColor && /^#[a-f0-9]{6}$/i.test(userColor) ? userColor : getUserBackgroundColor(userKey, color1, color2);
      return ' data-user-background style="--artitalk-user-background:' + backgroundColor + '"';
  }
  function isCurrentUserAuthor(currentUser, authorId, avatar) {
      if (!currentUser)
          return false;
      const currentUserId = currentUser.id || currentUser.attributes.objectId;
      const currentUserAvatar = currentUser.attributes.img || 'https://fastly.jsdelivr.net/gh/drew233/cdn/logol.png';
      return authorId === currentUserId || (!authorId && avatar === currentUserAvatar);
  }
  atEvery.prototype.seeContent = function (pageNum, option) {
      const root = this;
      let mid = '';
      let { lang, pageSize, motion, atEmoji, color1, color2, color3, atComment, turnstileSiteKey, onCommentsPublished } = root.config;
      lang = ArtitalkI18n.normalizeLanguage(lang);
      const { authorPrefix, authorSuffix, loadMore, preview, publish, loggedIn, confirm, signOut, username, password, login, cancel, postTalk, addMedia, uploadFailed, loginRequired, contentRequired, loginFailed, avatarUrl, confirmDelete, deleteSuccess, dragMediaHere, emoji, remove, emptyTalk, uploading, image, music, video, add, imageSizeError, musicSizeError, videoFormatError, imageFormatError, audioFormatError, videoSizeError, uploadInProgress, loading, usernameRequired, passwordRequired, editInstructions, save, comments, email, nickname, credentialsMismatch, loginRequestError, userNotFound, tooManyLoginAttempts, pin, unpin, pinned, verificationRequired } = ArtitalkI18n.getMessages(lang);
      color1 = typeof (color1) === 'undefined' || color1 === '' ? 'RGBA(255, 125, 73, 0.75)' : color1;
      color2 = typeof (color2) === 'undefined' || color2 === '' ? '#9BCD9B' : color2;
      color3 = typeof (color3) === 'undefined' || color3 === '' ? 'white' : color3;
      pageSize = typeof (pageSize) === 'undefined' ? '5' : pageSize;
      onCommentsPublished = typeof (onCommentsPublished) === 'function' ? onCommentsPublished : function () { };
      function fadeIn(id) {
          ArtitalkDom.show(id);
      }
      function fadeOut(id) {
          ArtitalkDom.hide(id);
      }
      // console.log(option);
      fadeIn('lazy');
      let shuoNum = 0;
      const pinnedTalkIds = [];
      ArtitalkData.queryTalks(Number(pageSize), pageNum).then(function (shuoContent) {
          mid = '';
          shuoContent.forEach(function (atContent) {
              shuoNum = shuoNum + 1;
              // OS icon judge
              const atOs = atContent.attributes.userOs;
              let osSvg = '';
              switch (atOs) {
                  case 'windows':
                      osSvg = '' + ArtitalkSvg.render('os-windows', { color: color3 }) + '' + ' ';
                  case 'Android':
                      osSvg = '' + ArtitalkSvg.render('os-android', { color: color3 }) + '' + ' ';
                  case 'Linux':
                      osSvg = '' + ArtitalkSvg.render('os-linux', { color: color3 }) + '' + ' ';
                  case 'iOS':
                      osSvg = '' + ArtitalkSvg.render('os-apple', { color: color3 }) + '' + ' ';
                  case 'Max':
                      osSvg = '' + ArtitalkSvg.render('os-apple', { color: color3 }) + '' + ' ';
                  default:
                      osSvg = '' + ArtitalkSvg.render('os-unknown', { color: color3 }) + '' + ' ';
              }
              // Avatar init
              let shuoAvatar = atContent.attributes.avatar;
              shuoAvatar = typeof (shuoAvatar) === 'undefined' ? 'https://fastly.jsdelivr.net/gh/drew233/cdn/logol.png' : shuoAvatar;
              const currentUser = ArtitalkData.currentUser();
              const hideIcon = currentUser ? '' : 'style="display: none"';
              // Time process
              const timeForm = atContent.createdAt;
              const nowDate = new Date(timeForm);
              function timeFormat(time) {
                  return time < 10 ? '0' + time : time;
              }
              const resDate = nowDate.getFullYear() + '-' + timeFormat(nowDate.getMonth() + 1) + '-' + timeFormat(nowDate.getDate());
              const resTime = timeFormat(nowDate.getHours()) + ':' + timeFormat(nowDate.getMinutes()) + ':' + timeFormat(nowDate.getSeconds());
              const atHour = nowDate.getHours();
              let timeSvg = '';
              switch (timeSvg) {
                  case atHour >= 0 && atHour < 5:
                      timeSvg = '' + ArtitalkSvg.render('time-pre-dawn', { color: color3 }) + '' + ' ';
                  case atHour >= 5 && atHour < 6:
                      timeSvg = '' + ArtitalkSvg.render('time-sunrise', { color: color3 }) + '' + ' ';
                  case atHour >= 6 && atHour < 8:
                      timeSvg = '' + ArtitalkSvg.render('time-early-morning', { color: color3 }) + '' + ' ';
                  case atHour >= 8 && atHour < 11:
                      timeSvg = '' + ArtitalkSvg.render('time-morning', { color: color3 }) + '' + ' ';
                  case atHour >= 11 && atHour < 13:
                      timeSvg = '' + ArtitalkSvg.render('time-noon', { color: color3 }) + '' + ' ';
                  case atHour >= 13 && atHour < 17:
                      timeSvg = '' + ArtitalkSvg.render('time-afternoon', { color: color3 }) + '' + ' ';
                  case atHour >= 17 && atHour < 18:
                      timeSvg = '' + ArtitalkSvg.render('time-evening', { color: color3 }) + '' + ' ';
                  case atHour >= 18 && atHour < 21:
                      timeSvg = '' + ArtitalkSvg.render('time-night', { color: color3 }) + '' + ' ';
              }
              // Content process
              let atCommentTrue = '';
              if (atComment === 0) {
                  atCommentTrue = 'display: none';
              }
              const id = atContent.id;
              if (atContent.attributes.isPinned === true)
                  pinnedTalkIds.push(id);
              const shuoshuoPerContent = ArtitalkSanitizer.sanitizeHtml(atContent.attributes.atContentHtml);
              const commentSvg = '' + ArtitalkSvg.render('comment', { color: color3 }) + '';
              const authorKey = atContent.attributes.authorId || atContent.attributes.authorName || shuoAvatar;
              const authorColor = atContent.attributes.authorColor || (currentUser && isCurrentUserAuthor(currentUser, atContent.attributes.authorId, shuoAvatar) ? currentUser.attributes.backgroundColor : '');
              const userBackgroundAttributes = getUserBackgroundAttributes(authorKey, color1, color2, authorColor);
              const contengMid = ArtitalkTemplates.render('talk', {
                  id,
                  avatar: shuoAvatar,
                  userBackgroundAttributes,
                  hideIcon,
                  deleteSvg: ArtitalkSvg.render('delete', { color: color3, id }),
                  content: shuoshuoPerContent,
                  osSvg,
                  os: atOs,
                  timeSvg,
                  date: resDate,
                  time: resTime,
                  commentDisplay: atCommentTrue,
                  commentSvg,
                  color3
              });
              mid += contengMid;
          });
          let originString = requiredElement('ccontent').innerHTML;
          originString = originString === '' ? ArtitalkTemplates.render('timeline', {}) : originString;
          originString = originString.replace(/(.*)<\/ul>/, '$1 ');
          originString += mid + '</ul>';
          // console.log(originString);
          if (shuoNum === 0 && pageNum === 0) {
              originString = ArtitalkTemplates.render('emptyTalk', {
                  emptyTalk,
                  timePlaceholderSvg: ArtitalkSvg.render('time-placeholder')
              });
          }
          requiredElement('ccontent').innerHTML = originString;
          pinnedTalkIds.forEach(function (id) {
              const talk = document.getElementById('atId' + id);
              const controls = document.getElementById('operate' + id);
              if (talk)
                  talk.insertAdjacentHTML('afterbegin', ArtitalkTemplates.render('pinnedBadge', { label: pinned }));
              if (controls)
                  controls.insertAdjacentHTML('afterbegin', ArtitalkTemplates.render('pinButton', { id, isPinned: true, label: unpin }));
          });
          if (ArtitalkData.currentUser()) {
              shuoContent.forEach(function (talk) {
                  if (talk.attributes.isPinned === true)
                      return;
                  const controls = document.getElementById('operate' + talk.id);
                  if (controls)
                      controls.insertAdjacentHTML('afterbegin', ArtitalkTemplates.render('pinButton', { id: talk.id, isPinned: false, label: pin }));
              });
          }
          if (atComment !== 0) {
              shuoContent.forEach(function (count) {
                  const id = count.id;
                  ArtitalkData.queryComments(id).then(res => {
                      const countId = 'coValue' + id;
                      requiredElement(countId).innerHTML = String(res.length);
                  });
              });
          }
          fadeOut('lazy');
          if (shuoNum !== 0) {
              fadeIn('readmore');
          }
          else if (pageNum !== 0) {
              requiredElement('readButton').innerHTML = ArtitalkTemplates.render('endOfList', {});
              requiredElement('readButton').style.opacity = '0.5';
          }
      });
      atEvery.prototype.atEdit = function (id) {
          function fadeIn(id) {
              ArtitalkDom.show(id);
          }
          function fadeOut(id) {
              ArtitalkDom.hide(id);
          }
          const currentuser = ArtitalkData.currentUser();
          if (!currentuser)
              return;
          fadeIn('lazy');
          ArtitalkData.queryTalkById(id).then(res => {
              res.forEach(function (atom) {
                  const originString = ArtitalkTemplates.render('editTalk', { editInstructions, timePlaceholderSvg: ArtitalkSvg.render('time-placeholder') });
                  requiredElement('ccontent').innerHTML = originString;
                  const changeId = requiredElement('atSave');
                  changeId.id = 'atEditsaveButton';
                  requiredElement('atEditsaveButton').innerHTML = save;
                  fadeOut('readmore');
                  changeId.setAttribute('onclick', 'atEvery.prototype.atEditsave("' + id + '")');
                  requiredElement('pubShuo').click();
                  requiredElement('neirong').value = atom.attributes.atContentMd || '';
                  fadeOut('lazy');
              });
          });
      };
      atEvery.prototype.togglePin = function (id, isPinned) {
          if (!ArtitalkData.currentUser())
              return;
          fadeIn('lazy');
          const talk = ArtitalkData.talkById(id);
          talk.set('isPinned', !isPinned);
          talk.save().then(function () {
              location.reload();
          }).catch(function () {
              fadeOut('lazy');
          });
      };
      atEvery.prototype.atEditsave = function (id) {
          fadeIn('lazy');
          const beginPreview = requiredElement('preview');
          beginPreview.onclick = function () {
              const preCon = requiredElement('preview');
              if (preCon.className.indexOf('preview_now') !== -1) {
                  preCon.classList.remove('preview_now');
              }
              else {
                  preCon.classList.add('preview_now');
              }
          };
          let shuoshuoContent = requiredElement('neirong').value;
          const shuoshuoContentMd = shuoshuoContent;
          const atEditOver = ArtitalkData.talkById(id);
          atEditOver.set('atContentMd', shuoshuoContentMd);
          shuoshuoContent = ArtitalkI18n.translateEmojis(shuoshuoContent, atEmoji) || '';
          if (shuoshuoContent === '') {
              location.reload();
              return;
          }
          const shuoshuoContentHtml = ArtitalkSanitizer.markdownToHtml(shuoshuoContent, true);
          atEditOver.set('atContentHtml', shuoshuoContentHtml);
          atEditOver.save().then(function () {
              location.reload();
          });
      };
      atEvery.prototype.saveComment = function (id, option) {
          requiredElement('shuoshuo_input').style.display = 'none';
          function fadeIn(id) {
              ArtitalkDom.show(id);
          }
          function fadeOut(id) {
              ArtitalkDom.hide(id);
          }
          fadeIn('lazy');
          let comContent = requiredElement('neirong').value;
          const atComment = ArtitalkData.commentById();
          comContent = ArtitalkI18n.translateEmojis(comContent, atEmoji, true) || '';
          const atCommentHtml = ArtitalkSanitizer.markdownToHtml(comContent);
          const currentUser = ArtitalkData.currentUser();
          const comEmail = requiredElement('email').value.trim().toLowerCase();
          let comNick = requiredElement('commentNick').value;
          const comEmailMd5 = md5(comEmail);
          if (!currentUser) {
              if (comNick === '' || comEmail === '') {
                  const contentInput = requiredElement('neirong');
                  contentInput.value = '昵称，邮箱均为必填项\n' + contentInput.value;
                  fadeOut('lazy');
                  return;
              }
              const verificationToken = ArtitalkTurnstile.token();
              if (turnstileSiteKey && !verificationToken) {
                  const contentInput = requiredElement('neirong');
                  contentInput.value = verificationRequired + '\n' + contentInput.value;
                  fadeOut('lazy');
                  return;
              }
              const randomId = window.crypto && typeof window.crypto.randomUUID === 'function'
                  ? window.crypto.randomUUID()
                  : Date.now().toString(36) + Math.random().toString(36).slice(2);
              atComment.set('_turnstileToken', verificationToken);
              atComment.set('_idempotencyKey', randomId);
              atComment.set('_honeypot', requiredElement('momentide-honeypot').value);
          }
          let atGravatar = 'https://cdn.staticdn.net/avatar/' + comEmailMd5 + '?d=mp&s=80';
          const nowDate = new Date();
          function timeFormat(time) {
              return time < 10 ? '0' + time : time;
          }
          const resDate = nowDate.getFullYear() + '-' + timeFormat(nowDate.getMonth() + 1) + '-' + timeFormat(nowDate.getDate());
          const resTime = timeFormat(nowDate.getHours()) + ':' + timeFormat(nowDate.getMinutes()) + ':' + timeFormat(nowDate.getSeconds());
          const atHour = nowDate.getHours();
          let timeSvg = '';
          switch (timeSvg) {
              case atHour >= 0 && atHour < 5:
                  timeSvg = '' + ArtitalkSvg.render('time-pre-dawn', { color: color3 }) + '' + ' ';
              case atHour >= 5 && atHour < 6:
                  timeSvg = '' + ArtitalkSvg.render('time-sunrise', { color: color3 }) + '' + ' ';
              case atHour >= 6 && atHour < 8:
                  timeSvg = '' + ArtitalkSvg.render('time-early-morning', { color: color3 }) + '' + ' ';
              case atHour >= 8 && atHour < 11:
                  timeSvg = '' + ArtitalkSvg.render('time-morning', { color: color3 }) + '' + ' ';
              case atHour >= 11 && atHour < 13:
                  timeSvg = '' + ArtitalkSvg.render('time-noon', { color: color3 }) + '' + ' ';
              case atHour >= 13 && atHour < 17:
                  timeSvg = '' + ArtitalkSvg.render('time-afternoon', { color: color3 }) + '' + ' ';
              case atHour >= 17 && atHour < 18:
                  timeSvg = '' + ArtitalkSvg.render('time-evening', { color: color3 }) + '' + ' ';
              case atHour >= 18 && atHour < 21:
                  timeSvg = '' + ArtitalkSvg.render('time-night', { color: color3 }) + '' + ' ';
          }
          if (currentUser) {
              const adminAvatar = typeof (currentUser.attributes.img) === 'undefined' ? 'https://fastly.jsdelivr.net/gh/drew233/cdn/logol.png' : currentUser.attributes.img;
              atComment.set('adminAvatar', adminAvatar);
              atGravatar = adminAvatar;
              comNick = currentUser.attributes.username || '';
          }
          atComment.set('atId', id);
          atComment.set('commentContent', atCommentHtml);
          atComment.set('authorId', currentUser ? currentUser.id : comEmailMd5 || comNick);
          atComment.set('authorColor', currentUser ? currentUser.attributes.backgroundColor : '');
          if (!currentUser) {
              atComment.set('email', comEmailMd5);
          }
          atComment.set('nick', comNick);
          atComment.save().then(function (res) {
              const replySvg = ArtitalkTemplates.render('reply', {
                  clickHandler: '',
                  replySvg: ArtitalkSvg.render('reply', { color: color3 })
              });
              const originComment = requiredElement('ccontent').innerHTML;
              const userBackgroundAttributes = getUserBackgroundAttributes(currentUser ? currentUser.id : comEmailMd5 || comNick, color1, color2, currentUser ? currentUser.attributes.backgroundColor : '');
              const comList = ArtitalkTemplates.render('comment', {
                  avatar: atGravatar,
                  userBackgroundAttributes,
                  content: atCommentHtml,
                  nickname: comNick,
                  timeSvg,
                  date: resDate,
                  time: resTime,
                  replySvg
              });
              const positon = originComment.indexOf('</li>') + 5;
              const nowComment = originComment.slice(0, positon) + comList + originComment.slice(positon);
              requiredElement('ccontent').innerHTML = '';
              requiredElement('neirong').value = '';
              requiredElement('email').value = '';
              requiredElement('commentNick').value = '';
              requiredElement('ccontent').innerHTML = nowComment;
              fadeOut('preview');
              fadeOut('lazy');
              ArtitalkTurnstile.reset();
              onCommentsPublished(comNick, comContent);
          }).catch(function (error) {
              fadeOut('lazy');
              ArtitalkTurnstile.reset();
              requiredElement('neirong').value = error.message + '\n' + comContent;
          });
      };
      atEvery.prototype.atReply = function () {
          requiredElement('pubComment').click();
      };
      atEvery.prototype.commentInit = function (id, option) {
          function fadeIn(id) {
              ArtitalkDom.show(id);
          }
          function fadeOut(id) {
              ArtitalkDom.hide(id);
          }
          requiredElement('neirong').placeholder = '';
          const initButton = 'atCoInit' + id;
          const countId = 'coValue' + id;
          fadeOut(countId);
          requiredElement(initButton).setAttribute('onclick', 'location.reload()');
          fadeIn('commentNick');
          fadeOut('atSave');
          fadeIn('commentSave');
          fadeIn('lazy');
          fadeIn('pubComment');
          fadeOut('readmore');
          fadeOut('pubShuo');
          fadeOut('switchUser');
          requiredElement('pubComment').title = comments;
          requiredElement('pubComment').style.display = 'inline';
          const nowButton = requiredElement('pubComment');
          nowButton.onclick = function () {
              if (requiredElement('shuoshuo_input').style.display === '') {
                  fadeOut('shuoshuo_input');
              }
              else {
                  fadeIn('shuoshuo_input');
              }
          };
          requiredElement('email').placeholder = email;
          requiredElement('commentNick').placeholder = nickname;
          const originalTalk = requiredElement('atId' + id);
          const originShuo = originalTalk.innerHTML;
          const userBackgroundAttributes = originalTalk.hasAttribute('data-user-background')
              ? ' data-user-background style="' + originalTalk.style.cssText + '"'
              : '';
          const originAvatar = requiredElement('atAvatar' + id).src;
          const originString = ArtitalkTemplates.render('focusedTalk', {
              avatar: originAvatar,
              userBackgroundAttributes,
              content: originShuo
          });
          requiredElement('ccontent').innerHTML = originString;
          let mid = '';
          const currentUser = ArtitalkData.currentUser();
          if (!currentUser && turnstileSiteKey)
              ArtitalkTurnstile.show('momentide-turnstile');
          ArtitalkData.queryComments(id).then(res => {
              res.forEach(function (comment) {
                  const timeForm = comment.createdAt;
                  function timeFormat(time) {
                      return time < 10 ? '0' + time : time;
                  }
                  const nowDate = new Date(timeForm);
                  const resDate = nowDate.getFullYear() + '-' + timeFormat(nowDate.getMonth() + 1) + '-' + timeFormat(nowDate.getDate());
                  const resTime = timeFormat(nowDate.getHours()) + ':' + timeFormat(nowDate.getMinutes()) + ':' + timeFormat(nowDate.getSeconds());
                  const atHour = nowDate.getHours();
                  let timeSvg = '';
                  switch (timeSvg) {
                      case atHour >= 0 && atHour < 5:
                          timeSvg = '' + ArtitalkSvg.render('time-pre-dawn', { color: color3 }) + '' + ' ';
                      case atHour >= 5 && atHour < 6:
                          timeSvg = '' + ArtitalkSvg.render('time-sunrise', { color: color3 }) + '' + ' ';
                      case atHour >= 6 && atHour < 8:
                          timeSvg = '' + ArtitalkSvg.render('time-early-morning', { color: color3 }) + '' + ' ';
                      case atHour >= 8 && atHour < 11:
                          timeSvg = '' + ArtitalkSvg.render('time-morning', { color: color3 }) + '' + ' ';
                      case atHour >= 11 && atHour < 13:
                          timeSvg = '' + ArtitalkSvg.render('time-noon', { color: color3 }) + '' + ' ';
                      case atHour >= 13 && atHour < 17:
                          timeSvg = '' + ArtitalkSvg.render('time-afternoon', { color: color3 }) + '' + ' ';
                      case atHour >= 17 && atHour < 18:
                          timeSvg = '' + ArtitalkSvg.render('time-evening', { color: color3 }) + '' + ' ';
                      case atHour >= 18 && atHour < 21:
                          timeSvg = '' + ArtitalkSvg.render('time-night', { color: color3 }) + '' + ' ';
                  }
                  const comContent = ArtitalkSanitizer.sanitizeHtml(comment.attributes.commentContent);
                  const commentNick = comment.attributes.nick;
                  const comEmail = comment.attributes.email;
                  const adminAvatar = comment.attributes.adminAvatar;
                  let atGravatar = 'https://cdn.staticdn.net/avatar/' + comEmail + '?d=mp&s=80';
                  if (typeof (adminAvatar) !== 'undefined') {
                      atGravatar = adminAvatar;
                  }
                  const comAvatar = atGravatar;
                  const commenterKey = comment.attributes.authorId || comEmail || commentNick || comAvatar;
                  const commenterColor = comment.attributes.authorColor || (currentUser && isCurrentUserAuthor(currentUser, comment.attributes.authorId, comAvatar) ? currentUser.attributes.backgroundColor : '');
                  const userBackgroundAttributes = getUserBackgroundAttributes(commenterKey, color1, color2, commenterColor);
                  const replySvg = ArtitalkTemplates.render('reply', {
                      clickHandler: ' onclick="atEvery.prototype.atReply()"',
                      replySvg: ArtitalkSvg.render('reply', { color: color3 })
                  });
                  const comList = ArtitalkTemplates.render('comment', {
                      avatar: comAvatar,
                      userBackgroundAttributes,
                      content: comContent,
                      nickname: commentNick,
                      timeSvg,
                      date: resDate,
                      time: resTime,
                      replySvg
                  });
                  mid += comList;
              });
              let originString = requiredElement('ccontent').innerHTML;
              originString = originString.replace(/(.*)<\/ul>/, '$1 ');
              originString += mid + '</ul>';
              requiredElement('ccontent').innerHTML = originString;
          }).then(function () {
              fadeIn('email');
              if (currentUser) {
                  fadeOut('commentNick');
                  fadeOut('email');
              }
              fadeIn('email');
              fadeOut('lazy');
          });
          const saveComment = requiredElement('commentSave');
          saveComment.onclick = function () {
              atEvery.prototype.saveComment(id, option);
          };
      };
  };

  globalThis.Artitalk = Artitalk; globalThis.atEvery = atEvery; globalThis.Logout = Logout; globalThis.insertEmoji = insertEmoji; globalThis.preview = preview;

})();
