import { Link } from "react-router";
import { ArrowRight } from "lucide-react";
import { MiniGraph } from "../components/landing/MiniGraph";
import { useDocumentTitle } from "../hooks/use-document-title";
import "../landing.css";

export default function NotFoundPage() {
    useDocumentTitle("Page not found: SampleViz");
    return (
        <div className="sv-page">
            <section className="sv-section">
                <div className="sv-container max-w-3xl">
                    <MiniGraph types={["sample"]} className="h-24 w-64" />
                    <h1 className="sv-display mt-8">This page has no family tree.</h1>
                    <p className="sv-lede mt-6">Nothing sampled it and nothing came from it. The link may be old, or the address may have a typo.</p>
                    <Link to="/" className="sv-cta mt-10 w-fit">
                        Back to the start
                        <ArrowRight className="sv-cta__arrow" aria-hidden="true" size={18} />
                    </Link>
                </div>
            </section>
        </div>
    );
}
