// The service gone ahead of this build, in the page of the app as it was built, after signin.js: api
// knows none of the methods the page calls, which Connect reads as unimplemented.
{
  const fetched = window.fetch;
  window.fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input, location.href);
    if (url.host === "api.example.org") return new Response(null, { status: 404 });
    return fetched(input, init);
  };
}
