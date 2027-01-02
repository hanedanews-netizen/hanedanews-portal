// Only the two local council GETs use compressed storage.
(() => {
  const request = window.fetch.bind(window);
  window.fetch = async (resource, options) => {
    if (typeof resource !== 'string' || options && options.method && options.method !== 'GET')
      return request(resource, options);
    const url = new URL(resource, document.baseURI);
    if (url.origin !== location.origin || !['/gikai/titles.json','/gikai/updates.json'].includes(url.pathname))
      return request(resource, options);
    url.pathname += '.gz';
    const response = await request(url, options);
    if (!response.ok) return response;
    const data = new Uint8Array(await response.arrayBuffer());
    // A proxy can already have decoded Content-Encoding.
    const blob = new Blob([data]);
    const body = data[0] === 31 && data[1] === 139
      ? blob.stream().pipeThrough(new DecompressionStream('gzip')) : blob;
    return new Response(body, {headers: {'Content-Type': 'application/json'}});
  };
})();
