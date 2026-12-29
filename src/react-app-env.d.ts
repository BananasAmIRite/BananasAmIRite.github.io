/// <reference types="react-scripts" />

// importing a markdown file returns its URL
declare module '*.md' {
    const url: string;
    export default url;
}
