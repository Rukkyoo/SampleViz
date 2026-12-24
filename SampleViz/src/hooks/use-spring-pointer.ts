import { useEffect, type RefObject } from "react";
import gsap from "gsap";

type Layer = { ref: RefObject<HTMLElement | null>; depth: number };

// Moves each layer toward the pointer on a damped spring, driven by GSAP's ticker.
// Only for fine pointers, only while the area is on screen, and never under reduced motion.
export function useSpringPointer(area: RefObject<HTMLElement | null>, layers: Layer[], disabled: boolean) {
    useEffect(() => {
        const el = area.current;
        if (!el || disabled || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

        const stiffness = 120;
        const damping = 14;
        const target = { x: 0, y: 0 };
        const pos = { x: 0, y: 0 };
        const vel = { x: 0, y: 0 };

        const onMove = (event: PointerEvent) => {
            const rect = el.getBoundingClientRect();
            target.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
            target.y = ((event.clientY - rect.top) / rect.height) * 2 - 1;
        };
        const onLeave = () => {
            target.x = 0;
            target.y = 0;
        };

        const tick = (_time: number, deltaMs: number) => {
            const dt = Math.min(deltaMs, 50) / 1000;
            for (const axis of ["x", "y"] as const) {
                const force = stiffness * (target[axis] - pos[axis]) - damping * vel[axis];
                vel[axis] += force * dt;
                pos[axis] += vel[axis] * dt;
            }
            for (const layer of layers) {
                const node = layer.ref.current;
                if (node) node.style.translate = `${(pos.x * layer.depth).toFixed(2)}px ${(pos.y * layer.depth * 0.7).toFixed(2)}px`;
            }
        };

        let running = false;
        const observer = new IntersectionObserver(([entry]) => {
            if (entry.isIntersecting && !running) gsap.ticker.add(tick);
            if (!entry.isIntersecting && running) gsap.ticker.remove(tick);
            running = entry.isIntersecting;
        });
        observer.observe(el);
        el.addEventListener("pointermove", onMove);
        el.addEventListener("pointerleave", onLeave);
        return () => {
            observer.disconnect();
            gsap.ticker.remove(tick);
            el.removeEventListener("pointermove", onMove);
            el.removeEventListener("pointerleave", onLeave);
        };
        // Layers are fixed refs for the lifetime of the page.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [area, disabled]);
}
