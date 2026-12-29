import { PointerEvent, useCallback, useEffect, useRef, useState } from 'react';
import { Object3D } from 'three';
import STLAnimation, { STLAnimationProps } from './STLAnimation';

const IDLE_SPIN = 0.5; // radians per second
const SETTLE_RATE = 2; // how quickly a thrown model slows back down to its idle spin
const MAX_TILT = Math.PI / 2;
const CLICK_DISTANCE = 5; // pixels the pointer can move before a click becomes a drag

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 3;
const ZOOM_CONVERGE_RATE = 10; // how quickly the model grows or shrinks to a new zoom
const WHEEL_ZOOM_SPEED = 0.0015; // per pixel scrolled
const PINCH_WHEEL_ZOOM_SPEED = 0.01; // trackpad pinches arrive as much smaller scrolls
const WHEEL_LINE_HEIGHT = 16; // pixels, for browsers that scroll by lines

export interface STLInteractiveAnimationProps extends Omit<STLAnimationProps, 'position' | 'animate' | 'exploded'> {
    /** Size of the model relative to its container before zooming, 1 fills the smaller dimension. */
    scale?: number;
}

/**
 * An STLAnimation that fills its parent element (which must be positioned) instead of the whole screen, and can be
 * dragged around. Sideways drags spin the model and vertical drags tilt it. It keeps its momentum when let go.
 * Scrolling or pinching zooms. If the model has an exploded version, clicking switches to it and back.
 */
export default function STLInteractiveAnimation({ scale = 0.8, ...props }: STLInteractiveAnimationProps) {
    const areaRef = useRef<HTMLDivElement>(null);
    const [dragging, setDragging] = useState(false);
    const [exploded, setExploded] = useState(false);

    // kept out of React state, since it changes every frame
    const motion = useRef({
        dragging: false,
        pointer: { x: 0, y: 0 },
        pressed: { x: 0, y: 0 }, // where the pointer went down
        isClick: false,
        dragged: { x: 0, y: 0 }, // pixels dragged since the last frame
        velocity: { spin: IDLE_SPIN, tilt: 0 },
        lastTime: 0,
        zoom: 1,
        targetZoom: 1,
        touches: new Map<number, { x: number; y: number }>(), // pointers that are down, two of them make a pinch
    }).current;

    const zoomBy = useCallback(
        (factor: number) => {
            motion.targetZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, motion.targetZoom * factor));
        },
        [motion],
    );

    // React's onWheel can't call preventDefault, which keeps trackpad pinches from zooming the whole page.
    useEffect(() => {
        const area = areaRef.current;
        if (!area) return;
        const onWheel = (e: WheelEvent) => {
            e.preventDefault();
            const pixels = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? e.deltaY * WHEEL_LINE_HEIGHT : e.deltaY;
            // browsers report trackpad pinches as scrolling with ctrl held
            zoomBy(Math.exp(-pixels * (e.ctrlKey ? PINCH_WHEEL_ZOOM_SPEED : WHEEL_ZOOM_SPEED)));
        };
        area.addEventListener('wheel', onWheel, { passive: false });
        return () => area.removeEventListener('wheel', onWheel);
    }, [zoomBy]);

    const animate = useCallback(
        (object: Object3D, time: number) => {
            const area = areaRef.current?.getBoundingClientRect();
            if (!area || area.width === 0 || area.height === 0) return;

            // Keep the model in the middle of the area. See STLAnimation for the world units.
            const screen = { width: document.documentElement.clientWidth, height: window.innerHeight };
            const unit = Math.min(screen.width, screen.height) / 2;
            const radius = Math.min(area.width, area.height) / 2;
            object.position.x = (area.left + area.width / 2 - screen.width / 2) / unit;
            object.position.y = -(area.top + area.height / 2 - screen.height / 2) / unit;
            const dt = Math.max(0, Math.min(0.1, time - motion.lastTime));
            motion.lastTime = time;
            const { velocity, dragged } = motion;

            motion.zoom += (motion.targetZoom - motion.zoom) * (1 - Math.exp(-ZOOM_CONVERGE_RATE * dt));
            object.scale.setScalar((radius * scale * motion.zoom) / unit);

            if (motion.dragging) {
                const spin = dragged.x / radius;
                const tilt = dragged.y / radius;
                object.rotation.y += spin;
                object.rotation.x += tilt;
                if (dt > 0) {
                    velocity.spin += (spin / dt - velocity.spin) * 0.3;
                    velocity.tilt += (tilt / dt - velocity.tilt) * 0.3;
                }
            } else {
                object.rotation.y += velocity.spin * dt;
                object.rotation.x += velocity.tilt * dt;
                velocity.spin += (IDLE_SPIN - velocity.spin) * SETTLE_RATE * dt;
                velocity.tilt -= velocity.tilt * SETTLE_RATE * dt;
            }
            object.rotation.x = Math.max(-MAX_TILT, Math.min(MAX_TILT, object.rotation.x));
            motion.dragged = { x: 0, y: 0 };
        },
        [motion, scale],
    );

    const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId); // keep dragging when the pointer leaves the area
        motion.touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (!e.isPrimary) {
            motion.isClick = false;
            return;
        }
        motion.dragging = true;
        motion.pointer = { x: e.clientX, y: e.clientY };
        motion.pressed = motion.pointer;
        motion.isClick = true;
        motion.dragged = { x: 0, y: 0 };
        motion.velocity = { spin: 0, tilt: 0 };
        setDragging(true);
    };

    const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
        const { touches } = motion;
        const isPinch = touches.size === 2 && touches.has(e.pointerId);
        const fingerDistance = () => {
            const [a, b] = Array.from(touches.values());
            return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
        };
        const lastDistance = isPinch ? fingerDistance() : 0;
        if (touches.has(e.pointerId)) touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (isPinch) zoomBy(fingerDistance() / lastDistance);

        if (!motion.dragging || !e.isPrimary) return;
        if (!isPinch) {
            motion.dragged.x += e.clientX - motion.pointer.x;
            motion.dragged.y += e.clientY - motion.pointer.y;
        }
        motion.pointer = { x: e.clientX, y: e.clientY };
        const { pressed } = motion;
        if (Math.hypot(e.clientX - pressed.x, e.clientY - pressed.y) > CLICK_DISTANCE) motion.isClick = false;
    };

    const onPointerEnd = (e: PointerEvent<HTMLDivElement>) => {
        motion.touches.delete(e.pointerId);
        if (!e.isPrimary || !motion.dragging) return;
        if (e.type === 'pointerup' && motion.isClick) setExploded((prev) => !prev);
        motion.dragging = false;
        setDragging(false);
    };

    return (
        <>
            <STLAnimation {...props} exploded={exploded} animate={animate} />
            <div
                ref={areaRef}
                style={{
                    position: 'absolute',
                    inset: 0,
                    cursor: dragging ? 'grabbing' : 'grab',
                    touchAction: 'none', // or touch screens would scroll instead
                    userSelect: 'none',
                }}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerEnd}
                onPointerCancel={onPointerEnd}
            />
        </>
    );
}
