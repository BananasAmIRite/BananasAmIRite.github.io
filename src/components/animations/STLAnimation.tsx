import { useCallback, useContext, useEffect, useRef } from 'react';
import { BufferGeometry, EdgesGeometry, Object3D, PerspectiveCamera, Vector3 } from 'three';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BGAnimationContext } from '../../App';
import { BackgroundCircle, CircleTrail, InterUpdateFunction } from './CoolBackgroundAnimation';

const CAMERA_DISTANCE = 4; // smaller = stronger perspective
const ARRIVE_DISTANCE = 5; // pixels from its vertex at which a circle has arrived and loses its trail

const EDGE_ANGLE = 15; // degrees between two faces for their edge to be drawn, hides the triangles of flat surfaces
const EDGE_PIECE_LENGTH = 0.25; // longer edges are split, so that they can get darker along the way
const MAX_EDGE_PIECES = 5000; // drawn every frame, so the shortest edges of very detailed models are left out
const EDGE_SHADES = 16;
const NEAREST_EDGE_GRAY = 150;
const FARTHEST_EDGE_GRAY = 25;

const spin = (object: Object3D, time: number) => {
    object.rotation.y = time * 0.5;
};

export interface STLAnimationProps {
    /** URL of the STL file, e.g. `${process.env.PUBLIC_URL}/models/rocket.stl` */
    src: string;
    /** Starting position. */
    position?: [number, number, number];
    /** Starting rotation in radians. */
    rotation?: [number, number, number];
    /** Starting scale, 1 fills the smaller screen dimension. */
    scale?: number;
    /**
     * Called every frame to move the model like any three.js object. `time` is the seconds since it loaded.
     * Spins the model by default, pass null to keep it still.
     */
    animate?: ((object: Object3D, time: number) => void) | null;
    /** Most circles to use, including the temporary ones. Bigger models leave some vertices empty. */
    maxPoints?: number;
    /** Which axis points up in the STL file. CAD exports are usually z. */
    upAxis?: 'y' | 'z';
}

/**
 * Forms the background circles into the vertices of an STL model, and moves them as one 3D object.
 * If the model has more vertices than there are circles, temporary circles grow in at the remaining
 * vertices while the others move into place. Once all of them are there, the edges of the model fade in.
 * three.js only loads the file and does the 3D math, the circles are still drawn by CoolBackgroundAnimation.
 *
 * World units: the origin is the middle of the screen and 1 is half of the smaller screen dimension.
 * x is right, y is up, z is toward the viewer. The model is centered and resized to a radius of 1.
 */
export default function STLAnimation(props: STLAnimationProps) {
    const { src, animate = spin, maxPoints = 1000, upAxis = 'z', scale = 0.7 } = props;
    const [posX, posY, posZ] = props.position ?? [0, 0, 0];
    const [rotX, rotY, rotZ] = props.rotation ?? [0.35, 0, 0];

    const { setAnimateFunc, bgAnimRef } = useContext(BGAnimationContext);

    // Read through refs so an inline animate prop (or App rerendering) doesn't restart the animation.
    const animateRef = useRef(animate);
    animateRef.current = animate;
    const setAnimateFuncRef = useRef(setAnimateFunc);
    setAnimateFuncRef.current = setAnimateFunc;

    const objectRef = useRef<Object3D | null>(null);
    if (!objectRef.current) objectRef.current = new Object3D();
    const cameraRef = useRef<PerspectiveCamera | null>(null);
    if (!cameraRef.current) cameraRef.current = new PerspectiveCamera();

    const verticesRef = useRef<Vector3[]>([]); // all vertices of the model
    const edgesRef = useRef<Vector3[]>([]); // start and end of every edge piece
    const edgeBrightnessRef = useRef(0); // goes from 0 to 1 once the circles have settled
    const dotsRef = useRef<STLDot[]>([]); // which circle goes to which vertex, empty until the model loads
    const tempCirclesRef = useRef<BackgroundCircle[]>([]);
    const startTimeRef = useRef(0);

    const render = useCallback<InterUpdateFunction>((circles, ctx) => {
        const object = objectRef.current!;
        const camera = cameraRef.current!;

        const { width, height } = ctx.canvas;
        const tempCircles = tempCirclesRef.current;

        if (dotsRef.current.length === 0) {
            const vertices = verticesRef.current;
            const count = Math.max(circles.length, Math.min(vertices.length, maxPoints));
            // when switching models, the temporary circles that are already on screen get reused
            bgAnimRef.current?.shrinkOut(tempCircles.splice(count - circles.length));
            const existingCount = circles.length + tempCircles.length;
            while (circles.length + tempCircles.length < count) {
                const circle = new BackgroundCircle(0, 0, 0, 0, 2, 0);
                circle.size = 0;
                tempCircles.push(circle);
            }

            const allCircles = [...circles, ...tempCircles];
            dotsRef.current = pickVertices(vertices, count).map((vertex, i) => ({
                circle: allCircles[i],
                vertex,
                trail: new CircleTrail(allCircles[i]),
                arrived: i >= existingCount, // new circles appear right at their vertex
            }));
        }

        animateRef.current?.(object, (performance.now() - startTimeRef.current) / 1000);
        object.updateMatrixWorld();
        updateCamera(camera, width, height);

        // drawn before the circles, so that they end up on top
        if (dotsRef.current.every((dot) => dot.arrived)) {
            edgeBrightnessRef.current += (1 - edgeBrightnessRef.current) * BackgroundCircle.DEFAULT_CONVERGE_RATE;
            drawEdges(ctx, edgesRef.current, object, camera, edgeBrightnessRef.current);
        }

        const point = new Vector3();
        dotsRef.current.forEach((dot) => {
            const { circle, trail, lastTarget } = dot;
            point.copy(dot.vertex).applyMatrix4(object.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
            point.z = Math.min(point.z, -camera.near); // points behind the camera would come out mirrored
            point.applyMatrix4(camera.projectionMatrix); // now -1 to 1 across the screen

            // circles that leave the screen wrap around to the other side, so hold them at the edge instead
            const x = Math.max(0, Math.min(1, (point.x + 1) / 2));
            const y = Math.max(0, Math.min(1, (1 - point.y) / 2));

            // Carry the circle along with its vertex, so convergeRate only has to close the gap between them. The
            // circle slows down as it gets close, without lagging behind a moving model.
            if (lastTarget) {
                circle.setPosition(
                    Math.max(0, Math.min(1, circle.x + x - lastTarget.x)),
                    Math.max(0, Math.min(1, circle.y + y - lastTarget.y)),
                );
            } else if (dot.arrived) {
                circle.setPosition(x, y);
            }
            dot.lastTarget = { x, y };
            circle.setTargetNav(x, y);

            // Trail behind on the way to the vertex only. Once there, following the moving model leaves no trail.
            const pixelsAway = Math.hypot((x - circle.x) * width, (y - circle.y) * height);
            if (pixelsAway < ARRIVE_DISTANCE) dot.arrived = true;
            if (dot.arrived) trail.shrink();
            else trail.follow();
            trail.draw(ctx);
        });

        // CoolBackgroundAnimation only moves and draws its own circles
        tempCircles.forEach((circle) => circle.update(ctx));
    }, [maxPoints, bgAnimRef]);

    useEffect(() => {
        const object = objectRef.current!;
        object.position.set(posX, posY, posZ);
        object.rotation.set(rotX, rotY, rotZ);
        object.scale.setScalar(scale);
    }, [posX, posY, posZ, rotX, rotY, rotZ, scale]);

    // Act like the default background until the model has loaded (or if it never does).
    useEffect(() => {
        bgAnimRef.current?.circleList.forEach((e) => {
            e.convergeRate = BackgroundCircle.DEFAULT_CONVERGE_RATE;
            e.toNaturalPosition();
        });
        setAnimateFuncRef.current(null);
    }, [bgAnimRef]);

    // Shrink away the temporary circles when leaving the page.
    useEffect(() => {
        const bgAnim = bgAnimRef.current;
        const tempCircles = tempCirclesRef.current;
        return () => {
            // render can still run until the next page sets its animation, so it has to let go of them first
            dotsRef.current = dotsRef.current.filter((dot) => !tempCircles.includes(dot.circle));
            bgAnim?.shrinkOut(tempCircles.splice(0));
        };
    }, [bgAnimRef]);

    useEffect(() => {
        let cancelled = false;

        new STLLoader()
            .loadAsync(src)
            .then((geometry) => {
                if (cancelled) return;
                const model = normalizeModel(geometry, upAxis);
                verticesRef.current = getVertices(model);
                edgesRef.current = getEdges(model);
                edgeBrightnessRef.current = 0;
                dotsRef.current = [];
                startTimeRef.current = performance.now();
                // drop the high-importance move to the natural position, it would block our targets
                bgAnimRef.current?.circleList.forEach((e) => e.cancelTargetNav());
                setAnimateFuncRef.current(render);
            })
            .catch((e) => {
                if (!cancelled) console.error(`Could not load STL "${src}":`, e);
            });

        return () => {
            cancelled = true;
        };
    }, [src, upAxis, bgAnimRef, render]);

    return <></>;
}

interface STLDot {
    circle: BackgroundCircle;
    vertex: Vector3;
    trail: CircleTrail;
    arrived: boolean;
    lastTarget?: { x: number; y: number }; // where the vertex was on screen in the previous frame
}

/** Center the model and resize it to a radius of 1. */
function normalizeModel(geometry: BufferGeometry, upAxis: 'y' | 'z'): BufferGeometry {
    // STLs repeat a vertex for every triangle it touches. Drop the normals, or those copies wouldn't match.
    const positions = new BufferGeometry().setAttribute('position', geometry.getAttribute('position'));
    if (positions.getAttribute('position').count === 0) throw new Error('The model has no triangles');

    if (upAxis === 'z') positions.rotateX(-Math.PI / 2);
    positions.center();
    positions.computeBoundingSphere();
    const size = 1 / (positions.boundingSphere?.radius || 1);
    return positions.scale(size, size, size);
}

/** List the vertices of the model without repeats. */
function getVertices(model: BufferGeometry): Vector3[] {
    const merged = mergeVertices(model).getAttribute('position');
    return Array.from({ length: merged.count }, (_, i) => new Vector3().fromBufferAttribute(merged, i));
}

/** List the edges of the model, split into short pieces, as pairs of a start and an end. */
function getEdges(model: BufferGeometry): Vector3[] {
    const positions = new EdgesGeometry(model, EDGE_ANGLE).getAttribute('position');
    const edges = Array.from({ length: positions.count / 2 }, (_, i) => {
        const start = new Vector3().fromBufferAttribute(positions, i * 2);
        const end = new Vector3().fromBufferAttribute(positions, i * 2 + 1);
        return { start, end, length: start.distanceTo(end) };
    });
    edges.sort((a, b) => b.length - a.length);

    const pieces: Vector3[] = [];
    for (const { start, end, length } of edges) {
        const count = Math.max(1, Math.ceil(length / EDGE_PIECE_LENGTH));
        if (pieces.length / 2 + count > MAX_EDGE_PIECES) break;
        for (let i = 0; i < count; i++) {
            pieces.push(start.clone().lerp(end, i / count), start.clone().lerp(end, (i + 1) / count));
        }
    }
    return pieces;
}

/** Draw the edges in shades of gray, the ones closer to the viewer are lighter. */
function drawEdges(
    ctx: CanvasRenderingContext2D,
    edges: Vector3[],
    object: Object3D,
    camera: PerspectiveCamera,
    brightness: number,
) {
    const { width, height } = ctx.canvas;
    const modelView = camera.matrixWorldInverse.clone().multiply(object.matrixWorld);
    const center = new Vector3().applyMatrix4(modelView).z;
    const radius = object.scale.x || 1; // the model has a radius of 1 before scaling

    // One path per shade is a lot faster than one per edge.
    const shades = Array.from({ length: EDGE_SHADES }, () => new Path2D());
    const start = new Vector3();
    const end = new Vector3();
    for (let i = 0; i < edges.length; i += 2) {
        start.copy(edges[i]).applyMatrix4(modelView);
        end.copy(edges[i + 1]).applyMatrix4(modelView);
        if (start.z > -camera.near || end.z > -camera.near) continue; // behind the camera

        const nearness = ((start.z + end.z) / 2 - center + radius) / (2 * radius); // 0 is farthest, 1 is nearest
        const path = shades[Math.max(0, Math.min(EDGE_SHADES - 1, Math.floor(nearness * EDGE_SHADES)))];
        start.applyMatrix4(camera.projectionMatrix);
        end.applyMatrix4(camera.projectionMatrix);
        path.moveTo(((start.x + 1) / 2) * width, ((1 - start.y) / 2) * height);
        path.lineTo(((end.x + 1) / 2) * width, ((1 - end.y) / 2) * height);
    }

    ctx.lineWidth = 1;
    // farthest first, so nearer edges are drawn over them
    shades.forEach((path, i) => {
        const gray = FARTHEST_EDGE_GRAY + (NEAREST_EDGE_GRAY - FARTHEST_EDGE_GRAY) * (i / (EDGE_SHADES - 1));
        const value = Math.round(gray * brightness);
        ctx.strokeStyle = `rgb(${value}, ${value}, ${value})`;
        ctx.stroke(path);
    });
}

/**
 * Pick exactly `count` vertices in a random order, one per circle.
 * - Too few vertices: they are reused, as evenly as possible.
 * - Too many vertices: some are left out.
 */
function pickVertices(vertices: Vector3[], count: number): Vector3[] {
    const shuffled = [...vertices];
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return Array.from({ length: count }, (_, i) => shuffled[i % shuffled.length]);
}

/** Fit the camera to the canvas, so that 1 world unit at z = 0 is half of the smaller screen dimension. */
function updateCamera(camera: PerspectiveCamera, width: number, height: number) {
    const halfHeight = height / Math.min(width, height);
    camera.aspect = width / height;
    camera.fov = (2 * Math.atan(halfHeight / CAMERA_DISTANCE) * 180) / Math.PI;
    camera.position.z = CAMERA_DISTANCE;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
}
