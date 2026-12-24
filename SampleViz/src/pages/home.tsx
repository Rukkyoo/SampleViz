import { lazy, Suspense, useRef } from "react";
import { Link } from "react-router";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { ArrowRight } from "lucide-react";
import { FaRobot, FaUser } from "react-icons/fa";
// ReactFlow is the heaviest dependency on the page and never holds the first paint, so it loads after the text.
const SampleGraph = lazy(() => import("../components/landing/SampleGraph").then((m) => ({ default: m.SampleGraph })));
import { CtaButtons } from "../components/landing/CtaButtons";
import { createHref } from "../lib/create-href";
import { MiniGraph } from "../components/landing/MiniGraph";
import { RecordCover } from "../components/landing/RecordCover";
import { RelationshipDot, RelationshipLegend, RelationshipPill } from "../components/landing/Relationship";
import { useMediaQuery, useReducedMotion } from "../hooks/use-reduced-motion";
import { useSpringPointer } from "../hooks/use-spring-pointer";
import { useDocumentTitle } from "../hooks/use-document-title";
import { amenGraph, familyTree, familyTreeOnPhones, finalCta, gallery, galleryCopy, hero, historian, relationshipCopy, sharing, threeWays, threeWaysIntro } from "../data/landing";
import "../landing.css";

gsap.registerPlugin(ScrollTrigger, useGSAP);

export default function HomePage() {
    const page = useRef<HTMLDivElement>(null);
    const heroArea = useRef<HTMLDivElement>(null);
    const graphLayer = useRef<HTMLDivElement>(null);
    const grooveLayer = useRef<HTMLDivElement>(null);
    const reduced = useReducedMotion();
    const isWide = useMediaQuery("(min-width: 768px)");
    useDocumentTitle("SampleViz: visualize how songs sample each other");

    useSpringPointer(heroArea, [{ ref: graphLayer, depth: 12 }, { ref: grooveLayer, depth: 28 }], reduced);

    useGSAP(
        (_context, contextSafe) => {
            if (reduced) return;

            // Hero: the headline paints at once (it is the LCP); the rest settles in below it.
            gsap.from("[data-intro]", { opacity: 0, y: 16, duration: 0.7, stagger: 0.06, delay: 0.25, ease: "power3.out" });

            // Below the fold: everything marked data-reveal settles in once, when it reaches the viewport.
            // Set up after the first paint so measuring these elements never delays the headline.
            const setup = contextSafe!(() => {
                const items = gsap.utils.toArray<HTMLElement>("[data-reveal]");
                // Opacity only, never visibility: unrevealed content must stay reachable by keyboard.
                gsap.set(items, { opacity: 0, y: 24 });
                ScrollTrigger.batch(items, {
                    start: "top 90%",
                    once: true,
                    onEnter: (batch) =>
                        gsap.to(batch, { opacity: 1, y: 0, duration: 0.7, stagger: 0.06, ease: "power3.out", overwrite: true }),
                });
            });
            const frame = requestAnimationFrame(() => requestAnimationFrame(setup));
            return () => cancelAnimationFrame(frame);
        },
        { scope: page, dependencies: [reduced] },
    );

    return (
        <div ref={page} className="sv-page">
            {/* Hero */}
            <section ref={heroArea} className="sv-hero" aria-labelledby="hero-title">
                <div className="sv-container grid grid-cols-1 items-center gap-10 xl:grid-cols-[0.95fr_1.3fr]">
                    <div className="max-w-xl space-y-4">
                        <p className="sv-eyebrow">{hero.eyebrow}</p>
                        <h1 id="hero-title" className="sv-display">
                            {hero.title}
                        </h1>
                        <p className="sv-lede" data-intro>
                            {hero.subtitle}
                        </p>
                        <div className="pt-4" data-intro>
                            <CtaButtons />
                        </div>
                    </div>
                    <div className="sv-card p-3 sm:p-4">
                        <div className="sv-hero__stage">
                            <div ref={grooveLayer} className="sv-grooves" aria-hidden="true" />
                            <div ref={graphLayer} className="h-full w-full">
                                <Suspense fallback={null}>
                                    <SampleGraph
                                        id="amen"
                                        songs={amenGraph.songs}
                                        links={amenGraph.links}
                                        intro="mount"
                                        direction="vertical"
                                        label="Example graph of the Amen Break"
                                        className="h-full"
                                    />
                                </Suspense>
                            </div>
                        </div>
                        <div className="flex flex-col gap-3 px-1 pt-4 sm:flex-row sm:items-start sm:justify-between sm:gap-6" data-intro>
                            <p className="sv-caption">{hero.graphCaption}</p>
                            <RelationshipLegend />
                        </div>
                    </div>
                </div>
            </section>

            {/* One song, three ways */}
            <section className="sv-section" aria-labelledby="ways-title">
                <div className="sv-container">
                    <div className="max-w-2xl space-y-4" data-reveal>
                        <p className="sv-eyebrow">How songs connect</p>
                        <h2 id="ways-title" className="sv-h2">
                            One song, three ways it lives on
                        </h2>
                        <p className="sv-lede">{threeWaysIntro}</p>
                    </div>
                    <ul className="mt-10 grid gap-5 md:grid-cols-3">
                        {threeWays.map((way) => (
                            <li key={way.type} data-reveal>
                                <article className="sv-card sv-way h-full p-6">
                                    <div className="flex items-center gap-3 border-b border-slate-800/70 pb-4">
                                        <RelationshipDot type={way.type} />
                                        <h3 className="sv-h3">{relationshipCopy[way.type].name}</h3>
                                    </div>
                                    <p className="mt-4 text-sm text-slate-400">{relationshipCopy[way.type].definition}</p>
                                    <div className="sv-tile mt-5">
                                        <MiniGraph types={[way.type]} className="sv-way__graph" />
                                        <p className="mt-3 text-sm text-slate-300">
                                            <span className="font-medium text-slate-100">{way.newer.artist}, {"“"}{way.newer.title}{"”"}</span>{" "}
                                            (<span className="tabular-nums">{way.newer.year}</span>) {way.connector}{" "}
                                            <span className="font-medium text-slate-100">{way.older.artist}, {"“"}{way.older.title}{"”"}</span>{" "}
                                            (<span className="tabular-nums">{way.older.year}</span>).
                                        </p>
                                    </div>
                                </article>
                            </li>
                        ))}
                    </ul>
                </div>
            </section>

            {/* Family trees and the timeline */}
            <section className="sv-section" aria-labelledby="family-title">
                <div className="sv-container">
                    <div className="max-w-2xl space-y-4" data-reveal>
                        <p className="sv-eyebrow">{familyTree.eyebrow}</p>
                        <h2 id="family-title" className="sv-h2">
                            {familyTree.title}
                        </h2>
                        <p className="sv-lede">{familyTree.intro}</p>
                    </div>
                    <div className="sv-card mt-10 p-3 sm:p-4" data-reveal>
                        <div className="sv-panel h-90 md:h-72">
                            <Suspense fallback={null}>
                                <SampleGraph
                                    key={isWide ? "timeline" : "tree"}
                                    id="family"
                                    songs={isWide ? familyTree.songs : familyTreeOnPhones}
                                    links={familyTree.links}
                                    direction={isWide ? "horizontal" : "vertical"}
                                    timeline={isWide}
                                    label="Example timeline of Cola Bottle Baby"
                                    className="h-full"
                                />
                            </Suspense>
                        </div>
                        <p className="sv-caption px-1 pt-4">{familyTree.caption}</p>
                    </div>
                </div>
            </section>

            {/* AI music historian */}
            <section className="sv-section" aria-labelledby="historian-title">
                <div className="sv-container grid grid-cols-1 gap-10 xl:grid-cols-[1.55fr_0.95fr]">
                    <div className="space-y-4">
                        <div className="max-w-2xl space-y-4" data-reveal>
                            <p className="sv-eyebrow">Music historian</p>
                            <h2 id="historian-title" className="sv-h2">
                                {historian.title}
                            </h2>
                            <p className="sv-lede">{historian.intro}</p>
                        </div>
                        <div className="sv-card p-4 sm:p-6" data-reveal>
                            <ol className="sv-chat" aria-label="Example conversation with the music historian">
                                {historian.messages.map((message, i) => (
                                    <li key={i} className={`sv-msg sv-msg--${message.role}`}>
                                        <span className="sv-msg__avatar" aria-hidden="true">
                                            {message.role === "assistant" ? <FaRobot /> : <FaUser />}
                                        </span>
                                        <p className="sv-msg__bubble">
                                            <span className="sr-only">{message.role === "assistant" ? "Historian: " : "You: "}</span>
                                            {message.text}
                                        </p>
                                    </li>
                                ))}
                            </ol>
                        </div>
                        <p className="sv-caption" data-reveal>
                            {historian.note}
                        </p>
                    </div>
                    <aside data-reveal aria-label="Graph for this conversation">
                        <div className="sv-card p-3 xl:sticky xl:top-28">
                            <div className="sv-panel h-115">
                                <Suspense fallback={null}>
                                    <SampleGraph
                                        id="paradise"
                                        songs={historian.graph.songs}
                                        links={historian.graph.links}
                                        direction="vertical"
                                        label="Pastime Paradise, Gangsta's Paradise and Amish Paradise"
                                        className="h-full"
                                    />
                                </Suspense>
                            </div>
                            <div className="flex flex-wrap gap-2 px-1 pt-3">
                                <RelationshipPill type="interpolation" />
                                <RelationshipPill type="parody" />
                            </div>
                        </div>
                    </aside>
                </div>
            </section>

            {/* Public links */}
            <section className="sv-section" aria-labelledby="sharing-title">
                <div className="sv-container grid grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-16">
                    <div className="space-y-4" data-reveal>
                        <p className="sv-eyebrow">{sharing.eyebrow}</p>
                        <h2 id="sharing-title" className="sv-h2">
                            {sharing.title}
                        </h2>
                        <p className="sv-lede">{sharing.intro}</p>
                        <ul className="space-y-4 pt-4">
                            {sharing.points.map((point) => (
                                <li key={point.title}>
                                    <h3 className="sv-h4">{point.title}</h3>
                                    <p className="mt-1 text-sm text-slate-400">{point.text}</p>
                                </li>
                            ))}
                        </ul>
                    </div>
                    <figure className="sv-card p-4 sm:p-6" data-reveal>
                        <div className="ml-auto max-w-md space-y-2">
                            <p className="sv-share__message">{sharing.message}</p>
                            <div className="sv-share__preview">
                                <div className="flex items-center gap-4 p-5 sm:gap-6 sm:p-6">
                                    <RecordCover title={amenGraph.songs[0].title} original size={72} />
                                    <MiniGraph types={["sample", "sample", "sample"]} className="min-w-0 flex-1" />
                                </div>
                                <div className="border-t border-slate-800 bg-slate-900 p-4">
                                    <p className="font-semibold text-slate-100">{sharing.previewTitle}</p>
                                    <p className="mt-1 text-sm text-slate-400">{sharing.previewText}</p>
                                </div>
                            </div>
                        </div>
                        <figcaption className="sv-caption pt-4">{sharing.note}</figcaption>
                    </figure>
                </div>
            </section>

            {/* Gallery */}
            <section className="sv-section" aria-labelledby="gallery-title">
                <div className="sv-container">
                    <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between" data-reveal>
                        <div className="max-w-xl space-y-4">
                            <p className="sv-eyebrow">{galleryCopy.eyebrow}</p>
                            <h2 id="gallery-title" className="sv-h2">
                                {galleryCopy.title}
                            </h2>
                        </div>
                        <p className="max-w-sm text-sm text-slate-400">{galleryCopy.body}</p>
                    </div>
                    <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                        {gallery.map((item) => (
                            <li key={item.title} data-reveal>
                                <Link to={createHref(item.query)} className="sv-card sv-link-card sv-tree">
                                    <div className="sv-tile">
                                        <MiniGraph types={item.descendants.map((d) => d.type)} chain={item.chain} className="sv-tree__graph" />
                                    </div>
                                    <h3 className="sv-h4 mt-5">{item.title}</h3>
                                    <p className="mt-1 text-sm text-slate-400">
                                        {item.rootArtist}, <span className="tabular-nums">{item.year}</span>
                                    </p>
                                    <p className="mt-3 text-sm text-slate-300">
                                        {"“"}{item.root}{"”"} lives on in {item.descendants.map((d) => `“${d.title}”`).join(", ")}.
                                    </p>
                                    <div className="flex flex-wrap gap-2 pt-4">
                                        {[...new Set(item.descendants.map((d) => d.type))].map((type) => (
                                            <RelationshipPill key={type} type={type} />
                                        ))}
                                    </div>
                                    <span className="sv-more">
                                        {galleryCopy.cta}
                                        <ArrowRight size={16} aria-hidden="true" className="sv-more__arrow" />
                                    </span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </div>
            </section>

            {/* Final call to action */}
            <section className="sv-section" aria-labelledby="final-title">
                <div className="sv-container">
                    <div className="sv-card p-6 sm:p-10" data-reveal>
                        <div className="max-w-2xl space-y-4">
                            <p className="sv-eyebrow">{finalCta.eyebrow}</p>
                            <h2 id="final-title" className="sv-h2">
                                {finalCta.title}
                            </h2>
                            <p className="sv-lede">{finalCta.body}</p>
                        </div>
                        <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                            {finalCta.steps.map((step, i) => (
                                <li key={step.title} className="sv-tile">
                                    <p className="sv-step__label">
                                        {i + 1}. {step.title}
                                    </p>
                                    <p className="mt-2 text-sm text-slate-400">{step.text}</p>
                                </li>
                            ))}
                        </ol>
                        <div className="pt-8">
                            <CtaButtons />
                        </div>
                    </div>
                </div>
            </section>
        </div>
    );
}
