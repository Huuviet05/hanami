// Kuromoji uses local IPADIC files and never transmits the sentences.
importScripts("./hanami-runtime/kuromoji.js");
const tokenizer = new Promise((resolve, reject) => {
  self.kuromoji
    .builder({ dicPath: "/hanami-runtime/dict/" })
    .build((error, parser) => (error ? reject(error) : resolve(parser)));
});
self.onmessage = async ({ data }) => {
  try {
    const parser = await tokenizer;
    const tokens = data.map((line) =>
      parser.tokenize(line).map((token) => [token.surface_form, token.reading || ""]),
    );
    self.postMessage({ tokens });
  } catch {
    self.postMessage({ error: true });
  }
};
