declare module 'porter-stemmer' {
  export const stemmer: (word: string) => string;
  export const memoizingStemmer: (word: string) => string;
}
