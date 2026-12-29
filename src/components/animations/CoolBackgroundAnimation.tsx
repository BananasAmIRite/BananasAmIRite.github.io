import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef } from 'react';

export type InterUpdateFunction = (circles: BackgroundCircle[], ctx: CanvasRenderingContext2D) => void;

export interface BGAnimationHandle {
    circleList: BackgroundCircle[];
    // take over circles that an animation added itself, and shrink them away where they are
    shrinkOut: (circles: BackgroundCircle[]) => void;
}

// root component for the animation (i have no idea how this works but it does!)
const CoolBackgroundAnimation = forwardRef<
    BGAnimationHandle,
    { interUpdateFrame?: InterUpdateFunction | null }
>((props, rf) => {
    const ref = useRef<HTMLCanvasElement>(null);

    let rerenderCount = 0;

    const circles: BackgroundCircle[] = useMemo<BackgroundCircle[]>(() => [], []);

    const shrinkingCircles = useRef<BackgroundCircle[]>([]);

    useImperativeHandle(rf, () => ({
        circleList: circles,
        shrinkOut: (leaving) => {
            for (const circle of leaving) {
                circle.cancelTargetNav();
                circle.targetSize = 0;
                shrinkingCircles.current.push(circle);
            }
        },
    }));

    const resizeCanvas = (canvas: HTMLCanvasElement) => {
        // look up the size the canvas is being displayed
        const width = canvas.clientWidth;
        const height = canvas.clientHeight;

        // If its resolution does not match change it
        if (canvas.width !== width || canvas.height !== height) {
            canvas.width = width;
            canvas.height = height;
            return true;
        }

        return false;
    };

    const fillWithCircles = () => {
        if (!ref.current) return;
        circles.length = 0;
        for (let i = 0; i < 100; i++) {
            circles.push(
                new BackgroundCircle(
                    Math.random(),
                    Math.random(),
                    (Math.random() - 0.5) * 0.0005,
                    (Math.random() - 0.5) * 0.0005,
                    2,
                    Math.random() * 0.25,
                ),
            );
        }
    };

    const render = useCallback(
        (cnt: number) => {
            if (rerenderCount !== cnt) return;
            if (!ref.current) return requestAnimationFrame(render);
            resizeCanvas(ref.current);
            const ctx = ref.current.getContext('2d');
            if (!ctx) return requestAnimationFrame(render);
            ctx.imageSmoothingEnabled = false;
            ctx.clearRect(0, 0, ref.current.width, ref.current.height);
            if (props.interUpdateFrame) props.interUpdateFrame(circles, ctx);
            if (!props.interUpdateFrame) circles.forEach((e) => e.updateNaturalPosition());
            circles.forEach((c) => c.update(ctx));
            shrinkingCircles.current.forEach((c) => c.update(ctx));
            shrinkingCircles.current = shrinkingCircles.current.filter((c) => c.size > 0.01);
            requestAnimationFrame(() => render(cnt));
        },
        [props.interUpdateFrame, rerenderCount],
    );

    useEffect(() => {
        if (!ref.current) return;

        const fr = requestAnimationFrame(() => render(rerenderCount));

        return () => {
            cancelAnimationFrame(fr);
            rerenderCount++;
        };
    }, [render, rerenderCount]);

    useEffect(() => {
        if (!ref.current) return;
        resizeCanvas(ref.current);
        fillWithCircles();
    }, []);

    useEffect(() => {}, [props.interUpdateFrame]);

    return (
        <canvas
            width='100%'
            height='100%'
            style={{ width: '100%', height: '100%', imageRendering: 'auto' }}
            ref={ref}
        ></canvas>
    );
});

export class BackgroundCircle {
    private lastScrollY: number = 0;
    private lastScrollX: number = 0;

    private currentScrollX = 0;
    private currentScrollY = 0;

    private lastNaturalX: number = 0;
    private lastNaturalY: number = 0;

    public static DEFAULT_CONVERGE_RATE: number = 0.05;

    public convergeRate: number = BackgroundCircle.DEFAULT_CONVERGE_RATE;

    public static SIZE_CONVERGE_RATE: number = 0.1;

    // multiplies the radius, converges to targetSize
    public size: number = 1;
    public targetSize: number = 1;

    public targetNav: {
        x: number;
        y: number;
        stay: boolean;
        importance: number;
    } | null = null;
    constructor(
        public x: number,
        public y: number,
        public dx: number,
        public dy: number,
        public radius: number,
        private scrollFactor: number,
    ) {
        this.lastNaturalX = x;
        this.lastNaturalY = y;
    }

    draw(ctx: CanvasRenderingContext2D) {
        ctx.beginPath();
        ctx.arc(this.x * ctx.canvas.width, this.y * ctx.canvas.height, this.radius * this.size, 0, Math.PI * 2, false);
        ctx.fillStyle = 'white';
        ctx.fill();
    }

    update(ctx: CanvasRenderingContext2D) {
        this.lastScrollX = this.currentScrollX;
        this.lastScrollY = this.currentScrollY;

        this.currentScrollX = window.scrollX;
        this.currentScrollY = window.scrollY;

        this.x += Math.min(
            Math.max(-50, Math.min(this.lastScrollX - this.currentScrollX, 50)) * 0.001 * this.scrollFactor,
        );
        this.y += Math.min(
            Math.max(-50, Math.min(this.lastScrollY - this.currentScrollY, 50)) * 0.001 * this.scrollFactor,
        );

        if (this.targetNav !== null) {
            this.x += (this.targetNav.x - this.x) * this.convergeRate;
            this.y += (this.targetNav.y - this.y) * this.convergeRate;
            if (
                !this.targetNav.stay &&
                Math.abs(this.x - this.targetNav.x) < 0.001 &&
                Math.abs(this.y - this.targetNav.y) < 0.001
            )
                this.cancelTargetNav();
        } else {
            this.x += this.dx;
            this.y += this.dy;
        }

        this.size += (this.targetSize - this.size) * BackgroundCircle.SIZE_CONVERGE_RATE;

        if (this.x < 0) this.x += 1;
        if (this.x > 1) this.x -= 1;
        if (this.y < 0) this.y += 1;
        if (this.y > 1) this.y -= 1;

        this.draw(ctx);
    }
    copy() {
        const circle = new BackgroundCircle(this.x, this.y, this.dx, this.dy, this.radius, this.scrollFactor);
        circle.lastScrollX = this.lastScrollX;
        circle.lastScrollY = this.lastScrollY;
        circle.currentScrollX = this.currentScrollX;
        circle.currentScrollY = this.currentScrollY;
        return circle;
    }

    // importance = hackity hack hack (race conditions are mean :(( )
    setTargetNav(x: number, y: number, stay: boolean = true, importance: number = 1) {
        if (!this.targetNav || importance >= this.targetNav.importance) this.targetNav = { x, y, stay, importance };
    }

    setPosition(x: number, y: number) {
        this.x = x;
        this.y = y;
    }

    updateNaturalPosition() {
        if (!this.targetNav) {
            this.lastNaturalX = this.x;
            this.lastNaturalY = this.y;
        }
    }

    toNaturalPosition() {
        this.setTargetNav(this.lastNaturalX, this.lastNaturalY, false, 100);
    }

    cancelTargetNav() {
        this.targetNav = null;
    }
}

// line drawn through the last few positions of a circle
export class CircleTrail {
    private static LENGTH = 5;
    private points: { x: number; y: number }[] = [];

    constructor(private circle: BackgroundCircle) {}

    // extend the trail to where the circle is now
    follow() {
        if (this.points.length >= CircleTrail.LENGTH) this.points.shift();
        this.points.push({ x: this.circle.x, y: this.circle.y });
    }

    // let the trail run out instead of extending it
    shrink() {
        this.points.shift();
    }

    draw(ctx: CanvasRenderingContext2D) {
        if (this.points.length === 0) return;
        ctx.strokeStyle = 'white';
        ctx.lineWidth = this.circle.radius * this.circle.size;
        ctx.beginPath();
        ctx.moveTo(this.points[0].x * ctx.canvas.width, this.points[0].y * ctx.canvas.height);
        for (const p of this.points) ctx.lineTo(p.x * ctx.canvas.width, p.y * ctx.canvas.height);
        ctx.stroke();
    }
}

export default CoolBackgroundAnimation;
