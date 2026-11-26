declare module '*.png' {
  const value: import('expo-image').ImageSource;
  export default value;
}

declare module '*.ttf' {
  const value: string;
  export default value;
}
