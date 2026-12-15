# Fonts read from disk at request time

`BagelFatOne-OG-subset.ttf` is Bagel Fat One (the brand's display face), cut down
to basic Latin so the Secret Santa share image (`app/(marketing)/secret-santa/opengraph-image.tsx`)
can set its headline in it. Bagel Fat One is © The Bagel Fat One Project Authors and is
licensed under the SIL Open Font License 1.1 (https://openfontlicense.org).

Listed in `outputFileTracingIncludes` in `next.config.ts`, which is what copies it into the
serverless function. A file read at runtime by a path built from `process.cwd()` is otherwise
left out of the bundle.
