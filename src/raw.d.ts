// A file's text, put into the program when it is built (Vite's "?raw").
declare module '*?raw' {
  const text: string;
  export default text;
}
