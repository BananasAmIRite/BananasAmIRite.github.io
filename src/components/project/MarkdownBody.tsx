import { useEffect, useState } from 'react';
import Markdown from 'react-markdown';
import rehypeRaw from 'rehype-raw';
import remarkGfm from 'remark-gfm';
import './MarkdownBody.css';

/** Renders a markdown file, given its URL (what importing a .md file returns). Supports GitHub's extras, like tables, and HTML, like <small>. */
export default function MarkdownBody({ src }: { src: string }) {
    const [text, setText] = useState('');

    useEffect(() => {
        const controller = new AbortController();
        fetch(src, { signal: controller.signal })
            .then((response) => {
                if (!response.ok) throw new Error(`HTTP ${response.status}`);
                return response.text();
            })
            .then(setText)
            .catch((e) => {
                if (!controller.signal.aborted) console.error(`Could not load markdown "${src}":`, e);
            });
        return () => controller.abort();
    }, [src]);

    return (
        <div className='markdown-body'>
            <Markdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeRaw]}>{text}</Markdown>
        </div>
    );
}
