import { Suspense, lazy, useEffect, useState } from 'react';
import { Spinner } from 'react-bootstrap';
import { motion as m, useIsPresent } from 'framer-motion';
import { useMediaQuery } from 'react-responsive';
import CoolLink from '../CoolLink';
import DefaultBackgroundAnimation from '../animations/DefaultBackgroundAnimation';
import type { STLInteractiveAnimationProps } from '../animations/STLInteractiveAnimation';
import { ProjectPageProps } from './GenericProjectPage';

// loaded on demand, so three.js and the markdown renderer stay out of the main bundle
const STLInteractiveAnimation = lazy(() => import('../animations/STLInteractiveAnimation'));
const MarkdownBody = lazy(() => import('./MarkdownBody'));

const TITLE_SIZE = 'clamp(2.25rem, 5vw, 4.5rem)';

export interface EngineeringProjectPageProps extends ProjectPageProps {
    /** URL of a markdown file. Put it next to the project and import it: `import body from './body.md'` */
    body: string;
    /** The model to show, e.g. `{ src: '/projects/sphinx/sphinx.stl' }` */
    model: STLInteractiveAnimationProps;
}

/**
 * A project page with a scrollable write-up on the left 2/3, and a draggable STL model on the right 1/3. Small screens
 * get the same split from top to bottom. Use it like GenericProjectPage, including with makeGenericProject.
 * From top to bottom, the write-up has the image, title, titleChildren, body, and then sections or children.
 */
export default function EngineeringProjectPage(props: EngineeringProjectPageProps) {
    const isSmallScreen = useMediaQuery({ query: '(max-width: 1000px)' });
    const isPresent = useIsPresent(); // false while the exit animation plays

    const [bodyLoaded, setBodyLoaded] = useState(false);

    // The part of the page with the model is see-through, so the navbar would show. See App.css
    useEffect(() => {
        if (!isPresent) return;
        document.body.classList.add('hide-navbar');
        return () => document.body.classList.remove('hide-navbar');
    }, [isPresent]);

    return (
        <div
            style={{
                position: 'absolute',
                left: 0,
                top: 0,
                zIndex: 110,
                width: '100%',
                height: '100vh',
                display: 'flex',
                flexDirection: isSmallScreen ? 'column' : 'row',
            }}
        >
            <m.div
                style={{
                    flex: '2 1 0',
                    minWidth: 0,
                    minHeight: 0,
                    overflowX: 'hidden',
                    overflowY: 'auto',
                    backgroundColor: 'var(--bs-gray-900)',
                    boxShadow: '0 0 0 1px rgba(255, 255, 255, 0.1)', // thin line along the model
                    color: 'var(--bs-gray-100)',
                }}
                initial={{ x: '-100%' }}
                // same easing as the project cards
                animate={{ x: 0, transition: { duration: 0.8, ease: [0.16, 1, 0.3, 1] } }}
                exit={{ x: '-100%', transition: { duration: 0.4, ease: 'easeIn' } }}
            >
                <div style={{ position: 'relative', height: props.image ? '45vh' : '20vh' }}>
                    {props.image && (
                        <img
                            src={props.image}
                            alt=''
                            style={{
                                width: '100%',
                                height: '100%',
                                objectFit: 'cover',
                                filter: 'brightness(50%)', // same as ScrollCard
                                // fade into the background of the page
                                maskImage: 'linear-gradient(to bottom, black 50%, transparent)',
                                WebkitMaskImage: 'linear-gradient(to bottom, black 50%, transparent)',
                            }}
                        />
                    )}
                    <div style={{ position: 'absolute', left: '20px', top: '15px' }}>
                        <CoolLink style={{ color: 'white' }} active={false} onClick={props.onExit}>
                            Back
                        </CoolLink>
                    </div>
                </div>
                <div
                    style={{
                        position: 'relative',
                        marginTop: `calc(-1.4 * ${TITLE_SIZE})`, // overlay the title on the bottom of the image
                        padding: '0 clamp(1.5rem, 5vw, 5rem) 6rem',
                    }}
                >
                    <h1
                        style={{
                            // the color in App.css is !important, and too dark on top of the image
                            WebkitTextFillColor: 'var(--bs-gray-100)',
                            fontSize: TITLE_SIZE,
                            fontWeight: 700,
                            margin: '0 0 2rem',
                        }}
                    >
                        {props.title}
                    </h1>
                    {props.titleChildren}
                    {!bodyLoaded && (
                        <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem 0' }}>
                            <Spinner role='status' aria-label='Loading...' />
                        </div>
                    )}
                    <Suspense fallback={null}>
                        <MarkdownBody src={props.body} onLoad={() => setBodyLoaded(true)} />
                    </Suspense>
                    {props.sections ?? props.children}
                </div>
            </m.div>
            <div style={{ flex: '1 1 0', minWidth: 0, minHeight: 0, position: 'relative' }}>
                {/* swapped as soon as the page starts closing, so the dots leave along with it */}
                {isPresent ? (
                    <Suspense fallback={null}>
                        <STLInteractiveAnimation {...props.model} />
                    </Suspense>
                ) : (
                    <DefaultBackgroundAnimation />
                )}
            </div>
        </div>
    );
}
